import * as THREE from 'three';
import { circleHitsPolygon, rectPolygon, rotate, type Vec2 } from '../core/geom';
import { localBoard } from '../render/localSigns';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import type { Solid } from './structures';

/**
 * Cancela de una finca: la de los coches corre por detrás de la tapia y la de las personas gira. Solo se abre a su
 * dueño; a quien ya está dentro, siempre, para que nadie se quede encerrado.
 */
export interface GateDef extends Vec2 {
  id: number;
  /** Propiedad a la que da paso, la misma que en `src/estate`. */
  site: string;
  kind: 'car' | 'foot';
  /** +Z local mira a la calle. */
  angle: number;
  /** Cota del suelo, ancho del hueco y alto. */
  y: number;
  w: number;
  h: number;
  /** Hacia dónde corre o de qué lado tiene las bisagras, sobre X. */
  side: 1 | -1;
  tint: number;
  /** Lo que pone en la placa, junto al timbre. */
  plate?: string;
}

/** Quién puede hacer que se abra. */
export interface Caller extends Vec2 {
  floor: number;
  car: boolean;
}

/** Metros a los que se abre, hacia la calle y hacia dentro. */
const REACH = { car: { out: 10, in: 6.5 }, foot: { out: 2.3, in: 2.3 } } as const;
const SPEED = { car: 0.55, foot: 1.7 } as const;
/** Abierta desde aquí, se pasa. */
const FREE = { car: 0.85, foot: 0.5 } as const;
const AJAR = Math.PI * 0.52;
const WHITE = 0xf0ede6;
const DARK = 0x24282b;

export const gateId = (def: Pick<GateDef, 'id'>): string => `cancela-${def.id}`;
export const toGate = ({ x, z, angle }: Vec2 & { angle: number }, p: Vec2): Vec2 => rotate(p.x - x, p.z - z, -angle);

export class Gate {
  readonly root = new THREE.Group();
  readonly id: number;
  readonly solids: Solid[];
  /** 0, cerrada; 1, abierta del todo. */
  open = 0;
  locked = true;
  private readonly leaf = new THREE.Group();
  private readonly sign = new THREE.Group();

  constructor(private readonly mats: Materials, readonly def: GateDef) {
    this.id = def.id;
    this.root.name = gateId(def);
    this.root.position.set(def.x, def.y, def.z);
    this.root.rotation.y = def.angle;
    const posts = new THREE.Group();
    this.root.add(posts, this.leaf, this.sign);
    this.frame(posts);
    this.slats();
    this.board();
    for (const g of [posts, this.leaf, this.sign]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
    }
    const at = (x: number, z: number): Vec2 => { const p = rotate(x, z, def.angle); return { x: def.x + p.x, z: def.z + p.z }; };
    const put = (x: number, w: number, d: number, top: number, of?: string): Solid => { const c = at(x, 0); return { poly: rectPolygon(c.x, c.z, w, d, def.angle), top: def.y + top, ...(of ? { of } : {}) }; };
    this.solids = [put(-def.w / 2 - 0.2, 0.4, 0.44, 2.45), put(def.w / 2 + 0.2, 0.4, 0.44, 2.45), put(0, def.w, 0.14, def.h, gateId(def))];
    this.pose();
  }

  private box(g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }

  private frame(g: THREE.Object3D): void {
    const { def, mats } = this;
    const [white, dark] = [mats.plasterTinted(WHITE), mats.solid(DARK, 0.42, 0.45)];
    for (const s of [-1, 1]) {
      const x = s * (def.w / 2 + 0.2);
      this.box(g, white, 0.4, 2.9, 0.44, x, 0.95, 0);
      this.box(g, dark, 0.46, 0.06, 0.5, x, 2.43, 0);
      // Luz empotrada, hacia la calle.
      this.box(g, mats.curtain, 0.05, 0.5, 0.03, x, 1.75, 0.225);
    }
    if (def.kind === 'car') {
      // El carril por el que corre.
      this.box(g, mats.solid(0x6d7276, 0.5, 0.6), def.w * 2 + 0.3, 0.02, 0.06, (def.side * def.w) / 2, 0.01, -0.3);
      return;
    }
    // Dintel con alero, timbre y placa.
    this.box(g, white, def.w + 0.8, 0.22, 0.44, 0, 2.5, 0);
    this.box(g, dark, def.w + 1.2, 0.06, 0.9, 0, 2.64, 0.12);
    const x = def.side * (def.w / 2 + 0.2);
    this.box(g, dark, 0.14, 0.24, 0.03, x, 1.35, 0.235);
    this.box(g, mats.curtain, 0.09, 0.06, 0.01, x, 1.41, 0.252);
    const plate = def.plate && localBoard(def.plate, { board: DARK, ink: '#f4f1e6', font: 'narrow' }, 1.5, 0.19);
    if (plate) {
      plate.position.set(0, 2.5, 0.235);
      g.add(plate);
    }
  }

  /** Lamas horizontales con su bastidor. Nacen centradas en el hueco. */
  private slats(): void {
    const { def, mats, leaf } = this;
    const [metal, dark] = [mats.solid(def.tint, 0.5, 0.25), mats.solid(DARK, 0.42, 0.45)];
    const w = def.w - 0.06;
    for (const s of [-1, 1]) this.box(leaf, dark, 0.07, def.h - 0.06, 0.07, s * (w / 2 - 0.035), def.h / 2 + 0.02, 0);
    for (const y of [0.08, def.h - 0.02]) this.box(leaf, dark, w, 0.07, 0.07, 0, y, 0);
    const rows = Math.floor((def.h - 0.2) / 0.125);
    for (let i = 0; i < rows; i += 1) this.box(leaf, metal, w - 0.1, 0.105, 0.03, 0, 0.18 + i * 0.125, 0);
    if (def.kind === 'foot') for (const z of [-0.07, 0.07]) this.box(leaf, mats.solid(0xb9bec0, 0.25, 0.85), 0.035, 0.7, 0.035, -def.side * (w / 2 - 0.16), 1.1, z);
  }

  /** El cartel de «se vende», que se quita al comprarla. */
  private board(): void {
    const { def, mats, sign } = this;
    if (def.kind !== 'car') return;
    this.box(sign, mats.solid(0xf3f0e6, 0.6), 1.9, 0.62, 0.03, 0, 1.25, 0.1);
    const face = localBoard('SE VENDE', { board: 0xb23a2a, ink: '#ffffff', font: 'heavy' }, 1.8, 0.225);
    if (!face) return;
    face.position.set(0, 1.36, 0.12);
    sign.add(face);
    const line = localBoard('GESTORÍA ENCINA', { board: 0xf3f0e6, ink: '#2b2e31', font: 'narrow' }, 1.5, 0.19);
    if (!line) return;
    line.position.set(0, 1.09, 0.12);
    sign.add(line);
  }

  /** ¿Se abre a quien está ahí? Con `free`, a cualquiera: se la están abriendo. */
  wants(who: Caller, free = !this.locked): boolean {
    if (who.floor !== 0) return false;
    const { def } = this;
    const p = toGate(def, who);
    const inside = p.z < 0;
    if (!free && !inside) return false;
    const reach = who.car ? REACH.car : REACH.foot;
    if (who.car && def.kind === 'foot') return false;
    return Math.abs(p.x) < def.w / 2 + (who.car ? 2.5 : 0.7) && p.z < reach.out && p.z > -reach.in;
  }

  /** ¿Está ese punto detrás de ella, en la finca? */
  holds(at: Vec2): boolean {
    const p = toGate(this.def, at);
    return p.z < 0 && p.z > -40 && Math.abs(p.x) < 30;
  }

  get passable(): boolean {
    return this.open > FREE[this.def.kind];
  }

  /** Hay alguien justo en el hueco: no se le cierra encima. */
  occupied(who: Vec2, radius: number): boolean {
    return circleHitsPolygon(who.x, who.z, radius, this.solids[2]!.poly);
  }

  /** La mueve; devuelve si acaba de empezar a abrirse o a cerrarse. */
  swing(open: boolean, dt: number): boolean {
    if (this.open === Number(open)) return false;
    const started = this.open === Number(!open);
    this.open = THREE.MathUtils.clamp(this.open + (open ? 1 : -1) * dt * SPEED[this.def.kind], 0, 1);
    this.pose();
    return started;
  }

  /** Cierra o da la llave, y pone o quita el cartel. */
  deed(mine: boolean): void {
    this.locked = !mine;
    this.sign.visible = !mine;
  }

  private pose(): void {
    const { def, leaf } = this;
    const eased = this.open * this.open * (3 - 2 * this.open);
    if (def.kind === 'car') {
      leaf.position.set(def.side * eased * (def.w - 0.25), 0, -0.3);
      this.sign.position.set(leaf.position.x, 0, -0.26);
    } else {
      // Gira hacia dentro sobre la bisagra, que está en el lado de `side`.
      const turn = -def.side * eased * AJAR;
      const hinge = (def.side * def.w) / 2;
      const p = rotate(-hinge, 0, turn);
      leaf.position.set(hinge + p.x, 0, p.z);
      leaf.rotation.y = turn;
    }
    for (const g of [leaf, this.sign]) {
      g.updateMatrix();
      g.updateMatrixWorld(true);
    }
  }

  // Una cancela no tapa a nadie: se le ve por encima.
  hides(): boolean {
    return false;
  }

  setHidden(): void {}
}
