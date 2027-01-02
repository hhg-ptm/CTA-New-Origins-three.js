import * as THREE from 'three';
import { bendNormals } from './bentNormals';
import { bumperZone, crashBar, extend, split, type BumperZone, type Cut } from './bumper';
import type { CarDoors } from './carDoor';
import { crumple, MAX_DENT, MAX_SIDE_DENT } from './crumple';
import type { Livery } from './livery';
import { mist } from './mist';

/** Impactos que se recuerdan en cada luna; con uno más, se viene abajo. */
const CRACKS = 3;
const HOLES = 60;
/** Fuerza de un golpe que descuelga el parachoques, y la que lo arranca de una vez; el segundo golpe se lo lleva. */
const LOOSEN = 0.42;
const TEAR = 0.72;
const FORWARD = new THREE.Vector3(0, 0, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

interface Pane {
  mesh: THREE.Mesh;
  count: number;
  hits: { value: THREE.Vector3[] };
  uCount: { value: number };
}

interface Sheet {
  mesh: THREE.Mesh;
  rest: Float32Array;
  /** Normales de fábrica y triángulos completos, con los parachoques puestos. */
  normals: Float32Array;
  index: THREE.BufferAttribute;
  /** Los mismos triángulos una vez partidos por la línea de un parachoques. */
  cut?: THREE.BufferAttribute;
  /** Rozado y arrugado de cada vértice. */
  wear: THREE.BufferAttribute;
  paint: boolean;
  /** Lo que había antes de añadir los vértices de un corte, para volver a ello al arreglarlo. */
  before?: { attributes: Record<string, THREE.BufferAttribute>; rest: Float32Array; normals: Float32Array; wear: THREE.BufferAttribute };
}

/** Un parachoques que ya no está en su sitio. */
interface Bumper {
  zone: BumperZone;
  /** Con los ejes del coche y el origen en su centro. */
  piece: THREE.Group;
  bar: THREE.Group;
  /** Sus triángulos en cada malla. */
  loose: Map<Sheet, number[]>;
  fallen: boolean;
}

interface Tint {
  material: THREE.MeshStandardMaterial;
  color: THREE.Color;
  livery: number;
  rough: number;
  metal: number;
}

/** Pieza del modelo a la que pertenece una malla: la que lleva varios materiales llega partida, y el nombre lo tiene su grupo. */
const partOf = (mesh: THREE.Object3D): string => (/^(Lamp|Glass|Exhaust|CarBody|Steering)/.test(mesh.name) ? mesh.name : mesh.parent?.name ?? '');

/** Los valores de un atributo, seguidos. Los comprimidos o entrelazados hay que leerlos de uno en uno. */
function valuesOf(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): ArrayLike<number> {
  if (attribute instanceof THREE.BufferAttribute && attribute.array instanceof Float32Array) return attribute.array;
  const { count, itemSize } = attribute;
  const flat = new Float64Array(count * itemSize);
  for (let i = 0; i < count; i += 1) for (let k = 0; k < itemSize; k += 1) flat[i * itemSize + k] = attribute.getComponent(i, k);
  return flat;
}

/** Agujero en la chapa: borde sin pintura y fondo negro. */
function holeTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const ring = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  ring.addColorStop(0, 'rgba(8,8,9,1)');
  ring.addColorStop(0.34, 'rgba(12,12,13,1)');
  ring.addColorStop(0.44, 'rgba(196,196,192,1)');
  ring.addColorStop(0.62, 'rgba(150,148,142,0.95)');
  ring.addColorStop(0.72, 'rgba(60,56,52,0.5)');
  ring.addColorStop(1, 'rgba(60,56,52,0)');
  g.fillStyle = ring;
  g.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Luna con grietas en estrella alrededor de cada impacto. */
function crackable(material: THREE.MeshStandardMaterial, sideways: boolean, pane: Pick<Pane, 'hits' | 'uCount'>): void {
  const plane = sideways ? 'vec2(p.z, p.y)' : 'vec2(p.x, p.y * 1.4)';
  material.customProgramCacheKey = () => `pane:${sideways}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uHits = pane.hits;
    shader.uniforms.uCount = pane.uCount;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPane;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPane;
uniform vec3 uHits[${CRACKS}];
uniform float uCount;
float crackHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float cracks(vec3 p, float seed) {
  vec2 d = ${plane};
  float r = length(d);
  float a = atan(d.y, d.x) / 6.28318 * 13.0;
  float ray = floor(a);
  // Cada rayo se tuerce un poco y llega hasta donde le toca.
  float bend = (crackHash(ray + seed) - 0.5) * 0.5 + sin(r * 40.0 + ray) * 0.08;
  float off = abs(fract(a) - 0.5 + bend) * r * 0.48;
  float reach = 0.14 + 0.34 * crackHash(ray + seed + 7.0);
  float line = smoothstep(0.0045, 0.0015, off) * step(r, reach);
  float web = smoothstep(0.004, 0.001, abs(r - 0.045 - 0.05 * crackHash(ray + 3.0))) + smoothstep(0.004, 0.001, abs(r - 0.13 - 0.05 * crackHash(ray + 5.0)));
  float core = smoothstep(0.034, 0.014, r);
  return clamp(max(max(line, web * 0.8), core), 0.0, 1.0);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float broken = 0.0;
for (int i = 0; i < ${CRACKS}; i++) if (float(i) < uCount) broken = max(broken, cracks(vPane - uHits[i], float(i) * 17.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.88, 0.88), broken);
diffuseColor.a = max(diffuseColor.a + uCount * 0.05, broken * 0.85);`);
  };
}

/**
 * Desgaste visible de un coche: agujeros, lunas que se astillan y caen, faros
 * rotos, chapa abollada y restos calcinados. Todo cuelga de la carrocería, así
 * que viaja con ella.
 */
export class CarWear {
  private readonly panes = new Map<THREE.Object3D, Pane>();
  private readonly sheets: Sheet[] = [];
  private readonly tints: Tint[] = [];
  private readonly lamps = new Map<THREE.Object3D, THREE.Material>();
  private readonly dead = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.85 });
  private readonly holes: THREE.InstancedMesh;
  private next = 0;
  private readonly bumpers: { front: Bumper | null; back: Bumper | null } = { front: null, back: null };
  /** Cómo retirar de la calle una pieza caída cuando el coche se arregla. */
  recall: (piece: THREE.Object3D) => void = () => {};
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();

  /** `body` es el grupo que se balancea y `root` el coche entero, con sus ruedas. */
  constructor(private readonly body: THREE.Object3D, private readonly root: THREE.Object3D) {
    const seen = new Set<THREE.Material>();
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.userData.lite) return;
      let material = node.material as THREE.MeshStandardMaterial;
      if (node.name.startsWith('Glass')) {
        const pane: Pane = {
          mesh: node, count: 0, uCount: { value: 0 }, hits: { value: Array.from({ length: CRACKS }, () => new THREE.Vector3()) },
        };
        material = material.clone();
        crackable(material, /[LR]$/.test(node.name), pane);
        (body.userData.doors as CarDoors | undefined)?.cut(material);
        node.material = material;
        this.panes.set(node, pane);
        return;
      }
      if (partOf(node).startsWith('Lamp')) this.lamps.set(node, material);
      if (!seen.has(material)) {
        seen.add(material);
        this.tints.push({ material, color: material.color.clone(), livery: (material.userData.livery as Livery | undefined)?.amount.value ?? 0, rough: material.roughness, metal: material.metalness });
      }
    });
    body.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.name === 'Steering' || node.parent?.name === 'Steering' || node.userData.lite) return;
      // La geometría es del modelo compartido: cada coche abolla la suya.
      node.geometry = node.geometry.clone();
      const { position, normal } = node.geometry.attributes;
      const wear = new THREE.BufferAttribute(new Float32Array(position!.count * 2), 2);
      const paint = (node.material as THREE.Material).name === 'Paint';
      if (paint) node.geometry.setAttribute('aWear', wear);
      this.sheets.push({ mesh: node, rest: new Float32Array(position!.array), normals: new Float32Array(normal!.array), index: node.geometry.index!, wear, paint });
    });
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
      map: holeTexture(), transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }), HOLES);
    this.holes.frustumCulled = false;
    this.holes.renderOrder = 2;
    for (let i = 0; i < HOLES; i += 1) this.holes.setMatrixAt(i, HIDDEN);
    body.add(this.holes);
  }

  /** Lo que el coche lleva ahora pasa a ser su estado de fábrica. */
  remember(): void {
    for (const tint of this.tints) {
      const { material } = tint;
      tint.color.copy(material.color);
      Object.assign(tint, { rough: material.roughness, metal: material.metalness, livery: (material.userData.livery as Livery | undefined)?.amount.value ?? 0 });
    }
  }

  /** Agujero de bala en la chapa; el punto y la normal vienen del mundo. */
  hole(at: THREE.Vector3, normal: THREE.Vector3): void {
    this.body.updateWorldMatrix(true, false);
    const inverse = this.m.copy(this.body.matrixWorld).invert();
    const spot = at.clone().applyMatrix4(inverse);
    const out = normal.clone().transformDirection(inverse);
    const size = 0.085 + Math.random() * 0.025;
    this.q.setFromUnitVectors(FORWARD, out);
    this.m.compose(spot.addScaledVector(out, 0.004), this.q, this.v.set(size, size, size));
    this.holes.setMatrixAt(this.next, this.m);
    this.holes.instanceMatrix.needsUpdate = true;
    this.next = (this.next + 1) % HOLES;
  }

  /** Impacto en una luna o un faro; true si salta en pedazos. */
  smash(mesh: THREE.Object3D, at: THREE.Vector3): boolean {
    const pane = this.panes.get(mesh);
    if (pane) {
      if (pane.count >= CRACKS) {
        pane.mesh.visible = false;
        return true;
      }
      pane.hits.value[pane.count]!.copy(pane.mesh.worldToLocal(at.clone()));
      pane.count += 1;
      pane.uCount.value = pane.count;
      return false;
    }
    if (this.lamps.has(mesh) && (mesh as THREE.Mesh).material !== this.dead) {
      (mesh as THREE.Mesh).material = this.dead;
      return true;
    }
    return false;
  }

  /** Salta la luna delantera, o la trasera. */
  shed(front: boolean): void {
    for (const { mesh } of this.panes.values()) if (mesh.name === (front ? 'GlassFront' : 'GlassBack')) mesh.visible = false;
  }

  /** ¿Falta ya la luna de una puerta delantera? */
  paneless(right: boolean): boolean {
    return !(this.doorPane(right)?.mesh.visible ?? false);
  }

  /** Golpe a la luna de una puerta: primero la astilla y al segundo se cae. */
  knock(right: boolean, at: THREE.Vector3): boolean {
    const pane = this.doorPane(right);
    if (!pane) return false;
    if (pane.count > 0) pane.count = CRACKS;
    return this.smash(pane.mesh, at);
  }

  private doorPane(right: boolean): Pane | undefined {
    return [...this.panes.values()].find((p) => p.mesh.name === `GlassDoor${right ? 'R' : 'L'}`);
  }

  /**
   * Golpe en un punto (ejes del coche) que empuja hacia `way`: en Z si es de morro o de cola, y en X si es de costado.
   * Hunde y arruga la chapa, salta la pintura y afloja el parachoques. Devuelve los faros que se han roto.
   */
  dent(x: number, y: number, z: number, way: number, force: number, side = false): string[] {
    for (const sheet of this.sheets) {
      const { mesh, rest, wear } = sheet;
      const position = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const { x: ox, y: oy, z: oz } = mesh.position;
      const most = side ? MAX_SIDE_DENT : MAX_DENT;
      let touched = false;
      const { count } = position;
      for (let i = 0; i < count; i += 1) {
        const ry = rest[i * 3 + 1]!;
        const py = ry + oy;
        // Casi todo el coche queda lejos del golpe: ni `near` ni `crumple` llegan ahí.
        if (Math.abs(py - y) >= 0.6) continue;
        const rx = rest[i * 3]!;
        const rz = rest[i * 3 + 2]!;
        const px = rx + ox;
        const pz = rz + oz;
        const du = side ? pz - z : px - x;
        const dn = side ? px - x : pz - z;
        if (Math.abs(dn) >= 0.35 + force * 0.5) continue;
        const u = side ? pz : px;
        const near = 1 - Math.sqrt((du / 0.6) ** 2 + ((py - y) / 0.45) ** 2 + (dn / 0.35) ** 2);
        if (near > 0) {
          wear.setX(i, Math.min(1, wear.getX(i) + near * (0.25 + force * 0.75)));
          touched = true;
        }
        const { push, crease } = crumple(du, py - y, dn, u, py, force, side);
        if (push === 0) continue;
        touched = true;
        if (side) position.setX(i, THREE.MathUtils.clamp(position.getX(i) + way * push, rx - most, rx + most));
        else {
          position.setZ(i, THREE.MathUtils.clamp(position.getZ(i) + way * push, rz - most, rz + most));
          // Lo que se acorta por delante levanta un poco el capó.
          if (py > 0.7) position.setY(i, Math.min(ry + 0.05, position.getY(i) + push * 0.22));
        }
        wear.setY(i, Math.max(wear.getY(i), crease));
      }
      if (!touched) continue;
      position.needsUpdate = wear.needsUpdate = true;
      this.smooth(sheet);
    }
    if (!side) this.loosen(way < 0, x, force);
    // Un golpe fuerte se lleva el faro de ese lado y raja el parabrisas.
    const gone: string[] = [];
    if (force < 0.45) return gone;
    for (const [lamp] of this.lamps) {
      if (Math.sign(partOf(lamp).startsWith('LampF') ? 1 : -1) !== -Math.sign(way)) continue;
      if (side || Math.abs((/^Lamp.L/.test(partOf(lamp)) ? 0.49 : -0.49) - x) >= 0.6) continue;
      if (this.smash(lamp, this.v.set(0, 0, 0))) gone.push(partOf(lamp));
    }
    if (force > 0.6 && !side) {
      const pane = [...this.panes.values()].find((p) => p.mesh.name === (way < 0 ? 'GlassFront' : 'GlassBack'));
      if (pane) this.smash(pane.mesh, this.body.localToWorld(new THREE.Vector3(x * 0.6, 1.12, way < 0 ? 0.68 : -1.7)));
    }
    return gone;
  }

  /** Raspa un costado (o el morro) contra una pared: solo la pintura, entre dos puntos a lo largo. */
  scrape(side: number, z0: number, z1: number, amount: number): void {
    for (const { rest, wear, paint } of this.sheets) {
      if (!paint) continue;
      let half = 0.5;
      for (let i = 0; i < rest.length; i += 3) half = Math.max(half, rest[i]!);
      let touched = false;
      for (let i = 0; i < wear.count; i += 1) {
        const [x, y, z] = [rest[i * 3]! * side, rest[i * 3 + 1]!, rest[i * 3 + 2]!];
        if (x < half - 0.16 || y > 0.95 || y < 0.25 || z < z0 || z > z1) continue;
        // Roza más en lo que más sobresale.
        const near = 1 - (half - x) / 0.16;
        wear.setX(i, Math.min(0.8, wear.getX(i) + amount * near * (0.4 + 0.6 * Math.abs(Math.sin(y * 9 + 1)))));
        touched = true;
      }
      if (touched) wear.needsUpdate = true;
    }
  }

  /** Normales de lo que se ha movido; el resto del coche conserva las suyas, que son mejores. */
  private smooth({ mesh, rest, normals, index, cut }: Sheet): void {
    const { geometry } = mesh;
    const normal = geometry.attributes.normal!;
    bendNormals(geometry.attributes.position!.array, rest, normals, (cut ?? index).array, normal.array as Float32Array);
    normal.needsUpdate = true;
    geometry.computeBoundingSphere();
  }

  /** Afloja el parachoques de ese lado: primero cuelga de una punta y luego se cae. */
  private loosen(front: boolean, x: number, force: number): void {
    const side = front ? 'front' : 'back';
    if (force < LOOSEN) return;
    const had = this.bumpers[side];
    if (had?.fallen) return;
    const bumper = had ?? (this.bumpers[side] = this.unhook(front));
    if (!bumper) return;
    if (had || force > TEAR) {
      bumper.fallen = true;
      return;
    }
    // Se suelta por el lado del golpe y queda colgando del otro.
    const free = Math.sign(x) || 1;
    const { piece, zone } = bumper;
    piece.rotation.set(0, free * zone.way * -0.09, free * -0.11);
    piece.position.y -= 0.075;
    piece.position.z += zone.way * 0.03;
  }

  /** Corta de la carrocería los triángulos del parachoques y los pasa a una pieza suelta. */
  private unhook(front: boolean): Bumper | null {
    const wheel = this.root.getObjectByName(front ? 'WheelFL' : 'WheelRL');
    const shell = new THREE.Box3();
    for (const { rest, paint } of this.sheets) if (paint) for (let i = 0; i < rest.length; i += 3) shell.expandByPoint(this.v.set(rest[i]!, rest[i + 1]!, rest[i + 2]!));
    if (!wheel || shell.isEmpty()) return null;
    const lamps = new THREE.Box3();
    for (const [lamp] of this.lamps) if (partOf(lamp).startsWith(front ? 'LampF' : 'LampR')) for (const s of this.sheets) if (s.mesh === lamp) lamps.union(new THREE.Box3().setFromArray(s.rest));
    const zone = bumperZone(front, shell, lamps, { z: wheel.position.z, radius: wheel.position.y });
    if (!zone) return null;
    const piece = new THREE.Group();
    const loose = new Map<Sheet, number[]>();
    piece.position.set(0, (zone.low + zone.top) / 2, zone.way * (zone.z + zone.end) / 2);
    for (const sheet of this.sheets) {
      const { mesh, rest } = sheet;
      if (/^(Lamp|Glass|Exhaust)/.test(partOf(mesh))) continue;
      const parts = split(mesh.geometry.index!.array, rest, zone);
      if (!parts) continue;
      this.stretch(sheet, parts.cuts);
      // Con los dos parachoques sueltos, lo del primero sigue contando.
      const whole = [...parts.kept, ...parts.loose, ...(this.bumpers[front ? 'back' : 'front']?.loose.get(sheet) ?? [])];
      sheet.cut = new THREE.BufferAttribute(new Uint32Array(whole), 1);
      loose.set(sheet, parts.loose);
      // Los vértices son los mismos: lo abollado y lo rozado se va con la pieza.
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, attribute);
      geometry.setIndex(parts.loose);
      mesh.geometry.setIndex(parts.kept);
      const part = new THREE.Mesh(geometry, mesh.material);
      part.name = mesh.name;
      part.userData.sheet = mesh;
      part.position.copy(mesh.position).sub(piece.position);
      part.castShadow = part.receiveShadow = true;
      piece.add(part);
    }
    if (piece.children.length === 0) return null;
    const named = (...names: string[]): THREE.MeshStandardMaterial | undefined => names.map((n) => this.tints.find((t) => t.material.name === n)?.material).find((m) => m);
    const paint = this.sheets.find((s) => s.paint)!;
    const bar = crashBar(zone, named('Gap', 'Trim') ?? this.dead, named('Satin', 'Rim', 'Chrome', 'Gap') ?? this.dead, paint.mesh.geometry);
    this.body.add(piece, bar);
    return { zone, piece, bar, loose, fallen: false };
  }

  /** Hace sitio en una malla a los vértices del corte. */
  private stretch(sheet: Sheet, cuts: readonly Cut[]): void {
    if (cuts.length === 0) return;
    const { geometry } = sheet.mesh;
    sheet.before ??= { attributes: { ...geometry.attributes } as Record<string, THREE.BufferAttribute>, rest: sheet.rest, normals: sheet.normals, wear: sheet.wear };
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const { itemSize } = attribute;
      geometry.setAttribute(name, new THREE.BufferAttribute(extend(valuesOf(attribute), itemSize, cuts), itemSize));
    }
    if (sheet.paint) sheet.wear = geometry.attributes.aWear as THREE.BufferAttribute;
    else sheet.wear = new THREE.BufferAttribute(extend(sheet.wear.array, 2, cuts), 2);
    sheet.rest = extend(sheet.rest, 3, cuts);
    sheet.normals = extend(sheet.normals, 3, cuts);
    // El otro parachoques, si ya está suelto, sigue usando los vértices de esta malla.
    for (const other of [this.bumpers.front, this.bumpers.back]) for (const part of other?.piece.children ?? []) {
      if (part.userData.sheet !== sheet.mesh) continue;
      for (const [name, attribute] of Object.entries(geometry.attributes)) (part as THREE.Mesh).geometry.setAttribute(name, attribute);
    }
  }

  /** Parachoques que acaba de soltarse: sale colocado en el mundo, para dejarlo caer. */
  shedBumper(): THREE.Group | null {
    for (const bumper of [this.bumpers.front, this.bumpers.back]) {
      if (!bumper?.fallen || bumper.piece.parent !== this.body) continue;
      const { piece } = bumper;
      piece.updateWorldMatrix(true, true);
      piece.removeFromParent();
      piece.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
      return piece;
    }
    return null;
  }

  /** Restos calcinados. */
  burnOut(): void {
    for (const { material } of this.tints) {
      material.color.set(material.name === 'Chrome' || material.name === 'Rim' ? 0x37302b : 0x14110f);
      const livery = material.userData.livery as Livery | undefined;
      if (livery) livery.amount.value *= 0.12;
      material.roughness = 0.95;
      material.metalness = 0.1;
    }
    for (const pane of this.panes.values()) pane.mesh.visible = false;
    for (const [lamp] of this.lamps) (lamp as THREE.Mesh).material = this.dead;
    this.holes.visible = false;
    for (const x of [-0.4, 0.4]) this.dent(x, 0.7, 1.9, -1, 0.7);
    this.dent(0, 0.8, -1.8, 1, 0.7);
    // El fuego se lleva la pintura entera: no quedan rayas que ver.
    for (const { wear } of this.sheets) {
      for (let i = 0; i < wear.count; i += 1) wear.setX(i, 0);
      wear.needsUpdate = true;
    }
  }

  /** Vuelve al estado de fábrica. */
  repair(): void {
    for (const { material, color, rough, metal, livery } of this.tints) {
      if (material.userData.livery) (material.userData.livery as Livery).amount.value = livery;
      material.color.copy(color);
      material.roughness = rough;
      material.metalness = metal;
    }
    for (const pane of this.panes.values()) {
      pane.mesh.visible = true;
      pane.count = 0;
      pane.uCount.value = 0;
    }
    for (const [lamp, material] of this.lamps) (lamp as THREE.Mesh).material = material;
    for (const side of ['front', 'back'] as const) {
      const bumper = this.bumpers[side];
      if (!bumper) continue;
      this.recall(bumper.piece);
      bumper.piece.removeFromParent();
      bumper.bar.removeFromParent();
      for (const part of bumper.piece.children) (part as THREE.Mesh).geometry.dispose();
      this.bumpers[side] = null;
    }
    for (const sheet of this.sheets) {
      if (sheet.before) {
        // Suelta en la gráfica los vértices añadidos.
        sheet.mesh.geometry.dispose();
        const { attributes, ...own } = sheet.before;
        Object.assign(sheet, own);
        for (const [name, attribute] of Object.entries(attributes)) sheet.mesh.geometry.setAttribute(name, attribute);
        delete sheet.before;
      }
      delete sheet.cut;
      const { mesh, rest, normals, index, wear } = sheet;
      const { position, normal } = mesh.geometry.attributes;
      (position!.array as Float32Array).set(rest);
      (normal!.array as Float32Array).set(normals);
      (wear.array as Float32Array).fill(0);
      mesh.geometry.setIndex(index);
      position!.needsUpdate = normal!.needsUpdate = wear.needsUpdate = true;
    }
    for (let i = 0; i < HOLES; i += 1) this.holes.setMatrixAt(i, HIDDEN);
    this.holes.instanceMatrix.needsUpdate = true;
    this.holes.visible = true;
  }
}
