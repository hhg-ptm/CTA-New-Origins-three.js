import * as THREE from 'three';
import { pointInPolygon, rectPolygon, rotate, segmentHitsPrism, type Vec2 } from '../core/geom';
import { localBoard } from '../render/localSigns';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { furnishRoom, roomBlockers } from './hallRooms';
import { Fittings, type PremisesLook } from './premises/fittings';
import { blockersOf } from './premises/layout';
import { furnishLockup, lockupBlockers, stallsIn } from './lockups';
import { buildPlant } from './kit';
import type { Solid } from './structures';
import type { Plot } from './terrain';
import type { HallDef } from './zone';

/** Grueso de los muros. */
const THICK = 0.25;
/** A esta altura se cortan los muros que quedan entre la cámara y lo de dentro. */
const CUT = 0.9;
/** Hueco del portón de un taller y lo que mide cada lama. */
export const GATE_TOP = 3.6;
const SLATS = 6;
const SLAT = GATE_TOP / SLATS;
/** Escaparate de una exposición: zócalo y dintel. */
const SILL = 0.3;
const LINTEL = 3.7;
/** Hoja corredera de la puerta de cristal. */
const LEAF = { w: 1.15, h: 2.5 } as const;
/** Metros a los que se abre a quien llega: a pie y en coche. */
const REACH = { foot: 3, car: 11 } as const;

const TUBE = new THREE.MeshBasicMaterial({ color: 0xfff6e2 });

/** Punto del mundo en los ejes de la nave: +Z hacia la calle desde la fachada; dentro, z negativa. */
export function toHall({ x, z, angle }: Vec2 & { angle: number }, px: number, pz: number): Vec2 {
  return rotate(px - x, pz - z, -angle);
}

export function hallPolygon({ x, z, angle, w, d }: HallDef): Vec2[] {
  const c = rotate(0, -d / 2, angle);
  return rectPolygon(x + c.x, z + c.z, w, d, angle);
}

/** Su suelo, llano, para el terreno. */
export function hallPlot({ x, z, y, angle, w, d }: HallDef): Plot {
  const c = rotate(0, -d / 2, angle);
  return { x: x + c.x, z: z + c.z, w, d, angle, y };
}

export const inHall = (def: HallDef, x: number, z: number): boolean => {
  const p = toHall(def, x, z);
  return Math.abs(p.x) < def.w / 2 && p.z < 0 && p.z > -def.d;
};

/** Con portón de lamas y cubierta de nave, en vez de escaparate. */
const gated = ({ kind }: Pick<HallDef, 'kind'>): boolean => kind === 'garage' || kind === 'premises' || kind === 'lockup';

/** El garaje de una casa: cubierta plana y sin rótulo. */
const annex = (def: Pick<HallDef, 'annex'>): boolean => def.annex !== undefined;

/** Hueco de la puerta: centro y medio ancho. */
const doorway = ({ kind, door, gate }: HallDef): { u: number; half: number } => ({ u: door ?? 0, half: gated({ kind }) ? (gate ?? 4.6) / 2 : LEAF.w });

/** Identificador del obstáculo de la puerta, para quitarlo al abrirla. */
export const doorId = (def: HallDef): string => `nave-${def.id}`;
/** El de lo que hay montado dentro de un local: solo estorba cuando es del jugador. */
export const gearId = (def: HallDef): string => `local-${def.id}`;

interface Side {
  full: THREE.Group;
  stub: THREE.Group;
  /** Hacia dónde mira por fuera. */
  out: Vec2;
}

/**
 * Nave con interior: taller de portón seccional o exposición acristalada. Cuando la
 * cámara la tiene en medio se le quitan la cubierta y los muros de su lado.
 */
export class Hall {
  readonly root = new THREE.Group();
  readonly id: number;
  readonly solids: Solid[];
  /** 0, cerrada; 1, abierta del todo. */
  open = 0;
  private readonly poly: Vec2[];
  private readonly sides: Side[] = [];
  private readonly roof = new THREE.Group();
  private readonly leaves: THREE.Group[] = [];
  private readonly view = { inside: false, x: 0, z: 0 };
  private frontCut = false;
  /** Lo de dentro de un local comprable, que cambia con el negocio. */
  private readonly fittings: Fittings | null = null;
  /** Un local o un garaje solo se abre a su dueño. */
  locked: boolean;

  /** `ground` da la cota de la calle: por detrás puede ir varios metros más baja, y el muro baja hasta ella. */
  constructor(private readonly mats: Materials, readonly def: HallDef, private readonly ground: (x: number, z: number) => number = () => def.y) {
    this.id = def.id;
    this.poly = hallPolygon(def);
    this.root.name = `hall-${def.id}`;
    this.root.position.set(def.x, def.y, def.z);
    this.root.rotation.y = def.angle;
    const { w, d } = def;
    const inside = new THREE.Group();
    this.root.add(inside, this.roof);
    this.floor(inside);
    if (def.kind === 'garage') this.workshop(inside);
    else if (def.kind === 'showroom') this.lounge(inside);
    else if (def.site) this.root.add((this.fittings = new Fittings(mats, def.site.kind, def)).root);
    else (stallsIn(def) ? furnishLockup : furnishRoom)(inside, mats, def, (mat, ...size) => { this.box(inside, mat, ...size); });
    this.front();
    this.wall({ x: 0, z: -1 }, w, 0, -d + THICK / 2, 0);
    this.wall({ x: -1, z: 0 }, d, -w / 2 + THICK / 2, -d / 2, Math.PI / 2);
    this.wall({ x: 1, z: 0 }, d, w / 2 - THICK / 2, -d / 2, -Math.PI / 2);
    this.cover();
    for (const g of [inside, this.roof, ...this.sides.flatMap((s) => [s.full, s.stub]), ...this.leaves]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
      g.traverse((o) => { if (o instanceof THREE.Mesh && (o.material === mats.pane || o.material === TUBE)) o.castShadow = false; });
    }
    for (const s of this.sides) s.stub.visible = false;
    this.solids = this.obstacles();
    this.locked = def.kind === 'premises' || def.kind === 'lockup';
    this.pose();
  }

  /** Pone el local como está el negocio. Devuelve si ha cambiado algo. */
  refit(look: PremisesLook): boolean {
    return this.fittings?.show(look) ?? false;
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

  private skin(): THREE.Material {
    const { look } = this.def;
    return look.clad === 'metal' ? this.mats.solid(look.wall, 0.5, 0.25) : look.clad === 'panel' ? this.mats.solid(look.wall, 0.35) : this.mats.plasterTinted(look.wall);
  }

  private side(out: Vec2): Side {
    const side = { full: new THREE.Group(), stub: new THREE.Group(), out };
    this.sides.push(side);
    this.root.add(side.full, side.stub);
    return side;
  }

  /** Lo que baja un muro por debajo del suelo de la nave, mirando la calle justo por fuera. */
  private foot(out: Vec2, long: number, x: number, z: number): number {
    const { def } = this;
    const [c, s] = [Math.cos(def.angle), Math.sin(def.angle)];
    let low = 0;
    for (let u = -long / 2; u <= long / 2 + 0.01; u += long / Math.ceil(long / 2)) {
      const [px, pz] = [x + out.x * 0.6 + Math.abs(out.z) * u, z + out.z * 0.6 + Math.abs(out.x) * u];
      low = Math.min(low, this.ground(def.x + px * c + pz * s, def.z - px * s + pz * c) - def.y);
    }
    return 0.4 - low;
  }

  /** Muro ciego, con su acabado por dentro. En sus ejes, +Z mira hacia dentro. */
  private wall(out: Vec2, long: number, x: number, z: number, turn: number): void {
    const { def, mats } = this;
    const { full, stub } = this.side(out);
    const [low, high] = [mats.innerWall(def.look.trim), mats.innerWall(0xe9e7e0)];
    const foot = this.foot(out, long, x, z);
    for (const [g, top] of [[full, def.h], [stub, CUT]] as const) {
      g.position.set(x, 0, z);
      g.rotation.y = turn;
      this.box(g, this.skin(), long, top + foot, THICK, 0, (top - foot) / 2, 0);
      const band = gated(def) ? Math.min(top, 1.3) : Math.min(top, 0.14);
      this.box(g, low, long - THICK * 2, band, 0.02, 0, band / 2, THICK / 2 + 0.01);
      if (top > band) this.box(g, high, long - THICK * 2, top - band - 0.05, 0.02, 0, band + (top - band - 0.05) / 2, THICK / 2 + 0.01);
    }
    if (def.look.clad === 'metal') {
      const rib = mats.solid(new THREE.Color(def.look.wall).multiplyScalar(0.84).getHex(), 0.5, 0.25);
      for (let u = -long / 2 + 0.2; u < long / 2; u += 0.4) this.box(full, rib, 0.14, def.h, 0.03, u, def.h / 2, -THICK / 2 - 0.01);
    }
    if (out.z !== -1 || !def.logo) return;
    // Rótulo grande al fondo, a la vista desde la calle.
    const long2 = Math.min(9, long * 0.5);
    const face = localBoard(def.name, { ...def.look, ...def.logo }, long2, long2 / 8);
    if (face) {
      face.position.set(0, 2.9, THICK / 2 + 0.05);
      full.add(face);
    }
  }

  private front(): void {
    const { def, mats } = this;
    const { w, h, look } = def;
    const side = this.side({ x: 0, z: 1 });
    const { full, stub } = side;
    for (const g of [full, stub]) g.position.z = -THICK / 2;
    const { u, half } = doorway(def);
    const frame = mats.solid(look.frame, 0.45, 0.35);
    const runs = [[-w / 2, u - half], [u + half, w / 2]] as const;
    const head = gated(def) ? GATE_TOP : LINTEL;
    this.box(full, this.skin(), w, h - head, THICK, 0, (h + head) / 2, 0);
    if (gated(def)) {
      for (const [a, b] of runs) for (const [g, top] of [[full, head], [stub, CUT]] as const) {
        this.box(g, this.skin(), b - a, top + 0.4, THICK, (a + b) / 2, top / 2 - 0.2, 0);
        this.box(g, mats.solid(look.trim, 0.7), b - a, 0.7, 0.04, (a + b) / 2, 0.35, THICK / 2 + 0.02);
        this.box(g, mats.innerWall(0xe9e7e0), b - a, top, 0.02, (a + b) / 2, top / 2, -THICK / 2 - 0.01);
      }
      for (const s of [-1, 1]) {
        this.box(full, frame, 0.16, GATE_TOP + 0.1, THICK + 0.1, u + s * (half + 0.06), GATE_TOP / 2, 0);
        // Bolardos amarillos a los lados del vado.
        if (!annex(def)) for (const g of [full, stub]) this.box(g, mats.solid(0xe0ae24, 0.6), 0.14, 0.85, 0.14, u + s * (half + 0.3), 0.42, 0.32);
      }
      this.box(full, frame, half * 2 + 0.28, 0.2, THICK + 0.1, u, GATE_TOP + 0.1, 0);
      // Ventanales altos de nave, si cabe alguno.
      for (const [a, b] of runs) {
        if (b - a < 2.2) continue;
        const wide = b - a - 1;
        const at = (a + b) / 2;
        this.box(full, frame, wide + 0.12, 1.22, 0.06, at, 2.5, THICK / 2 + 0.02);
        this.box(full, mats.solid(0x46606c, 0.12, 0.3), wide, 1.1, 0.06, at, 2.5, THICK / 2 + 0.035);
        for (let x = a + 0.5 + 0.7; x < b - 0.6; x += 0.7) this.box(full, frame, 0.04, 1.1, 0.08, x, 2.5, THICK / 2 + 0.04);
        this.box(full, frame, wide, 0.04, 0.08, at, 2.5, THICK / 2 + 0.04);
      }
      this.gate(u, half);
    } else {
      const stone = mats.solid(look.trim, 0.4);
      for (const [a, b] of runs) {
        for (const g of [full, stub]) this.box(g, stone, b - a, SILL + 0.4, THICK, (a + b) / 2, SILL / 2 - 0.2, 0);
        this.box(full, mats.pane, b - a, LINTEL - SILL, 0.03, (a + b) / 2, (LINTEL + SILL) / 2, 0.04);
        const n = Math.max(1, Math.round((b - a) / 2.9));
        for (let i = 0; i <= n; i += 1) this.box(full, frame, 0.07, LINTEL - SILL, 0.12, a + 0.035 + ((b - a - 0.07) * i) / n, (LINTEL + SILL) / 2, 0.02);
      }
      // Sobre la puerta, montante de cristal.
      this.box(full, frame, half * 2 + 0.1, 0.1, 0.16, u, LEAF.h + 0.08, 0.02);
      this.box(full, mats.pane, half * 2, LINTEL - LEAF.h - 0.1, 0.03, u, (LINTEL + LEAF.h) / 2 + 0.06, 0.04);
      this.box(full, frame, w, 0.1, 0.16, 0, LINTEL, 0.02);
      // Marquesina con luz bajo ella.
      this.box(full, mats.solid(look.trim, 0.4), w, 0.18, 1.1, 0, LINTEL + 0.2, 0.55);
      for (let x = -w / 2 + 1.4; x < w / 2; x += 2.8) this.box(full, TUBE, 0.9, 0.03, 0.12, x, LINTEL + 0.1, 0.7);
      this.slide(u);
    }
    if (annex(def)) return;
    // Rótulo, centrado en lo que queda sobre los huecos.
    const base = head + (gated(def) ? 0.25 : 0.3);
    const tall = Math.min(1.05, h - base - 0.15);
    const long = Math.min(tall * 8, w - 0.8);
    const y = base + (h - base) / 2;
    this.box(full, mats.solid(look.board, 0.6), long + 0.3, long / 8 + 0.16, 0.12, 0, y, THICK / 2 + 0.06);
    const face = localBoard(def.name, look, long, long / 8);
    if (face) {
      face.position.set(0, y, THICK / 2 + 0.13);
      full.add(face);
    }
  }

  /** Portón seccional: las lamas suben y se tumban bajo el techo. */
  private gate(u: number, half: number): void {
    const { mats, def } = this;
    const metal = mats.solid(def.look.gate ?? 0xb9bec0, 0.45, 0.4);
    const rib = mats.solid(new THREE.Color(def.look.gate ?? 0xb9bec0).multiplyScalar(0.8).getHex(), 0.45, 0.4);
    for (let i = 0; i < SLATS; i += 1) {
      const slat = new THREE.Group();
      this.box(slat, metal, half * 2, SLAT - 0.02, 0.06, 0, 0, 0);
      for (const y of [-0.15, 0.15]) this.box(slat, rib, half * 2, 0.04, 0.075, 0, y, 0);
      if (i === 3) {
        const n = Math.floor((half * 2) / 1.1);
        for (let k = 0; k < n; k += 1) this.box(slat, mats.solid(0x46606c, 0.12, 0.3), 0.7, 0.32, 0.09, -half + ((k + 0.5) * half * 2) / n, 0, 0);
      }
      slat.position.x = u;
      this.leaves.push(slat);
      this.root.add(slat);
    }
  }

  private slide(u: number): void {
    const { mats, def } = this;
    const frame = mats.solid(def.look.frame, 0.45, 0.35);
    for (const s of [-1, 1]) {
      const leaf = new THREE.Group();
      this.box(leaf, mats.pane, LEAF.w, LEAF.h, 0.03, 0, LEAF.h / 2, 0);
      for (const y of [0.05, LEAF.h - 0.04]) this.box(leaf, frame, LEAF.w, 0.08, 0.05, 0, y, 0);
      for (const x of [-1, 1]) this.box(leaf, frame, 0.05, LEAF.h, 0.05, x * (LEAF.w / 2 - 0.025), LEAF.h / 2, 0);
      this.box(leaf, mats.solid(0xd8dadb, 0.3, 0.7), 0.04, 0.9, 0.08, -s * (LEAF.w / 2 - 0.12), 1.15, 0.03);
      leaf.position.set(u + (s * LEAF.w) / 2, 0, -THICK / 2 - 0.06);
      this.leaves.push(leaf);
      this.root.add(leaf);
    }
  }

  private floor(g: THREE.Group): void {
    const { def, mats } = this;
    const { w, d } = def;
    const garage = gated(def);
    this.box(g, garage ? mats.solid(0x8f9496, 0.5) : mats.solid(0xdedbd3, 0.18), w - 0.06, 0.16, d - 0.06, 0, -0.055, -d / 2);
    if (garage) return;
    // Juntas del pavimento pulido.
    const joint = mats.solid(0xb9b5aa, 0.5);
    for (let x = -w / 2 + 1.2; x < w / 2; x += 1.2) this.box(g, joint, 0.012, 0.004, d - 0.5, x, 0.027, -d / 2);
    for (let z = -1.2; z > -d; z -= 1.2) this.box(g, joint, w - 0.5, 0.004, 0.012, 0, 0.027, z);
  }

  /** Cubierta a dos aguas de chapa en las naves; plana y con lucernarios en las exposiciones. */
  private cover(): void {
    const { def, mats, roof } = this;
    const { w, d, h, look } = def;
    const metal = mats.solid(look.roof, 0.55, 0.25);
    if (gated(def) && !annex(def)) {
      const rise = Math.min(1.9, w * 0.14);
      const slope = Math.hypot(w / 2, rise);
      const tilt = Math.atan2(rise, w / 2);
      const rib = mats.solid(new THREE.Color(look.roof).multiplyScalar(0.85).getHex(), 0.55, 0.25);
      for (const s of [-1, 1]) {
        const plane = new THREE.Group();
        plane.position.set((s * w) / 4, h + rise / 2 + 0.05, -d / 2);
        plane.rotation.z = -s * tilt;
        roof.add(plane);
        this.box(plane, metal, slope + 0.4, 0.08, d + 0.5, s * 0.15, 0, 0);
        for (let z = -d / 2; z <= d / 2; z += 0.55) this.box(plane, rib, slope + 0.4, 0.05, 0.09, s * 0.15, 0.05, z);
        // Placas translúcidas.
        for (const z of [-d / 4, d / 4]) this.box(plane, mats.solid(0xcfdcd6, 0.3), slope * 0.6, 0.03, 1, 0, 0.075, z);
      }
      const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
      for (const z of [-THICK, -d]) {
        const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false }), this.skin());
        gable.position.set(0, h, z);
        gable.castShadow = gable.receiveShadow = true;
        roof.add(gable);
      }
      const vent = this.box(roof, mats.surface('metal'), 0.8, 0.5, 0.8, 0, h + rise + 0.2, -d * 0.6);
      vent.rotation.y = Math.PI / 4;
    } else {
      this.box(roof, mats.surface('roofing'), w, 0.2, d, 0, h - 0.15, -d / 2);
      const edge = mats.solid(look.trim, 0.4);
      for (const z of [-0.12, -d + 0.12]) this.box(roof, edge, w + 0.1, 0.45, 0.3, 0, h + 0.1, z);
      for (const s of [-1, 1]) this.box(roof, edge, 0.3, 0.45, d, s * (w / 2 - 0.1), h + 0.1, -d / 2);
      for (let x = -w / 2 + 3.4; !annex(def) && x < w / 2 - 2; x += 4.6) {
        this.box(roof, metal, 2.2, 0.3, 1.5, x, h + 0.1, -d * 0.42);
        this.box(roof, mats.solid(0x9fb8c0, 0.1, 0.2), 2, 0.05, 1.3, x, h + 0.27, -d * 0.42);
      }
      if (!annex(def)) this.box(roof, mats.surface('metal'), 1.5, 0.9, 1.1, w * 0.3, h + 0.4, -d * 0.78);
    }
    // Luminarias colgadas del techo.
    const rows = d > 12 ? [-d * 0.28, -d * 0.7] : [-d * 0.45];
    for (const z of rows) for (let x = -w / 2 + 2; x < w / 2 - 1; x += 3.4) {
      this.box(roof, mats.surface('metal'), 1.5, 0.06, 0.22, x, h - 0.4, z);
      this.box(roof, TUBE, 1.4, 0.04, 0.14, x, h - 0.45, z);
    }
  }

  /** Banco de trabajo, panel de herramienta, estantería y compresor, contra el fondo. */
  private workshop(g: THREE.Group): void {
    const { def, mats } = this;
    const { w, d, look } = def;
    const back = -d + THICK;
    const steel = mats.solid(0x8d9296, 0.4, 0.7);
    const dark = mats.solid(0x2a2d30, 0.6, 0.3);
    const wide = Math.min(4.2, w * 0.38);
    const bench = -w / 2 + THICK + 0.3 + wide / 2;
    this.box(g, mats.timber(0x8a6238), wide, 0.07, 0.65, bench, 0.92, back + 0.36);
    for (const s of [-1, 1]) this.box(g, mats.solid(look.trim, 0.45, 0.3), 0.6, 0.86, 0.55, bench + s * (wide / 2 - 0.35), 0.45, back + 0.34);
    this.box(g, dark, 0.3, 0.22, 0.24, bench - wide / 4, 1.06, back + 0.5);
    this.box(g, mats.solid(look.trim, 0.8), wide, 1, 0.03, bench, 1.75, back + 0.05);
    // Llaves de mayor a menor, y un par de martillos.
    for (let i = 0; i < Math.floor(wide / 0.24) - 1; i += 1) {
      const tall = 0.2 + ((i * 7) % 5) * 0.07;
      this.box(g, i % 4 === 3 ? mats.solid(0xb0342a, 0.5) : steel, 0.05, tall, 0.03, bench - wide / 2 + 0.24 + i * 0.24, 2.1 - tall / 2, back + 0.085);
    }
    const rack = w / 2 - THICK - 1.5;
    for (const y of [0.2, 0.9, 1.6, 2.2]) this.box(g, steel, 2.2, 0.04, 0.5, rack, y, back + 0.3);
    for (const x of [-1.08, 1.08]) for (const z of [0.08, 0.52]) this.box(g, steel, 0.05, 2.3, 0.05, rack + x, 1.15, back + z);
    const tints = [0xb98a4a, 0x3a5a7a, 0xb0342a, 0xd9c27a, 0x4a4e52, 0x5a7a4a];
    for (let i = 0; i < 15; i += 1) {
      const tall = 0.2 + ((i * 5) % 4) * 0.08;
      this.box(g, mats.solid(tints[(i * 5 + def.id) % tints.length]!, 0.7), 0.32, tall, 0.32, rack - 0.85 + (i % 5) * 0.42, 0.22 + Math.floor(i / 5) * 0.7 + tall / 2, back + 0.3);
    }
    const air = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.1, 18), mats.solid(0xb0342a, 0.4, 0.3));
    air.rotation.z = Math.PI / 2;
    air.position.set(rack - 2, 0.42, back + 0.4);
    air.castShadow = air.receiveShadow = true;
    g.add(air);
    this.box(g, dark, 0.45, 0.3, 0.3, rack - 2, 0.82, back + 0.4);
    // Huella del vado hasta el fondo.
    const { u, half } = doorway(def);
    for (const s of [-1, 1]) this.box(g, mats.solid(0xe0ae24, 0.8), 0.1, 0.006, 2.4, u + s * (half - 0.2), 0.03, -1.5);
  }

  /** Rincón de espera: sofá, mesita, plantas y alfombra. */
  private lounge(g: THREE.Group): void {
    const { def, mats } = this;
    const { w, d, look } = def;
    const s = (def.door ?? 0) > 0 ? -1 : 1;
    const [x, z] = [s * (w / 2 - 2), -d + 1.5];
    this.box(g, mats.cloth(look.trim), 3, 0.01, 2.2, x, 0.032, z + 0.4);
    const cloth = mats.cloth(0x3a3f46);
    this.box(g, cloth, 2.1, 0.42, 0.85, x, 0.24, z - 0.5);
    this.box(g, cloth, 2.1, 0.5, 0.22, x, 0.62, z - 0.84);
    for (const k of [-1, 1]) this.box(g, cloth, 0.2, 0.6, 0.85, x + k * 1.05, 0.33, z - 0.5);
    this.box(g, mats.solid(0xf2f0ea, 0.3), 0.9, 0.05, 0.5, x, 0.4, z + 0.55);
    this.box(g, mats.solid(0x2a2d30, 0.5), 0.5, 0.36, 0.3, x, 0.2, z + 0.55);
    for (const [px, pz] of [[s * (w / 2 - 0.7), -1], [-s * (w / 2 - 0.7), -d + 0.8]] as const) {
      const plant = new THREE.Group();
      buildPlant(plant, mats);
      plant.position.set(px, 0.03, pz);
      g.add(plant);
    }
  }

  private obstacles(): Solid[] {
    const { def } = this;
    const { w, d, h, kind } = def;
    const { u, half } = doorway(def);
    const put = (x: number, z: number, wide: number, deep: number, top = h): Solid => {
      const c = rotate(x, z, def.angle);
      return { poly: rectPolygon(def.x + c.x, def.z + c.z, wide, deep, def.angle), top: def.y + top };
    };
    const line = (a: number, b: number): Solid => put((a + b) / 2, -THICK / 2, b - a, THICK);
    const back = -d + THICK;
    const s = u > 0 ? -1 : 1;
    const bench = Math.min(4.2, w * 0.38);
    return [
      line(-w / 2, u - half), line(u + half, w / 2), put(0, -d + THICK / 2, w, THICK), put(-w / 2 + THICK / 2, -d / 2, THICK, d), put(w / 2 - THICK / 2, -d / 2, THICK, d),
      { ...put(u, -THICK / 2, half * 2, THICK), of: doorId(def) },
      ...(kind === 'garage'
        ? [put(-w / 2 + THICK + 0.3 + bench / 2, back + 0.36, bench, 0.7, 1), put(w / 2 - THICK - 1.5, back + 0.3, 2.3, 0.55, 2.3), put(w / 2 - THICK - 3.5, back + 0.4, 1.1, 0.55, 1)]
        : kind === 'premises'
          ? blockersOf(def.site!.kind, def).map((b) => ({ ...put(...b), of: gearId(def) }))
        : stallsIn(def)
          ? lockupBlockers(stallsIn(def)!.kind, def).map((b) => put(...b))
        : kind !== 'showroom'
          ? roomBlockers(def).map((b) => put(...b))
          : [put(s * (w / 2 - 2), -d + 0.9, 2.3, 1, 0.9), put(s * (w / 2 - 2), -d + 2.05, 0.9, 0.5, 0.45), put(s * (w / 2 - 0.7), -1, 0.5, 0.5, 1.2), put(-s * (w / 2 - 0.7), -d + 0.8, 0.5, 0.5, 1.2)]),
    ];
  }

  // ----------------------------------------------------------------- puerta

  /** ¿Se abre a quien está ahí? Un coche, también desde dentro si ya quiere salir. */
  wants(who: Vec2 & { car: boolean; leaving: boolean }): boolean {
    const p = toHall(this.def, who.x, who.z);
    const { u, half } = doorway(this.def);
    if (this.locked && !inHall(this.def, who.x, who.z)) return false;
    if (inHall(this.def, who.x, who.z)) return who.car ? who.leaving || p.z > -3.4 : p.z > -REACH.foot && Math.abs(p.x - u) < half + 1.5;
    // En un taller se entra en coche: a pie, el portón solo se abre para salir.
    if (this.def.kind === 'garage' && !who.car) return false;
    return Math.abs(p.x - u) < half + (who.car ? 3 : 1.2) && p.z > -1 && p.z < (who.car ? REACH.car : REACH.foot);
  }

  /** Mueve la puerta; devuelve true cuando empieza a abrirse o a cerrarse. */
  swing(open: boolean, dt: number): boolean {
    if (this.open === Number(open)) return false;
    const started = this.open === Number(!open);
    this.open = THREE.MathUtils.clamp(this.open + ((open ? 1 : -1) * dt) / (gated(this.def) ? 1.3 : 0.6), 0, 1);
    this.pose();
    return started;
  }

  private pose(): void {
    const eased = this.open * this.open * (3 - 2 * this.open);
    const { u } = doorway(this.def);
    this.leaves.forEach((leaf, i) => {
      if (gated(this.def)) {
        const c = (i + 0.5) * SLAT + eased * (GATE_TOP - 0.02);
        const up = c > GATE_TOP;
        leaf.position.y = up ? GATE_TOP + 0.06 : c;
        leaf.position.z = up ? -THICK - 0.1 - (c - GATE_TOP) : -THICK - 0.06;
        leaf.rotation.x = up ? Math.PI / 2 : 0;
        leaf.visible = !this.frontCut || c + SLAT / 2 < CUT + 0.35;
      } else {
        const s = i === 0 ? -1 : 1;
        leaf.position.x = u + s * LEAF.w * (0.5 + eased * 0.96);
        leaf.visible = !this.frontCut;
      }
      leaf.updateMatrix();
      leaf.updateMatrixWorld(true);
    });
  }

  // ------------------------------------------------------------------ corte

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    const { view, def } = this;
    const inside = inHall(def, from.x, from.z);
    const c = toHall(def, camera.x, camera.z);
    const p = toHall(def, from.x, from.z);
    Object.assign(view, { inside, x: c.x - p.x, z: c.z - p.z });
    return inside || segmentHitsPrism(from, camera, this.poly, def.y + def.h) || pointInPolygon(camera.x, camera.z, this.poly) && camera.y < def.y + def.h + 2;
  }

  setHidden(hidden: boolean): void {
    this.roof.visible = !hidden;
    this.fittings?.cut('roof', hidden);
    for (const { full, stub, out } of this.sides) {
      // Con el jugador detrás de la nave estorban los cuatro muros; dentro, solo los de este lado.
      const cut = hidden && (!this.view.inside || out.x * this.view.x + out.z * this.view.z > 0.5);
      full.visible = !cut;
      stub.visible = cut;
      this.fittings?.cut(out.x === 1 ? 'right' : out.x === -1 ? 'left' : out.z === 1 ? 'front' : 'back', cut);
      if (out.z === 1 && cut !== this.frontCut) {
        this.frontCut = cut;
        this.pose();
      }
    }
  }
}
