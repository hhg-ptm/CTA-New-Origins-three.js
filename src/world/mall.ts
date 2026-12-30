import * as THREE from 'three';
import { pointInPolygon, segmentHitsPrism, segmentsCross, type Vec2 } from '../core/geom';
import { localBoard } from '../render/localSigns';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { box as soft, buildPlant, dinnerTable } from './kit';
import { lookFor } from './locals';
import type { LocalRoom } from './localRooms';
import { DOORS_M, LANES, mallAxes, mallPoint, mallQuad, mallRing, mallSolids, pillarsOf, PORTALS, restPieces, slotsOf, UNIT_M, within, type Facing, type MallDef, type MallUnit, type Rect } from './mallPlan';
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
/** Locales abiertos a la galería, sin luna. */
const OPEN: ReadonlySet<string> = new Set(['phone', 'perfume', 'pastry', 'icecream', 'tea', 'sandwich', 'pizza']);
/** Alto del dintel de los escaparates. */
const GLASS_TOP = 2.75;
const TURN: Record<Facing, number> = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

const TUBE = new THREE.MeshBasicMaterial({ color: 0xfff3dc });

const CEILING = new THREE.MeshBasicMaterial({ color: 0xb9b3a8 });
/** Bóveda por dentro y su lucernario. */
const VAULT = new THREE.MeshBasicMaterial({ color: 0xcfd0ca });
const SKYLIGHT = new THREE.MeshBasicMaterial({ color: 0xe4eef0 });

/** Colores de la fachada: bloque arena con hiladas granates, bloque blanco a la avenida y acero verde agua. */
const SAND = 0xd3b98f;
const MAROON = 0x8d5a4e;
const CHALK = 0xe6e5df;
const TEAL = 0x3f9a98;

/** Cotas de la fachada de la calle Londres, medidas a pie de calle: van a nivel aunque la acera suba. */
const BANDS = [[10.05, 0.2], [10.45, 0.2], [12.35, 0.3]] as const;
const LADDER = [10.95, 12.05] as const;
/** Lamas de ventilación del aparcamiento: las claras de arriba, y desde dónde son oscuras. */
const LOUVRE = [5.55, 6.75] as const;
/** Pilares de la calle Londres: uno cada tantos metros, hasta donde acaba el aparcamiento. */
const POSTS = { from: 8.9, every: 7.9, to: 163 } as const;
/** Portones de las salidas de emergencia y armarios de contadores. */
const EXITS = [26.8, 60, 107] as const;
const METERS = [18.2, 24.8] as const;

/** Recuadros que quedan de unos al quitarles otros. */
function without(rects: readonly Rect[], holes: readonly Rect[]): Rect[] {
  return holes.reduce<Rect[]>((left, [a, b, c, d]) => left.flatMap(([u0, v0, u1, v1]): Rect[] => {
    if (a >= u1 || c <= u0 || b >= v1 || d <= v0) return [[u0, v0, u1, v1]];
    const [m0, m1] = [Math.max(v0, b), Math.min(v1, d)];
    const pieces: Rect[] = [[u0, v0, u1, m0], [u0, m1, u1, v1], [u0, m0, Math.max(u0, a), m1], [Math.min(u1, c), m0, u1, m1]];
    return pieces.filter((r) => r[2] - r[0] > 0.02 && r[3] - r[1] > 0.02);
  }), [...rects]);
}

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
  private readonly sides: (Cut & { out: Vec2; runs: [Vec2, Vec2][] })[] = [];
  /** Todo lo de la planta de tiendas, y lo del aparcamiento. */
  private readonly upper = new THREE.Group();
  private readonly cellar = new THREE.Group();
  /** Tapa de lo macizo del sótano: solo hace falta estando en él. */
  private readonly lid = new THREE.Group();
  /** Lo alto de los pilares: desde arriba taparía los coches, y a ras de suelo falta. */
  private readonly shafts = new THREE.Group();
  private entire = false;
  private readonly cellarWalls: (Cut & { out: Vec2 })[] = [];
  private readonly goods = new THREE.Group();
  private readonly shops: Shop[] = [];
  private level: Level = 'far';
  private peeks = false;
  /** De quien juega a la cámara, en los ejes del centro. */
  private readonly view = { u: 0, v: 0, blocked: false };
  /** Muros que la mirada cruza de espaldas: el contorno tiene entrantes. */
  private readonly crossed = new Set<Vec2>();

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
    this.cellar.add(this.lid, this.shafts);
    this.solids = mallSolids(def);
    this.shell();
    this.cover();
    this.porch();
    this.mouth();
  }

  /** Lo de dentro, en un segundo paso, y fundirlo todo. */
  finish(): void {
    for (const _ of this.finishing());
  }

  /** Lo mismo, cediendo el paso entre pieza y pieza. */
  *finishing(): Generator<void, void, void> {
    this.pave();
    yield;
    for (const unit of this.def.units) {
      this.shop(unit);
      yield;
    }
    this.rests();
    this.travelator();
    yield;
    this.garage();
    yield;
    for (const g of [this.roof, this.gate.full, this.gate.stub, this.goods, this.lid, this.shafts, ...this.sides.flatMap((s) => [s.full, s.stub]), ...this.cellarWalls.flatMap((s) => [s.full, s.stub]), ...this.shops.flatMap((s) => [s.full, s.stub])]) {
      this.fuse(g);
      yield;
    }
    this.fuse(this.upper, new Set<THREE.Object3D>([this.goods, ...this.shops.flatMap((s) => [s.full, s.stub])]));
    this.fuse(this.cellar, new Set<THREE.Object3D>([this.lid, this.shafts, ...this.cellarWalls.flatMap((s) => [s.full, s.stub])]));
    this.setHidden(false);
  }

  bounds(): THREE.Sphere {
    return new THREE.Sphere(new THREE.Vector3(this.middle.x, this.def.floor, this.middle.z), this.size + 12);
  }

  private fuse(g: THREE.Group, keep: ReadonlySet<THREE.Object3D> = new Set()): void {
    bakeMetricUv(g);
    mergeStatic(g, this.mats.paintwork, keep);
    g.traverse((o) => { if (o instanceof THREE.Mesh && (o.material === this.mats.pane || o.material instanceof THREE.MeshBasicMaterial)) o.castShadow = false; });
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

  /** Hasta dónde sube el muro en ese punto: la ampliación es más alta que la parte vieja, y a poniente queda una franja baja. */
  private topAt(u: number, front: boolean): number {
    const { def } = this;
    return u < def.west ? def.floor + 0.6 : u < def.seam ? def.top : front && u > 168 ? def.front : def.low;
  }

  /** Muros de fuera, uno por lado del contorno, agrupados por donde miran. */
  private shell(): void {
    const { def, mats } = this;
    const sand = mats.block(SAND);
    const chalk = mats.block(CHALK);
    const cap = mats.solid(0xd9d6cc, 0.7);
    const at = (out: Vec2): (typeof this.sides)[number] => {
      let side = this.sides.find((s) => s.out.x === out.x && s.out.z === out.z);
      if (!side) this.sides.push(side = { ...this.cut(this.root), out, runs: [] });
      return side;
    };
    const { gate } = def;
    // Además del contorno, los muros altos que quedan detrás de lo bajo.
    const inner: [Vec2, Vec2][] = [
      [{ x: def.west, z: 102.2 }, { x: def.west, z: 64.2 }],
      [{ x: gate[0], z: gate[3] }, { x: gate[2], z: gate[3] }],
      [{ x: gate[2], z: gate[3] }, { x: gate[2], z: gate[1] }],
    ];
    for (const [a, b, back] of [...def.ring.map((p, i) => [p, def.ring[(i + 1) % def.ring.length]!, false] as const), ...inner.map(([p, q]) => [p, q, true] as const)]) {
      const [du, dv] = [b.x - a.x, b.z - a.z];
      const long = Math.hypot(du, dv);
      // El contorno va con el fondo a la derecha: la calle queda a la izquierda.
      const [nu, nv] = [dv / long, -du / long];
      const out = Math.abs(nu) > Math.abs(nv) ? { x: Math.sign(nu), z: 0 } : { x: 0, z: Math.sign(nv) };
      const { full, stub, runs } = at(out);
      runs.push([a, b]);
      const wall = new THREE.Group();
      const low = new THREE.Group();
      for (const [g, to] of [[wall, full], [low, stub]] as const) {
        // En sus ejes, +X corre de `b` a `a` y +Z mira a la calle.
        g.position.set(b.x, 0, b.z);
        g.rotation.y = Math.atan2(nu, nv);
        to.add(g);
      }
      const north = !back && out.z === -1 && a.z < 0.1;
      const feet = [0, 0.25, 0.5, 0.75, 1].map((k) => { const p = mallPoint(def, a.x + du * k + nu * 0.4, a.z + dv * k + nv * 0.4); return this.ground(p.x, p.z); });
      const base = back ? def.floor - 0.4 : Math.min(...feet) - 0.8;
      const skin = out.z === -1 || out.x === 1 || (back && out.z !== 0) || (a.x < 1 && b.x < 1 && b.z < 1) ? sand : chalk;
      const front = out.z === -1 || out.x === 1;
      // Se parte donde cambia de altura; en la fachada principal, además, en los huecos.
      const u = (x: number): number => b.x + ((a.x - b.x) * x) / long;
      const breaks = [def.west, def.seam, 168, ...(north ? [gate[2], def.porch.u0, def.porch.u1] : [])].map((k) => (Math.abs(du) < 1 ? -1 : ((k - b.x) / (a.x - b.x)) * long)).filter((x) => x > 0.05 && x < long - 0.05).sort((p, q) => p - q);
      // El costado de la boca del aparcamiento es bajo hasta el retranqueo.
      const corner = !back && b.x === 0 && b.z === 0;
      if (corner) breaks.push(gate[3]);
      let from = 0;
      for (const to of [...breaks, long]) {
        const mid = u((from + to) / 2);
        const [w, c] = [to - from, (from + to) / 2];
        const top = this.topAt(mid, front);
        from = to;
        if ((north && mid < gate[2]) || (corner && c < gate[3])) continue;
        // Encima de las puertas sigue el muro, detrás del pórtico.
        const gap = north && mid > def.porch.u0 && mid < def.porch.u1;
        if (gap) continue;
        this.box(wall, skin, w, top - base, 0.36, c, (top + base) / 2, -0.16);
        this.box(low, skin, w, def.floor + CUT - base, 0.36, c, (def.floor + CUT + base) / 2, -0.16);
        this.box(wall, cap, w + 0.1, 0.16, 0.46, c, top + 0.06, -0.16);
      }
      if (back) continue;
      if (north) this.northFace(wall, long);
      else if (out.x === 1 && a.x > 230) this.eastFace(wall, long, a);
      else if (out.z === -1 && a.x > 230) this.serviceFace(wall, long);
      else if (out.z === 1 && long > 40) this.southFace(wall, b.x);
      else if (out.x === -1 && long > 20) this.columns(wall, Array.from({ length: Math.floor(long / 8) }, (_, i) => 4 + i * 8), base, this.topAt(a.x, false) - 0.6);
    }
  }

  /** Pilares de acero verde agua: un tubo y, arriba, dos cuñas abiertas que sobresalen del peto. */
  private columns(g: THREE.Group, spots: readonly number[], foot: number, top: number, color = TEAL): void {
    const steel = this.mats.solid(color, 0.5, 0.25);
    for (const x of spots) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, top - 0.9 - foot, 12), steel);
      pole.position.set(x, (top - 0.9 + foot) / 2, 0.42);
      pole.castShadow = pole.receiveShadow = true;
      g.add(pole);
      this.box(g, steel, 0.5, 1.2, 0.42, x, top - 0.55, 0.42);
      for (const s of [-1, 1]) {
        // Cuña hueca: estrecha abajo y ancha arriba, vencida hacia fuera.
        const shape = new THREE.Shape([new THREE.Vector2(s * 0.12, 0), new THREE.Vector2(s * 0.34, 0), new THREE.Vector2(s * 1.02, 1.5), new THREE.Vector2(s * 0.2, 1.5)]);
        const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: false }), steel);
        wedge.position.set(x, top - 0.3, 0.12);
        wedge.castShadow = wedge.receiveShadow = true;
        g.add(wedge);
      }
    }
  }

  /** Hiladas de color a lo largo de un paño. */
  private bands(g: THREE.Group, x0: number, x1: number): void {
    for (const [y, h] of BANDS) this.box(g, this.mats.block(MAROON), x1 - x0, h, 0.03, (x0 + x1) / 2, y, 0.02);
  }

  /** La de la calle Londres: bloque arena con hiladas granates, la escalera blanca que corre entre los pilares y las lamas del aparcamiento abajo. */
  private northFace(g: THREE.Group, long: number): void {
    const { def, mats } = this;
    const { porch, gate } = def;
    const white = mats.solid(0xf1f1ec, 0.5, 0.15);
    const x = (u: number): number => long - u;
    this.bands(g, x(porch.u0 - 0.4), x(gate[2]));
    this.bands(g, 0, x(porch.u1 + 0.6));
    const posts: number[] = [];
    for (let u: number = POSTS.from; u < POSTS.to; u += POSTS.every) posts.push(u);
    for (const u of posts) this.columns(g, [x(u)], this.street(u) - 0.1, this.topAt(u + 0.1, true) - 0.2);
    // Escalera tumbada: dos largueros y un montante cada metro y pico. Junto a la entrada hace una onda.
    const wave = (u: number): number => (u < 165 ? 0 : 0.5 * Math.sin(((u - 165) / 16.3) * Math.PI * 1.5));
    const rung = 1.16;
    for (let u = 9; u < 181.3 - rung / 2; u += rung) {
      const [p, q] = [u, Math.min(u + rung, 181.3)];
      for (const y of LADDER) this.bar(g, white, [x(p), y + wave(p), 0.62], [x(q), y + wave(q), 0.62], 0.12, 0.14);
      this.box(g, white, 0.09, LADDER[1] - LADDER[0], 0.1, x(p), (LADDER[0] + LADDER[1]) / 2 + wave(p), 0.62);
    }
    this.box(g, white, 0.12, 1.24, 0.12, x(181.3), (LADDER[0] + LADDER[1]) / 2 + wave(181.3), 0.62);
    for (const u of [167, 172, 177, 181]) this.box(g, white, 0.1, 0.12, 0.6, x(u), LADDER[0] + wave(u), 0.3);
    // Lamas: rosadas arriba y, debajo, sobre el hueco oscuro.
    const pink = mats.solid(0xc79a8a, 0.75);
    const dark = mats.solid(0x25262a, 0.8);
    const shade = mats.solid(0x9a7268, 0.8);
    const [y0, y1] = LOUVRE;
    for (let u = gate[2] + 0.4; u < POSTS.to; u += POSTS.every) {
      const end = Math.min(u + POSTS.every, POSTS.to);
      const foot = Math.min(this.street(u), this.street(end)) - 0.1;
      const [w, c] = [end - u, x((u + end) / 2)];
      this.box(g, pink, w, y1 - y0, 0.05, c, (y0 + y1) / 2, 0.02);
      for (let y = y0 + 0.08; y < y1; y += 0.16) this.box(g, pink, w, 0.09, 0.07, c, y, 0.07);
      if (y0 - foot < 0.3) continue;
      this.box(g, dark, w, y0 - foot, 0.04, c, (y0 + foot) / 2, 0.02);
      for (let y = y0 - 0.12; y > foot + 0.05; y -= 0.2) this.box(g, shade, w, 0.07, 0.07, c, y, 0.07);
    }
    // Salidas de emergencia: tres hojas grises en su marco, y los contadores al lado.
    const [steel, leaf] = [mats.solid(0x7d8388, 0.55, 0.3), mats.solid(0x9da3a2, 0.5, 0.3)];
    for (const u of EXITS) {
      const y = this.street(u);
      this.box(g, steel, 3.7, 2.75, 0.24, x(u), y + 1.35, 0.08);
      for (const k of [-1, 0, 1]) this.box(g, leaf, 0.92, 2.2, 0.05, x(u) + k * 0.95, y + 1.12, 0.21);
      for (const k of [-0.62, 0.62]) this.box(g, mats.surface('dark'), 0.05, 0.16, 0.04, x(u) + k * 0.95, y + 1.05, 0.25);
    }
    const [m0, m1] = METERS;
    this.box(g, steel, m1 - m0, 1.5, 0.3, x((m0 + m1) / 2), this.street(m0) + 0.7, 0.1);
    for (let u = m0 + 0.42; u < m1; u += 0.8) {
      this.box(g, leaf, 0.72, 1.2, 0.04, x(u), this.street(m0) + 0.78, 0.26);
      for (const k of [0.3, 0.4, 0.5]) this.box(g, steel, 0.5, 0.03, 0.03, x(u), this.street(m0) + 0.7 + k, 0.29);
    }
    // Zócalo de pieza estriada desde donde acaban las lamas, y un portón retranqueado.
    const ribbed = mats.plasterTinted(0xb79b76);
    const foot = this.street(POSTS.to) - 0.1;
    this.box(g, ribbed, porch.u0 - 0.4 - POSTS.to, 9.7 - foot, 0.05, x((porch.u0 - 0.4 + POSTS.to) / 2), (9.7 + foot) / 2, 0.02);
    this.box(g, ribbed, long - porch.u1 - 0.6, 9.7 - this.street(210) + 0.1, 0.05, (long - porch.u1 - 0.6) / 2, (9.6 + this.street(210)) / 2, 0.02);
    this.box(g, mats.solid(0x3a342e, 0.9), 2.1, 2.9, 0.06, x(170.5), this.street(170.5) + 1.45, 0.06);
    this.box(g, mats.solid(0x8a7a64, 0.7), 1.7, 2.3, 0.05, x(170.5), this.street(170.5) + 1.15, 0.1);
    // Escaparate del diner a la calle: marco negro, luna oscura y la puerta roja.
    const [d0, d1] = [180.2, 185.6];
    const s = this.street(183);
    this.box(g, mats.solid(0x1d1e20, 0.5, 0.2), d1 - d0, 3.7, 0.12, x((d0 + d1) / 2), s + 1.85, 0.06);
    this.box(g, mats.solid(0x39332f, 0.1, 0.45), d1 - d0 - 1.6, 3.2, 0.04, x(d0 + (d1 - d0 - 1.6) / 2 + 0.1), s + 1.85, 0.14);
    for (let k = 1; k < 3; k += 1) this.box(g, mats.solid(0x1d1e20, 0.5, 0.2), 0.08, 3.4, 0.06, x(d0 + k * 1.3), s + 1.85, 0.16);
    this.box(g, mats.solid(0xb3282a, 0.4, 0.1), 1.2, 2.9, 0.05, x(d1 - 0.8), s + 1.5, 0.15);
    this.sign(g, 'Diner 86', { board: null, ink: '#e8382f', font: 'heavy' }, 2.6, 0.5, x(d0 + 2), s + 3.15, 0.18);
    // Cartelón de la esquina de levante y sus apliques.
    this.box(g, mats.solid(0x2a2c30, 0.5, 0.2), 5, 5, 0.1, x(222), 10.6, 0.08);
    this.box(g, mats.solid(0xf3f2ec, 0.6), 4.7, 4.7, 0.06, x(222), 10.6, 0.12);
    this.arches(g, x(222), 10.5, 0.17, 1.1);
    this.sign(g, 'Tu centro de siempre', { board: null, ink: '#2b3338', font: 'narrow' }, 4.2, 0.6, x(222), 9.1, 0.17);
    for (const u of [212, 217.5, 226.5, 231]) this.lamp(g, x(u), def.front - 1);
  }

  /** Aplique de brazo corto. */
  private lamp(g: THREE.Group, x: number, y: number): void {
    const iron = this.mats.solid(0x2a2c30, 0.5, 0.4);
    this.box(g, iron, 0.06, 0.06, 0.5, x, y, 0.25);
    this.box(g, iron, 0.3, 0.12, 0.22, x, y - 0.06, 0.52);
  }

  /** Letras o tablero de los de los locales. */
  private sign(g: THREE.Object3D, text: string, look: Parameters<typeof localBoard>[1], w: number, h: number, x: number, y: number, z: number, back = false): void {
    const face = localBoard(text, look, w, h);
    if (!face) return;
    face.position.set(x, y, z);
    if (back) face.rotation.y = Math.PI;
    g.add(face);
  }

  /** Emblema del centro: un puente de dos ojos, en acero verde. */
  private arches(g: THREE.Object3D, x: number, y: number, z: number, r: number): void {
    const steel = this.mats.solid(0x2fae9a, 0.4, 0.2);
    const thick = r * 0.17;
    for (const [k, size] of [[-0.95, 0.62], [0.6, 1]] as const) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r * size - thick / 2, thick / 2, 6, 20, Math.PI), steel);
      arc.position.set(x + k * r, y - r * 0.25, z);
      arc.castShadow = true;
      g.add(arc);
      for (const s of [-1, 1]) this.box(g, steel, thick, r * 0.6, thick, x + k * r + s * (r * size - thick / 2), y - r * 0.55, z);
    }
  }

  private street(u: number): number {
    const p = mallPoint(this.def, u, -0.6);
    return this.ground(p.x, p.z);
  }

  /** La del vial de servicio: el mismo bloque, con los pilares pasado el quiebro. */
  private eastFace(g: THREE.Group, long: number, a: Vec2): void {
    const { def, mats } = this;
    this.bands(g, 0, long);
    if (a.z > 20) this.columns(g, Array.from({ length: 6 }, (_, i) => 1.4 + i * 8.6), def.floor - 1.2, def.front - 0.2);
    else {
      this.box(g, mats.solid(0x3b3530, 0.8), 1.5, 2.5, 0.06, 1.6, 8.4, 0.03);
      for (const x of [6, 14, 22]) this.lamp(g, x, def.front - 1);
    }
  }

  /** El quiebro del vial: celosía de lamas arriba y las puertas de servicio debajo. */
  private serviceFace(g: THREE.Group, long: number): void {
    const { mats } = this;
    this.bands(g, 0, long);
    const [cream, dark] = [mats.solid(0xd8c8a4, 0.7), mats.solid(0x6a5c48, 0.9)];
    this.box(g, dark, long - 0.8, 2.6, 0.05, long / 2, 11.4, 0.03);
    for (let x = 0.5; x < long - 0.4; x += 0.2) this.box(g, cream, 0.09, 2.6, 0.12, x, 11.4, 0.08);
    this.box(g, dark, long - 0.5, 2.5, 0.05, long / 2, 8.35, 0.02);
    for (const [x, w] of [[1.1, 1.5], [3.2, 2.2]] as const) this.box(g, cream, w, 2.3, 0.06, x, 8.25, 0.06);
  }

  /** La de la avenida: bloque blanco, torreones grises de ventilación, rejas del aparcamiento, huecos corridos arriba y escaleras de salida rojas. `u0`, donde empieza. */
  private southFace(g: THREE.Group, u0: number): void {
    const { def, mats } = this;
    const x = (u: number): number => u - u0;
    const main = u0 < 0;
    const steel = mats.solid(0x4a4f54, 0.6, 0.3);
    const dark = mats.solid(0x2c2f33, 0.85);
    const chalk = mats.solid(CHALK, 0.8);
    const foot = def.cellar - 2.6;
    for (const u of main ? [5.8, 24.4, 31.2, 59.5, 66, 86.5, 93, 115] : [145, 152.5, 160, 175, 183]) this.columns(g, [x(u)], main ? foot : def.cellar + 0.4, this.topAt(u, false) - 0.2, 0x3a9a94);
    // Rejas del aparcamiento, a media altura.
    for (const [a, b] of main ? [[19, 37.6], [59.8, 73], [106, 119]] : [[141.5, 151], [161, 173.5]]) {
      this.box(g, dark, b! - a!, 2, 0.05, x((a! + b!) / 2), 5, 0.02);
      for (let u = a! + 0.15; u < b!; u += 0.42) this.box(g, steel, 0.05, 2, 0.07, x(u), 5, 0.07);
      for (const y of [4.02, 5.98]) this.box(g, steel, b! - a!, 0.09, 0.1, x((a! + b!) / 2), y, 0.07);
    }
    // Huecos corridos de la planta alta, con sus pilares blancos.
    for (const [a, b] of main ? [[80, 100.6], [107.4, 120.4]] : [[153, 171]]) {
      this.box(g, dark, b! - a!, 2.4, 0.05, x((a! + b!) / 2), 9.9, 0.02);
      for (let u = a!; u <= b! + 0.1; u += (b! - a!) / Math.round((b! - a!) / 5)) this.box(g, chalk, 0.35, 2.4, 0.12, x(u), 9.9, 0.06);
    }
    for (const u of main ? [15, 45.5, 76, 104] : [138.8]) this.turret(g, x(u), this.topAt(u, false));
    for (const u of main ? [52.6, 83, 111] : [156]) this.stairs(g, x(u), 8.1, foot + (main ? 0 : 3), 1);
    if (!main) return;
    this.stairs(g, x(3.4), 8.1, foot + 1, -1);
    for (const u of [0.2, 9.8, 13.2, 17.2]) this.box(g, dark, 1, 0.8, 0.06, x(u), 9, 0.02);
    // Escala de gato con su puerta.
    this.box(g, mats.solid(0x3f4a66, 0.6), 0.9, 1.5, 0.06, x(20.8), 9.1, 0.03);
    this.box(g, mats.solid(0xb8864a, 0.7), 1.7, 0.4, 0.8, x(20.8), 8.15, 0.4);
    for (const k of [-0.2, 0.2]) this.box(g, steel, 0.05, 5.6, 0.05, x(21.8) + k, 5.4, 0.35);
    for (let y = 2.9; y < 8.1; y += 0.4) this.box(g, steel, 0.4, 0.04, 0.04, x(21.8), y, 0.35);
    // El nombre, en letras sueltas sobre el peto.
    const w = 16;
    this.sign(g, 'ruta de la plata', { board: null, ink: '#2b3338', font: 'narrow' }, w, w / 6.4, x(63.5), def.top + 2.1, 0.1);
    this.arches(g, x(73.6), def.top + 2, 0.1, 1.05);
    for (const y of [1.25, 2.9]) this.box(g, steel, w + 1, 0.07, 0.07, x(64.5), def.top + y, 0);
    for (let u = 56.5; u < 74; u += 2.4) this.bar(g, steel, [x(u), def.top, -0.7], [x(u), def.top + 2.9, 0], 0.06);
    // Banderola vertical, que asoma por encima de la cubierta.
    this.box(g, mats.solid(0x343a44, 0.5, 0.2), 1.9, 11, 0.5, x(7.9), 12.4, 0.95);
    for (const y of [8, 12, 15]) this.box(g, steel, 0.14, 0.14, 0.7, x(7.9), y, 0.35);
    const face = localBoard('ruta de la plata', { board: null, ink: '#f2f2ee', font: 'narrow' }, 8.6, 1.34);
    if (face) {
      face.position.set(x(7.9), 11.6, 1.22);
      face.rotation.z = -Math.PI / 2;
      g.add(face);
    }
    this.arches(g, x(7.9), 16.9, 1.24, 0.5);
  }

  /** Torreón de ventilación: cajón gris volado y, encima, la chimenea ochavada con sus rejillas redondas. */
  private turret(g: THREE.Group, x: number, top: number): void {
    const { mats } = this;
    const grey = mats.solid(0x9b9ca3, 0.85);
    this.box(g, grey, 6.8, 4.1, 2.7, x, 6.2, 1.35);
    this.box(g, mats.solid(0x6d6e75, 0.85), 7, 0.16, 2.9, x, 8.3, 1.4);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, top + 0.9 - 8.3, 8).rotateY(Math.PI / 8), grey);
    shaft.position.set(x, (top + 0.9 + 8.3) / 2, 0.7);
    shaft.castShadow = shaft.receiveShadow = true;
    g.add(shaft);
    const slats = mats.solid(0x55575d, 0.8);
    for (const a of [-Math.PI / 4, 0, Math.PI / 4]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18).rotateX(Math.PI / 2).rotateY(a), slats);
      disc.position.set(x + Math.sin(a) * 1.36, top - 0.3, 0.7 + Math.cos(a) * 1.36);
      g.add(disc);
    }
  }

  /** Escalera de salida de dos tramos, roja, con barandilla gris. Baja hacia `way`. */
  private stairs(g: THREE.Group, x: number, top: number, foot: number, way: 1 | -1): void {
    const { mats } = this;
    const red = mats.solid(0xa63f2c, 0.6, 0.1);
    const rail = mats.solid(0xa9afb2, 0.5, 0.4);
    const half = (top + foot) / 2;
    const run = 4.6;
    this.box(g, mats.solid(0x596068, 0.6), 1, 2.1, 0.06, x, top + 1.05, 0.03);
    this.box(g, red, 2.2, 0.22, 1.7, x, top - 0.11, 0.95);
    this.box(g, red, 1.6, 0.2, 3, x + way * (run + 1.8), half - 0.1, 1.6);
    const flights = [[x + way * 1.1, top, x + way * (run + 1.1), half, 0.8], [x + way * (run + 1.1), half, x + way * 1.1, foot, 2.3]] as const;
    for (const [p, y0, q, y1, z] of flights) {
      for (const k of [-0.62, 0.62]) {
        this.bar(g, red, [p, y0 - 0.15, z + k], [q, y1 - 0.15, z + k], 0.08, 0.3);
        this.bar(g, rail, [p, y0 + 0.95, z + k], [q, y1 + 0.95, z + k], 0.05);
        for (let i = 0; i <= 4; i += 1) this.box(g, rail, 0.04, 1, 0.04, p + ((q - p) * i) / 4, y0 + ((y1 - y0) * i) / 4 + 0.45, z + k);
      }
      const n = Math.round((y0 - y1) / 0.2);
      for (let i = 0; i < n; i += 1) this.box(g, rail, run / n + 0.03, 0.04, 1.2, p + ((q - p) * (i + 0.5)) / n, y0 + ((y1 - y0) * (i + 1)) / n + 0.02, z);
    }
    for (const [k, z] of [[-1, 1.75], [1, 1.75]] as const) this.box(g, rail, 0.05, 1, 0.05, x + k, top + 0.5, z);
    this.box(g, rail, 2.2, 0.05, 0.05, x, top + 1, 1.75);
    for (const [px, pz, y] of [[x, 1.7, top], [x + way * (run + 1.8), 3, half]] as const) this.box(g, red, 0.16, y - foot + 0.6, 0.16, px, (y + foot - 0.6) / 2, pz);
  }

  /** Boca del aparcamiento, en la esquina: cuerpo bajo, tablero azul, barra de gálibo y el poste con la P. */
  private mouth(): void {
    const { def, mats, roof } = this;
    const [u0, v0, u1, v1] = def.gate;
    const c = (u0 + u1) / 2;
    const g = this.sides.find((s) => s.out.z === -1)!.full;
    const navy = mats.solid(0x232c55, 0.5);
    this.slab(roof, mats.solid(0x8a7058, 0.92), [u0, v0 + 0.2, u1, v1], 7.35, 7.6);
    this.slab(g, navy, [u0 - 0.1, v0 - 0.35, u1, v0 + 0.05], 6.45, 7.75);
    this.slab(g, mats.solid(0xa07a4e, 0.8), [u0, v0 - 0.2, u1, v0 + 0.3], 6.15, 6.45);
    this.slab(g, mats.block(0xc9a08c), [u0 - 0.35, v0 - 0.3, u0, v0 + 9.8], 3.2, 7.7);
    // La fachada mira a la calle: los tableros van de espaldas a los ejes.
    this.sign(g, 'BIENVENIDOS', { board: null, ink: '#ffffff', font: 'narrow' }, 4.4, 0.7, c - 0.3, 7.1, v0 - 0.37, true);
    const white = mats.solid(0xf4f4ef, 0.5);
    this.slab(g, white, [u1 - 1.15, v0 - 0.38, u1 - 0.25, v0 - 0.34], 6.65, 7.55);
    this.sign(g, 'P', { board: null, ink: '#232c55', font: 'heavy' }, 5.4, 0.68, u1 - 0.7, 7.1, v0 - 0.4, true);
    for (const [i, u] of [u0 + 0.45, u0 + 1.1].entries()) {
      for (const [r, mat, z] of [[0.28, mats.solid(0xc4372c, 0.5), 0.37], [0.2, white, 0.39]] as const) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.03, 20).rotateX(Math.PI / 2), mat);
        disc.position.set(u, 7.1, v0 - z);
        g.add(disc);
      }
      this.sign(g, i ? '1,9' : '20', { board: null, ink: '#1d1e20', font: 'narrow' }, 1.9, 0.24, u, 7.1, v0 - 0.42, true);
    }
    for (let k = 0; k < 11; k += 1) this.slab(g, k % 2 ? white : mats.solid(0xc4372c, 0.6), [u0 + 0.3 + (k * (u1 - u0 - 0.6)) / 11, v0 - 0.5, u0 + 0.3 + ((k + 1) * (u1 - u0 - 0.6)) / 11, v0 - 0.42], 5.92, 6.02);
    // Poste blanco de la esquina, con el disco de la P por las dos caras.
    this.slab(g, white, [u0 - 1.5, v0 - 0.6, u0 - 0.5, v0 - 0.1], 3, 11.6);
    for (const s of [-1, 1]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 28).rotateX(Math.PI / 2), white);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.14, 28).rotateX(Math.PI / 2), mats.solid(TEAL, 0.5));
      for (const o of [disc, face]) {
        o.position.set(u0 - 1, 9.9, v0 - 0.35 + s * 0.32);
        g.add(o);
      }
      this.sign(g, 'P', { board: null, ink: '#ffffff', font: 'heavy' }, 7.4, 0.95, u0 - 1, 9.9, v0 - 0.35 + s * 0.41, s < 0);
    }
  }

  // --------------------------------------------------------------- cubierta

  /** Blanca en la ampliación y parda en la parte vieja, con las bóvedas acristaladas y la maquinaria. */
  private cover(): void {
    const { def, mats, roof } = this;
    const domes = def.vaults.map(({ u0, u1, v, half }): Rect => [u0 + 0.4, v - half * 0.7, u1 - 0.4, v + half * 0.7]);
    /** La ampliación es más alta. */
    const [high, y] = [def.top - 0.7, def.low - 0.7];
    const roofAt = (u: number): number => (u < def.seam ? high : y);
    const [, , g2, g3] = def.gate;
    // El cuerpo de la boca del aparcamiento queda aparte, y el pórtico se cubre solo.
    const { u0: p0, u1: p1, deep } = def.porch;
    const ring = [{ x: g2, z: 0 }, { x: p0, z: 0 }, { x: p0, z: deep }, { x: p1, z: deep }, { x: p1, z: 0 }, ...def.ring.slice(1), { x: 0.1, z: g3 }, { x: g2, z: g3 }];
    // Las tapas siguen el contorno: el triángulo sale de la forma.
    const tier = (from: number, to: number, mat: THREE.Material): void => {
      const pts = ring.map((p) => new THREE.Vector2(THREE.MathUtils.clamp(p.x, from, to), p.z)).filter((p, i, all) => !p.equals(all[(i + 1) % all.length]!));
      const shape = new THREE.Shape(pts);
      // Bajo las bóvedas está abierta: por ahí entra la luz a las galerías.
      for (const [a, b, c, d] of domes) if (a > from && c < to) shape.holes.push(new THREE.Path([[a, b], [a, d], [c, d], [c, b]].map(([p, q]) => new THREE.Vector2(p, q))));
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }).rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.y = roofAt(from);
      mesh.castShadow = mesh.receiveShadow = true;
      roof.add(mesh);
    };
    // La franja de poniente queda fuera de los dos.
    tier(def.west, def.seam, mats.solid(0xe9e8e2, 0.85));
    tier(def.seam, 260, mats.solid(0xa58d78, 0.92));
    // El escalón entre las dos.
    this.slab(roof, mats.block(CHALK), [def.seam - 0.3, 0.4, def.seam, 101.8], y - 0.2, def.top);
    // Techo de las tiendas, que solo se ve a ras de suelo: paño claro con sus líneas de luz.
    for (const [u0, v0, u1, v1] of without(def.floors, [[-20, 0, def.west, 110], [-20, 0, 260, def.porch.deep], ...domes])) this.slab(roof, CEILING, [u0, v0, u1, v1], def.floor + 4.62, def.floor + 4.7);
    for (const { u0, u1, v, half, rose } of def.vaults) this.dome(u0 + 0.4, u1 - 0.4, v, half * 0.7, rose === true);
    for (const [u0, v, u1] of [[47, 23.8, 193], [47, 30.2, 193], [47, 52.8, 193], [47, 59.2, 193], [47, 34, 58], [47, 46, 58], [161, 36.9, 208], [161, 43.9, 208], [196, 18, 207], [196, 50, 213], [196, 56, 206], [196, 62, 206]] as const) this.slab(roof, TUBE, [u0, v - 0.09, u1, v + 0.09], def.floor + 4.58, def.floor + 4.63);
    for (const { u0, u1, v, half, rose } of def.vaults) this.vault(u0, u1, v, half, y, rose === true);
    this.seamVault(y);
    const steel = mats.surface('metal');
    const white = mats.solid(0xf2f2ee, 0.5, 0.2);
    // Rejilla de lucernarios de la plaza nueva, y sueltos por la ampliación.
    const sky = mats.solid(0x9dbcc6, 0.12, 0.3);
    const light = (u: number, v: number, w: number): void => {
      this.box(roof, white, w + 0.24, 0.32, w + 0.24, u, roofAt(u) + 0.16, v);
      this.box(roof, sky, w, 0.06, w, u, roofAt(u) + 0.35, v);
    };
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 11; k += 1) light(47.6 + i * 2.7, 27 + k * 2.8, 1.7);
    for (const v of [27, 56]) for (let u = 64; u < 102; u += 5.6) light(u, v, 1.7);
    for (const [u, v] of [[25, 12], [60, 10], [78, 12], [96, 9], [30, 80], [62, 86], [84, 78], [96, 90]] as const) light(u, v, 1.3);
    // Climatizadoras y conductos.
    for (const [u, v, w, d, h] of [[26, 30, 5, 4, 2.2], [32, 70, 7, 3, 2], [58, 84, 6, 4, 2.4], [72, 44, 7, 5, 2.4], [88, 70, 8, 3, 2.2], [92, 46, 5, 4, 2], [198, 26, 6, 4, 2.2], [201, 62, 6, 5, 2.4], [222, 50, 6, 5, 2.2], [150, 40, 7, 4, 2], [222, 10, 4, 3, 1.8]] as const) {
      this.box(roof, steel, w, h, d, u, roofAt(u) + h / 2, v);
      this.box(roof, mats.solid(0x5a6266, 0.5, 0.3), w * 0.7, 0.1, d * 0.6, u, roofAt(u) + h + 0.05, v);
    }
    for (const [u0, v0, u1, v1] of [[20, 20, 52, 20], [52, 20, 52, 24], [70, 24, 70, 44], [70, 44, 92, 44], [34, 68, 88, 68], [118, 34, 156, 34], [136, 34, 136, 51], [194, 26, 194, 34.6], [194, 46.2, 194, 62], [205, 26, 205, 34.6]] as const) this.slab(roof, steel, [Math.min(u0, u1) - 0.4, Math.min(v0, v1) - 0.4, Math.max(u0, u1) + 0.4, Math.max(v0, v1) + 0.4], roofAt(u0) + 0.25, roofAt(u0) + 0.95);
    // Placas solares en la parte vieja.
    const cell = mats.solid(0x1f2f4a, 0.2, 0.5);
    for (const [u0, v0, u1, v1] of [[130, 64, 158, 74], [130, 78, 154, 92], [160, 64, 184, 74], [212, 34, 232, 44], [210, 56, 232, 68]] as const) for (let v = v0; v < v1; v += 2) for (let u = u0; u < u1; u += 3.2) this.box(roof, cell, 3, 0.06, 1.6, u + 1.6, y + 0.5, v + 0.8).rotation.x = 0.28;
  }

  /** La bóveda de una galería, por dentro: blanca, con sus arcos y el lucernario. */
  private dome(u0: number, u1: number, v: number, half: number, rose: boolean): void {
    const { roof, def } = this;
    const y = def.floor + 4.66;
    const n = 9;
    const point = (k: number, r = half): readonly [number, number] => [v - Math.cos((k / n) * Math.PI) * r, y + Math.sin((k / n) * Math.PI) * r * 0.86];
    const bays = Math.round((u1 - u0) / 4);
    for (let k = 0; k < n; k += 1) {
      const [[z0, h0], [z1, h1]] = [point(k), point(k + 1)];
      const wide = Math.hypot(z1 - z0, h1 - h0) + 0.03;
      const plank = (a: number, b: number, mat: THREE.Material): void => { this.box(roof, mat, b - a, 0.04, wide, (a + b) / 2, (h0 + h1) / 2, (z0 + z1) / 2).rotation.x = -Math.atan2(h1 - h0, z1 - z0); };
      if (k !== (n - 1) / 2) plank(u0, u1, VAULT);
      else for (let i = 0; i < bays; i += 1) plank(u0 + ((u1 - u0) * i) / bays, u0 + ((u1 - u0) * (i + 1)) / bays, i % 3 === 1 ? VAULT : SKYLIGHT);
      for (let i = 0; i <= bays; i += 1) {
        const [[p0, q0], [p1, q1]] = [point(k, half - 0.12), point(k + 1, half - 0.12)];
        const u = u0 + ((u1 - u0) * i) / bays;
        this.bar(roof, CEILING, [u, q0, p0], [u, q1, p1], 0.3, 0.2);
      }
    }
    // Testeros, vueltos hacia dentro; el de la plaza, con su ojo de cristal.
    const end = (u: number, r: number, mat: THREE.Material, arc: number, inward: number): void => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 24, 0, arc), mat);
      mesh.position.set(u, arc > 4 ? y + half * 0.4 : y, v);
      mesh.rotation.y = (inward * Math.PI) / 2;
      if (arc < 4) mesh.scale.y = 0.86;
      roof.add(mesh);
    };
    for (const [u, inward] of [[u0 + 0.05, 1], [u1 - 0.05, -1]] as const) end(u, half, VAULT, Math.PI, inward);
    if (rose) end(u1 - 0.08, half * 0.3, SKYLIGHT, Math.PI * 2, -1);
    for (const s of [-1, 1]) this.slab(roof, CEILING, [u0, v + s * half - 0.06, u1, v + s * half + 0.06], y - 0.3, y + 0.1);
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

  /** Portales blancos, cada uno más bajo que el de delante, con techo y costados de listón y una línea de luz en cada escalón; a un lado, la terraza de la hamburguesería, y al fondo las puertas. */
  private porch(): void {
    const { def, mats } = this;
    const { u0, u1, deep, door, terrace } = def.porch;
    const mid = (u0 + u1) / 2;
    const wide = u1 - u0;
    const side = this.gate;
    const g = side.full;
    const white = mats.solid(0xf4f4f0, 0.45);
    const wood = mats.timber(0xb18a5e);
    const y = def.floor;
    const last = PORTALS.length - 1;
    for (const [i, [v, high]] of PORTALS.entries()) {
      // Los dos de fuera van por delante del muro; los de dentro, arrimados a él.
      const half = i < 2 ? wide / 2 + 0.35 : wide / 2 - 0.12;
      for (const s of [-1, 1]) {
        this.box(g, white, i ? 0.4 : 0.6, high + 0.9, i ? 0.35 : 0.6, mid + s * half, y + high / 2 - 0.45, v);
        if (i < 2) this.box(side.stub, white, 0.5, CUT + 0.6, 0.5, mid + s * half, y + CUT / 2 - 0.3, v);
      }
      this.box(g, white, half * 2 + 0.6, i ? 0.55 : 0.8, i ? 0.35 : 0.6, mid, y + high, v);
      this.box(g, TUBE, half * 2 - 0.6, 0.06, 0.05, mid, y + high - (i ? 0.31 : 0.43), v - 0.12);
      for (const s of [-1, 1]) this.box(g, TUBE, 0.05, high - 0.4, 0.05, mid + s * (half - (i ? 0.23 : 0.33)), y + high / 2 - 0.2, v - 0.12);
      // Listones del techo hasta el siguiente, que va por debajo.
      const [end, roof] = i < last ? [PORTALS[i + 1]![0], PORTALS[i + 1]![1] + 0.36] : [deep, high + 0.1];
      for (let z = v + 0.3; z < end - 0.1; z += 0.3) this.box(g, wood, half * 2 - 0.3, 0.16, 0.1, mid, y + roof, z);
      for (const s of [-1, 1]) {
        // Al este, por debajo queda la hamburguesería con su puerta.
        const foot = s > 0 ? 4.2 : 0.1;
        if (roof - foot > 0.3 && v > -1) for (let z = v + 0.3; z < end; z += 0.3) this.box(g, wood, 0.12, roof - foot, 0.12, mid + s * (wide / 2 - 0.1), y + (roof + foot) / 2, z);
      }
    }
    // Pilar del medio, que separa la terraza del paso.
    this.box(g, white, 0.55, PORTALS[1][1] + 0.6, 0.5, terrace[0] - 0.3, y + PORTALS[1][1] / 2 - 0.3, PORTALS[1][0] + 0.1);
    // El nombre de pie sobre el primer portal, y el emblema al final. Miran a la calle.
    const top = y + PORTALS[0][1] + 0.4;
    this.sign(g, 'ruta de la plata', { board: null, ink: '#2b3338', font: 'narrow' }, 15.5, 2.35, mid - 0.9, top + 1.05, PORTALS[0][0] - 0.1, true);
    this.arches(g, u0 + 1.5, top + 1, PORTALS[0][0] - 0.1, 1.05);
    this.box(g, mats.solid(0x2b3338, 0.5, 0.3), 15.5, 0.06, 0.06, mid - 0.6, top + 0.12, PORTALS[0][0]);
    // Terraza: dintel blanco bajo, paño negro con el nombre, y jardinera corrida delante.
    const black = mats.solid(0x1f2022, 0.55);
    const [t0, , t1, t3] = terrace;
    const c = (t0 + t1) / 2;
    this.box(g, white, t1 - t0 + 0.3, 0.75, 0.45, c, y + 3.75, 0.1);
    this.box(g, black, t1 - t0, 0.12, t3, c, y + 3.45, t3 / 2);
    for (let z = 0.8; z < t3; z += 0.9) this.box(g, TUBE, t1 - t0 - 0.8, 0.03, 0.06, c, y + 3.37, z);
    this.box(g, black, t1 - t0, 0.7, 0.16, c, y + 3.05, t3);
    this.sign(g, 'BURRIKING', { board: null, ink: '#f2ead8', font: 'heavy' }, 5.4, 0.68, c, y + 3.05, t3 - 0.1, true);
    const slate = mats.solid(0x33363a, 0.6);
    for (const to of [g, side.stub]) {
      this.box(to, slate, t1 - t0 + 0.3, 1.5, 0.42, c - 0.15, y + 0.3, -0.25);
      this.box(to, slate, 0.22, 1.05, t3, t0 - 0.15, y + 0.5, t3 / 2);
      for (let u = t0 + 0.9; u < t1 - 0.4; u += 1.5) {
        const plant = new THREE.Group();
        buildPlant(plant, mats);
        plant.position.set(u, y + 0.72, -0.25);
        plant.scale.setScalar(0.85);
        to.add(plant);
      }
      for (const [k, u] of [t0 + 1.6, t0 + 3.9, t0 + 6.2].entries()) {
        const set = new THREE.Group();
        dinnerTable(set, mats, { top: 0x8a5a34, chair: 0x3a3c40, food: 'burger' }, k);
        set.position.set(u, y, 1.9);
        to.add(set);
      }
    }
    // El costado de poniente, forrado, con sus dos vitrinas.
    for (const v of [6.6, 10.6]) {
      this.box(g, white, 0.12, 3.1, 2.4, u0 + 0.28, y + 1.75, v);
      this.box(g, mats.solid(0x5a2a34, 0.2, 0.2), 0.06, 2.6, 1.9, u0 + 0.36, y + 1.75, v);
    }
    // Puertas correderas, que de día están abiertas, con vidrieras a los lados.
    const frame = mats.solid(0x9aa0a2, 0.4, 0.5);
    const half = DOORS_M / 2;
    for (const [a, b] of [[u0, door - half], [door + half, u1]] as const) {
      this.box(g, mats.pane, b - a, 3.4, 0.04, (a + b) / 2, y + 1.75, deep);
      const n = Math.max(1, Math.round((b - a) / 1.5));
      for (let i = 0; i <= n; i += 1) this.box(g, frame, 0.08, 3.5, 0.14, a + ((b - a) * i) / n, y + 1.75, deep);
      this.box(side.stub, frame, b - a, 0.12, 0.14, (a + b) / 2, y + 0.06, deep);
    }
    this.box(g, frame, wide, 0.14, 0.2, mid, y + 2.55, deep);
    this.box(g, frame, wide, 0.25, 0.3, mid, y + 3.55, deep);
    this.box(g, mats.pane, DOORS_M, 0.9, 0.04, door, y + 3.05, deep);
    this.box(g, white, wide, 1.5, 0.2, mid, y + 4.4, deep);
    // Por encima, los muros que lo separan de la cubierta.
    const sand = mats.block(SAND);
    this.slab(g, sand, [u0, deep, u1, deep + 0.3], y + 5.1, def.low + 0.1);
    this.slab(g, sand, [u0 - 0.3, 0, u0, deep + 0.3], y + 4.1, def.front);
    this.slab(g, sand, [u1, 0, u1 + 0.3, deep + 0.3], y + 3.4, def.front);
    // Aparcabicis, papelera y poste de los taxis en la acera.
    const iron = mats.solid(0x4a5055, 0.45, 0.5);
    for (let k = 0; k < 5; k += 1) {
      const u = u0 - 1.2 + k * 0.95;
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 14, Math.PI), iron);
      hoop.rotation.y = Math.PI / 2;
      const s = this.pavement(u, -4.7);
      hoop.position.set(u, s + 0.48, -4.7);
      this.root.add(hoop);
      for (const z of [-0.36, 0.36]) this.box(this.root, iron, 0.06, 0.5, 0.06, u, s + 0.24, -4.7 + z);
    }
    const s = this.pavement(u0 - 2.6, -4.9);
    this.box(this.root, iron, 0.09, 3, 0.09, u0 - 2.6, s + 1.5, -4.9);
    this.box(this.root, mats.solid(0x2a49a8, 0.5), 0.9, 0.7, 0.06, u0 - 2.6, s + 2.75, -4.9);
    for (const k of [-1, 1]) this.sign(this.root, 'TAXI', { board: null, ink: '#ffffff', font: 'narrow' }, 2.7, 0.34, u0 - 2.6, s + 2.75, -4.9 + k * 0.04, k < 0);
  }

  private pavement(u: number, v: number): number {
    const p = mallPoint(this.def, u, v);
    return this.ground(p.x, p.z);
  }

  // ----------------------------------------------------------- planta de tiendas

  /** Losa clara de a metro, cenefa negra al pie de los escaparates y, por el centro de las galerías, recuadros grises. */
  private pave(): void {
    const { def, mats, upper } = this;
    const y = def.floor;
    const tile = mats.solid(0xe8dcc4, 0.2);
    for (const r of def.floors) this.slab(upper, tile, r, y - 0.4, y);
    // A los lados de la rampa de coches y sobre su final no hay tiendas: van tapados.
    const { box: ramp } = def.ramp;
    for (const r of [[ramp[2], 0.2, 19.7, 37.2], [ramp[0], ramp[3], ramp[2], 37.2]] as const) this.slab(upper, mats.solid(0xb9b6ae, 0.9), r, y - 0.4, y + 0.5);
    const joint = mats.solid(0xb8b0a0, 0.45);
    const black = mats.solid(0x1e1f22, 0.22);
    const grey = mats.solid(0x6d6b69, 0.22);
    const lay = (mat: THREE.Material, r: Rect, h: number): void => { this.slab(upper, mat, r, y, y + h); };
    const plazas: Rect[] = [[45.6, 23, 59.2, 57], [193.8, 14.2, 214.7, 70], [106, 31, 112, 52], [46, 57, 59.2, 60]];
    for (const [u0, v0, u1, v1] of [[59.2, 23, 193.8, 31], [59.2, 52, 193.8, 60], ...plazas] as Rect[]) {
      for (let u = Math.ceil(u0); u < u1; u += 1) lay(joint, [u, v0, u + 0.02, v1], 0.003);
      for (let v = Math.ceil(v0); v < v1; v += 1) lay(joint, [u0, v, u1, v + 0.02], 0.003);
    }
    for (const [v0, v1] of [[23, 31], [52, 60]] as const) {
      for (const [a, b] of [[v0, v0 + 0.95], [v1 - 0.95, v1]] as const) for (const [p, q] of [[60, 106], [112, 193.6]] as const) lay(black, [p, a, q, b], 0.006);
      // Recuadros de seis por cuatro.
      for (let u = 62; u < 186; u += 8.6) {
        if (u > 98 && u < 113) continue;
        const [a, b, c, d]: Rect = [u, v0 + 2, u + 7, v1 - 2];
        for (const r of [[a, b, c, b + 0.5], [a, d - 0.5, c, d], [a, b + 0.5, a + 0.5, d - 0.5], [c - 0.5, b + 0.5, c, d - 0.5]] as const) lay(grey, r, 0.006);
      }
    }
    for (const r of [[213.7, 14.7, 214.7, 49], [193.8, 31, 194.7, 37.2], [193.8, 45.7, 194.7, 52], [189.6, 69, 207.2, 69.9], [45.6, 23, 46.5, 57], [58.3, 31, 59.2, 52]] as const) lay(black, r, 0.006);
    // La terraza de la plaza va sobre tarima.
    for (const { box: [u0, v0, u1, v1], what } of def.rests) if (what === 'terrace') {
      lay(black, [u0 - 0.12, v0 - 0.12, u1 + 0.12, v1 + 0.12], 0.008);
      lay(mats.timber(0x9a7148), [u0, v0, u1, v1], 0.014);
    }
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
    // Los de paso no llevan luna: se entra por todo el frente.
    const open = OPEN.has(kind);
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
      if (open || b - a < 0.05) continue;
      const c = (a + b) / 2;
      this.box(full, mats.pane, b - a, GLASS_TOP - 0.1, 0.03, c, GLASS_TOP / 2 + 0.05, -0.08);
      for (const g of [full, stub]) this.box(g, metal, b - a, 0.12, 0.12, c, 0.06, -0.08);
      const n = Math.max(1, Math.round((b - a) / 2.2));
      for (let i = 0; i <= n; i += 1) this.box(full, metal, 0.05, GLASS_TOP, 0.09, a + ((b - a) * i) / n, GLASS_TOP / 2, -0.08);
    }
    if (!open) {
      this.box(full, metal, 1.04, 0.1, 0.12, door, 2.3, -0.08);
      this.box(full, mats.pane, 1, GLASS_TOP - 2.35, 0.03, door, (GLASS_TOP + 2.35) / 2, -0.08);
    }
    // Pilastras chapadas en piedra rosada, con su rodapié negro.
    const post = mats.solid(0xd8c2ae, 0.3);
    const seam = mats.solid(0xa8917e, 0.6);
    const kick = mats.solid(0x2b2d31, 0.2);
    for (const x of [0, wide]) {
      this.box(full, post, 0.5, UNIT_M + 0.1, 0.3, x, UNIT_M / 2, 0.06);
      this.box(stub, post, 0.5, CUT, 0.3, x, CUT / 2, 0.06);
      for (let h = 0.7; h < UNIT_M; h += 0.55) this.box(full, seam, 0.51, 0.015, 0.31, x, h, 0.06);
      for (const g of [full, stub]) this.box(g, kick, 0.53, 0.16, 0.33, x, 0.08, 0.06);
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
        // Las mesas las pone el local, con su gente.
        if (what === 'table') continue;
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
      this.rooms.push({ local: { edge: 0, a: 0, b: u1 - u0, kind: rest.what === 'kiosk' ? 'stand' : rest.what === 'terrace' ? 'terrace' : 'bench', name: `Descanso ${i}` }, at: mallPoint(def, u0, rest.box[3]), turn: def.angle, wide: u1 - u0, deep: rest.box[3] - v0, floor: y, top: y + 2, door: 0, sill: y, leaf: 0, holder: this.people, bare: 'all' });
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
      this.slab(this.shafts, mats.surface('concrete'), [u - 0.28, v - 0.28, u + 0.28, v + 0.28], y + 1.36, def.floor - 0.2);
    }
    // Flechas de las calles.
    for (const [k, v] of LANES.entries()) for (let u = 4; u < 236; u += 26) {
      const s = k % 2 ? -1 : 1;
      if (!def.garage.some((r) => within(r, u, v, -2)) || def.cores.some((c) => within(c, u, v, 2)) || within(def.travelator, u, v, 10)) continue;
      this.slab(cellar, paint, [u - 1, v - 0.08, u + 1, v + 0.08], y, y + 0.007);
      for (const q of [-1, 1]) this.bar(cellar, paint, [u + s, y + 0.004, v], [u + s * 0.4, y + 0.004, v + q * 0.45], 0.16, 0.006);
    }
    // Fluorescentes colgados del forjado: van con la planta de arriba, y desde lo alto no estorban.
    for (const v of LANES) for (let u = 6; u < 236; u += 6.5) {
      if (def.garage.some((r) => within(r, u, v, -2)) && !def.cores.some((c) => within(c, u, v, 1.5)) && !within(def.travelator, u, v, 3)) this.slab(this.upper, TUBE, [u - 0.75, v - 0.07, u + 0.75, v + 0.07], def.floor - 0.62, def.floor - 0.55);
    }
    // Rampa de los coches, con sus muros.
    const { box, street } = def.ramp;
    const [r0, q0, r1, q1] = box;
    const long = Math.hypot(q1 - q0, street - y);
    const slope = this.box(cellar, mats.solid(0x74787b, 0.85), r1 - r0, 2.2, long, (r0 + r1) / 2, (street + y) / 2 - 1.1, (q0 + q1) / 2);
    slope.rotation.x = Math.atan2(street - y, q1 - q0);
    this.box(cellar, paint, 0.12, 0.012, long - 1, (r0 + r1) / 2, (street + y) / 2 + 0.012, (q0 + q1) / 2).rotation.x = slope.rotation.x;
    // Lo macizo, a la altura de la vista; y muros que se cortan por donde mira la cámara.
    const earth = mats.solid(0x4a4d50, 0.95);
    for (const [u0, v0, u1, v1] of def.cores) this.slab(lid, earth, [u0, v0, u1, v1], y - 0.2, y + CUT);
    const wall = mats.solid(0xc9ccc8, 0.85);
    const dado = mats.solid(0x3f7a86, 0.6);
    const day = mats.solid(0xcfdadd, 0.5);
    // Los muros van con el contorno; en los que dan a la avenida, las rejas dejan ver el día.
    for (const [i, p] of def.ring.entries()) {
      const q = def.ring[(i + 1) % def.ring.length]!;
      const flat = Math.abs(q.x - p.x) > Math.abs(q.z - p.z);
      const out = flat ? { x: 0, z: -Math.sign(q.x - p.x) } : { x: Math.sign(q.z - p.z), z: 0 };
      let side = this.cellarWalls.find((s) => s.out.x === out.x && s.out.z === out.z);
      if (!side) this.cellarWalls.push(side = { ...this.cut(cellar), out });
      const mouth = flat && p.z < 0.1 && q.z < 0.1;
      // Un palmo por dentro del muro de la calle.
      const [ox, oz] = [-out.x * 0.3, -out.z * 0.3];
      const [m, n] = [mouth ? { x: def.gate[2], z: 0 } : p, q];
      const long = Math.hypot(n.x - m.x, n.z - m.z);
      const turn = -Math.atan2(n.z - m.z, n.x - m.x);
      const piece = (g: THREE.Group, mat: THREE.Material, y0: number, y1: number, thick: number): void => { this.box(g, mat, long, y1 - y0, thick, (m.x + n.x) / 2 + ox, (y0 + y1) / 2, (m.z + n.z) / 2 + oz).rotation.y = turn; };
      piece(side.full, wall, y, def.floor - 0.45, 0.2);
      piece(side.stub, wall, y, y + CUT, 0.2);
      for (const g of [side.full, side.stub]) piece(g, dado, y, y + 0.8, 0.24);
      if (out.z === 1 && long > 40) piece(side.full, day, def.floor - 2, def.floor - 0.7, 0.23);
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
    this.entire = false;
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
    this.crossed.clear();
    if (this.level === 'floor') for (const { out, runs } of this.sides) if (runs.some(([a, b]) => segmentsCross(p, c, a, b))) this.crossed.add(out);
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
  whole({ x, y, z }: THREE.Vector3): void {
    const p = mallAxes(this.def, x, z);
    const below = this.below(x, y, z);
    this.level = Math.hypot(x - this.middle.x, z - this.middle.z) > this.size + INSIDE_M ? 'far' : 'out';
    this.peeks = below || within(this.def.travelator, p.x, p.z, PEEK_M) || within(this.def.ramp.box, p.x, p.z, PEEK_M);
    this.entire = true;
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
      const cut = hidden && (level === 'out' || out.x * view.u + out.z * view.v > 0.25 || this.crossed.has(out));
      full.visible = !down && !cut;
      stub.visible = !down && cut;
    }
    const seen = level !== 'far' && !down;
    this.upper.visible = seen;
    this.people.visible = seen;
    this.cellar.visible = down || (level !== 'far' && this.peeks);
    this.lid.visible = down;
    this.shafts.visible = this.entire;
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
