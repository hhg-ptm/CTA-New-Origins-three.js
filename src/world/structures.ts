import * as THREE from 'three';
import { pointInPolygon, rectPolygon, rotate, segmentHitsPrism, type Vec2 } from '../core/geom';
import { mergeStatic, mergeStaticSteps } from '../render/merge';
import { bakeMetricUv, type Materials } from '../render/materials';
import { FLOOR_M } from '../config';
import { dressFlats, edgeFrame, flatsPlan, GROUND_M, STOREY_M } from './flats';
import { footing, type Ground } from './slope';
import { measure } from './locals';
import { carve, JAMB_M, roomDepth, SHALLOWEST, type LocalRoom } from './localRooms';
import { arcadeTop, dressOld, groundCeiling, hippedRoof, oldWall, pitched, pitchedRoof, roofOver } from './oldtown';
import { dressFaculty, flatTop } from './faculties';
import { hipRoof, leanRoof } from './roof';
import { bladeSign, facadeSign } from './signage';
import type { Plot, StepsDef, Terrain } from './terrain';
import { lampSolids } from './lamps';
import type { ArcadeDef, BlockDef, FlatsDef, GatheringDef, LampDef, LocalDef, WallDef } from './zone';

/** Obstáculo vertical con huella poligonal. */
/** Altura de los tobillos: desde ahí se mira si algo tapa a quien juega. */
export const BODY_LOW_M = 0.2;

export interface Solid {
  poly: readonly Vec2[];
  top: number;
  /** Muro que baja de un extremo a otro: sus dos puntas y la cota de cada una. */
  slope?: { a: Vec2; b: Vec2; topA: number; topB: number };
  /** Se ve y se dispara a través: una reja o una malla. */
  airy?: true;
  /** Rincón al que pertenece, si se recoge fuera de su horario. */
  of?: string;
  /** Pieza del decorado de la que forma parte. */
  part?: number;
  /** De un puente: a quién estorba, al que va por encima o al que va por debajo de esa cota. */
  deck?: { over: boolean; y: number; kind: 'road' | 'foot' | 'rail' };
}

/** Hasta qué cota llega un obstáculo en ese punto. */
export function topAt({ top, slope }: Solid, x: number, z: number): number {
  if (!slope) return top;
  const { a, b, topA, topB } = slope;
  const [ux, uz] = [b.x - a.x, b.z - a.z];
  const t = ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1);
  return topA + (topB - topA) * Math.max(0, Math.min(1, t));
}

/** Columnas de huecos de una fachada maciza; van repartidas por igual. */
export const blockColumns = (length: number): number => Math.floor((length - 0.8) / 2.5);


function box(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Prisma vertical con la huella `poly` entre `y0` e `y1`. */
function prism(poly: readonly Vec2[], y0: number, y1: number): THREE.BufferGeometry {
  // El plano XY de la forma se tumba sobre XZ: y de la forma = −z del mundo.
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y0, 0);
  return geometry;
}

/** Hueco tras un escaparate: el local y su planta, de la fachada al fondo y vuelta. */
export interface Bay {
  room: Omit<LocalRoom, 'holder'>;
  hole: Vec2[];
}

/** Lo más que puede quedar el suelo de un local por encima de su puerta. */
const STEP_IN = 0.3;

/** Locales de una pieza a los que se les puede abrir un interior a la vista. */
export function baysOf(def: BlockDef, flats: FlatsDef, ground: Ground, lift: number): Bay[] {
  const ring = flats.notch?.poly ?? def.poly;
  const bays: Bay[] = [];
  for (const local of flats.locals ?? []) {
    const frame = edgeFrame(ring, local.edge);
    // El hueco de un comercio en el que se entra parte el lado en trozos: se busca el suyo por la fachada.
    const { origin, along, out } = flats.notch?.arcade ? frame : edgeFrame(def.poly, local.edge);
    const ceiling = flats.style ? groundCeiling(flats, flats.style) : flats.base + GROUND_M;
    const { doorAt, entry, top } = measure(footing(ground, { origin, along, out }), ceiling, local);
    const [a, b] = [local.a + JAMB_M, local.b - JAMB_M];
    const at = (s: number, d: number): Vec2 => ({ x: origin.x + along.x * s - out.x * d, z: origin.z + along.z * s - out.z * d });
    let deep = roomDepth(ring, origin, along, out, a, b, bays.map((o) => o.hole));
    // En una cuesta el terreno sube por detrás de la fachada: el suelo del local va por encima y, si es mucho, el local es más corto.
    const buried = (): number => {
      let high = entry.high;
      for (let i = 0; i <= 5; i += 1) for (let k = 0; k <= 6; k += 1) {
        const p = at(a + ((b - a) * k) / 6, (deep * i) / 5);
        high = Math.max(high, ground(p.x, p.z));
      }
      return high;
    };
    while (deep >= SHALLOWEST && buried() - entry.high > STEP_IN) deep -= 0.3;
    if (deep < SHALLOWEST) continue;
    const floor = buried() + 0.04;
    if (top - floor < 1.95 || top > (flats.notch?.arcade ? lift : def.y1) - 0.05) continue;
    bays.push({
      room: { local, at: at(a, 0), turn: Math.atan2(out.x, out.z), wide: b - a, deep, floor, top, door: doorAt - a, sill: entry.high, leaf: Math.min(top - 0.1, entry.high + 2.1) - entry.high },
      hole: [at(a, 0), at(a, deep), at(b, deep), at(b, 0)],
    });
  }
  return bays;
}

/** Manzana maciza de huella irregular; se vuelve translúcida si tapa al jugador. */
export class Block {
  readonly root = new THREE.Group();
  readonly solids: Solid[];
  /** Locales con interior a la vista. */
  readonly rooms: LocalRoom[] = [];
  readonly id: number;
  private readonly body = new THREE.Group();
  private readonly ghost = new THREE.Group();
  /** Planta de un bloque de pisos quitado de en medio, para que no quede un solar vacío. */
  private plan: THREE.Group | null = null;
  /** Cuánto baja esa planta para no tapar a quien está en un bajo de la parte honda de la parcela. */
  private drop = 0;
  /** Volumen liso, hasta que `finish` lo usa. */
  private shape: THREE.BufferGeometry | null = null;
  private readonly def: BlockDef;
  get plot(): BlockDef {
    return this.def;
  }

  private readonly around: Vec2[];
  /** Caja que envuelve el alero: x0, x1, z0, z1. */
  private readonly box: readonly [number, number, number, number];
  /** Cubierta inclinada: también tapa, por encima de los muros. */
  private readonly roof: ReturnType<typeof roofOver> | null = null;
  private cameraInside = false;
  /** Quitado de en medio: en su sitio hay otra cosa. */
  gone = false;

  /** Con `later`, falta llamar a `finish`: así montar un bloque grande se reparte en dos fotogramas. */
  constructor(private readonly mats: Materials, def: BlockDef, private readonly ground: Ground = () => def.flats?.base ?? 0, later = false) {
    this.def = def;
    this.id = def.id;
    this.around = offsetPolygon(def.poly, 0.6);
    const [xs, zs] = [this.around.concat(def.poly).map((p) => p.x), this.around.concat(def.poly).map((p) => p.z)];
    this.box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    this.root.name = `block-${def.id}`;
    const { flats } = def;
    this.solids = [{ poly: flats?.notch?.poly ?? def.poly, top: def.y1 }];
    const geometry = prism(def.poly, def.y0, def.y1);
    const style = flats?.style;
    const wall = style ? oldWall(mats, def, style) : mats.plasterTinted(def.tint);
    if (flats) {
      // Los bajos rodean el comercio; de la primera planta hacia arriba, el bloque entero.
      const lift = !flats.notch ? def.y0 : flats.notch.arcade ? arcadeTop(flats, style ?? 'old') : flats.base + FLOOR_M - 0.04;
      const bays = baysOf(def, flats, ground, lift);
      if (flats.notch || bays.length > 0) {
        // Por capas: cada una, con los huecos de los locales que la cruzan.
        const levels = [...new Set([def.y0, lift, def.y1, ...bays.flatMap(({ room }) => [room.floor, room.top])])].sort((p, q) => p - q);
        for (let i = 1; i < levels.length; i += 1) {
          const [y0, y1] = [levels[i - 1]!, levels[i]!];
          const mid = (y0 + y1) / 2;
          const holes = bays.filter(({ room }) => mid > room.floor && mid < room.top).map(({ hole }) => hole);
          this.body.add(new THREE.Mesh(prism(carve(mid < lift ? flats.notch!.poly : def.poly, holes), y0, y1), wall));
        }
      } else this.body.add(new THREE.Mesh(geometry, wall));
      for (const { room } of bays) this.rooms.push({ ...room, holder: this.body });
      const open: ReadonlySet<LocalDef> = new Set(bays.map(({ room }) => room.local));
      if (style) this.solids.push(...dressOld(this.body, mats, def, flats, style, ground, open));
      else if (flats.faculty) this.solids.push(...dressFaculty(this.body, mats, def, flats, flats.faculty, ground, open, { ground: GROUND_M, storey: STOREY_M, frame: edgeFrame }));
      else dressFlats(this.body, mats, def, flats, ground, open);
      // Azotea de baldosa roja o de grava, como se ven desde el aire.
      const hip = flats.faculty?.hip;
      if (hip) hippedRoof(this.body, mats, offsetPolygon(def.poly, 0.35), def.y1, flats.clay ?? 1, hip === 'metal', flats.faculty!.tops?.[0]);
      else if (pitched(flats)) {
        this.roof = roofOver(def.poly, def.y1, flats.crown === 'martyrs');
        pitchedRoof(this.body, mats, def.poly, eavesOf(def.poly, flats.crown === 'jesuit' ? 0.02 : undefined), def.y1, wall, def.id, flats.clay, true, flats.crown === 'martyrs');
      } else this.body.add(new THREE.Mesh(prism(def.poly, def.y1, def.y1 + 0.04), flats.cut ? mats.surface('concrete') : flatTop(mats, def.id, flats)));
    } else {
      this.body.add(new THREE.Mesh(geometry, wall));
      dressBlock(this.body, mats, def);
    }
    if (!flats && def.poly.length === 4) hipRoof(this.body, mats, offsetPolygon(def.poly, 0.45), def.y1 + 0.12, def.id);
    this.shape = geometry;
    if (!later) this.finish();
  }

  /** Funde las piezas y prepara lo que se ve cuando estorba. */
  finish(): void {
    for (const _ of this.finishing());
  }

  /** Lo mismo, cediendo el paso entre pieza y pieza. */
  *finishing(): Generator<void, void, void> {
    const { mats, def, ground, shape } = this;
    if (!shape) return;
    this.shape = null;
    for (const m of this.body.children) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    bakeMetricUv(this.body);
    yield;
    yield* mergeStaticSteps(this.body, mats.paintwork);
    // La luna deja pasar el sol.
    for (const m of this.body.children) if (m instanceof THREE.Mesh && (m.material === mats.pane || m.material === mats.window || m.material === mats.spill)) m.castShadow = false;
    if (def.front) this.body.add(frontSign(mats, def, def.front));
    const shell = new THREE.Mesh(shape, mats.fadeShell(def.tint));
    this.ghost.add(shell, new THREE.LineSegments(new THREE.EdgesGeometry(shape), mats.outline));
    this.ghost.visible = false;
    this.root.add(this.body, this.ghost);
    if (def.flats) {
      yield;
      const plan = flatsPlan(mats, def, def.flats, ground);
      plan.visible = false;
      this.plan = plan;
      this.root.add(plan);
    }
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    const [x0, x1, z0, z1] = this.box;
    this.drop = 0;
    // La mayoría ni se acerca a la línea de la cámara.
    if (Math.max(from.x, camera.x) < x0 || Math.min(from.x, camera.x) > x1 || Math.max(from.z, camera.z) < z0 || Math.min(from.z, camera.z) > z1) return this.cameraInside = false;
    // Con la cámara dentro, el caparazón solo teñiría toda la pantalla.
    const within = pointInPolygon(from.x, from.z, this.def.poly);
    if (within && this.plan) this.drop = Math.min(0, from.y - BODY_LOW_M - (this.plan.userData.level as number));
    this.cameraInside = within || (camera.y < this.def.y1 + 0.5 && pointInPolygon(camera.x, camera.z, this.around));
    return segmentHitsPrism(from, camera, this.def.poly, this.def.y1) || this.underRoof(from, camera);
  }

  /** La vista pasa por encima de los muros pero corta el tejado. */
  private underRoof(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    if (!this.roof || !segmentHitsPrism(from, camera, this.around, this.roof.ridge)) return false;
    const steps = Math.ceil(from.distanceTo(camera) / 0.4);
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const y = from.y + (camera.y - from.y) * t;
      if (y > this.roof.ridge) return false;
      const p = { x: from.x + (camera.x - from.x) * t, z: from.z + (camera.z - from.z) * t };
      if (y > this.def.y1 - 0.2 && y < this.roof.at(p) + 0.1 && pointInPolygon(p.x, p.z, this.around)) return true;
    }
    return false;
  }

  /** Esfera que lo contiene entero, para no recorrer sus piezas cuando no se ve. */
  bounds(): THREE.Sphere {
    const [x0, x1, z0, z1] = this.box;
    const { y0, y1 } = this.def;
    return new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0, y1 - y0) / 2 + 8);
  }

  setHidden(hidden: boolean): void {
    this.root.visible = !this.gone;
    this.body.visible = !hidden;
    // Un caparazón de diez plantas teñiría media pantalla: de los bloques solo queda la planta.
    this.ghost.visible = hidden && !this.cameraInside && !this.plan;
    if (!this.plan) return;
    this.plan.visible = hidden;
    if (!hidden || this.plan.position.y === this.drop) return;
    this.plan.position.y = this.drop;
    this.plan.updateMatrix();
    this.plan.updateMatrixWorld(true);
  }
}

/** Contorno del alero. En una esquina aguda el vuelo se iría lejísimos: ahí se recorta. */
function eavesOf(poly: readonly Vec2[], out = 0.32): Vec2[] {
  return offsetPolygon(poly, out).map((p, i) => {
    const w = poly[i]!;
    const far = Math.hypot(p.x - w.x, p.z - w.z);
    const k = Math.min(1, (out * 1.6) / (far || 1));
    return { x: w.x + (p.x - w.x) * k, z: w.z + (p.z - w.z) * k };
  });
}

/** Polígono agrandado hacia fuera (huella más alero). */
function offsetPolygon(poly: readonly Vec2[], by: number): Vec2[] {
  const area = poly.reduce((sum, p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    return sum + p.x * q.z - q.x * p.z;
  }, 0);
  const s = area > 0 ? 1 : -1;
  return poly.map((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length]!;
    const b = poly[(i + 1) % poly.length]!;
    const n = (from: Vec2, to: Vec2): Vec2 => {
      const len = Math.hypot(to.x - from.x, to.z - from.z);
      return { x: (s * (to.z - from.z)) / len, z: (-s * (to.x - from.x)) / len };
    };
    const n1 = n(a, p);
    const n2 = n(p, b);
    // En las esquinas muy agudas se recorta: si no, el alero saldría disparado en punta.
    const k = Math.min(1 / (1 + n1.x * n2.x + n1.z * n2.z), 1.8 / (Math.hypot(n1.x + n2.x, n1.z + n2.z) || 1)) * by;
    return { x: p.x + (n1.x + n2.x) * k, z: p.z + (n1.z + n2.z) * k };
  });
}

/** Lado `edge` de la huella con +X a lo largo del muro y +Z hacia la calle. */
function facing(def: BlockDef, edge: number): { side: THREE.Group; len: number } {
  let a = def.poly[edge]!;
  let b = def.poly[(edge + 1) % def.poly.length]!;
  const area = def.poly.reduce((sum, p, i) => {
    const q = def.poly[(i + 1) % def.poly.length]!;
    return sum + p.x * q.z - q.x * p.z;
  }, 0);
  if (area < 0) [a, b] = [b, a];
  const side = new THREE.Group();
  side.position.set(b.x, 0, b.z);
  side.rotation.y = Math.atan2(b.z - a.z, a.x - b.x);
  return { side, len: Math.hypot(b.x - a.x, b.z - a.z) };
}

function frontSign(mats: Materials, def: BlockDef, front: NonNullable<BlockDef['front']>): THREE.Group {
  const { side, len } = facing(def, front.edge);
  const sign = facadeSign(mats, front.kind, Math.min(len - 1, 4.9));
  sign.position.set(len / 2, 3.94, 0.06);
  const blade = bladeSign(mats, front.kind, 0.72);
  blade.position.set(len - 0.3, 3.6, 0.03);
  side.add(sign, blade);
  bakeMetricUv(side);
  mergeStatic(side, mats.paintwork);
  return side;
}

/** Portones del taller o escaparate del concesionario. */
function dressFront(body: THREE.Group, mats: Materials, def: BlockDef, front: NonNullable<BlockDef['front']>): void {
  const { side, len } = facing(def, front.edge);
  body.add(side);
  const dark = mats.solid(0x22262a, 0.6, 0.3);
  const glow = mats.solid(0x3a3026, 0.9);
  const pane = mats.solid(0x2b3a42, 0.1, 0.35);
  if (front.kind === 'dealer') {
    const panes = Math.floor((len - 0.8) / 1.7);
    const w = (len - 0.8) / panes;
    box(side, mats.surface('granite'), len, 0.4, 0.1, len / 2, 0.2, 0.05);
    for (let i = 0; i < panes; i += 1) {
      box(side, pane, w - 0.08, 2.7, 0.06, 0.4 + (i + 0.5) * w, 1.78, 0.03);
      box(side, dark, 0.08, 2.8, 0.12, 0.4 + i * w, 1.8, 0.05);
    }
    box(side, dark, 0.08, 2.8, 0.12, len - 0.4, 1.8, 0.05);
    box(side, dark, len - 0.7, 0.1, 0.14, len / 2, 3.18, 0.06);
    return;
  }
  const shutter = mats.solid(0xb9bcb6, 0.5, 0.45);
  const accent = mats.solid(0xc4521f, 0.6);
  box(side, accent, len, 0.28, 0.05, len / 2, 3.32, 0.02);
  for (const [x, open] of [[2.4, true], [6, false]] as const) {
    const from = open ? 2.35 : 0;
    box(side, dark, 3.2, 0.14, 0.18, x, 3.1, 0.06);
    for (const s of [-1, 1]) box(side, dark, 0.12, 3.1, 0.16, x + s * 1.55, 1.55, 0.05);
    for (let y = from + 0.12; y < 3; y += 0.24) box(side, shutter, 2.98, 0.2, 0.05, x, y, 0.05);
    if (!open) continue;
    // Fondo del taller, con estanterías y un tubo de luz.
    box(side, glow, 2.98, 2.35, 0.02, x, 1.17, 0.015);
    for (const y of [0.7, 1.25, 1.8]) {
      box(side, dark, 2.6, 0.04, 0.1, x, y, 0.05);
      for (let i = 0; i < 9; i += 1) box(side, [accent, shutter, pane][(i + Math.round(y * 4)) % 3]!, 0.16, 0.14 + (i % 3) * 0.06, 0.07, x - 1.15 + i * 0.28, y + 0.12 + (i % 3) * 0.03, 0.05);
    }
  }
  if (len > 9) {
    box(side, mats.timber(0x4b5a50), 0.95, 2.1, 0.08, len - 0.95, 1.05, 0.03);
    box(side, pane, 0.6, 0.8, 0.1, len - 0.95, 1.55, 0.04);
  }
}

/** Fachadas de las casas en las que no se entra: huecos por reglas en cada lado. */
function dressBlock(body: THREE.Group, mats: Materials, def: BlockDef): void {
  const granite = mats.surface('granite');
  const joinery = mats.timber(def.id % 2 ? 0x5e4028 : 0x43604a);
  const slats = mats.timber(def.id % 2 ? 0x9a7448 : 0x5e7a55, 0.8);
  const iron = mats.solid(0x25272a, 0.55, 0.6);
  const pane = mats.solid(0x2b3338, 0.12, 0.3);
  const outline = offsetPolygon(def.poly, 0);
  const area = outline.reduce((sum, p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    return sum + p.x * q.z - q.x * p.z;
  }, 0);
  const storey = 2.95;
  if (def.front) dressFront(body, mats, def, def.front);
  outline.forEach((from, i) => {
    if (i === def.front?.edge) return;
    let a = from;
    let b = outline[(i + 1) % outline.length]!;
    if (area < 0) [a, b] = [b, a];
    // Sistema local: +X a lo largo del muro, +Z hacia la calle.
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const side = new THREE.Group();
    side.position.set(b.x, 0, b.z);
    side.rotation.y = Math.atan2(b.z - a.z, a.x - b.x);
    body.add(side);
    const put = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): void => {
      box(side, mat, w, h, d, x, y, z);
    };
    put(granite, len + 0.1, 0.18, 0.2, len / 2, def.y1 - 0.02, 0.06);
    const columns = blockColumns(len);
    for (let y = def.y1 - storey; y > def.y0 + 0.6; y -= storey) {
      put(granite, len + 0.04, 0.1, 0.07, len / 2, y - 0.08, 0.03);
      for (let c = 0; c < columns; c += 1) {
        const x = (len * (c + 0.5)) / columns;
        const tall = (c + def.id) % 2 === 0;
        const h = tall ? 2.05 : 1.2;
        const cy = y + (tall ? 0.05 + h / 2 : 1.45);
        put(pane, 0.96, h, 0.03, x, cy, 0.02);
        for (const s of [-1, 1]) {
          put(granite, 0.16, h, 0.13, x + s * 0.58, cy, 0.05);
          put(joinery, 0.06, h, 0.06, x + s * 0.47, cy, 0.03);
        }
        put(joinery, 0.07, h, 0.06, x, cy, 0.03);
        for (const k of [-0.5, -0.05, 0.5]) put(joinery, 0.96, 0.06, 0.055, x, cy + k * (h - 0.06), 0.03);
        put(granite, 1.32, 0.17, 0.14, x, cy + h / 2 + 0.085, 0.05);
        const drop = h * (0.2 + 0.25 * (((c * 7 + def.id + Math.round(y * 3)) % 4) / 3));
        put(slats, 0.92, drop, 0.05, x, cy + h / 2 - drop / 2, 0.05);
        if (!tall) {
          put(granite, 1.36, 0.1, 0.2, x, cy - h / 2 - 0.05, 0.07);
          continue;
        }
        put(granite, 1.5, 0.1, 0.5, x, y - 0.02, 0.25);
        for (const r of [0.12, 1]) put(iron, 1.46, 0.035, 0.035, x, y + r, 0.46);
        for (let off = -0.72; off <= 0.73; off += 0.12) put(iron, 0.016, 0.9, 0.016, x + off, y + 0.56, 0.46);
        for (const s of [-1, 1]) put(iron, 0.03, 0.035, 0.46, x + s * 0.72, y + 1, 0.24);
      }
    }
  });
  if (def.poly.length !== 4) {
    // Azotea con pretil y solería de barro.
    const deck = new THREE.Mesh(prism(offsetPolygon(def.poly, -0.12), def.y1, def.y1 + 0.03), mats.surface('clayTile'));
    body.add(deck);
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length]!;
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      const rail = new THREE.Group();
      rail.position.set((p.x + q.x) / 2, def.y1, (p.z + q.z) / 2);
      rail.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x);
      box(rail, mats.plasterTinted(def.tint), len + 0.2, 0.9, 0.2, 0, 0.45, 0);
      box(rail, mats.surface('granite'), len + 0.28, 0.07, 0.3, 0, 0.93, 0);
      body.add(rail);
    });
  }
  body.traverse((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
}

/** Soportal: al tapar al jugador se quitan arcos y cubierta, y quedan los pilares. */
export class Arcade {
  readonly root = new THREE.Group();
  readonly solids: Solid[] = [];
  readonly id: number;
  private readonly upper = new THREE.Group();
  private readonly footprint: Vec2[];
  private readonly top: number;

  constructor(mats: Materials, def: ArcadeDef) {
    this.id = def.id;
    this.root.name = `arcade-${def.id}`;
    this.root.position.set(def.x, def.y, def.z);
    this.root.rotation.y = def.angle;
    this.top = def.y + def.height + 0.6;
    this.footprint = rectPolygon(def.x, def.z, def.length, def.depth, def.angle);

    const stone = mats.surface('ashlar');
    const trim = mats.surface('granite');
    const pillar = 0.5;
    const front = def.depth / 2 - pillar / 2;
    const span = (def.length - pillar) / def.bays;
    const spring = def.height - (span - pillar) / 2 - 0.15;
    const pillars = new THREE.Group();
    for (let i = 0; i <= def.bays; i += 1) {
      const lx = -def.length / 2 + pillar / 2 + i * span;
      box(pillars, stone, pillar, spring, pillar, lx, spring / 2, front);
      box(pillars, trim, pillar + 0.16, 0.12, pillar + 0.16, lx, spring, front);
      box(pillars, trim, pillar + 0.08, 0.1, pillar + 0.08, lx, spring - 0.11, front);
      box(pillars, trim, pillar + 0.16, 0.34, pillar + 0.16, lx, 0.17, front);
      const p = rotate(lx, front, def.angle);
      this.solids.push({
        poly: rectPolygon(def.x + p.x, def.z + p.z, pillar, pillar, def.angle),
        top: def.y + def.height,
      });
    }

    // Frente de arcos de medio punto recortados en un solo muro.
    const face = new THREE.Shape();
    face.moveTo(-def.length / 2, spring);
    for (let i = 0; i < def.bays; i += 1) {
      const a = -def.length / 2 + pillar + i * span;
      const b = a + span - pillar;
      face.lineTo(a, spring);
      face.absarc((a + b) / 2, spring, (b - a) / 2, Math.PI, 0, true);
    }
    face.lineTo(def.length / 2, spring);
    face.lineTo(def.length / 2, def.height + 0.3);
    face.lineTo(-def.length / 2, def.height + 0.3);
    face.closePath();
    const arches = new THREE.Mesh(
      new THREE.ExtrudeGeometry(face, { depth: pillar * 0.8, bevelEnabled: false, curveSegments: 24 }),
      stone,
    );
    arches.position.z = front - pillar * 0.4;
    arches.castShadow = true;
    arches.receiveShadow = true;
    this.upper.add(arches);
    // Rosca de cada arco en granito.
    const radius = (span - pillar) / 2;
    for (let i = 0; i < def.bays; i += 1) {
      const ring = new THREE.Shape();
      ring.absarc(0, 0, radius + 0.24, 0, Math.PI, false);
      ring.lineTo(-radius, 0);
      ring.absarc(0, 0, radius, Math.PI, 0, true);
      ring.closePath();
      const band = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.46, bevelEnabled: false, curveSegments: 24 }), trim);
      band.position.set(-def.length / 2 + pillar / 2 + (i + 0.5) * span, spring + 0.001, front - 0.23);
      band.castShadow = true;
      band.receiveShadow = true;
      this.upper.add(band);
    }
    // Vigas vistas y cubierta de teja que arranca de la fachada.
    const beam = mats.surface('door');
    for (let x = -def.length / 2 + 0.3; x < def.length / 2; x += 0.62) {
      box(this.upper, beam, 0.12, 0.14, def.depth + 0.1, x, def.height + 0.16, -0.02);
    }
    box(this.upper, trim, def.length + 0.1, 0.12, 0.56, 0, def.height + 0.34, front);
    box(this.upper, beam, def.length + 0.2, 0.05, def.depth + 0.2, 0, def.height + 0.27, 0.02);
    const low = def.height + 0.42;
    const high = low + 0.85;
    const half = def.length / 2 + 0.25;
    leanRoof(this.upper, mats, [
      new THREE.Vector3(-half, low, def.depth / 2 + 0.4),
      new THREE.Vector3(half, low, def.depth / 2 + 0.4),
      new THREE.Vector3(half, high, -def.depth / 2),
      new THREE.Vector3(-half, high, -def.depth / 2),
    ], def.id);
    bakeMetricUv(pillars);
    bakeMetricUv(this.upper);
    mergeStatic(this.upper, mats.paintwork);
    mergeStatic(pillars, mats.paintwork);
    this.root.add(pillars, this.upper);
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    if (pointInPolygon(from.x, from.z, this.footprint)) return true;
    return segmentHitsPrism(from, camera, this.footprint, this.top);
  }

  setHidden(hidden: boolean): void {
    this.upper.visible = !hidden;
  }
}

export function addWall(parent: THREE.Object3D, mats: Materials, def: WallDef): void {
  const len = Math.hypot(def.b.x - def.a.x, def.b.z - def.a.z);
  const angle = Math.atan2(-(def.b.z - def.a.z), def.b.x - def.a.x);
  const strip = (thick: number, y0a: number, y0b: number, y1a: number, y1b: number, mat: THREE.Material): void => {
    const shape = new THREE.Shape([
      new THREE.Vector2(0, y0a),
      new THREE.Vector2(len, y0b),
      new THREE.Vector2(len, y1b),
      new THREE.Vector2(0, y1a),
    ]);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), mat);
    const offset = rotate(0, -thick / 2, angle);
    mesh.position.set(def.a.x + offset.x, 0, def.a.z + offset.z);
    mesh.rotation.y = angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  const { lime = 0 } = def;
  strip(def.thick, def.y0, def.y0, def.topA - lime, def.topB - lime, mats.surface('rubble'));
  if (lime) {
    const white = mats.plasterTinted(0xf4f2ec);
    strip(def.thick - 0.16, def.topA - lime, def.topB - lime, def.topA, def.topB, white);
    strip(def.thick - 0.1, def.topA, def.topB, def.topA + 0.07, def.topB + 0.07, white);
    if (def.rail) {
      const iron = mats.solid(0x1d2022, 0.45, 0.5);
      strip(0.06, def.topA + 0.34, def.topB + 0.34, def.topA + 0.4, def.topB + 0.4, iron);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.04), iron);
      post.position.set(def.a.x, def.topA + 0.2, def.a.z);
      parent.add(post);
    }
    return;
  }
  // Albardilla de remate.
  strip(def.thick + 0.12, def.topA, def.topB, def.topA + 0.1, def.topB + 0.1, mats.surface('granite'));
}

/** Terraza enlosada sobre un macizo de mampostería. */
export function addTerrace(parent: THREE.Object3D, mats: Materials, { x, z, w, d, angle, y }: Plot): void {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = angle;
  box(group, mats.surface('rubble'), w, 4.5, d, 0, y - 2.33, 0);
  box(group, mats.surface('granite'), w, 0.08, d, 0, y - 0.04, 0);
  parent.add(group);
}

export function addSteps(parent: THREE.Object3D, mats: Materials, def: StepsDef): void {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.angle;
  const run = def.length / def.count;
  const rise = (def.yTop - def.yBottom) / def.count;
  for (let i = 0; i < def.count; i += 1) {
    const top = def.yTop - i * rise;
    const h = top - def.yBottom + 0.2;
    const z = -def.length / 2 + (i + 0.5) * run;
    box(group, mats.surface('ashlar'), def.width, h - 0.05, run, 0, top - 0.05 - h / 2, z);
    // Huella con vuelo: cada peldaño arroja su sombra.
    box(group, mats.surface('granite'), def.width, 0.05, run + 0.035, 0, top - 0.025, z + 0.017);
    // Junta sucia contra la contrahuella: separa los peldaños vistos desde arriba.
    if (i > 0) box(group, mats.solid(0x5d5548, 1), def.width, 0.012, 0.05, 0, top + 0.001, z - run / 2 + 0.058);
  }
  parent.add(group);
}

/** Banco de tablas con patas de fundición. */
export function addBench(parent: THREE.Object3D, mats: Materials, at: Vec2 & { angle: number; iron?: boolean }, y: number): void {
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  group.rotation.y = at.angle;
  const iron = mats.solid(0x2a2d2c, 0.5, 0.55);
  const wood = at.iron ? mats.solid(0x26332d, 0.55, 0.35) : mats.timber(0x8a5f38, 0.75);
  for (let i = 0; i < 4; i += 1) box(group, wood, 1.8, 0.035, 0.09, 0, 0.44, -0.17 + i * 0.115);
  for (let i = 0; i < 3; i += 1) {
    const slat = box(group, wood, 1.8, 0.09, 0.03, 0, 0.58 + i * 0.125, -0.25 - i * 0.035);
    slat.rotation.x = -0.25;
  }
  for (const s of [-0.72, 0.72]) {
    box(group, iron, 0.05, 0.42, 0.05, s, 0.21, 0.16);
    box(group, iron, 0.05, 0.42, 0.05, s, 0.21, -0.2);
    box(group, iron, 0.05, 0.04, 0.44, s, 0.41, -0.01);
    const back = box(group, iron, 0.05, 0.52, 0.035, s, 0.66, -0.29);
    back.rotation.x = -0.25;
    box(group, iron, 0.05, 0.035, 0.4, s, 0.62, 0);
    box(group, iron, 0.04, 0.2, 0.04, s, 0.52, 0.17);
  }
  parent.add(group);
}

/** Distancia del centro de la mesa al de cada silla. */
export const CHAIR_M = 0.74;
/** Medio campo de petanca: ancho y largo. */
export const COURT = { w: 1.6, l: 5 } as const;

/** Mobiliario de un corro: mesa con cuatro sillas o el bordillo del campo de petanca. */
/** Lo que se aparta de la mesa el pie de la sombrilla, en cada eje. */
const PARASOL = 0.92;

export function addGathering(parent: THREE.Object3D, mats: Materials, at: GatheringDef, y: number): void {
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  group.rotation.y = at.angle;
  parent.add(group);
  if (at.kind === 'petanca') {
    const curb = mats.surface('granite');
    for (const s of [-1, 1]) {
      box(group, curb, 0.14, 0.14, COURT.l * 2 + 0.28, s * (COURT.w + 0.07), 0.05, 0);
      box(group, curb, COURT.w * 2, 0.14, 0.14, 0, 0.05, s * (COURT.l + 0.07));
    }
    return;
  }
  if (at.kind !== 'terraza' && at.kind !== 'partida') return;
  const metal = mats.solid(0xb9bcbd, 0.32, 0.75);
  const game = at.kind === 'partida';
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.03, 28), game ? mats.cloth(0x3f5f48) : metal);
  top.position.y = 0.73;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10), metal);
  post.position.y = 0.37;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.03, 20), mats.solid(0x2a2d2c, 0.5, 0.55));
  foot.position.y = 0.015;
  for (const mesh of [top, post, foot]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const ivory = mats.solid(0xefe8d6, 0.4);
  if (game) {
    // Fichas a medio colocar.
    for (let i = 0; i < 9; i += 1) box(group, ivory, 0.028, 0.012, 0.056, -0.16 + (i % 5) * 0.07, 0.752, i < 5 ? 0 : 0.07).rotation.y = i % 3 === 0 ? 1.57 : 0;
  } else {
    for (const [x, z] of [[-0.14, 0.1], [0.12, -0.13], [0.17, 0.12]] as const) {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.11, 12), x > 0.15 ? ivory : mats.solid(0xd89a35, 0.2));
      glass.position.set(x, 0.8, z);
      group.add(glass);
    }
    box(group, ivory, 0.15, 0.012, 0.1, -0.03, 0.752, -0.02);
    // Sombrilla a un lado de la mesa, para que desde arriba se vea a quien se sienta.
    const tone = [0xf0e8d6, 0xe9dcc0, 0x3b6b57, 0xf0e8d6][Math.abs(Math.round(at.x * 3 + at.z)) % 4]!;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1.35, 0.5, 8), mats.cloth(tone));
    shade.position.set(PARASOL, 2.45, -PARASOL);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.7, 8), metal);
    mast.position.set(PARASOL, 1.35, -PARASOL);
    for (const mesh of [shade, mast]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    box(group, mats.surface('concrete'), 0.42, 0.1, 0.42, PARASOL, 0.05, -PARASOL);
  }
  const weave = mats.cloth(game ? 0x8a5f38 : 0x6f7d6a);
  for (let i = 0; i < 4; i += 1) {
    const chair = new THREE.Group();
    const a = (i * Math.PI) / 2;
    // La silla mira a la mesa.
    chair.position.set(Math.sin(a) * CHAIR_M, 0, Math.cos(a) * CHAIR_M);
    chair.rotation.y = a + Math.PI;
    group.add(chair);
    box(chair, weave, 0.42, 0.03, 0.4, 0, 0.45, 0);
    box(chair, weave, 0.4, 0.3, 0.025, 0, 0.74, -0.215).rotation.x = -0.12;
    for (const x of [-0.19, 0.19]) {
      box(chair, metal, 0.022, 0.45, 0.022, x, 0.225, 0.18);
      box(chair, metal, 0.022, 0.88, 0.022, x, 0.44, -0.2);
    }
  }
}

/** Huella de lo que estorba al pasar: la mesa y cada silla. */
export function gatheringSolids(at: GatheringDef, y: number): Solid[] {
  if (at.kind !== 'terraza' && at.kind !== 'partida') return [];
  const out: Solid[] = [{ poly: rectPolygon(at.x, at.z, 0.6, 0.6, at.angle), top: y + 0.75 }];
  for (let i = 0; i < 4; i += 1) {
    const p = rotate(0, CHAIR_M, at.angle + (i * Math.PI) / 2);
    out.push({ poly: rectPolygon(at.x + p.x, at.z + p.z, 0.36, 0.36, at.angle), top: y + 0.47 });
    const back = rotate(0, CHAIR_M + 0.21, at.angle + (i * Math.PI) / 2);
    out.push({ poly: rectPolygon(at.x + back.x, at.z + back.z, 0.42, 0.06, at.angle + (i * Math.PI) / 2), top: y + 0.9, airy: true });
  }
  return out;
}

export function propColliders(
  lamps: readonly LampDef[],
  benches: readonly (Vec2 & { angle: number })[],
  terrain: Terrain,
): Solid[] {
  return [
    ...lamps.flatMap((p) => lampSolids(p, terrain.heightAt(p.x, p.z))),
    ...benches.flatMap((p) => {
      const y = terrain.heightAt(p.x, p.z);
      const part = (x: number, z: number, w: number, d: number, top: number, airy?: true): Solid => {
        const at = rotate(x, z, p.angle);
        return { poly: rectPolygon(p.x + at.x, p.z + at.z, w, d, p.angle), top: y + top, ...(airy ? { airy } : {}) };
      };
      // Asiento, respaldo y reposabrazos; por entre las tablas se ve y se dispara.
      return [part(0, 0, 1.8, 0.5, 0.46), part(0, -0.295, 1.8, 0.14, 0.92, true), ...[-0.72, 0.72].map((x) => part(x, 0, 0.05, 0.4, 0.78, true))];
    }),
  ];
}
