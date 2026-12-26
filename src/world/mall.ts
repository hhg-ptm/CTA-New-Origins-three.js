import * as THREE from 'three';
import { pointInPolygon, segmentHitsPrism, type Vec2 } from '../core/geom';
import { localBoard } from '../render/localSigns';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { box as soft, buildPlant } from './kit';
import { lookFor } from './locals';
import type { LocalRoom } from './localRooms';
import { DOORS_M, mallAxes, mallPoint, mallQuad, mallRing, mallSolids, pillarsOf, restPieces, slotsOf, TOTEM, UNIT_M, within, type Facing, type MallDef, type MallUnit, type Rect } from './mallPlan';
import type { Ground } from './slope';
import type { Solid } from './structures';

/** A esta altura se cortan los muros que quedan entre la cámara y lo de dentro. */
const CUT = 0.9;
/** Fondo de lo que se ve de un local; lo demás es almacén. */
const DEEPEST = 8.5;
/** De lejos no hace falta dibujar lo de dentro. */
const INSIDE_M = 34;
/** Desde más lejos de las rampas no se ve el aparcamiento. */
const PEEK_M = 30;
/** Lo que tarda en volver un tabique que se ha quitado, para que no parpadee al andar. */
const HOLD_MS = 280;
/** Alto del dintel de los escaparates. */
const GLASS_TOP = 2.75;
const TURN: Record<Facing, number> = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

const TUBE = new THREE.MeshBasicMaterial({ color: 0xfff3dc });

const CEILING = new THREE.MeshBasicMaterial({ color: 0xb9b3a8 });

/** Dónde está quien juega: fuera, en las tiendas o en el aparcamiento. */
type Level = 'far' | 'out' | 'floor' | 'cellar';

/** Paño que se corta: entero y a la altura de la cintura. */
interface Cut {
  full: THREE.Group;
  stub: THREE.Group;
}

interface Shop extends Cut {
  unit: MallUnit;
  prism: Vec2[];
  at: Vec2;
  reach: number;
  until: number;
}

export class Mall {
  readonly root = new THREE.Group();
  readonly id: number;
  readonly solids: Solid[];
  /** Locales con género y gente tras la luna, y los corros de la galería. */
  readonly rooms: LocalRoom[] = [];
  private readonly ring: Vec2[];
  private readonly middle: Vec2;
  private readonly size: number;
  private readonly roof = new THREE.Group();
  /** Pórtico de la entrada: también se quita en cuanto algo de lo de dentro se abre. */
  private readonly gate = this.cut(this.root);
  private readonly sides: (Cut & { out: Vec2 })[] = [];
  /** Todo lo de la planta de tiendas, y lo del aparcamiento. */
  private readonly upper = new THREE.Group();
  private readonly cellar = new THREE.Group();
  /** Tapa de lo macizo del sótano: solo hace falta estando en él. */
  private readonly lid = new THREE.Group();
  private readonly cellarWalls: (Cut & { out: Vec2 })[] = [];
  private readonly goods = new THREE.Group();
  private readonly shops: Shop[] = [];
  private level: Level = 'far';
  private peeks = false;
  /** De quien juega a la cámara, en los ejes del centro. */
  private readonly view = { u: 0, v: 0, blocked: false };

  constructor(private readonly mats: Materials, readonly def: MallDef, private readonly ground: Ground) {
    this.id = def.id;
    this.ring = mallRing(def);
    const xs = this.ring.map((p) => p.x);
    const zs = this.ring.map((p) => p.z);
    this.middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
    this.size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2;
    this.root.name = `mall-${def.id}`;
    this.root.position.set(def.x, 0, def.z);
    this.root.rotation.y = def.angle;
    this.root.add(this.roof, this.upper, this.cellar);
    this.upper.add(this.goods);
    this.cellar.add(this.lid);
    this.solids = mallSolids(def);
    this.shell();
    this.cover();
    this.porch();
    this.totem();
  }

  /** Lo de dentro, en un segundo paso, y fundirlo todo. */
  finish(): void {
    this.pave();
    for (const unit of this.def.units) this.shop(unit);
    this.rests();
    this.travelator();
    this.garage();
    for (const g of [this.roof, this.gate.full, this.gate.stub, this.goods, this.lid, ...this.sides.flatMap((s) => [s.full, s.stub]), ...this.cellarWalls.flatMap((s) => [s.full, s.stub]), ...this.shops.flatMap((s) => [s.full, s.stub])]) this.fuse(g);
    this.fuse(this.upper, new Set<THREE.Object3D>([this.goods, ...this.shops.flatMap((s) => [s.full, s.stub])]));
    this.fuse(this.cellar, new Set<THREE.Object3D>([this.lid, ...this.cellarWalls.flatMap((s) => [s.full, s.stub])]));
    this.setHidden(false);
  }

  bounds(): THREE.Sphere {
    return new THREE.Sphere(new THREE.Vector3(this.middle.x, this.def.floor, this.middle.z), this.size + 12);
  }

  private fuse(g: THREE.Group, keep: ReadonlySet<THREE.Object3D> = new Set()): void {
    bakeMetricUv(g);
    mergeStatic(g, this.mats.paintwork, keep);
    g.traverse((o) => { if (o instanceof THREE.Mesh && (o.material === this.mats.pane || o.material === TUBE)) o.castShadow = false; });
  }

  // ---------------------------------------------------------------- piezas

  private box(parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = h > 0.03;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** Un recuadro entre dos cotas. */
  private slab(parent: THREE.Object3D, mat: THREE.Material, [u0, v0, u1, v1]: Rect, y0: number, y1: number): THREE.Mesh {
    return this.box(parent, mat, u1 - u0, y1 - y0, v1 - v0, (u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
  }

  /** Barra entre dos puntos. */
  private bar(parent: THREE.Object3D, mat: THREE.Material, a: readonly [number, number, number], b: readonly [number, number, number], wide: number, high = wide): void {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const g = new THREE.BoxGeometry(wide, high, p.distanceTo(q));
    const up = Math.abs(q.y - p.y) > p.distanceTo(q) * 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    g.applyMatrix4(new THREE.Matrix4().lookAt(q, p, up).setPosition(p.add(q).multiplyScalar(0.5)));
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }

  private cut(parent: THREE.Object3D): Cut {
    const c = { full: new THREE.Group(), stub: new THREE.Group() };
    parent.add(c.full, c.stub);
    return c;
  }

  // --------------------------------------------------------------- fachadas

  /** Muros de fuera, uno por lado del contorno, agrupados por donde miran. */
  private shell(): void {
    const { def, mats } = this;
    const brick = mats.solid(0xd2bd98, 0.9);
    const pale = mats.plasterTinted(0xe4e0d4);
    const at = (out: Vec2): Cut => {
      let side = this.sides.find((s) => s.out.x === out.x && s.out.z === out.z);
      if (!side) this.sides.push(side = { ...this.cut(this.root), out });
      return side;
    };
    def.ring.forEach((a, i) => {
      const b = def.ring[(i + 1) % def.ring.length]!;
      const [du, dv] = [b.x - a.x, b.z - a.z];
      const long = Math.hypot(du, dv);
      // El contorno va con el fondo a la derecha: la calle queda a la izquierda.
      const [nu, nv] = [dv / long, -du / long];
      const out = Math.abs(nu) > Math.abs(nv) ? { x: Math.sign(nu), z: 0 } : { x: 0, z: Math.sign(nv) };
      const { full, stub } = at(out);
      const wall = new THREE.Group();
      const low = new THREE.Group();
      for (const [g, to] of [[wall, full], [low, stub]] as const) {
        // En sus ejes, +X corre de `b` a `a` y +Z mira a la calle.
        g.position.set(b.x, 0, b.z);
        g.rotation.y = Math.atan2(nu, nv);
        to.add(g);
      }
      const north = out.z === -1 && a.z < 0.1;
      const south = out.z === 1;
      const feet = [0, 0.25, 0.5, 0.75, 1].map((k) => { const p = mallPoint(def, a.x + du * k + nu * 0.4, a.z + dv * k + nv * 0.4); return this.ground(p.x, p.z); });
      const base = Math.min(...feet) - 0.8;
      const skin = north || out.x === 1 ? brick : pale;
      const holes = north ? [[def.ramp.box[0], def.ramp.box[2]], [def.porch.u0, def.porch.u1]].map(([p, q]) => [long - q!, long - p!] as const).sort((p, q) => p[0] - q[0]) : [];
      let from = 0;
      for (const [h0, h1] of [...holes, [long, long] as const]) {
        if (h0 - from > 0.02) {
          this.box(wall, skin, h0 - from, def.top - base, 0.36, (from + h0) / 2, (def.top + base) / 2, -0.18);
          this.box(low, skin, h0 - from, def.floor + CUT - base, 0.36, (from + h0) / 2, (def.floor + CUT + base) / 2, -0.18);
        }
        from = h1;
      }
      // Encima de la entrada de coches sigue el muro; en la principal, el pórtico.
      if (north) this.box(wall, skin, holes[1]![1] - holes[1]![0], def.top - def.floor + 0.2, 0.36, (holes[1]![0] + holes[1]![1]) / 2, (def.top + def.floor - 0.2) / 2, -0.18);
      this.box(wall, mats.solid(0xf1efe8, 0.6), long + 0.3, 0.28, 0.5, long / 2, def.top + 0.1, -0.16);
      if (long < 9) return;
      if (north) this.northFace(wall, long);
      else if (out.x === 1) this.eastFace(wall, long);
      else if (south) this.southFace(wall, long, base, a.x > 150);
      else this.columns(wall, long, base, 0x7fb0ae, 9);
    });
  }

  /** Pilares de acero verde agua, con el capitel abierto en abanico. */
  private columns(g: THREE.Group, long: number, foot: number, color: number, every: number, skip: (x: number) => boolean = () => false): void {
    const steel = this.mats.solid(color, 0.45, 0.35);
    const { top } = this.def;
    const n = Math.max(1, Math.round(long / every));
    for (let i = 0; i <= n; i += 1) {
      const x = 0.3 + ((long - 0.6) * i) / n;
      if (skip(x)) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, top - 1.2 - foot, 10), steel);
      pole.position.set(x, (top - 1.2 + foot) / 2, 0.42);
      pole.castShadow = pole.receiveShadow = true;
      g.add(pole);
      for (const k of [-0.9, -0.45, 0, 0.45, 0.9]) this.bar(g, steel, [x, top - 1.35, 0.42], [x + k, top - 0.25, 0.3 + (k === 0 ? 0.35 : 0)], 0.07);
    }
  }

  /** La de la calle Londres: ladrillo claro con bandas rojizas, celosía blanca de lado a lado y rejillas del aparcamiento abajo. */
  private northFace(g: THREE.Group, long: number): void {
    const { def, mats } = this;
    const { top, floor, porch, ramp } = def;
    const red = mats.solid(0xa8644a, 0.9);
    const white = mats.solid(0xf4f4ef, 0.5, 0.2);
    const u = (x: number): number => long - x;
    const gap = (x: number, pad = 0): boolean => u(x) > porch.u0 - pad && u(x) < porch.u1 + pad;
    const strip = (y: number, h: number, mat: THREE.Material, deep = 0.05): void => {
      this.box(g, mat, long - porch.u1, h, deep, (long - porch.u1) / 2, y, deep / 2);
      this.box(g, mat, porch.u0, h, deep, long - porch.u0 / 2, y, deep / 2);
    };
    for (const y of [floor + 0.5, floor + 1.7, floor + 2.9]) strip(y, 0.34, red);
    // Celosía: dos cordones y la diagonal.
    const [y0, y1] = [top - 1.75, top - 0.65];
    for (const y of [y0, y1]) strip(y, 0.12, white, 0.62);
    for (let x = 0; x < long - 1; x += 1.6) {
      if (gap(x + 0.8, 1)) continue;
      this.bar(g, white, [x, y0, 0.55], [x + 0.8, y1, 0.55], 0.07);
      this.bar(g, white, [x + 0.8, y1, 0.55], [x + 1.6, y0, 0.55], 0.07);
    }
    this.columns(g, long, 3.6, 0x4f9a98, 7.8, (x) => gap(x, 1.2) || (u(x) > ramp.box[0] - 0.4 && u(x) < ramp.box[2] + 0.4));
    // Rejillas del aparcamiento, donde la calle queda por debajo de las tiendas.
    const dark = mats.solid(0x3c4246, 0.6, 0.4);
    const blade = mats.solid(0x8f979a, 0.5, 0.4);
    for (let s = 24; s < 128; s += 7.8) {
      const w = 6;
      const x = u(s + w / 2);
      this.box(g, dark, w, 0.95, 0.06, x, floor - 0.62, 0.02);
      for (let k = 0; k < 6; k += 1) this.box(g, blade, w, 0.05, 0.1, x, floor - 1.02 + k * 0.16, 0.06).rotation.x = 0.5;
    }
    // Salidas de emergencia y carteles.
    for (const s of [150, 186, 222]) {
      this.box(g, mats.solid(0x8f9698, 0.5, 0.3), 2.5, 2.7, 0.14, u(s), this.street(s) + 1.3, 0.05);
      for (const k of [-0.5, 0.5]) this.box(g, mats.solid(0xb9bec0, 0.45, 0.3), 0.94, 2.3, 0.06, u(s) + k, this.street(s) + 1.2, 0.14);
    }
    const names = ['Rebajas de Enero', 'Vuelta al Cole', 'Semana del Pijama', 'Ven y Verás'];
    for (const [i, s] of [140, 165, 60, 95].entries()) {
      this.box(g, mats.solid(0xdfe3e2, 0.4, 0.3), 4.3, 1.75, 0.1, u(s), floor + 3.7, 0.08);
      const sign = localBoard(names[i]!, { board: [0xb8323a, 0x2f6a8a, 0x5a4a8a, 0x3f7a4a][i]!, ink: '#fff6e0', font: i % 2 ? 'hand' : 'heavy' }, 4.1, 1.55);
      if (sign) {
        sign.position.set(u(s), floor + 3.7, 0.15);
        g.add(sign);
      }
    }
    // Boca del aparcamiento: hueco bajo, tablero azul y gálibo.
    const [r0, r1] = [ramp.box[0], ramp.box[2]];
    const c = u((r0 + r1) / 2);
    this.box(g, mats.solid(0x25364f, 0.5), r1 - r0 + 0.6, 1.05, 0.3, c, floor + 0.55, 0.15);
    const sign = localBoard('P  APARCAMIENTO  ·  BIENVENIDOS', { board: 0x25364f, ink: '#ffffff', font: 'narrow' }, 7.6, 0.95);
    if (sign) {
      sign.position.set(c, floor + 0.55, 0.32);
      g.add(sign);
    }
    for (let k = 0; k < 9; k += 1) this.box(g, mats.solid(k % 2 ? 0xf2f0e8 : 0xc4372c, 0.6), (r1 - r0) / 9, 0.14, 0.14, c - (r1 - r0) / 2 + ((k + 0.5) * (r1 - r0)) / 9, floor - 0.24, 0.3);
  }

  private street(u: number): number {
    const p = mallPoint(this.def, u, -0.6);
    return this.ground(p.x, p.z);
  }

  /** La del vial de servicio: dos cintas de ventanas oscuras. */
  private eastFace(g: THREE.Group, long: number): void {
    const { def, mats } = this;
    const glass = mats.solid(0x2c3a42, 0.12, 0.4);
    const frame = mats.solid(0xb9bec0, 0.4, 0.5);
    for (const y of [def.floor + 1.7, def.floor + 4.2]) {
      this.box(g, glass, long - 2, 1.15, 0.06, long / 2, y, 0.02);
      for (const k of [-0.6, 0.6]) this.box(g, frame, long - 2, 0.07, 0.1, long / 2, y + k, 0.04);
      for (let x = 1; x <= long - 1; x += 1.5) this.box(g, frame, 0.06, 1.2, 0.1, x, y, 0.04);
    }
    this.columns(g, long, def.floor - 1.5, 0x4f9a98, 7.8);
  }

  /** La de la avenida: paños claros, rejas del aparcamiento, escaleras de salida y el nombre a lo grande. */
  private southFace(g: THREE.Group, long: number, base: number, named: boolean): void {
    const { def, mats } = this;
    this.columns(g, long, base + 0.6, 0x7fb0ae, 9);
    if (long < 30) return;
    const dark = mats.solid(0x454c50, 0.6, 0.4);
    const blade = mats.solid(0xa8aeb0, 0.5, 0.4);
    for (let x = 3; x < long - 7; x += 9) {
      this.box(g, dark, 6.2, 1.5, 0.06, x + 3.1, def.floor - 1.6, 0.02);
      for (let k = 0; k < 13; k += 1) this.box(g, blade, 0.05, 1.5, 0.1, x + 0.3 + k * 0.47, def.floor - 1.6, 0.06);
    }
    const [red, grey] = [mats.solid(0xb0392e, 0.6), mats.solid(0x9ea4a6, 0.6, 0.2)];
    for (let x = 16; x < long - 6; x += 32) {
      // Torreta de la escalera de emergencia.
      this.box(g, grey, 4.4, def.floor + 3 - base, 2.2, x, (def.floor + 3 + base) / 2, 1.1);
      this.box(g, red, 4.6, 0.5, 2.4, x, def.floor + 3.1, 1.15);
      this.box(g, red, 1, 2.1, 0.08, x - 0.9, base + 2, 2.22);
    }
    if (!named) return;
    const w = 24;
    const face = localBoard('Ruta de la Plata', { board: null, ink: '#25364f', font: 'narrow' }, w, w / 8);
    if (face) {
      // Por delante de los pilares, sobre dos perfiles.
      face.position.set(long * 0.6, def.top - 2.1, 0.74);
      g.add(face);
      for (const y of [-0.8, 0.8]) this.box(g, mats.solid(0x7fb0ae, 0.45, 0.35), w - 1, 0.08, 0.08, long * 0.6, def.top - 2.1 + y, 0.64);
    }
  }

  /** Tótem de la avenida, en el entrante del fondo. */
  private totem(): void {
    const { def, mats } = this;
    const { u, v, half } = TOTEM;
    const p = mallPoint(def, u, v);
    const y = this.ground(p.x, p.z);
    const g = new THREE.Group();
    g.position.set(u, y, v);
    this.root.add(g);
    this.box(g, mats.solid(0xf4f4ef, 0.4), half * 2, 9.4, 0.7, 0, 4.4, 0);
    this.box(g, mats.solid(0x25364f, 0.5), half * 2 + 0.06, 2.4, 0.76, 0, 8.1, 0);
    this.box(g, mats.solid(0x4f9a98, 0.45, 0.35), 0.3, 9.8, 0.8, -half - 0.1, 4.5, 0);
    for (const s of [1, -1]) for (const [text, ink, w, h, at] of [['Ruta de la Plata', '#ffffff', half * 2 - 0.3, 0.75, 8.4], ['P', '#ffffff', 1, 0.8, 7.5], ['centro comercial', '#25364f', half * 2 - 0.5, 0.6, 6.2]] as const) {
      const sign = localBoard(text, { board: null, ink, font: 'narrow' }, w, h);
      if (!sign) continue;
      sign.position.set(0, at, s * 0.41);
      sign.rotation.y = s > 0 ? 0 : Math.PI;
      g.add(sign);
    }
  }

  // --------------------------------------------------------------- cubierta

  /** Blanca en la ampliación y parda en la parte vieja, con las bóvedas acristaladas y la maquinaria. */
  private cover(): void {
    const { def, mats, roof } = this;
    const y = def.top - 0.7;
    // Las tapas siguen el contorno: el triángulo sale de la forma.
    const tier = (from: number, to: number, mat: THREE.Material): void => {
      const pts = def.ring.map((p) => new THREE.Vector2(THREE.MathUtils.clamp(p.x, from, to), p.z)).filter((p, i, all) => !p.equals(all[(i + 1) % all.length]!));
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.35, bevelEnabled: false }).rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.y = y;
      mesh.castShadow = mesh.receiveShadow = true;
      roof.add(mesh);
    };
    // El patio de carga queda fuera de los dos.
    tier(-20, def.seam, mats.solid(0xe9e8e2, 0.85));
    tier(def.seam, 260, mats.solid(0xa58d78, 0.92));
    // Techo de las tiendas, que solo se ve a ras de suelo: paño claro con sus líneas de luz.
    for (const [u0, v0, u1, v1] of def.floors) this.slab(roof, CEILING, [Math.max(u0, 0), v0 + (v0 === 0 ? def.porch.deep : 0), u1, v1], def.floor + 4.62, def.floor + 4.7);
    for (const [u0, v, u1] of [[47, 25, 193], [47, 29, 193], [47, 54, 193], [47, 58, 193], [47, 34, 58], [47, 46, 58], [161, 40.4, 206]] as const) this.slab(roof, TUBE, [u0, v - 0.09, u1, v + 0.09], def.floor + 4.58, def.floor + 4.63);
    for (const { u0, u1, v, half, rose } of def.vaults) this.vault(u0, u1, v, half, y, rose === true);
    this.seamVault(y);
    const steel = mats.surface('metal');
    const white = mats.solid(0xf2f2ee, 0.5, 0.2);
    // Rejilla de lucernarios de la plaza nueva, y sueltos por la ampliación.
    const sky = mats.solid(0x9dbcc6, 0.12, 0.3);
    const light = (u: number, v: number, w: number): void => {
      this.box(roof, white, w + 0.24, 0.32, w + 0.24, u, y + 0.16, v);
      this.box(roof, sky, w, 0.06, w, u, y + 0.35, v);
    };
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 11; k += 1) light(47.6 + i * 2.7, 27 + k * 2.8, 1.7);
    for (const v of [27, 56]) for (let u = 64; u < 102; u += 5.6) light(u, v, 1.7);
    for (const [u, v] of [[25, 12], [60, 10], [78, 12], [96, 9], [30, 80], [62, 86], [84, 78], [96, 90]] as const) light(u, v, 1.3);
    // Climatizadoras y conductos.
    for (const [u, v, w, d, h] of [[26, 30, 5, 4, 2.2], [32, 70, 7, 3, 2], [58, 84, 6, 4, 2.4], [72, 44, 7, 5, 2.4], [88, 70, 8, 3, 2.2], [92, 46, 5, 4, 2], [198, 26, 6, 4, 2.2], [201, 62, 6, 5, 2.4], [222, 50, 6, 5, 2.2], [150, 40, 7, 4, 2], [222, 10, 4, 3, 1.8]] as const) {
      this.box(roof, steel, w, h, d, u, y + h / 2, v);
      this.box(roof, mats.solid(0x5a6266, 0.5, 0.3), w * 0.7, 0.1, d * 0.6, u, y + h + 0.05, v);
    }
    for (const [u0, v0, u1, v1] of [[20, 20, 52, 20], [52, 20, 52, 24], [70, 24, 70, 44], [70, 44, 92, 44], [34, 68, 88, 68], [118, 34, 156, 34], [136, 34, 136, 62], [194, 26, 194, 62], [205, 26, 205, 40]] as const) this.slab(roof, steel, [Math.min(u0, u1) - 0.4, Math.min(v0, v1) - 0.4, Math.max(u0, u1) + 0.4, Math.max(v0, v1) + 0.4], y + 0.25, y + 0.95);
    // Placas solares en la parte vieja.
    const cell = mats.solid(0x1f2f4a, 0.2, 0.5);
    for (const [u0, v0, u1, v1] of [[130, 64, 158, 74], [130, 78, 154, 92], [160, 64, 184, 74], [212, 34, 232, 44], [210, 56, 232, 68]] as const) for (let v = v0; v < v1; v += 2) for (let u = u0; u < u1; u += 3.2) this.box(roof, cell, 3, 0.06, 1.6, u + 1.6, y + 0.5, v + 0.8).rotation.x = 0.28;
  }

  /** Bóveda de cañón blanca con franjas de cristal. */
  private vault(u0: number, u1: number, v: number, half: number, y: number, rose: boolean): void {
    const { mats, roof } = this;
    const long = u1 - u0;
    const rise = half * 0.72;
    const white = mats.solid(0xeef2f0, 0.5, 0.1);
    const glass = mats.solid(0xa9c9c8, 0.15, 0.3);
    const segments = 12;
    const point = (k: number, out = 0): readonly [number, number] => {
      const a = Math.PI * (1 - k / segments);
      return [v + Math.cos(a) * (half + out), y + Math.sin(a) * (rise + out)];
    };
    for (let k = 0; k < segments; k += 1) {
      const [[z0, h0], [z1, h1]] = [point(k), point(k + 1)];
      // El cristal va en las costillas de arriba.
      const mat = k > 3 && k < 8 ? glass : white;
      const g = new THREE.BoxGeometry(long, 0.1, Math.hypot(z1 - z0, h1 - h0) + 0.04);
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set((u0 + u1) / 2, (h0 + h1) / 2, (z0 + z1) / 2);
      mesh.rotation.x = -Math.atan2(h1 - h0, z1 - z0);
      mesh.castShadow = mesh.receiveShadow = true;
      roof.add(mesh);
    }
    const n = Math.round(long / 4);
    for (let i = 0; i <= n; i += 1) for (let k = 0; k < segments; k += 1) {
      const u = u0 + (long * i) / n;
      const [[z0, h0], [z1, h1]] = [point(k, 0.1), point(k + 1, 0.1)];
      this.bar(roof, white, [u, h0, z0], [u, h1, z1], 0.14, 0.12);
    }
    // Testeros; el de la plaza, con su rosetón.
    for (const u of [u0, u1]) {
      const shape = new THREE.Shape(Array.from({ length: segments + 1 }, (_, k) => { const [z, h] = point(k); return new THREE.Vector2(z, h); }));
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }).rotateY(-Math.PI / 2);
      const mesh = new THREE.Mesh(g, white);
      mesh.position.x = u + 0.08;
      mesh.castShadow = mesh.receiveShadow = true;
      roof.add(mesh);
      if (!rose || u !== u1) continue;
      const pane = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.3, 24).rotateZ(Math.PI / 2), glass);
      pane.position.set(u + 0.05, y + 1.5, v);
      roof.add(pane);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.1, 6, 28).rotateY(Math.PI / 2), white);
      rim.position.set(u + 0.22, y + 1.5, v);
      roof.add(rim);
      for (let k = 0; k < 4; k += 1) this.bar(roof, white, [u + 0.24, y + 1.5 - Math.sin((k * Math.PI) / 4) * 1.25, v - Math.cos((k * Math.PI) / 4) * 1.25], [u + 0.24, y + 1.5 + Math.sin((k * Math.PI) / 4) * 1.25 + 0.001, v + Math.cos((k * Math.PI) / 4) * 1.25], 0.07);
    }
  }

  /** Lucernario corrido que cose la parte vieja con la nueva. */
  private seamVault(y: number): void {
    const { mats, roof, def } = this;
    const glass = mats.solid(0x9fc4c2, 0.15, 0.3);
    const [u, half] = [def.seam + 2.9, 2.6];
    for (const s of [-1, 1]) this.box(roof, glass, half + 0.1, 0.1, 92, u + (s * half) / 2, y + 0.75, 51).rotation.z = -s * 0.42;
    for (let v = 5; v <= 97; v += 4) for (const s of [-1, 1]) this.bar(roof, mats.solid(0xeef2f0, 0.5), [u, y + 1.36, v], [u + s * half, y + 0.2, v], 0.12);
    for (const v of [5, 97]) this.box(roof, mats.solid(0xeef2f0, 0.5), half * 1.6, 0.7, 0.1, u, y + 0.35, v);
  }

  // ---------------------------------------------------------------- entrada

  /** Pórticos blancos escalonados, techo y costados de listón con líneas de luz, y las puertas de cristal. */
  private porch(): void {
    const { def, mats } = this;
    const { u0, u1, deep } = def.porch;
    const mid = (u0 + u1) / 2;
    const wide = u1 - u0;
    const side = this.gate;
    const g = side.full;
    const white = mats.solid(0xf7f7f3, 0.45);
    const wood = mats.timber(0xa9764a);
    const y = def.floor;
    // De la calle hacia dentro, cada pórtico es algo más bajo.
    for (const [i, v] of [-3, -0.6, 1.9, 4.6].entries()) {
      const [half, high] = [wide / 2 + 0.9 - i * 0.4, 6.9 - i * 0.55];
      for (const s of [-1, 1]) this.box(g, white, 0.55, high + 0.6, 0.6, mid + s * half, y + high / 2 - 0.3, v);
      this.box(g, white, half * 2 + 0.55, 0.75, 0.6, mid, y + high, v);
      this.box(side.stub, white, 0.55, CUT, 0.6, mid - half, y + CUT / 2, v);
      this.box(side.stub, white, 0.55, CUT, 0.6, mid + half, y + CUT / 2, v);
      this.box(g, TUBE, half * 2 - 0.7, 0.05, 0.08, mid, y + high - 0.4, v - 0.1);
    }
    for (let u = u0 + 0.2; u < u1; u += 0.34) this.box(g, wood, 0.14, 0.2, deep, u, y + 4.75, deep / 2);
    // Listones solo a un lado: al otro da el escaparate del local de la esquina, con su puerta.
    for (let v = 0.3; v < deep; v += 0.34) this.box(g, wood, 0.16, 4.7, 0.14, mid - (wide / 2 - 0.08), y + 2.35, v);
    for (let v = 0.3; v < deep; v += 0.34) this.box(g, wood, 0.16, 1.4, 0.14, mid + wide / 2 - 0.08, y + 4, v);
    for (const v of [3, 6.5, 10, 13]) this.box(g, TUBE, wide - 0.6, 0.04, 0.1, mid, y + 4.62, v);
    for (const v of [2, 5, 8, 11]) this.box(g, TUBE, 0.04, 4.4, 0.06, mid - (wide / 2 - 0.2), y + 2.3, v);
    const face = localBoard('ruta de la plata', { board: null, ink: '#2b3338', font: 'narrow' }, 11, 1.4);
    if (face) {
      // Mira a la calle.
      face.position.set(mid, y + 7.95, -3.05);
      face.rotation.y = Math.PI;
      g.add(face);
      this.box(g, white, 11.4, 0.08, 0.12, mid, y + 7.25, -2.9);
    }
    // Vidrieras a los lados y puertas correderas, que de día están abiertas.
    const frame = mats.solid(0x8f979a, 0.4, 0.5);
    const half = DOORS_M / 2;
    for (const [a, b] of [[u0, mid - half], [mid + half, u1]] as const) {
      this.box(g, mats.pane, b - a, 3.4, 0.04, (a + b) / 2, y + 1.75, deep);
      for (const u of [a + 0.05, (a + b) / 2, b - 0.05]) this.box(g, frame, 0.1, 3.5, 0.14, u, y + 1.75, deep);
      this.box(side.stub, frame, b - a, 0.12, 0.14, (a + b) / 2, y + 0.06, deep);
    }
    this.box(g, frame, wide, 0.3, 0.3, mid, y + 3.6, deep);
    this.box(g, white, wide, 1.2, 0.2, mid, y + 4.3, deep);
    // Bolardos de la acera.
    for (let u = u0 - 1; u <= u1 + 1; u += 2.1) {
      const p = this.street(u);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.9, 10), mats.solid(0x70787c, 0.4, 0.6));
      post.position.set(u, p + 0.45, -4.4);
      post.castShadow = post.receiveShadow = true;
      this.root.add(post);
    }
  }

  // ----------------------------------------------------------- planta de tiendas

  /** Solería crema con bandas oscuras en la parte vieja; clara y lisa en la ampliación. */
  private pave(): void {
    const { def, mats, upper } = this;
    const y = def.floor;
    const old = mats.solid(0xe3d9c4, 0.22);
    const fresh = mats.solid(0xdcdcd8, 0.2);
    for (const [u0, v0, u1, v1] of def.floors) {
      if (u0 < def.seam) this.slab(upper, fresh, [u0, v0, Math.min(u1, def.seam), v1], y - 0.4, y);
      if (u1 > def.seam) this.slab(upper, old, [Math.max(u0, def.seam), v0, u1, v1], y - 0.4, y);
    }
    // A los lados de la rampa de coches y sobre su final no hay tiendas: van tapados.
    const { box: ramp } = def.ramp;
    for (const r of [[0.2, 0.2, ramp[0], 37.2], [ramp[2], 0.2, 19.7, 37.2], [ramp[0], ramp[3], ramp[2], 37.2]] as const) this.slab(upper, mats.solid(0xb9b6ae, 0.9), r, y - 0.4, y + 0.5);
    const band = mats.solid(0x6f6a66, 0.3);
    const thin = (r: Rect): void => { this.slab(upper, band, r, y, y + 0.006); };
    for (const [v0, v1] of [[23, 31], [52, 60]] as const) {
      for (let u = 116; u < 192; u += 7) thin([u, v0 + 0.5, u + 0.7, v1 - 0.5]);
      for (const v of [v0 + 0.7, v1 - 0.9]) thin([113, v, 193, v + 0.2]);
    }
    for (let v = 18; v < 70; v += 7) thin([195, v, 207, v + 0.7]);
    // Junta de la ampliación y retícula de sus losas.
    thin([def.seam - 0.1, 23, def.seam + 0.1, 60]);
    const joint = mats.solid(0xc4c4be, 0.4);
    for (let u = 47; u < 106; u += 3) for (const [v0, v1] of [[23, 31], [52, 60]] as const) this.slab(upper, joint, [u, v0, u + 0.03, v1], y, y + 0.004);
    for (let v = 24; v < 60; v += 3) this.slab(upper, joint, [46, v, 59, v + 0.03], y, y + 0.004);
  }

  /** Un local: paredes, escaparate y rótulo, o un paño ciego. */
  private shop(unit: MallUnit): void {
    const { def, mats } = this;
    const { box, face, name, kind, own } = unit;
    const { full, stub } = this.cut(this.upper);
    const [u0, v0, u1, v1] = box;
    const facing = face === 's' || face === 'n';
    const [wide, deep] = facing ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0];
    const corner = face === 's' ? [u0, v1] : face === 'n' ? [u1, v0] : face === 'e' ? [u1, v1] : [u0, v0];
    for (const g of [full, stub]) {
      g.position.set(corner[0]!, def.floor, corner[1]!);
      g.rotation.y = TURN[face];
    }
    this.shops.push({ unit, full, stub, prism: mallQuad(def, box), at: mallPoint(def, (u0 + u1) / 2, (v0 + v1) / 2), reach: Math.hypot(wide, deep) / 2 + 26, until: 0 });
    const plain = mats.innerWall(0xeeebe2);
    const cap = mats.solid(0xb9b6ae, 0.9);
    const T = 0.14;
    /** Tabique, entero y cortado. */
    const wall = (w: number, d: number, x: number, z: number, mat: THREE.Material = plain): void => {
      this.box(full, mat, w, UNIT_M, d, x, UNIT_M / 2, z);
      this.box(stub, mat, w, CUT, d, x, CUT / 2, z);
      this.box(full, cap, w, 0.04, d, x, UNIT_M + 0.02, z);
    };
    /** Lo de detrás, cerrado por arriba. */
    const store = (from: number): void => {
      if (deep - from < 0.4) return;
      this.box(full, cap, wide, 0.1, deep - from, wide / 2, UNIT_M - 0.05, -(from + deep) / 2);
      this.box(stub, cap, wide, 0.06, deep - from, wide / 2, CUT - 0.03, -(from + deep) / 2);
    };
    if (own !== undefined) {
      // El comercio es un edificio propio: aquí va el muro que le queda encima y el almacén.
      this.box(full, plain, wide, UNIT_M - 3.25, T, wide / 2, (UNIT_M + 3.25) / 2, -0.2);
      if (deep - own < 0.6) return;
      wall(wide, T, wide / 2, -own - 0.35);
      for (const x of [T / 2, wide - T / 2]) wall(T, deep - own - 0.3, x, -(own + 0.3 + deep) / 2);
      wall(wide, T, wide / 2, -deep + T / 2);
      store(own + 0.35);
      return;
    }
    for (const x of [T / 2, wide - T / 2]) wall(T, deep, x, -deep / 2);
    wall(wide, T, wide / 2, -deep + T / 2);
    if (name === undefined || kind === undefined) {
      wall(wide, T, wide / 2, -T / 2);
      store(0);
      return;
    }
    const inner = Math.min(DEEPEST, deep - 0.3);
    if (deep - inner > 0.8) wall(wide, T, wide / 2, -inner - T / 2);
    store(inner + T);
    const look = lookFor(kind, name);
    const door = wide > 6.5 ? wide / 2 : 0.95;
    const metal = mats.solid(0x2c2f33, 0.45, 0.35);
    // Cajón del rótulo, de lado a lado, con su filo de luz.
    this.box(full, mats.solid(look.board, 0.55), wide - 0.3, UNIT_M - GLASS_TOP, 0.24, wide / 2, (UNIT_M + GLASS_TOP) / 2, -0.12);
    this.box(full, TUBE, wide - 0.5, 0.05, 0.08, wide / 2, GLASS_TOP - 0.02, 0.02);
    const w = Math.min(wide - 0.6, 7.2);
    const sign = localBoard(name, look, w, w / 8);
    if (sign) {
      sign.position.set(wide / 2, (UNIT_M + GLASS_TOP) / 2, 0.02);
      full.add(sign);
    }
    for (const [a, b] of [[T, door - 0.52], [door + 0.52, wide - T]] as const) {
      if (b - a < 0.05) continue;
      const c = (a + b) / 2;
      this.box(full, mats.pane, b - a, GLASS_TOP - 0.1, 0.03, c, GLASS_TOP / 2 + 0.05, -0.08);
      for (const g of [full, stub]) this.box(g, metal, b - a, 0.12, 0.12, c, 0.06, -0.08);
      const n = Math.max(1, Math.round((b - a) / 2.2));
      for (let i = 0; i <= n; i += 1) this.box(full, metal, 0.05, GLASS_TOP, 0.09, a + ((b - a) * i) / n, GLASS_TOP / 2, -0.08);
    }
    this.box(full, metal, 1.04, 0.1, 0.12, door, 2.3, -0.08);
    this.box(full, mats.pane, 1, GLASS_TOP - 2.35, 0.03, door, (GLASS_TOP + 2.35) / 2, -0.08);
    // Pilastras de granito en la parte vieja; blancas en la nueva.
    const post = u0 > def.seam ? mats.surface('granite') : mats.solid(0xf4f4f0, 0.4);
    for (const x of [0, wide]) {
      this.box(full, post, 0.5, UNIT_M + 0.1, 0.3, x, UNIT_M / 2, 0.06);
      this.box(stub, post, 0.5, CUT, 0.3, x, CUT / 2, 0.06);
    }
    const at = mallPoint(def, corner[0]!, corner[1]!);
    this.rooms.push({ local: { edge: 0, a: 0, b: wide, kind, name }, at, turn: def.angle + TURN[face], wide, deep: inner, floor: def.floor, top: def.floor + GLASS_TOP, door, sill: def.floor, leaf: 2.25, holder: this.people, bare: 'walls' });
  }

  /** De donde cuelga el género. Va suelto: así se esconde de una vez al bajar al aparcamiento. */
  private readonly people = new THREE.Group();

  private rests(): void {
    const { def, mats, goods } = this;
    this.root.add(this.people);
    // Los muebles vienen ya en coordenadas del mundo.
    this.people.rotation.y = -def.angle;
    this.people.position.copy(new THREE.Vector3(-def.x, 0, -def.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -def.angle));
    const y = def.floor;
    const wood = mats.timber(0x9a6e46);
    const pot = mats.solid(0xf0efe9, 0.5);
    def.rests.forEach((rest, i) => {
      for (const { box: b, top, what } of restPieces(rest)) {
        const g = new THREE.Group();
        const [w, d] = [b[2] - b[0], b[3] - b[1]];
        g.position.set((b[0] + b[2]) / 2, y, (b[1] + b[3]) / 2);
        goods.add(g);
        if (what === 'planter') {
          soft(g, w, top, d, 0, top / 2, 0, pot);
          soft(g, w - 0.12, 0.04, d - 0.12, 0, top, 0, mats.solid(0x5a4632, 0.95));
          for (const x of [-0.6, 0, 0.6]) {
            const plant = new THREE.Group();
            buildPlant(plant, mats);
            plant.position.set(x * (w / 2), top - 0.28, 0);
            plant.scale.setScalar(1.25);
            g.add(plant);
          }
        } else if (what === 'bench') {
          soft(g, w, 0.08, d, 0, top - 0.04, 0, wood);
          for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) soft(g, 0.1, top - 0.08, d - 0.1, x, (top - 0.08) / 2, 0, mats.solid(0x3a3f43, 0.5, 0.4));
        } else if (what === 'kiosk') {
          // Mostrador en cuadro, con su toldo y las vitrinas.
          const tint = i % 2 ? 0x3f7a86 : 0xb0642f;
          for (const s of [-1, 1]) {
            soft(g, w, top, 0.55, 0, top / 2, s * (d / 2 - 0.28), mats.solid(tint, 0.5));
            soft(g, 0.55, top, d, s * (w / 2 - 0.28), top / 2, 0, mats.solid(tint, 0.5));
            soft(g, w + 0.06, 0.05, 0.62, 0, top + 0.02, s * (d / 2 - 0.28), mats.solid(0xf2efe6, 0.3));
            soft(g, 0.62, 0.05, d + 0.06, s * (w / 2 - 0.28), top + 0.02, 0, mats.solid(0xf2efe6, 0.3));
            for (const k of [-1, 1]) soft(g, 0.07, 2.4, 0.07, s * (w / 2 - 0.1), 1.2, k * (d / 2 - 0.1), mats.solid(0x3a3f43, 0.5, 0.4));
          }
          for (let k = 0; k < 7; k += 1) soft(g, 0.24, 0.16, 0.24, -w / 2 + 0.4 + k * ((w - 0.8) / 6), top + 0.12, d / 2 - 0.3, mats.solid([0xf0a0b0, 0xf4e8c8, 0x8a4a2a, 0xa8d088, 0xf0c860][k % 5]!, 0.6));
        } else {
          // Coche de monedas para los pequeños.
          soft(g, 2, 0.18, 1.3, 0, 0.09, 0, mats.solid(0x2f6a9a, 0.5));
          soft(g, 1.5, 0.45, 0.8, 0, 0.55, 0, mats.solid(0xc4372c, 0.35, 0.1));
          soft(g, 0.7, 0.4, 0.7, -0.1, 0.95, 0, mats.solid(0xf0c040, 0.4));
          for (const x of [-0.5, 0.5]) for (const z of [-0.42, 0.42]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 14).rotateX(Math.PI / 2), mats.solid(0x25282b, 0.7));
            wheel.position.set(x, 0.36, z);
            g.add(wheel);
          }
        }
      }
      if (rest.what === 'play') return;
      const [u0, v0, u1] = rest.box;
      this.rooms.push({ local: { edge: 0, a: 0, b: u1 - u0, kind: rest.what === 'kiosk' ? 'stand' : 'bench', name: `Descanso ${i}` }, at: mallPoint(def, u0, rest.box[3]), turn: def.angle, wide: u1 - u0, deep: rest.box[3] - v0, floor: y, top: y + 2, door: 0, sill: y, leaf: 0, holder: this.people, bare: 'all' });
    });
  }

  /** Dos cintas en rampa entre petos de cristal, con el suelo de goma. */
  private travelator(): void {
    const { def, mats, upper } = this;
    const [u0, v0, u1, v1] = def.travelator;
    const [low, high] = [def.cellar, def.floor];
    const run = Math.hypot(u1 - u0, high - low);
    const tilt = Math.atan2(high - low, u1 - u0);
    const g = new THREE.Group();
    g.position.set((u0 + u1) / 2, (low + high) / 2, (v0 + v1) / 2);
    g.rotation.z = tilt;
    // Va con el aparcamiento, que se ve desde los dos pisos.
    this.cellar.add(g);
    const wide = v1 - v0;
    this.box(g, mats.solid(0xc9c6bd, 0.7), run, 0.35, wide, 0, -0.19, 0);
    const rubber = mats.solid(0x2a2c2f, 0.75);
    const steel = mats.solid(0xb4babd, 0.3, 0.7);
    for (const s of [-1, 1]) {
      this.box(g, rubber, run - 1.2, 0.03, wide / 2 - 0.75, 0, 0.005, s * wide * 0.25);
      for (let x = -run / 2 + 0.8; x < run / 2 - 0.7; x += 0.5) this.box(g, steel, 0.03, 0.012, wide / 2 - 0.8, x, 0.022, s * wide * 0.25);
      for (const z of [s * (wide / 2 - 0.12), s * 0.18]) {
        this.box(g, mats.pane, run, 0.8, 0.04, 0, 0.45, z);
        this.box(g, mats.solid(0x1f2123, 0.6), run, 0.09, 0.12, 0, 0.92, z);
        this.box(g, steel, run, 0.1, 0.12, 0, 0.05, z);
      }
    }
    // Antepecho del hueco arriba y sus cantos.
    this.box(upper, mats.pane, 0.04, 0.95, wide, u0 - 0.12, high + 0.5, (v0 + v1) / 2);
    this.box(upper, steel, 0.08, 0.06, wide, u0 - 0.12, high + 1.02, (v0 + v1) / 2);
    const skirt = mats.solid(0xe9e6de, 0.8);
    for (const v of [v0 + 0.03, v1 - 0.03]) this.box(upper, skirt, u1 - u0, 0.9, 0.06, (u0 + u1) / 2, high - 0.45, v);
  }

  // ------------------------------------------------------------ aparcamiento

  private garage(): void {
    const { def, mats, cellar, lid } = this;
    const y = def.cellar;
    const paint = mats.solid(0xe9e6de, 0.7);
    for (const r of def.garage) this.slab(cellar, mats.solid(0x83878a, 0.45), r, y - 0.3, y);
    const [t0] = def.travelator;
    this.slab(cellar, mats.solid(0x3f7a86, 0.5), [t0 - 8, 36, t0, 45], y, y + 0.006);
    for (const { u, v } of slotsOf(def)) for (const s of [-1.3, 1.3]) this.slab(cellar, paint, [u + s - 0.05, v - 2.45, u + s + 0.05, v + 2.45], y, y + 0.006);
    const bands = [0xc4372c, 0x2f6a9a, 0xe0ae24, 0x3f8a4a];
    for (const { u, v } of pillarsOf(def)) {
      this.slab(cellar, mats.surface('concrete'), [u - 0.28, v - 0.28, u + 0.28, v + 0.28], y, y + 1.35);
      this.slab(cellar, mats.solid(bands[Math.floor(u / 46) % 4]!, 0.6), [u - 0.29, v - 0.29, u + 0.29, v + 0.29], y + 0.75, y + 1.36);
    }
    // Flechas de los pasillos.
    const [g0, w0, g1] = def.garage[0]!;
    for (const [k, off] of [8.3, 24.5, 40.5].entries()) for (let u = g0 + 16; u < g1 - 10; u += 24) {
      const s = k % 2 ? -1 : 1;
      if (def.cores.some((c) => within(c, u, w0 + off, 2))) continue;
      this.slab(cellar, paint, [u - 1, w0 + off - 0.08, u + 1, w0 + off + 0.08], y, y + 0.007);
      for (const q of [-1, 1]) this.bar(cellar, paint, [u + s, y + 0.004, w0 + off], [u + s * 0.4, y + 0.004, w0 + off + q * 0.45], 0.16, 0.006);
    }
    // Rampa de los coches, con sus muros.
    const { box, street } = def.ramp;
    const [r0, q0, r1, q1] = box;
    const long = Math.hypot(q1 - q0, street - y);
    const slope = this.box(cellar, mats.solid(0x74787b, 0.85), r1 - r0, 0.3, long, (r0 + r1) / 2, (street + y) / 2 - 0.15, (q0 + q1) / 2);
    slope.rotation.x = Math.atan2(street - y, q1 - q0);
    this.box(cellar, paint, 0.12, 0.012, long - 1, (r0 + r1) / 2, (street + y) / 2 + 0.012, (q0 + q1) / 2).rotation.x = slope.rotation.x;
    // Lo macizo, a la altura de la vista; y muros que se cortan por donde mira la cámara.
    const earth = mats.solid(0x4a4d50, 0.95);
    for (const [u0, v0, u1, v1] of def.cores) this.slab(lid, earth, [u0, v0, u1, v1], y - 0.2, y + CUT);
    const wall = mats.solid(0xc9ccc8, 0.85);
    const dado = mats.solid(0x3f7a86, 0.6);
    const [a, b, c, d] = def.garage[0]!;
    for (const [out, r] of [[{ x: 0, z: -1 }, [a, b - 0.2, c, b]], [{ x: 0, z: 1 }, [a, d, c, d + 0.2]], [{ x: -1, z: 0 }, [a - 0.2, 37.4, a, d]], [{ x: 1, z: 0 }, [c, b, c + 0.2, d]]] as const) {
      const side = { ...this.cut(cellar), out };
      this.cellarWalls.push(side);
      const inner: Rect = [r[0] + (out.x < 0 ? 0.02 : 0), r[1] + (out.z < 0 ? 0.02 : 0), r[2] + (out.x < 0 ? 0.02 : 0), r[3] + (out.z < 0 ? 0.02 : 0)];
      this.slab(side.full, wall, r, y, def.floor - 0.45);
      this.slab(side.stub, wall, r, y, y + CUT);
      for (const g of [side.full, side.stub]) this.slab(g, dado, out.x > 0 || out.z > 0 ? [inner[0] - 0.02 * out.x, inner[1] - 0.02 * out.z, inner[2] - 0.02 * out.x, inner[3] - 0.02 * out.z] : inner, y, y + 0.8);
    }
  }

  // ------------------------------------------------------------------ corte

  /** ¿Está ese punto en el aparcamiento o en su rampa? */
  below(x: number, y: number, z: number): boolean {
    const p = mallAxes(this.def, x, z);
    return y < this.def.floor - 1.4 && this.def.garage.concat([this.def.ramp.box]).some((r) => within(r, p.x, p.z, 0.3));
  }

  /** Quien juega está abajo: ni la planta de tiendas ni su gente se dibujan. */
  get sunk(): boolean {
    return this.level === 'cellar';
  }

  /** ¿Se ve el aparcamiento? */
  get cellarShown(): boolean {
    return this.cellar.visible;
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    const { def, view, middle, size } = this;
    if (Math.hypot(from.x - middle.x, from.z - middle.z) > size + INSIDE_M) {
      this.level = 'far';
      return false;
    }
    const p = mallAxes(def, from.x, from.z);
    const c = mallAxes(def, camera.x, camera.z);
    // Al aparcamiento solo se asoma uno por la rampa mecánica y por la de los coches.
    this.peeks = within(def.travelator, p.x, p.z, PEEK_M) || within(def.ramp.box, p.x, p.z, PEEK_M);
    const reach = Math.hypot(c.x - p.x, c.z - p.z) || 1;
    view.u = (c.x - p.x) / reach;
    view.v = (c.z - p.z) / reach;
    this.level = this.below(from.x, from.y, from.z) ? 'cellar' : pointInPolygon(from.x, from.z, this.ring) ? 'floor' : 'out';
    view.blocked = this.level === 'out' && (segmentHitsPrism(from, camera, this.ring, def.top + 1) || (pointInPolygon(camera.x, camera.z, this.ring) && camera.y < def.top + 3));
    if (this.level === 'floor' || view.blocked) this.part(from, camera);
    return this.level === 'floor' || this.level === 'cellar' || view.blocked;
  }

  /** Marca los locales que quedan entre la cámara y quien juega, o la galería que pisa. */
  private part(from: THREE.Vector3, camera: THREE.Vector3): void {
    const now = performance.now();
    const spots = [[0, 0], [3.5, 0], [-3.5, 0], [0, 3], [0, -3]].map(([x, z]) => new THREE.Vector3(from.x + x!, this.def.floor + 0.6, from.z + z!));
    for (const s of this.shops) {
      if (Math.hypot(s.at.x - from.x, s.at.z - from.z) > s.reach) continue;
      if (spots.some((p, i) => (i === 0 || !pointInPolygon(p.x, p.z, s.prism)) && segmentHitsPrism(p, { x: camera.x + p.x - from.x, y: camera.y, z: camera.z + p.z - from.z }, s.prism, this.def.floor + UNIT_M))) s.until = now + HOLD_MS;
    }
  }

  /** Todo puesto, sin cortes: para las vistas a ras de suelo. */
  whole(): void {
    this.level = 'out';
    this.peeks = true;
    this.setHidden(false);
  }

  setHidden(hidden: boolean): void {
    const { level, view } = this;
    const now = performance.now();
    const down = level === 'cellar';
    this.roof.visible = !hidden;
    this.gate.full.visible = !hidden;
    this.gate.stub.visible = hidden && !down;
    for (const { full, stub, out } of this.sides) {
      // Desde dentro estorban solo los muros del lado de la cámara; desde la calle de atrás, todos.
      const cut = hidden && (level === 'out' || out.x * view.u + out.z * view.v > 0.25);
      full.visible = !down && !cut;
      stub.visible = !down && cut;
    }
    const seen = level !== 'far' && !down;
    this.upper.visible = seen;
    this.people.visible = seen;
    this.cellar.visible = down || (level !== 'far' && this.peeks);
    this.lid.visible = down;
    for (const s of this.shops) {
      const cut = hidden && s.until > now;
      s.full.visible = !cut;
      s.stub.visible = cut;
    }
    for (const { full, stub, out } of this.cellarWalls) {
      const cut = down && out.x * view.u + out.z * view.v > 0.25;
      full.visible = !cut;
      stub.visible = cut;
    }
  }
}

export const inMall = (def: MallDef, x: number, z: number): boolean => {
  const p = mallAxes(def, x, z);
  return within([-11, 0, 239, 103], p.x, p.z) && pointInPolygon(p.x, p.z, def.ring);
};
