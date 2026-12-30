import * as THREE from 'three';
import { pointInPolygon, rectPolygon, type Vec2 } from '../core/geom';
import { planSignals, type CarLight, type LitCrossing, type SignalPlan, type Signals, type StopLine, type WalkLight } from '../core/signals';
import type { Materials } from '../render/materials';
import { lotsOf, surfaceAt } from './chunks';
import type { Solid } from './structures';
import { isRoad, type ZoneDef } from './zone';

/** Cabeza de un semáforo: tres luces para los coches o dos para quien cruza. */
interface Head {
  of: { stop: StopLine } | { crossing: LitCrossing };
  /** Altura de la luz de abajo y rumbo al que mira. */
  y: number;
  face: number;
  /** Metros que sobresale del poste, hacia la calzada. */
  reach: number;
}

export interface SignalPost extends Vec2 {
  /** Hacia dónde queda la calzada: por ahí sale el brazo. */
  road: number;
  heads: Head[];
}

/** Franja de pintura en la que se detienen los coches. */
export interface StopPaint extends Vec2 {
  angle: number;
  left: number;
  right: number;
}

export interface SignalSet {
  plan: SignalPlan;
  posts: readonly SignalPost[];
  paint: readonly StopPaint[];
}

const STRIP_M = 32;
const STEP = 0.2;
const MAST_M = 5.1;
const sets = new WeakMap<ZoneDef, SignalSet>();

/** Semáforos de una zona, calculados una vez. */
export function signalsOf(zone: ZoneDef): SignalSet {
  let set = sets.get(zone);
  if (!set) sets.set(zone, set = layOut(zone));
  return set;
}

/** Dos calles que se juntan en ángulo cruzarían sus líneas de detención: cada una acaba donde topa con la otra. */
export function uncross(paint: StopPaint[]): void {
  paint.forEach((a, i) => {
    for (const b of paint.slice(i + 1)) {
      if (Math.hypot(a.x - b.x, a.z - b.z) > 20) continue;
      // La izquierda de quien llega con rumbo θ es (cos θ, −sin θ); a lo largo de ella corren las líneas.
      const [ax, az, bx, bz] = [Math.cos(a.angle), -Math.sin(a.angle), Math.cos(b.angle), -Math.sin(b.angle)];
      const cross = ax * bz - az * bx;
      if (Math.abs(cross) < 0.1) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const [s, t] = [(dx * bz - dz * bx) / cross, (dx * az - dz * ax) / cross];
      if (s < -a.right || s > a.left || t < -b.right || t > b.left) continue;
      if (s > 0) a.left = Math.max(0, s - 0.3);
      else a.right = Math.max(0, -s - 0.3);
      if (t > 0) b.left = Math.max(0, t - 0.3);
      else b.right = Math.max(0, -t - 0.3);
    }
  });
}

function layOut(zone: ZoneDef): SignalSet {
  const plan = planSignals(zone.roads, zone.signals ?? [], zone.zebras ?? []);
  const posts: SignalPost[] = [];
  /** Metros de calzada desde un punto hacia un rumbo; `null` si no acaba. */
  const kerb = (p: Vec2, way: number, most: number): number | null => {
    for (let d = 0; d < most; d += STEP) if (!isRoad(surfaceAt(zone, p.x + Math.sin(way) * d, p.z + Math.cos(way) * d))) return d;
    return null;
  };
  const step = (p: Vec2, way: number, d: number): Vec2 => ({ x: p.x + Math.sin(way) * d, z: p.z + Math.cos(way) * d });
  // Las manzanas, por la franja que ocupan de oeste a este.
  const strips = new Map<number, ReturnType<typeof lotsOf>>();
  for (const l of lotsOf(zone)) for (let i = Math.floor(l.x0 / STRIP_M); i * STRIP_M <= l.x1; i += 1) {
    const strip = strips.get(i);
    if (strip) strip.push(l);
    else strips.set(i, [l]);
  }
  const built = (p: Vec2): boolean => strips.get(Math.floor(p.x / STRIP_M))?.some((l) => p.x >= l.x0 && p.x <= l.x1 && p.z >= l.z0 && p.z <= l.z1 && pointInPolygon(p.x, p.z, l.def.poly)) ?? false;
  const free = (p: Vec2): boolean => !isRoad(surfaceAt(zone, p.x, p.z)) && !built(p);
  /** Aprovecha el poste que ya haya al lado. */
  const post = (at: Vec2, road: number, head: Head): void => {
    const near = posts.find((o) => Math.hypot(o.x - at.x, o.z - at.z) < 1.6);
    if (near) near.heads.push(head);
    else if (free(at)) posts.push({ ...at, road, heads: [head] });
  };
  const paint: StopPaint[] = [];
  for (const stop of plan.stops) {
    // Con el rumbo de la marcha, la derecha queda a −90°.
    const [toRight, toLeft] = [stop.angle - Math.PI / 2, stop.angle + Math.PI / 2];
    const right = kerb(stop, toRight, 9);
    const both = zone.roads.links.some((l) => l.to === zone.roads.links[stop.link]!.from && l.from === zone.roads.links[stop.link]!.to);
    const left = both ? null : kerb(stop, toLeft, 9);
    const wide = (right ?? 2) + (left ?? 2);
    paint.push({ x: stop.x, z: stop.z, angle: stop.angle, left: (left ?? 1.7) - 0.25, right: (right ?? 1.7) - 0.25 });
    const face = stop.angle + Math.PI;
    const ahead = step(stop, stop.angle, 0.7);
    if (right !== null) {
      const at = step(ahead, toRight, right + 0.5);
      post(at, toLeft, { of: { stop }, y: 2.35, face, reach: 0 });
      // En calle ancha, otro en alto sobre los carriles.
      if (wide > 6) post(at, toLeft, { of: { stop }, y: MAST_M - 0.75, face, reach: right + 0.4 });
    }
    if (left !== null && (wide > 6 || right === null)) post(step(ahead, toLeft, left + 0.5), toRight, { of: { stop }, y: 2.35, face, reach: 0 });
  }
  uncross(paint);
  for (const crossing of plan.crossings) {
    const { zebra } = crossing;
    for (const side of [-1, 1]) {
      const out = zebra.angle + (side * Math.PI) / 2;
      const middle = step(zebra, out, 0.5);
      const edge = kerb(middle, out, 10);
      if (edge === null) continue;
      // Al lado de las rayas, sin estorbar a quien cruza.
      for (const along of [-2.7, 2.7]) {
        const at = step(step(middle, out, edge + 0.55), zebra.angle, along);
        if (!free(at) && !posts.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < 1.6)) continue;
        post(at, out + Math.PI, { of: { crossing }, y: 2.05, face: out + Math.PI, reach: 0 });
        break;
      }
    }
  }
  return { plan, posts, paint };
}

const LENS = 0.24;
const RADIUS = 0.088;

/** Centro de una cabeza en el mundo y su sentido. */
function headAt(post: SignalPost, head: Head): { x: number; z: number; sin: number; cos: number } {
  const [sin, cos] = [Math.sin(head.face), Math.cos(head.face)];
  // La caja va por delante del poste y, si hay más de una, cada una mira a su lado.
  const out = head.reach > 0 ? 0 : 0.17;
  return { x: post.x + Math.sin(post.road) * head.reach + sin * out, z: post.z + Math.cos(post.road) * head.reach + cos * out, sin, cos };
}

const lensesOf = (head: Head): number => ('stop' in head.of ? 3 : 2);

export function addSignalPost(parent: THREE.Object3D, mats: Materials, post: SignalPost, y: number): void {
  const steel = mats.solid(0x8b9092, 0.45, 0.6);
  const black = mats.solid(0x17191a, 0.6);
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, h: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y + h, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const arm = Math.max(0, ...post.heads.map((h) => h.reach));
  const tall = arm > 0 ? MAST_M : Math.max(...post.heads.map((h) => h.y + lensesOf(h) * LENS + 0.12));
  add(new THREE.CylinderGeometry(arm > 0 ? 0.06 : 0.048, arm > 0 ? 0.09 : 0.055, tall, 12), steel, post.x, tall / 2, post.z);
  add(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 12), black, post.x, 0.14, post.z);
  if (arm > 0) {
    const [sin, cos] = [Math.sin(post.road), Math.cos(post.road)];
    const beam = add(new THREE.CylinderGeometry(0.042, 0.055, arm + 0.2, 10), steel, post.x + (sin * arm) / 2, MAST_M - 0.05, post.z + (cos * arm) / 2);
    beam.rotation.set(Math.PI / 2, 0, 0);
    beam.rotation.order = 'YXZ';
    beam.rotation.y = post.road;
  }
  for (const head of post.heads) {
    const at = headAt(post, head);
    const n = lensesOf(head);
    const middle = head.y + ((n - 1) * LENS) / 2;
    const shell = add(new THREE.BoxGeometry(0.25, n * LENS + 0.05, 0.16), black, at.x, middle, at.z);
    shell.rotation.y = head.face;
    if (n === 3) {
      const back = add(new THREE.BoxGeometry(0.42, n * LENS + 0.24, 0.02), black, at.x - at.sin * 0.03, middle, at.z - at.cos * 0.03);
      back.rotation.y = head.face;
    }
    for (let i = 0; i < n; i += 1) {
      const hood = add(new THREE.CylinderGeometry(RADIUS + 0.018, RADIUS + 0.018, 0.13, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8), mats.solid(0x202324, 0.7), at.x + at.sin * 0.14, head.y + i * LENS, at.z + at.cos * 0.14);
      hood.rotation.order = 'YXZ';
      hood.rotation.set(Math.PI / 2, head.face, 0);
    }
  }
}

export function signalSolids(post: SignalPost, y: number): Solid {
  return { poly: rectPolygon(post.x, post.z, 0.2, 0.2), top: y + 3 };
}

const DARK = { red: 0x2a0c0a, amber: 0x2a1c08, green: 0x08220f } as const;
const LIT = { red: 0xff3a26, amber: 0xffa51f, green: 0x2dff7e } as const;

/** Todas las luces de la zona, en una sola llamada de dibujo; solo se tocan las que cambian. */
export class SignalLamps {
  readonly root = new THREE.Group();
  private readonly lamps: THREE.InstancedMesh;
  private readonly glows: THREE.InstancedMesh;
  private readonly heads: { first: number; head: Head; shown: string; at: THREE.Matrix4[] }[] = [];
  private readonly color = new THREE.Color();

  constructor(private readonly signals: Signals, posts: readonly SignalPost[], groundAt: (x: number, z: number) => number, glow: THREE.Texture) {
    const list = posts.flatMap((post) => post.heads.map((head) => ({ post, head })));
    const count = list.reduce((n, { head }) => n + lensesOf(head), 0);
    this.lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(RADIUS, 16), new THREE.MeshBasicMaterial({ toneMapped: false }), Math.max(1, count));
    this.glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: glow, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), Math.max(1, list.length));
    this.lamps.count = count;
    this.glows.count = list.length;
    let first = 0;
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    for (const { post, head } of list) {
      const at = headAt(post, head);
      const y = groundAt(post.x, post.z);
      turn.setFromAxisAngle(up, head.face);
      const places: THREE.Matrix4[] = [];
      for (let i = 0; i < lensesOf(head); i += 1) {
        const place = (d: number): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(at.x + at.sin * d, y + head.y + i * LENS, at.z + at.cos * d), turn, one);
        this.lamps.setMatrixAt(first + i, place(0.085));
        places.push(place(0.17));
      }
      this.heads.push({ first, head, shown: '', at: places });
      first += lensesOf(head);
    }
    for (const mesh of [this.lamps, this.glows]) {
      mesh.frustumCulled = false;
      mesh.name = 'signal-lamps';
      this.root.add(mesh);
    }
    this.glows.renderOrder = 2;
    this.update(0);
  }

  /** `night` va de 0 a 1: de noche se nota más el resplandor. */
  update(night: number): void {
    const blink = this.signals.time % 0.8 < 0.45;
    let changed = false;
    this.heads.forEach((entry, index) => {
      const { of } = entry.head;
      const light: CarLight | WalkLight = 'stop' in of ? this.signals.light(of.stop) : this.signals.walk(of.crossing);
      const shown = light === 'flash' ? (blink ? 'go' : 'off') : light;
      if (shown === entry.shown) return;
      entry.shown = shown;
      changed = true;
      // De abajo arriba: verde, ámbar y rojo; en los de peatones, verde y rojo.
      const order = 'stop' in of ? (['green', 'amber', 'red'] as const) : (['green', 'red'] as const);
      const on = shown === 'go' ? 'green' : shown === 'stop' ? 'red' : shown;
      order.forEach((name, i) => this.lamps.setColorAt(entry.first + i, this.color.set(name === on ? LIT[name] : DARK[name])));
      const lens = order.findIndex((name) => name === on);
      this.glows.setMatrixAt(index, entry.at[Math.max(0, lens)]!);
      this.glows.setColorAt(index, lens < 0 ? this.color.set(0) : this.color.set(LIT[order[lens]!]));
    });
    (this.glows.material as THREE.MeshBasicMaterial).opacity = 0.18 + night * 0.62;
    if (!changed) return;
    this.lamps.instanceColor!.needsUpdate = true;
    this.glows.instanceColor!.needsUpdate = true;
    this.glows.instanceMatrix.needsUpdate = true;
  }
}
