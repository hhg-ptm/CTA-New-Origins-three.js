import * as THREE from 'three';
import { CarDoors } from '../render/carDoor';
import { LiteCar } from '../render/liteCar';
import { applyVinyl, noLivery, withLivery, type Livery } from '../render/livery';
import { mist } from '../render/mist';
import { apart, from, STOREY_M } from '../core/level';
import { slide } from '../core/slide';
import { boardPlace, boardPose, type Place, type Pose } from '../core/ride';
import { MAX_STEP, type CollisionWorld } from '../player/player';
import { fitPipes, pipesAt } from '../render/exhaust';
import { ARMOUR, BRAKES, ENGINE, FINISHES, GRIPS, type ExhaustName, type Tuning } from './tuning';
import { shapeTop } from './carShape';
import { lidOf, type Lid } from './trunkShape';
import { bulkOf, CAR_MODELS, type CarBulk, type CarKind, type CarModel } from './carModels';

/** Peatón alcanzado por el coche en este fotograma. */
export interface Struck<T> {
  who: T;
  /** Velocidad que se le transmite. */
  vx: number;
  vz: number;
  /** Velocidad del golpe (m/s); por debajo de `NUDGE` solo lo aparta. */
  impact: number;
}
/** Hasta esta velocidad el coche empuja sin hacer daño. */
export const NUDGE = 1.6;

export interface VehicleInput {
  throttle: number;
  steer: number;
  brake: boolean;
  /** Punta (m/s) que se permite quien conduce; sin ella, toda la del motor. */
  top?: number;
}

/** Punta del compacto, en m/s: unos 125 km/h. Cada modelo la multiplica por su `top`. */
export const TOP_MS = 34.7;
/** Con el volante a tope y el gas pisado se queda en esto: se gira en una bocacalle sin soltar la W. */
const BEND_MS = 7;
/** Marcha atrás, en m/s. */
const REVERSE_MS = 6;
/** Lo más que avanza de una vez al comprobar choques: a 200 km/h no se salta un muro ni se para lejos de él. */
const STRIDE_M = 0.3;
/** Hasta este ángulo resbala por lo que roza, si no va contra ello a más de estos metros por segundo. */
const GRAZE = 0.65;
const GLANCE_MS = 3.2;
const AHEAD_M = 0.3;
/** Pendiente que aún es una cuesta y no un escalón. */
const STEEPEST = 1.2;
/** Desnivel al que uno se puede bajar del coche. */
const FOOT_DROP_M = 0.8;
const GRAVITY = 9.81;
/** Freno del agua por metro de hondura. */
const DRAG_WET = 0.3;
/** A partir de esta velocidad despega en un cambio de rasante y se lanza por un desnivel de hasta estos metros. */
const LEAP_MS = 6;
const LEAP_DROP_M = 2.3;
/** Lo más deprisa que sale hacia arriba: un talud casi vertical lo frena, no lo catapulta. */
const LEAP_RISE_MS = 5.5;
/** Con las ruedas a más de esto del suelo, ni acelera ni gira. */
const LOOSE_M = 0.06;
/** Por fuerte que sea el atropello, no manda a nadie más allá. */
const THROW_MS = 13;

/** Distancia entre ejes, en metros: la misma en todos los modelos. */
export const WHEELBASE = 2.5;
/** Giro máximo de las ruedas delanteras a poca velocidad (radianes). */
const MAX_STEER = 0.74;
/** Agarre: aceleración lateral que admiten los neumáticos (m/s²). */
const GRIP = 9;
/** Firme mojado, de 0 a 1, igual para todos: se agarra menos en curva y se tarda más en parar. */
export const road = { wet: 0 };
const wetGrip = (): number => 1 - 0.3 * road.wet;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Acerca `value` a `target` como mucho `step`. */
const toward = (value: number, target: number, step: number): number => value + clamp(target - value, -step, step);

/** Giro que admite la dirección a esa velocidad sin pasarse de agarre. */
export function steerLimit(speed: number, grip = 1, base = WHEELBASE): number {
  return Math.min(MAX_STEER, Math.atan((GRIP * grip * base) / Math.max(speed * speed, 0.01)));
}

/** Cajas de la carrocería y de la cabina, para saber a qué parte se apunta. */
const hullOf = ({ lift, cabin, bike }: CarModel, { nose, half }: CarBulk): readonly THREE.Box3[] => (nose > 4 || bike ? [
  new THREE.Box3(new THREE.Vector3(-half, bike ? 0.05 : 0.25, -nose), new THREE.Vector3(half, cabin.top, nose)),
] : [
  new THREE.Box3(new THREE.Vector3(-half + 0.11, 0.08, Math.min(-2, 0.1 - nose)), new THREE.Vector3(half - 0.11, 0.92 + lift, Math.max(2, nose - 0.1))),
  new THREE.Box3(new THREE.Vector3(-cabin.half, 0.92 + lift, cabin.back), new THREE.Vector3(cabin.half, cabin.top, cabin.front)),
]);

const signs = new Map<string, THREE.Texture>();
/** Cartel del techo, con luz propia para que se lea de noche. */
function roofSign(text: string, top: number): THREE.Object3D {
  let map = signs.get(text);
  if (!map) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 40;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#f4f0dc';
    g.fillRect(0, 0, 128, 40);
    g.fillStyle = '#2c9a4a';
    g.fillRect(104, 6, 18, 28);
    g.fillStyle = '#17181a';
    g.font = '700 32px system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(text, 10, 22, 88);
    map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    signs.set(text, map);
  }
  const face = new THREE.MeshStandardMaterial({ map, roughness: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xe8e4d0, roughness: 0.5 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.12), [edge, edge, edge, edge, face, face]);
  box.position.set(0, top + 0.075, -0.25);
  box.castShadow = true;
  // Ni se abolla ni se recorta con las puertas.
  box.userData.lite = true;
  box.raycast = () => {};
  return box;
}

let glowMap: THREE.Texture | null = null;
/** Mancha de luz que se difumina hacia los bordes. */
function glowTexture(): THREE.Texture {
  if (glowMap) return glowMap;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j += 1) for (let i = 0; i < size; i += 1) {
    const r = Math.hypot((i + 0.5) / size - 0.5, (j + 0.5) / size - 0.5) * 2;
    data.fill(Math.round(255 * Math.max(0, 1 - r) ** 1.4), (j * size + i) * 4, (j * size + i) * 4 + 4);
  }
  glowMap = new THREE.DataTexture(data, size, size);
  glowMap.magFilter = THREE.LinearFilter;
  glowMap.needsUpdate = true;
  return glowMap;
}

/** Lo que alcanza una bala o un golpe. */
export type CarPart = 'body' | 'glass' | 'lamp' | 'tyre';
/** Segundos que arde antes de estallar. */
export const FUSE_S = 6;
/** Daño de la explosión a `far` metros: de cerca mata y en el borde solo tira al suelo. */
export const blastHarm = (far: number): number => Math.max(0, 190 * (1 - far / BLAST_M));
/** Radio de la explosión. */
export const BLAST_M = 8;
/** Por delante de aquí está el motor. */
const ENGINE_Z = 0.85;
/** Cuña de la cola de pato: sube desde la chapa hasta un canto vivo y muere hacia los lados. */
function ducktail(wide: number): THREE.BufferGeometry {
  const COLS = 25;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < COLS; i += 1) {
    const u = (i / (COLS - 1)) * 2 - 1;
    const drop = 0.035 * u * u;
    const lip = 0.062 * (1 - u ** 6 * 0.8);
    // Canto de delante, a media cuesta, filo y pie: el filo va dos veces para que quede vivo.
    for (const [y, z] of [[-0.03, 0.12], [lip * 0.3, 0.01], [lip, -0.1], [lip, -0.1], [-0.05, -0.085]] as const) at.push((u * wide) / 2, y - drop, z + 0.05 * u * u);
    if (i === 0) continue;
    for (const k of [0, 1, 3]) {
      const [a, b] = [(i - 1) * 5 + k, i * 5 + k];
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  // La pintura lee color por vértice: sin él saldría negro.
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(at.map(() => 1), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const CALIPERS = ['CaliperFL', 'CaliperFR', 'CaliperRL', 'CaliperRR'] as const;
/** Giro en vacío de las ruedas de atrás al quemar goma, en radianes por segundo, y hasta qué velocidad patinan al salir. */
const SPIN_RAD = 46;
const LAUNCH_MS = 8;
const TYRES = ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR', 'WheelF', 'WheelR'] as const;
/** Metros que baja la llanta con la rueda pinchada. */
const FLAT_M = 0.055;

/** Del cubo del volante a su canto de arriba, lo que hay que mirar por encima y lo que ocupa la cabeza bajo el techo. */
const RIM_M = 0.165;
const EYES_OVER_M = 0.135;
const HEAD_M = 0.15;
/** Se adelanta un poco, y más en un coche bajo: cuanto más cerca del parabrisas, menos pantalla se lleva el techo. */
const EYES_AHEAD_M = 0.1;
/** Lo que se arrima quien baja si no hay sitio para abrir del todo. */
const TIGHT = 0.77;

/** Coche conducible, con controles arcade. */
export class Vehicle {
  readonly root = new THREE.Group();
  x: number;
  z: number;
  y = 0;
  heading: number;
  /** Inclinación de la carrocería sobre el terreno (radianes). */
  pitch = 0;
  roll = 0;
  speed = 0;
  occupied = false;
  /** Velocidad del choque contra un obstáculo en este fotograma (0 si no hay). */
  crash = 0;
  /** Lo que ha frenado de golpe al chocar, en m/s: es lo que sufre quien va dentro. */
  jolt = 0;
  /** Costado que va rozando una pared, 1 o −1, y 0 si ninguno. */
  rub = 0;
  /** Dónde ha chocado, en ejes del coche. */
  crashX = 0;
  crashZ = 0;
  /** Estado, de 100 a 0. Sin nada empieza a arder y al rato estalla. */
  health = 100;
  /** Ruedas pinchadas: delantera izquierda y derecha, trasera izquierda y derecha. */
  readonly flat: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  /** Segundos que quedan para que estalle; −1 si no arde. */
  fuse = -1;
  wrecked = false;
  /** Pedal y deslizamiento de los neumáticos, 0..1: los usa el sonido. */
  throttle = 0;
  slip = 0;
  /** Ángulo de las ruedas delanteras; positivo gira hacia +rumbo (izquierda). */
  steerAngle = 0;
  /** Vaivén de la carrocería sobre las ruedas. */
  private leanPitch = 0;
  private leanRoll = 0;
  /** Lo que se balancea: carrocería, lunas e interior. */
  readonly body = new THREE.Group();
  /** Cuánto se hunde por las ruedas pinchadas: cabeceo, balanceo y altura. */
  private sag = { pitch: 0, roll: 0, drop: 0 };
  readonly model: CarModel;
  /** Por dónde se abre el maletero, si lo tiene. */
  readonly trunk: Lid | null;
  /** Huella: círculos alineados con la carrocería. */
  readonly bulk: CarBulk;
  /** Dónde quedan los pies del modelo, en ejes del coche, con el conductor sentado. */
  readonly seat: THREE.Vector3;
  private readonly hull: readonly THREE.Box3[];
  /** Intermitentes de los dos lados: avisa de que maniobra. */
  hazard = false;
  /** Segundos que le quedan a la alarma: mientras tanto destellan los intermitentes. */
  alarm = 0;
  private blink = 0;
  /** Luces de emergencia: apagadas, solo destellos o en persecución. */
  beacons = false;
  private flicker = 0;
  private readonly beaconMats: (THREE.MeshStandardMaterial | undefined)[] = [];
  private indicator: THREE.MeshStandardMaterial | null = null;
  private headlamp: THREE.MeshStandardMaterial | null = null;
  private taillamp: THREE.MeshStandardMaterial | null = null;
  /** Faros puestos. */
  lit = false;
  private slowing = 0;
  private lastSpeed = 0;
  protected steering: THREE.Object3D | null = null;
  private lite: LiteCar | null = null;
  private doors: CarDoors | null = null;
  /** Alguien se está subiendo: que nadie más lo coja. */
  boarding = false;
  private livery: Livery | null = null;
  private paint: THREE.MeshStandardMaterial | null = null;
  /** Ya se ha descargado su modelo; hasta entonces no se ve. */
  dressed = false;
  private rim: THREE.MeshStandardMaterial | null = null;
  private rimBase = new THREE.Color();
  private wing: THREE.Group | null = null;
  private under: THREE.Mesh | null = null;
  private pipes: THREE.Group | null = null;
  /** Colas de serie: se esconden al montar otras. */
  private stockPipes: THREE.Object3D | null = null;
  private caliper: THREE.MeshStandardMaterial | null = null;
  private caliperBase = new THREE.Color();
  private readonly calipers: THREE.Object3D[] = [];
  /** Bocas del escape, en ejes de la carrocería. */
  private mouths: readonly THREE.Vector3[] = [];
  /** Patinazo de las ruedas de atrás, 0..1. */
  private wheelspin = 0;
  /** Preparación del taller; sin ella va de serie. */
  tuning: Tuning | null = null;
  protected readonly wheels: THREE.Object3D[] = [];

  constructor(at = { x: 12.425, z: -0.5, heading: 0 }, readonly kind: CarKind = 'compact-car') {
    this.model = CAR_MODELS[kind];
    this.trunk = lidOf(kind);
    this.bulk = bulkOf(kind);
    this.seat = new THREE.Vector3(0.34, -0.42 + this.model.lift, -0.16);
    this.hull = hullOf(this.model, this.bulk);
    this.x = at.x;
    this.z = at.z;
    this.heading = at.heading;
    this.root.name = kind;
    this.root.rotation.order = 'YXZ';
    this.syncTransform();
  }

  /** Carrocería y ruedas del `.glb` de su modelo (tools/create_car.py). */
  attachModel(source: THREE.Object3D, paint: number, livery: Livery = noLivery()): void {
    this.dressed = true;
    const model = source.clone(true);
    const own = new Map<string, THREE.Material>();
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const original = node.material as THREE.MeshStandardMaterial;
      let material = own.get(original.name) as THREE.MeshStandardMaterial | undefined;
      if (!material) {
        material = original.clone();
        if (original.name === 'Paint') {
          this.paint = material;
          this.livery = livery;
          material.color.set(paint);
          withLivery(material, livery, mist);
        }
        if (original.name === 'Rim') {
          this.rim = material;
          this.rimBase.copy(material.color);
        }
        if (original.name === 'Caliper') {
          this.caliper = material;
          this.caliperBase.copy(material.color);
        }
        if (original.name === 'BeaconL') this.beaconMats[0] = material;
        if (original.name === 'BeaconR') this.beaconMats[1] = material;
        material.envMapIntensity = original.name === 'Glass' ? 0.8 : /^(Interior|Seat|Tan|Carpet)$/.test(original.name) ? 0.9 : 1.5;
        if (original.name === 'Indicator') this.indicator = material;
        if (original.name === 'Headlight') this.headlamp = material;
        if (original.name === 'TailLight') this.taillamp = material;
        // Por una luna solo se ve una cara: dibujarla dos veces no aporta nada.
        if (original.name === 'Glass') material.forceSinglePass = true;
        own.set(original.name, material);
      }
      node.material = material;
      const glass = original.name === 'Glass';
      // Para la sombra bastan la chapa, los bajos y los neumáticos: el resto cae dentro de su silueta.
      node.castShadow = original.name === 'Paint' || original.name === 'Tyre' || original.name === 'Engine' || original.name === 'Contrast' || original.name === 'Leather' || (original.name === 'Gap' && !/^Wheel/.test(node.parent?.name ?? ''));
      node.receiveShadow = !glass;
    });
    for (const name of TYRES) {
      const wheel = model.getObjectByName(name);
      if (wheel) this.wheels.push(wheel);
    }
    for (const name of CALIPERS) {
      const caliper = model.getObjectByName(name);
      if (!caliper) continue;
      caliper.rotation.order = 'YXZ';
      this.calipers.push(caliper);
    }
    this.stockPipes = model.getObjectByName('Exhaust') ?? null;
    this.steering = model.getObjectByName('Steering') ?? null;
    // La carrocería se balancea aparte: las ruedas siguen pegadas al suelo.
    for (const child of [...model.children]) if (!this.wheels.includes(child) && !this.calipers.includes(child)) this.body.add(child);
    for (const wheel of this.wheels) {
      wheel.rotation.order = 'YXZ';
      wheel.userData.height = wheel.position.y;
    }
    model.add(this.body);
    this.lite = new LiteCar(this.body, [...this.wheels, ...this.calipers], new THREE.Color(paint), own.get('Glass') ?? null, livery);
    if (!this.model.bike) {
      this.doors = new CarDoors(this.body, this.model, this.trunk);
      for (const material of own.values()) this.doors.cut(material);
      this.lite.cut(this.doors);
    }
    this.mouths = pipesAt(this.kind, this.body);
    if (this.model.sign) this.body.add(roofSign(this.model.sign, this.model.cabin.top));
    this.root.add(model);
    if (this.tuning) this.tune(this.tuning);
  }

  /** Enciende o apaga los faros. Al frenar, los pilotos se avivan aunque sea de día. */
  shine(dt: number, on: boolean): void {
    this.lit = on && !this.wrecked;
    const drop = dt > 0 ? (Math.abs(this.lastSpeed) - Math.abs(this.speed)) / dt : 0;
    this.lastSpeed = this.speed;
    this.slowing = drop > 1.6 ? 0.35 : Math.max(0, this.slowing - dt);
    const head = this.lit ? 2.6 : 0;
    const tail = this.wrecked ? 0 : this.slowing > 0 ? 2.6 : this.lit ? 0.75 : 0;
    this.lite?.lights(head, tail);
    this.headlamp?.emissive.setRGB(head, head * 0.86, head * 0.62);
    this.taillamp?.emissive.setRGB(tail, tail * 0.03, tail * 0.015);
  }

  /** Abre una puerta delantera durante esos segundos. */
  openDoor(right: boolean, seconds: number): void {
    this.doors?.swing(right, seconds);
  }

  /** ¿Lleva puertas que se abren con la mano? */
  get doored(): boolean {
    return this.doors !== null;
  }

  /** Dónde está el tirador de una puerta, o su asa de dentro. */
  handleAt(right: boolean, inner: boolean, out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.doors?.grip(right, inner, out) ?? out.set(this.x, this.y + 0.8, this.z);
  }

  backGrip(right: boolean, out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.doors?.backGrip(right, out) ?? out.set(this.x, this.y + 0.8, this.z);
  }

  /** Un punto junto a una puerta: hacia fuera desde el eje, sobre su cintura y hacia delante. */
  besideDoor(right: boolean, [away, up, ahead]: readonly [number, number, number], out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.body.localToWorld(out.set(right ? -away : away, this.model.lift + (this.model.doorEdge?.[0] ?? 0.905) + up, ahead));
  }

  /** La tapa del maletero, llevada a mano. */
  leadLid(level: number): void {
    this.doors?.leadBack(level);
  }

  /** Dónde se deja algo en el maletero, a `across` metros del eje. */
  bottom(across: number, out: THREE.Vector3): THREE.Vector3 {
    const lid = this.trunk;
    if (!lid) return out.set(this.x, this.y, this.z);
    // En una camioneta se apoya en la trampilla bajada; en lo demás, pasado el borde de carga.
    if (lid.style === 'drop') out.set(across, lid.hinge[1] + 0.1, lid.hinge[0] - 0.02);
    else out.set(across, lid.floor + 0.1, lid.lip[0] + 0.12);
    return this.body.localToWorld(out);
  }

  /** Suelta los portones: se cierran ya. */
  shutBack(): void {
    this.doors?.shutBack();
  }

  /** Lo que acaba de dar un portazo, una sola vez. */
  slam(): 'left' | 'right' | 'back' | null {
    const what = this.doors?.slammed ?? null;
    if (this.doors) this.doors.slammed = null;
    return what;
  }

  /** Sube los ojos de quien conduce lo justo para ver la calle por encima del volante, sin tocar el techo. */
  overWheel(eyes: THREE.Vector3): THREE.Vector3 {
    if (this.model.bike || !this.steering) return eyes;
    const wanted = this.steering.position.y + RIM_M + EYES_OVER_M;
    const at = this.body.worldToLocal(this.over.copy(eyes));
    at.y = Math.max(at.y, Math.min(wanted, this.model.open ? Infinity : this.model.cabin.top - HEAD_M));
    if (this.model.brow !== undefined) at.y = Math.min(at.y, this.model.brow);
    at.z += EYES_AHEAD_M + clamp((1.42 - this.model.cabin.top) * 0.6, 0, 0.08);
    return eyes.copy(this.body.localToWorld(at));
  }

  private readonly over = new THREE.Vector3();

  /** Lo que se ve dentro del maletero al abrirlo. */
  loadTrunk(guns: readonly string[], boxes: number): void {
    this.doors?.load(guns, boxes);
  }

  /** Abre los portones de la caja, o el maletero, durante esos segundos. */
  openBack(seconds: number): void {
    this.doors?.swingBack(seconds);
  }

  /** Deja ver la caja desde arriba. */
  showHold(on: boolean): void {
    this.doors?.bare(on);
  }

  /** ¿Está ese punto delante de los portones? */
  atBack(x: number, z: number): boolean {
    const { hold } = this.model;
    if (!hold) return false;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const [dx, dz] = [x - this.x, z - this.z];
    const along = dx * sin + dz * cos;
    return along < hold.rear + 0.25 && along > hold.rear - 2 && Math.abs(dx * cos - dz * sin) < 1.35;
  }

  /** ¿Está ese punto detrás del maletero? */
  atTrunk(x: number, z: number): boolean {
    if (!this.trunk) return false;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const [dx, dz] = [x - this.x, z - this.z];
    const along = dx * sin + dz * cos - this.tail;
    return along < 0.1 && along > -1.7 && Math.abs(dx * cos - dz * sin) < 0.95;
  }

  /** Final de la carrocería por detrás. */
  private get tail(): number {
    return this.model.hold?.rear ?? Math.min(-this.bulk.nose, this.trunk?.lip[0] ?? 0);
  }

  /** Suelo a `far` metros por detrás de los portones. */
  behind(far: number): { x: number; z: number } {
    const at = this.tail - far;
    return { x: this.x + Math.sin(this.heading) * at, z: this.z + Math.cos(this.heading) * at };
  }

  /** Lado de un punto junto al coche: puerta izquierda, derecha o ninguna (delante o detrás). */
  sideOf(x: number, z: number): 'left' | 'right' | null {
    const across = (x - this.x) * Math.cos(this.heading) - (z - this.z) * Math.sin(this.heading);
    return Math.abs(across) < 0.9 ? null : across > 0 ? 'left' : 'right';
  }

  /** Aplica una preparación: aspecto y comportamiento. */
  tune(tuning: Tuning): void {
    this.tuning = { ...tuning };
    const { paint, rim, livery, lite } = this;
    if (!paint || !livery || !lite) return;
    const { rough, metal, flake } = FINISHES[tuning.finish];
    const pearl = new THREE.Color(tuning.pearl ?? 0);
    livery.pearl.value.set(pearl.r, pearl.g, pearl.b, tuning.pearl === null ? 0 : 0.9);
    livery.flake.value = flake;
    const caliper = tuning.caliper === null ? null : new THREE.Color(tuning.caliper);
    this.caliper?.color.copy(caliper ?? this.caliperBase);
    paint.color.set(tuning.paint);
    paint.roughness = rough < 0 ? 0.32 : rough;
    paint.metalness = metal < 0 ? 0.15 : metal;
    applyVinyl(livery, tuning.vinyl);
    const rims = tuning.rim === null ? this.rimBase.clone() : new THREE.Color(tuning.rim);
    rim?.color.copy(rims);
    // En el coche fundido el color de la llanta multiplica al de serie.
    lite.finish(paint.color, rough, metal, rims.setRGB(rims.r / this.rimBase.r, rims.g / this.rimBase.g, rims.b / this.rimBase.b), caliper);
    this.shadeGlass([0, 0.3, 0.62, 1][tuning.tint] ?? 0);
    this.fitWing(tuning.spoiler, paint);
    this.fitGlow(tuning.glow);
    this.fitExhaust(tuning.exhaust);
  }

  private fitExhaust(name: ExhaustName | null): void {
    this.drop(this.pipes);
    this.pipes = null;
    this.stockPipes?.scale.setScalar(name && !this.model.bike ? 1e-4 : 1);
    this.mouths = pipesAt(this.kind, this.body);
    if (!name || this.model.bike) return;
    const { group, mouths } = fitPipes(name, this.kind, this.mouths);
    this.pipes = group;
    this.mouths = mouths;
    this.body.add(group);
  }

  /** Bocas del escape, en el mundo. */
  exhausts(): THREE.Vector3[] {
    this.root.updateWorldMatrix(true, true);
    return this.mouths.map((at) => this.body.localToWorld(at.clone()));
  }

  /** Por dónde sale el humo de goma: el pie de cada rueda de atrás. */
  treads(): { x: number; z: number }[] {
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const back = -this.bulk.base / 2 - this.model.wheel * 0.5;
    return (this.model.bike ? [0] : [-1, 1]).map((s) => {
      const side = s * (this.bulk.half - 0.16);
      return { x: this.x + sin * back + cos * side, z: this.z + cos * back - sin * side };
    });
  }

  private shadeGlass(dark: number): void {
    this.root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const glass = node.material as THREE.MeshStandardMaterial;
      if (glass.name !== 'Glass') return;
      const base = (glass.userData.clear ??= { color: glass.color.getHex(), opacity: glass.opacity }) as { color: number; opacity: number };
      glass.color.setHex(base.color).multiplyScalar(1 - dark * 0.93);
      glass.opacity = base.opacity + (0.97 - base.opacity) * dark;
    });
  }

  /** Fuera de la calle para siempre: se ha vendido. */
  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
      // Las piezas comunes a otros coches vuelven a subirse solas a la gráfica.
      node.geometry.dispose();
      for (const material of [node.material].flat()) material.dispose();
    });
  }

  /** Quita un accesorio y libera lo suyo: al probar en el taller se montan muchos. */
  private drop(part: THREE.Object3D | null): void {
    part?.removeFromParent();
    part?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.geometry.dispose();
      if (node.material !== this.paint) (node.material as THREE.Material).dispose();
    });
  }

  private fitWing(level: number, paint: THREE.Material): void {
    this.doors?.shut();
    this.drop(this.wing);
    this.wing = null;
    if (this.doors) this.doors.tail = null;
    if (level === 0 || this.model.bike || this.model.winged) return;
    const { cabin, wing: spot } = this.model;
    const wing = new THREE.Group();
    wing.position.set(0, spot?.[0] ?? cabin.top - 0.02, spot?.[1] ?? cabin.back + 0.12);
    const black = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.45 });
    const big = level === 2 || level === 4;
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0): void => {
      const slab = new THREE.BoxGeometry(w, h, d);
      // La pintura lee color por vértice: sin él saldría negro.
      slab.setAttribute('color', new THREE.BufferAttribute(new Float32Array(slab.attributes.position!.count * 3).fill(1), 3));
      const mesh = new THREE.Mesh(slab, big ? black : paint);
      mesh.position.set(x, y, z);
      mesh.rotation.x = tilt;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wing.add(mesh);
    };
    const wide = big ? 1.46 : cabin.half * 1.62;
    this.body.add(wing);
    this.wing = wing;
    if (this.doors) this.doors.tail = wing;
    if (level === 3) {
      // Cola de pato: un labio que nace en la chapa y levanta el borde, más bajo hacia los lados.
      const mesh = new THREE.Mesh(ducktail(wide), paint);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wing.add(mesh);
      return;
    }
    // Sobre el techo de un coche alto basta con que asome; en una zaga baja tiene que buscar el aire.
    const up = (level === 4 ? 0.29 : big ? 0.24 : 0.07) * (big && !spot ? 0.5 : 1);
    if (level === 4) {
      // Dos planos y soportes que bajan por delante y se cuelgan de arriba.
      add(wide, 0.02, 0.26, 0, up, -0.12, 0.12);
      add(wide, 0.014, 0.09, 0, up + 0.055, -0.275, 0.55);
      for (const s of [-1, 1]) {
        add(0.022, 0.05, 0.2, s * wide * 0.27, up + 0.05, -0.02);
        add(0.022, up + 0.05, 0.055, s * wide * 0.27, up / 2, 0.075, -0.12);
        add(0.014, 0.12, 0.27, (s * wide) / 2, up + 0.005, -0.15);
      }
      return;
    }
    add(wide, big ? 0.03 : 0.045, big ? 0.3 : 0.2, 0, up, -0.04, 0.16);
    for (const s of [-1, 1]) {
      add(0.035, up, big ? 0.16 : 0.14, s * wide * 0.32, up / 2 - 0.01, -0.02);
      if (big) add(0.02, 0.15, 0.32, (s * wide) / 2, up, -0.04);
    }
  }

  private fitGlow(color: number | null): void {
    this.drop(this.under);
    this.under = null;
    if (color === null) return;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.bulk.half * 3.7, this.bulk.nose * 2.93), new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    mesh.renderOrder = 1;
    this.root.add(mesh);
    this.under = mesh;
  }

  /** Agarre de las ruedas que lleva, con el suelo como esté. */
  get grip(): number {
    return GRIPS[this.tuning?.tyres ?? 0]! * wetGrip();
  }

  /** Piezas sueltas, para poder romperlas, o fundidas mientras está entero. */
  detail(on: boolean): void {
    this.lite?.detail(on);
  }

  /** Punto de la carrocería al que apunta un rayo, en el mundo. */
  pick(ray: THREE.Ray): THREE.Vector3 | null {
    this.root.updateWorldMatrix(true, false);
    const local = ray.clone().applyMatrix4(this.root.matrixWorld.clone().invert());
    let best: THREE.Vector3 | null = null;
    for (const box of this.hull) {
      const at = local.intersectBox(box, new THREE.Vector3());
      if (at && (!best || at.distanceTo(local.origin) < best.distanceTo(local.origin))) best = at;
    }
    return best ? best.applyMatrix4(this.root.matrixWorld) : null;
  }

  /** Daño de una bala según dónde da; el motor es lo más delicado. */
  shot(part: CarPart, z: number, damage: number, tyre = -1): void {
    if (part === 'tyre' && tyre >= 0 && this.tuning?.tyres !== 2) this.flat[tyre] = true;
    const share = part === 'body' ? (z > ENGINE_Z ? 0.36 : 0.13) : 0.03;
    this.hurt(damage * share);
  }

  hurt(amount: number): void {
    if (this.wrecked) return;
    this.health = Math.max(0, this.health - amount / (this.model.tough * ARMOUR[this.tuning?.armour ?? 0]!));
    if (this.health <= 0 && this.fuse < 0) this.fuse = FUSE_S;
  }

  /** Fuego: true en el instante en que estalla. */
  burn(dt: number): boolean {
    if (this.fuse < 0 || this.wrecked) return false;
    this.fuse = Math.max(0, this.fuse - dt);
    if (this.fuse > 0) return false;
    this.wrecked = true;
    this.speed = 0;
    this.flat.fill(true);
    return true;
  }

  /** Como nuevo y en su sitio. */
  renew(at: { x: number; z: number; heading: number }): void {
    Object.assign(this, { x: at.x, z: at.z, heading: at.heading, speed: 0, steerAngle: 0, health: 100, fuse: -1, wrecked: false, occupied: false, hazard: false, alarm: 0, beacons: false, boarding: false, flying: false, aloft: 0, rise: 0, landed: 0 });
    this.doors?.shut();
    this.flat.fill(false);
  }

  enter(x: number, z: number): boolean {
    if (this.occupied || !this.canEnter(x, z)) return false;
    this.occupied = true;
    return true;
  }

  canEnter(x: number, z: number): boolean {
    return !this.wrecked && this.fuse < 0 && Math.hypot(this.x - x, this.z - z) <= 4.2;
  }

  /** Metros desde un punto hasta donde se sube. */
  entryGap(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z);
  }

  /** A qué altura del coche queda la puerta del conductor. */
  get doorAhead(): number {
    return 0;
  }

  /** Postura al subir (`p` de 0 a 1) y, ya dentro, al conducir. */
  ridePose(p: number, steer = 0, hauled = 0, side: 1 | -1 = 1): Pose {
    return boardPose(p, steer, hauled, side);
  }

  /** Por dónde va el cuerpo en ese instante. */
  ridePlace(p: number, hauled = 0): Place {
    return boardPlace(p, hauled > 0);
  }

  /** Más allá de esto, a su centro, no toca a nadie. */
  get reach(): number {
    return this.bulk.nose + 0.55;
  }

  /** Hasta qué cota llega la carrocería en ese punto. */
  topAt(x: number, z: number): number {
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const [dx, dz] = [x - this.x, z - this.z];
    const along = dx * sin + dz * cos;
    return this.y + shapeTop(this.kind, dx * cos - dz * sin, along) + Math.tan(this.pitch) * along;
  }

  /** True si un círculo (x, z, radius) toca la carrocería en su pose actual; con `y`, solo si llega a esa cota. */
  collides(x: number, z: number, radius: number, y?: number): boolean {
    // Se pregunta por toda la flota en cada punto de cada mirada: los que quedan lejos salen antes de hacer cuentas.
    const far = radius + this.reach;
    const [dx, dz] = [x - this.x, z - this.z];
    if (dx > far || dx < -far || dz > far || dz < -far || apart(this.y)) return false;
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    for (const offset of this.bulk.spine) {
      const cx = this.x + sin * offset;
      const cz = this.z + cos * offset;
      if (Math.hypot(x - cx, z - cz) < radius + this.bulk.half) return y === undefined || y < this.topAt(x, z);
    }
    return false;
  }

  /** ¿Puede tocarlo un círculo de hasta `margin` que recorra esa línea? */
  besides(ox: number, oz: number, dx: number, dz: number, range: number, margin: number): boolean {
    const [x, z] = [this.x - ox, this.z - oz];
    const t = Math.max(0, Math.min(range, x * dx + z * dz));
    return Math.hypot(x - dx * t, z - dz * t) <= (this.reach + margin) * 1.5;
  }

  /** Una moto tirada en el suelo: se pasa por encima andando. */
  get lying(): boolean {
    return false;
  }

  /** Metros que un círculo se mete en la carrocería; negativo, los que le faltan. */
  depth(x: number, z: number, radius: number): number {
    if (apart(this.y)) return -Infinity;
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    let most = -Infinity;
    for (const offset of this.bulk.spine) {
      most = Math.max(most, radius + this.bulk.half - Math.hypot(x - this.x - sin * offset, z - this.z - cos * offset));
    }
    return most;
  }

  /** Lo mismo entre dos coches, como si este hubiera avanzado unos metros. */
  overlap(other: Vehicle, ahead = 0): number {
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    return Math.max(...this.bulk.spine.map((s) => other.depth(this.x + sin * (s + ahead), this.z + cos * (s + ahead), this.bulk.half)));
  }

  /** True si la huella del coche choca con el mundo en la pose candidata. */
  private blocked(x: number, z: number, heading: number, world: CollisionWorld): boolean {
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    for (const offset of this.bulk.spine) {
      const cx = x + sin * offset;
      const cz = z + cos * offset;
      if (world.collide(cx, cz, this.bulk.half, 0, this.aloft > LOOSE_M ? this.y : undefined)) return true;
      // Un corte del terreno (bordillo alto, muro) también para el coche.
      const before = world.groundAt(this.x + Math.sin(this.heading) * offset, this.z + Math.cos(this.heading) * offset);
      const step = world.groundAt(cx, cz) - before;
      if (this.aloft > LOOSE_M ? step > MAX_STEP && before + step > this.y + MAX_STEP : step > MAX_STEP || -step > (this.occupied && Math.abs(this.speed) > LEAP_MS ? LEAP_DROP_M : MAX_STEP)) return true;
    }
    return false;
  }

  /** De refilón contra una pared no se clava: la roza y se endereza. */
  private scrape(nx: number, nz: number, dt: number, world: CollisionWorld): boolean {
    const dx = nx - this.x;
    const dz = nz - this.z;
    const travel = Math.hypot(dx, dz);
    if (travel < 1e-5) return false;
    const way = this.speed < 0 ? -1 : 1;
    // El morro se va poniendo en la dirección en la que resbala; si así no cabe, sigue como iba.
    const pose = (mx: number, mz: number): number | null => {
      const along = Math.atan2(mx * way, mz * way) - this.heading;
      const heading = this.heading + clamp(Math.atan2(Math.sin(along), Math.cos(along)), -1.5 * dt, 1.5 * dt);
      return [heading, this.heading].find((h) => !this.blocked(this.x + mx, this.z + mz, h, world)) ?? null;
    };
    // Resbala si por ahí se sigue pasando más allá; si no, solo está arrimándose a lo que tiene delante.
    const on = Math.max(1, AHEAD_M / travel);
    const along = slide((mx, mz) => pose(mx, mz) !== null && pose(mx * on, mz * on) !== null, dx, dz, GRAZE);
    if (!along) return false;
    // Rozar no es chocar; más de lleno, el golpe se lleva lo que iba contra la pared y el resto sigue.
    const into = Math.abs(this.speed * Math.sin(along.turn));
    if (into > GLANCE_MS) {
      this.crash = into;
      this.contact(world, this.heading);
      this.speed *= GLANCE_MS / into;
    }
    // La pared está al lado contrario del que se aparta.
    this.rub = -Math.sign((along.dx - dx) * Math.cos(this.heading) - (along.dz - dz) * Math.sin(this.heading));
    this.heading = pose(along.dx, along.dz)!;
    this.x += along.dx;
    this.z += along.dz;
    this.speed *= Math.cos(along.turn) * Math.exp(-1.6 * dt);
    return true;
  }

  /** Busca en el parachoques el punto que ha topado, para abollarlo. */
  private contact(world: CollisionWorld, heading: number): void {
    const way = this.speed < 0 ? -1 : 1;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const ground = world.groundAt(this.x, this.z);
    const nose = this.bulk.nose + 0.1;
    const wide = Math.min(0.75, this.bulk.half * 0.8);
    const hits = [-1, -0.67, -0.33, 0, 0.33, 0.67, 1].map((k) => k * wide).filter((side) => {
      const x = this.x + sin * way * nose + cos * side;
      const z = this.z + cos * way * nose - sin * side;
      return world.collide(x, z, 0.12, 0) || Math.abs(world.groundAt(x, z) - ground) > MAX_STEP;
    });
    this.crashX = hits.length > 0 ? hits.reduce((n, v) => n + v, 0) / hits.length : 0;
    this.crashZ = way * (nose - 0.25);
  }

  exit(world: CollisionWorld): { x: number; z: number } | null {
    if (!this.occupied || Math.abs(this.speed) > 0.35) return null;
    const at = this.doorway(world);
    if (at) this.occupied = false;
    return at;
  }

  /**
   * Sitio libre para subir o bajar: la puerta del conductor (o la del copiloto), la otra, detrás o delante.
   * Con `handy`, mejor uno al que se llegue.
   */
  doorway(world: CollisionWorld, right = false, handy?: (at: { x: number; z: number }) => boolean): { x: number; z: number } | null {
    return from(this.y, () => {
      const level = world.groundAt(this.x, this.z);
      const free = this.waysOut(right).filter((c) => !world.collide(c.x, c.z, 0.24, 0));
      // Mejor a un sitio a su altura que por un muro abajo.
      const flat = free.filter((c) => Math.abs(world.groundAt(c.x, c.z) - level) < FOOT_DROP_M);
      return (handy && flat.find(handy)) ?? flat[0] ?? free[0] ?? null;
    });
  }

  /** Dónde se puede poner uno para subir o bajar, de mejor a peor. */
  protected waysOut(right: boolean): { x: number; z: number }[] {
    const sideX = Math.cos(this.heading) * (right ? -1.7 : 1.7);
    const sideZ = -Math.sin(this.heading) * (right ? -1.7 : 1.7);
    // Un poco por detrás de la puerta, que abierta ocupa su sitio.
    const back = this.model.bike ? 0 : 0.36;
    const [backX, backZ] = [-Math.sin(this.heading) * back, -Math.cos(this.heading) * back];
    return [
      { x: this.x + sideX + backX, z: this.z + sideZ + backZ },
      // Entre dos coches aparcados se pasa de lado.
      { x: this.x + sideX * TIGHT + backX, z: this.z + sideZ * TIGHT + backZ },
      { x: this.x - sideX + backX, z: this.z - sideZ + backZ },
      { x: this.x - sideX * TIGHT + backX, z: this.z - sideZ * TIGHT + backZ },
      { x: this.x - Math.sin(this.heading) * 2.7, z: this.z - Math.cos(this.heading) * 2.7 },
      { x: this.x + Math.sin(this.heading) * 2.7, z: this.z + Math.cos(this.heading) * 2.7 },
    ];
  }

  update<T extends { x: number; z: number; y?: number; active: boolean; alive?: boolean; down?: number; pin?: { y?: number } | undefined }>(
    dt: number,
    input: VehicleInput,
    world: CollisionWorld,
    pedestrians: readonly T[] = [],
  ): Struck<T>[] {
    return from(this.y, () => this.advance(dt, input, world, pedestrians));
  }

  /** Un tramo de lo recorrido en el fotograma. Si topa, se queda parado y apunta el golpe. */
  private move(turn: number, dt: number, world: CollisionWorld): void {
    const middle = this.heading + (turn * dt) / 2;
    const heading = this.heading + turn * dt;
    const travel = this.speed * dt;
    const half = this.bulk.base / 2;
    const nx = this.x - Math.sin(this.heading) * half + Math.sin(middle) * travel + Math.sin(heading) * half;
    const nz = this.z - Math.cos(this.heading) * half + Math.cos(middle) * travel + Math.cos(heading) * half;
    if (!this.blocked(nx, nz, heading, world)) {
      this.heading = heading;
      this.x = nx;
      this.z = nz;
    } else if (!this.scrape(nx, nz, dt, world)) {
      this.crash = Math.abs(this.speed);
      this.contact(world, heading);
      this.speed = 0;
    }
  }

  private advance<T extends { x: number; z: number; y?: number; active: boolean; alive?: boolean; down?: number; pin?: { y?: number } | undefined }>(dt: number, input: VehicleInput, world: CollisionWorld, pedestrians: readonly T[]): Struck<T>[] {
    const stepDt = Math.min(Math.max(dt, 0), 0.05);
    // Unos restos calcinados ni arrancan ni ruedan.
    if (this.wrecked) {
      input = { throttle: 0, steer: 0, brake: true };
      this.speed = 0;
    }
    const before = this.speed;
    // Por el aire sigue como iba: ni motor, ni frenos, ni volante.
    const loose = this.aloft > LOOSE_M;
    this.crash = this.rub = 0;
    const steps = world.stepsAt?.(this.x, this.z) ?? false;
    const flats = this.flat.filter(Boolean).length;
    // El motor tocado rinde menos; las ruedas pinchadas arrastran; en curva cerrada levanta el pie.
    const fit = (this.health > 50 ? 1 : 0.5 + this.health / 100) * (1 - flats * 0.13);
    const power = fit * (1 - 0.32 * Math.abs(input.steer));
    const engine = ENGINE[this.tuning?.engine ?? 0]!;
    const limit = TOP_MS * engine.top * this.model.top;
    const top = steps ? 3.2 : input.throttle < 0 ? Math.min(input.top ?? REVERSE_MS, REVERSE_MS) : Math.min(input.top ?? limit + (Math.min(limit, BEND_MS * this.model.top) - limit) * Math.abs(input.steer), limit);
    const maxSpeed = steps ? top : top * power;
    // Cuesta: positiva si el morro sube. Frena al subir y empuja al bajar.
    const grade = Math.tan(this.pitch);
    const climb = clamp(grade * Math.sign(input.throttle) * 1.6, -0.25, 0.6);
    const targetSpeed = input.brake ? 0 : input.throttle * maxSpeed * (1 - climb);
    // Frenar (o cambiar de sentido) agarra más que acelerar; soltar solo retiene.
    const braking = input.brake || (input.throttle !== 0 && this.speed * input.throttle < -0.05);
    const push = braking ? 9 * BRAKES[this.tuning?.brakes ?? 0]! * wetGrip() : input.throttle === 0 ? 1.8 : 4.6 * this.model.pull * engine.pull * fit * (input.top === undefined ? 1 - climb : 1) * (1 - 0.12 * road.wet) * (1 - 0.82 * Math.min(1, this.speed / limit) ** 2);
    const eased = Math.min(push, Math.abs(targetSpeed - this.speed) * 3.5 + 0.4);
    this.speed = toward(this.speed, targetSpeed, eased * stepDt);
    // En punto muerto la gravedad manda mientras rueda; parado, queda retenido.
    if (input.throttle === 0 && !input.brake && Math.abs(this.speed) > 0.4) this.speed -= grade * 9.81 * stepDt;
    // Por la escalinata va siempre retenido.
    if (steps) this.speed = toward(this.speed, clamp(this.speed, -maxSpeed, maxSpeed), 14 * stepDt);
    if (Math.abs(this.speed) < (Math.abs(grade) > 0.03 ? 0.4 : 0.05) && input.throttle === 0) this.speed = 0;

    // El agua frena con el cuadrado de lo que se corre.
    if (this.wading > 0) this.speed = toward(this.speed, 0, DRAG_WET * this.wading * this.speed ** 2 * stepDt);

    if (loose) this.speed = before;

    // El volante tarda en girar y vuelve solo; a más velocidad, menos ángulo.
    // Una rueda delantera pinchada tira hacia su lado.
    const pull = ((this.flat[0] ? 1 : 0) - (this.flat[1] ? 1 : 0)) * 0.07;
    const base = this.bulk.base;
    const wanted = -input.steer * steerLimit(this.speed, this.grip, base) + pull;
    const returning = Math.abs(wanted) < Math.abs(this.steerAngle) || wanted * this.steerAngle < 0;
    this.steerAngle = toward(this.steerAngle, wanted, (returning ? 4 : 2.5) * stepDt);

    // Modelo de bicicleta: el eje trasero sigue al coche y el morro va donde
    // apuntan las ruedas delanteras. Parado no gira.
    const turn = loose ? 0 : (this.speed * Math.tan(this.steerAngle)) / base;
    const strides = Math.max(1, Math.ceil((Math.abs(this.speed) * stepDt) / STRIDE_M));
    for (let i = 0; i < strides && this.crash === 0; i += 1) this.move(turn, stepDt / strides, world);
    this.jolt = this.crash > 0 ? Math.max(this.crash, Math.abs(before) - Math.abs(this.speed)) : 0;
    // Al chocar se queda parado en ese mismo instante: el golpe es el que traía.
    const struck = this.strike(pedestrians, this.crash > 0 ? Math.sign(before) * this.crash : this.speed, this.crash > 0);
    this.throttle = Math.abs(input.throttle);
    // Chirrían al frenar fuerte o al apurar la curva.
    const lock = braking && Math.abs(before) > 2.5 ? Math.min(1, Math.abs(before) / 7) : 0;
    const corner = clamp((Math.abs(turn * this.speed) / (GRIP * this.grip) - 0.78) / 0.3, 0, 1) * 0.7;
    // Con el freno echado y a fondo, o al salir con mucho motor, patinan las de atrás.
    const burn = input.brake && input.throttle > 0.5 && Math.abs(this.speed) < 1.5 && !steps;
    const launch = !braking && input.top === undefined && input.throttle > 0.95 && this.speed > 0.1 && this.speed < LAUNCH_MS && this.model.pull * engine.pull > 1.4 ? 0.7 * (1 - this.speed / LAUNCH_MS) : 0;
    this.wheelspin = loose || this.wrecked ? 0 : burn ? 1 : launch * 0.6;
    this.slip = loose ? 0 : Math.max(lock, corner, this.wheelspin, launch);
    from(this.y, () => this.bear(world, stepDt, true));
    this.moveParts(stepDt, stepDt > 0 ? (this.speed - before) / stepDt : 0, turn * this.speed, steps);
    return struck;
  }

  /**
   * A quién se lleva por delante en su sitio y a la velocidad que lleva. Si acaba de topar con algo (`bumped`), también a quien
   * está sentado en ello: el banco para el coche, pero no el golpe.
   */
  strike<T extends { x: number; z: number; y?: number; active: boolean; alive?: boolean; down?: number; pin?: { y?: number } | undefined }>(pedestrians: readonly T[], speed = this.speed, bumped = false): Struck<T>[] {
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    const { nose, half } = this.bulk;
    const struck: Struck<T>[] = [];
    // Parado del todo no empuja: es quien va a pie el que lo rodea.
    if (Math.abs(speed) < 0.05 && !bumped) return struck;
    for (const who of pedestrians) {
      // A los que ya están en el suelo no se les vuelve a dar.
      if (!who.active || who.alive === false || (who.down ?? 0) > 0 || (who.y !== undefined && (Math.abs(who.y - this.y) > STOREY_M || (this.aloft > 0.5 && this.y - who.y > 1.5)))) continue;
      const dx = who.x - this.x;
      const dz = who.z - this.z;
      const side = cos * dx - sin * dz;
      const along = sin * dx + cos * dz;
      // Los que están dentro de un local tienen su propia cota: a esos los guarda la fachada.
      const perched = bumped && who.pin !== undefined && who.pin.y === undefined;
      if (Math.abs(side) > half + (perched ? 0.4 : 0.22) || Math.abs(along) > nose + (perched ? 0.8 : 0.22)) continue;
      // Atropella con el morro (o la trasera, marcha atrás); el costado solo empuja hacia fuera.
      const flank = along * Math.sign(speed) < nose - 0.75;
      const impact = flank ? Math.min(NUDGE, Math.abs(speed)) : Math.abs(speed);
      // El golpe sale hacia delante y algo hacia el lado por el que lo pilla.
      const push = side >= 0 ? 1 : -1;
      const forward = flank ? 0 : clamp(speed * 0.85, -THROW_MS, THROW_MS);
      const aside = push * (0.5 + Math.min(impact, THROW_MS) * 0.16);
      struck.push({ who, impact, vx: sin * forward + cos * aside, vz: cos * forward - sin * aside });
      if (impact > NUDGE) this.speed *= 0.86;
    }
    return struck;
  }

  /** Ruedas que ruedan y giran, y carrocería que cabecea y se inclina. */
  protected moveParts(dt: number, accel: number, lateral: number, steps: boolean): void {
    this.wheels.forEach((wheel, i) => {
      wheel.rotation.x += (this.speed * dt) / this.model.wheel;
      if (i < this.wheels.length / 2) wheel.rotation.y = this.steerAngle;
      else wheel.rotation.x += SPIN_RAD * this.wheelspin * dt;
    });
    this.turnCalipers();
    if (this.steering) this.steering.rotation.y = -this.steerAngle * 5;
    if (this.indicator && !this.wrecked) {
      const flash = this.hazard || this.alarm > 0;
      this.blink = flash ? (this.blink + dt) % 0.8 : 0;
      const lit = flash && this.blink < 0.42;
      this.indicator.emissive.setHex(lit ? 0xff8a1c : 0x000000);
      this.indicator.emissiveIntensity = lit ? 2.4 : 0;
      this.lite?.flash(lit ? 1 : 0);
    }
    this.flashBeacons(dt);
    this.doors?.update(dt);
    // El portazo balancea el coche.
    const slam = this.doors?.slammed;
    if (slam) {
      if (slam === 'back') this.leanPitch -= 0.012;
      else this.leanRoll += slam === 'left' ? 0.014 : -0.014;
    }
    this.slump(dt);
    const t = 1 - Math.exp(-7 * dt);
    this.leanPitch += (clamp(-accel * 0.006, -0.045, 0.045) - this.leanPitch) * t;
    this.leanRoll += (clamp(lateral * 0.009, -0.05, 0.05) - this.leanRoll) * t;
    // Muelle y amortiguador: al caer se hunde y vuelve.
    const h = Math.min(dt, 0.02);
    this.squashV += (-150 * this.squash - 13 * this.squashV) * h;
    this.squash = clamp(this.squash + this.squashV * h, -0.13, 0.06);
    // Traqueteo de los peldaños, según lo recorrido.
    const shake = steps ? Math.min(1, Math.abs(this.speed)) : 0;
    const roll = this.wheels[0]?.rotation.x ?? 0;
    // La rueda pinchada da golpes contra el suelo.
    const thump = this.flat.some(Boolean) ? Math.abs(Math.sin(roll)) * 0.012 * Math.min(1, Math.abs(this.speed)) : 0;
    this.body.rotation.set(this.leanPitch + this.sag.pitch + Math.sin(roll * 6.5) * 0.008 * shake, 0, this.leanRoll + this.sag.roll);
    this.body.position.y = Math.abs(Math.sin(roll * 3.25)) * 0.018 * shake + thump - this.sag.drop + this.squash;
  }

  /** Las pinzas de delante giran con la dirección, pero no ruedan: su eje es el del cubo. */
  private turnCalipers(): void {
    for (const [i, caliper] of this.calipers.entries()) {
      const wheel = this.wheels[i];
      if (i > 1 || !wheel) continue;
      const home = (caliper.userData.home ??= caliper.position.clone()) as THREE.Vector3;
      const [dx, dz] = [home.x - wheel.position.x, home.z - wheel.position.z];
      const [sin, cos] = [Math.sin(this.steerAngle), Math.cos(this.steerAngle)];
      caliper.position.set(wheel.position.x + dx * cos + dz * sin, home.y, wheel.position.z - dx * sin + dz * cos);
      caliper.rotation.y = this.steerAngle;
    }
  }

  /** Dos destellos en un lado y dos en el otro. */
  private flashBeacons(dt: number): void {
    if (this.beaconMats.length === 0) return;
    this.flicker = this.beacons && !this.wrecked ? (this.flicker + dt) % 0.7 : -1;
    const lit = [0, 0.35].map((from) => (this.flicker >= from && this.flicker < from + 0.3 && (this.flicker - from) % 0.12 < 0.075 ? 1 : 0));
    this.beaconMats.forEach((material, i) => {
      material?.emissive.setHex(lit[i] ? 0x2459ff : 0x000000);
      if (material) material.emissiveIntensity = lit[i]! * 5;
    });
    this.lite?.beacon(lit[0]!, lit[1]!);
  }

  /** Se hunde por la esquina de cada rueda sin aire. */
  private slump(dt: number): void {
    const t = 1 - Math.exp(-5 * dt);
    const down = this.flat.map((flat) => (flat ? FLAT_M : 0)) as [number, number, number, number];
    /** En el aire las ruedas cuelgan. */
    const hang = Math.min(0.07, this.aloft);
    const [fl, fr, rl, rr] = down;
    this.sag.pitch += ((fl + fr - rl - rr) / 2 / WHEELBASE - this.sag.pitch) * t;
    this.sag.roll += ((fr + rr - fl - rl) / 2 / 1.47 - this.sag.roll) * t;
    this.sag.drop += ((fl + fr + rl + rr) / 4 - this.sag.drop) * t;
    this.wheels.forEach((wheel, i) => {
      wheel.position.y += ((wheel.userData.height as number) - down[this.wheels.length === 2 ? i * 2 : i]! - hang - wheel.position.y) * t;
    });
  }

  /** Color de la chapa ahora mismo. */
  get colour(): number {
    return this.paint?.color.getHex() ?? this.tuning?.paint ?? 0x8a8a86;
  }

  /** Maniobra guiada: el que llama ya ha comprobado que cabe. */
  glide(dt: number, at: { x: number; z: number; heading: number; steer: number }, speed: number, world: Pick<CollisionWorld, 'groundAt'>): void {
    Object.assign(this, { x: at.x, z: at.z, heading: at.heading, steerAngle: at.steer, speed, crash: 0, slip: 0 });
    this.settle(world, dt);
    this.moveParts(dt, 0, 0, false);
  }

  /** Coche sin conductor: las ruedas y la carrocería acaban de asentarse. */
  rest(dt: number): void {
    this.steerAngle = toward(this.steerAngle, 0, dt);
    this.moveParts(dt, 0, 0, false);
  }

  /** Qué rueda es una malla, o −1. */
  tyreOf(object: THREE.Object3D | null): number {
    for (let node = object; node; node = node.parent) {
      const i = this.wheels.indexOf(node);
      // En una moto, la delantera cuenta como la 0 y la trasera como la 2.
      if (i >= 0) return this.wheels.length === 2 ? i * 2 : i;
    }
    return -1;
  }

  /** Apoya el coche en el terreno; sin `dt` lo hace de golpe. */
  settle(world: Pick<CollisionWorld, 'groundAt'>, dt = 1): void {
    from(this.y, () => this.bear(world, dt));
  }

  /** Metros de agua en los que ruedan las ruedas. */
  wading = 0;
  /** Metros por segundo hacia arriba, y si va por el aire. */
  private rise = 0;
  private flying = false;
  /** Metros que le faltan a las ruedas para tocar el suelo. */
  aloft = 0;
  /** Con qué fuerza ha caído en este fotograma, en m/s; 0 si no ha caído. */
  landed = 0;
  /** Lo que se comprime la suspensión al caer, y a qué velocidad. */
  private squash = 0;
  private squashV = 0;

  /** Deja de tocar el suelo si este se va más deprisa de lo que él cae. Dice si va por el aire. */
  private soar(rest: number, dt: number): boolean {
    if (!this.flying && Math.abs(this.speed) < LEAP_MS) return false;
    const rise = (this.flying ? this.rise : Math.min(LEAP_RISE_MS, this.speed * Math.sin(this.pitch))) - GRAVITY * dt;
    const y = this.y + rise * dt;
    if (y <= rest + (this.flying ? 0 : 0.012)) {
      if (this.flying) {
        // Cuenta lo que baja más deprisa que el propio suelo.
        const slope = clamp((rest - this.trod.y) / Math.max(dt, 1e-3), -20, Math.abs(this.speed) * 0.25);
        this.landed = Math.max(0, slope - rise);
        this.squashV -= Math.min(2.2, this.landed * 0.28);
        this.y = rest;
      }
      this.flying = false;
      this.aloft = this.rise = 0;
      return false;
    }
    this.flying = true;
    this.rise = rise;
    this.y = y;
    this.aloft = y - rest;
    // El morro va cayendo hacia donde va el coche.
    const nose = Math.atan2(rise * Math.sign(this.speed || 1), Math.max(4, Math.abs(this.speed)));
    this.pitch += (clamp(nose, -0.5, 0.5) - this.pitch) * (1 - Math.exp(-1.6 * dt));
    this.roll *= Math.exp(-0.8 * dt);
    return true;
  }

  /** Lo último que han pisado las ruedas. */
  private trod = { x: Infinity, y: 0, z: 0 };

  private bear(world: Pick<CollisionWorld, 'groundAt'>, dt: number, free = false): void {
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    const axle = this.bulk.base / 2;
    const side = Math.min(0.85, this.bulk.half);
    const mid = world.groundAt(this.x, this.z);
    // La rueda que cuelga de un muro no tira del coche hacia abajo: se queda donde la aguantan las demás.
    const pair = (dx: number, dz: number, away: number): [number, number] => {
      const [a, b] = [world.groundAt(this.x + dx, this.z + dz), world.groundAt(this.x - dx, this.z - dz)];
      const most = MAX_STEP + away * STEEPEST;
      const [heldA, heldB] = [Math.abs(a - mid) <= most, Math.abs(b - mid) <= most];
      return [heldA ? a : heldB ? 2 * mid - b : mid, heldB ? b : heldA ? 2 * mid - a : mid];
    };
    const [front, back] = pair(sin * axle, cos * axle, axle);
    const [right, left] = pair(cos * side, -sin * side, side);
    const t = 1 - Math.exp(-16 * dt);
    const rest = (front + back + left + right) / 4;
    // La cuesta se sigue al paso y solo se amortigua el bache: si no, deprisa iría hundido al subir y por el aire al bajar.
    const went = Math.hypot(this.x - this.trod.x, this.z - this.trod.z);
    this.landed = 0;
    if (!free || went > 3) this.flying = false;
    else if (this.soar(rest, dt)) {
      this.trod = { x: this.x, y: rest, z: this.z };
      this.syncTransform();
      return;
    }
    if (!this.flying) this.aloft = 0;
    if (went < 3 && Math.abs(rest - this.trod.y) <= went * STEEPEST) this.y += rest - this.trod.y;
    this.trod = { x: this.x, y: rest, z: this.z };
    this.y += (rest - this.y) * t;
    this.pitch += (Math.atan2(front - back, this.bulk.base) - this.pitch) * t;
    this.roll += (Math.atan2(right - left, side * 2) - this.roll) * t;
    this.syncTransform();
  }

  protected syncTransform(): void {
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(-this.pitch, this.heading, this.roll);
  }
}

/**
 * Mundo de colisión a pie: el mundo más la carrocería de los coches. `solid`
 * dice cuáles estorban; por defecto, todos menos el que lleva el jugador.
 */
export function footCollisionWorld(world: CollisionWorld, cars: Vehicle | (() => readonly Vehicle[]), solid = (car: Vehicle): boolean => !car.occupied): CollisionWorld {
  const single = cars instanceof Vehicle ? [cars] : null;
  const all = single ? () => single : (cars as () => readonly Vehicle[]);
  return {
    collide: (x, z, radius, floor, y) =>
      world.collide(x, z, radius, floor, y) || (floor === 0 && all().some((car) => solid(car) && car.collides(x, z, radius, y))),
    along: (ox, oz, dx, dz, range, margin) => {
      const near = all().filter((car) => solid(car) && car.besides(ox, oz, dx, dz, range, margin));
      return {
        collide: near.length === 0 ? (x, z, radius, floor, y) => world.collide(x, z, radius, floor, y)
          : (x, z, radius, floor, y) => world.collide(x, z, radius, floor, y) || (floor === 0 && near.some((car) => car.collides(x, z, radius, y))),
        paneAt: (x, z, floor, y) => world.paneAt?.(x, z, floor, y) ?? false,
        groundAt: (x, z) => world.groundAt(x, z),
      };
    },
    walls: (x, z, radius, floor) => world.walls?.(x, z, radius, floor) ?? world.collide(x, z, radius, floor),
    paneAt: (x, z, floor, y) => world.paneAt?.(x, z, floor, y) ?? false,
    stairHeightAt: (x, z, y) => world.stairHeightAt(x, z, y),
    contains: (x, z) => world.contains(x, z),
    maxFloorAt: (x, z) => world.maxFloorAt(x, z),
    groundAt: (x, z) => world.groundAt(x, z),
    stepsAt: (x, z) => world.stepsAt?.(x, z) ?? false,
    nearStairs: (x, z) => world.nearStairs?.(x, z) ?? false,
    wade: (x, z, radius) => all().some((car) => car.lying && car.collides(x, z, radius)),
    treadAt: (x, z, y) => world.treadAt?.(x, z, y) ?? world.groundAt(x, z),
    ...(world.railBlocks ? { railBlocks: (x, z, y, radius) => world.railBlocks!(x, z, y, radius) } : {}),
    ...(world.restAt ? { restAt: (x, z, y) => world.restAt!(x, z, y) } : {}),
  };
}
