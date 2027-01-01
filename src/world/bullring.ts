import * as THREE from 'three';
import { segmentHitsPrism, type Vec2 } from '../core/geom';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import type { Solid } from './structures';

/** Plaza de toros: anillo de tramos iguales, con el ruedo a la vista y una puerta abierta. */
export interface BullringDef extends Vec2 {
  /** Radio de la fachada. */
  r: number;
  /** Rumbo de la puerta abierta desde el centro. */
  gate: number;
}

/** Proporciones tomadas de fotos: tres alturas, un arco por tramo y arriba parejas de ventanas. */
const BAYS = 26;
/** Los tramos se apartan de dos en dos cuando tapan al jugador. */
const PER_ARC = 2;
const ARENA = 0.655;
const STANDS = 0.7;
const GALLERY = 0.835;
const WALL = 0.5;
const [FIRST, SECOND, EAVE, RIDGE] = [5.4, 8.35, 11.2, 12.5];
const ROWS = 7;
const PASSAGE = 2.1;

type Corner = readonly [number, number, number];

/** Seis caras a partir de la planta (cuatro esquinas) y las cotas de abajo y de arriba de cada una. */
function wedge(plan: readonly Vec2[], low: readonly number[] | number, high: readonly number[] | number): THREE.BufferGeometry {
  const at = (y: readonly number[] | number, i: number): number => (typeof y === 'number' ? y : y[i]!);
  const n = plan.length;
  const area = plan.reduce((sum, p, i) => sum + p.x * plan[(i + 1) % n]!.z - plan[(i + 1) % n]!.x * p.z, 0);
  const order = plan.map((_, i) => (area > 0 ? i : n - 1 - i));
  const down = order.map((i): Corner => [plan[i]!.x, at(low, i), plan[i]!.z]);
  const up = order.map((i): Corner => [plan[i]!.x, at(high, i), plan[i]!.z]);
  const position: number[] = [];
  const tri = (a: Corner, b: Corner, c: Corner): void => void position.push(...a, ...b, ...c);
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    tri(down[i]!, up[i]!, up[j]!);
    tri(down[i]!, up[j]!, down[j]!);
  }
  for (let i = 1; i < n - 1; i += 1) {
    tri(up[0]!, up[i + 1]!, up[i]!);
    tri(down[0]!, down[i]!, down[i + 1]!);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  geometry.setIndex(Array.from({ length: position.length / 3 }, (_, i) => i));
  return geometry;
}

/** Hueco con el dintel en medio punto. */
function archShape(half: number, spring: number, rise = half): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-half, 0);
  s.lineTo(half, 0);
  s.lineTo(half, spring);
  s.absellipse(0, spring, half, rise, 0, Math.PI, false, 0);
  s.closePath();
  return s;
}

/** Dos tramos seguidos de la plaza, que se ocultan juntos. */
export class RingArc {
  readonly root = new THREE.Group();
  readonly solids: Solid[] = [];
  readonly id: number;
  private readonly body = new THREE.Group();
  private readonly plan = new THREE.Group();
  /** Lo que tapa: la galería, alta, y los tendidos, más bajos. */
  private readonly screens: { poly: Vec2[]; top: number }[];

  constructor(mats: Materials, def: BullringDef, index: number, y: number) {
    this.id = 30000 + index;
    this.root.name = `plaza-${index}`;
    const step = (Math.PI * 2) / BAYS;
    const from = index * PER_ARC;
    const on = (bay: number, r: number): Vec2 => {
      const a = def.gate + (bay - 0.5) * step;
      return { x: def.x + Math.sin(a) * r, z: def.z + Math.cos(a) * r };
    };
    const sector = (a: number, b: number, r0: number, r1: number): Vec2[] => [on(a, r0), on(b, r0), on(b, r1), on(a, r1)];
    const white = mats.solid(0xf0ece2, 0.92);
    const brick = mats.solid(0x8d6a4e, 0.92);
    const stone = mats.solid(0xb09a7c, 0.92);
    const seat = mats.solid(0xc6bdab, 0.95);
    const floor = mats.solid(0xa89c88, 0.95);
    const red = mats.solid(0x9d2b22, 0.75);
    const dark = mats.solid(0x2a2623, 0.8);
    const iron = mats.solid(0x4a3f38, 0.6, 0.3);
    const tile = mats.solid(0xb0593a, 0.8);
    const ridge = mats.solid(0x9a4a30, 0.8);
    const { r } = def;
    const [arena, stands, gallery] = [r * ARENA, r * STANDS, r * GALLERY];
    const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material): void => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    };
    const { body, plan } = this;

    for (let bay = from; bay < from + PER_ARC; bay += 1) {
      const open = bay === 0;
      // La puerta abierta parte el tramo en dos, con un pasillo hasta el ruedo.
      const [s, c] = [Math.sin(def.gate), Math.cos(def.gate)];
      const beside = (side: number, d: number): Vec2 => ({ x: def.x + s * d + c * side * PASSAGE, z: def.z + c * d - s * side * PASSAGE });
      const chord = (radius: number): number => radius * Math.cos(step / 2);
      const pieces = (r0: number, r1: number): Vec2[][] => (open
        ? [[on(0, r0), beside(-1, chord(r0)), beside(-1, chord(r1)), on(0, r1)], [beside(1, chord(r0)), on(1, r0), on(1, r1), beside(1, chord(r1))]]
        : [sector(bay, bay + 1, r0, r1)]);

      for (const p of pieces(gallery, r)) put(body, wedge(p, y - 1.5, y + (open ? 3.7 : FIRST - 0.2)), white);
      if (open) put(body, wedge(sector(0, 1, gallery, r), y + 3.7, y + FIRST - 0.2), white);
      put(body, wedge(sector(bay, bay + 1, gallery, r - WALL), y + FIRST - 0.2, y + FIRST - 0.14), floor);
      put(body, wedge(sector(bay, bay + 1, r - WALL, r), y + FIRST - 0.2, y + EAVE), white);
      // Gradas, de la barrera hacia arriba.
      const deep = (gallery - stands) / ROWS;
      for (let row = 0; row < ROWS; row += 1) {
        const top = 1.95 + (row / (ROWS - 1)) * 2.9;
        for (const p of pieces(stands + row * deep, stands + (row + 1) * deep)) put(body, wedge(p, y - 1, y + top), row === 0 ? white : seat);
      }
      for (const p of pieces(gallery - 0.12, gallery)) put(body, wedge(p, y + 4.8, y + 5.9), red);
      // Barrera del ruedo.
      for (const parent of [body, plan]) {
        for (const p of pieces(arena, arena + 0.12)) {
          put(parent, wedge(p, y - 0.4, y + 1.2), red);
          put(parent, wedge(p, y + 1.2, y + 1.34), white);
        }
      }
      // Tejado a un agua hacia fuera.
      const eaves = sector(bay, bay + 1, gallery - 0.35, r + 0.5);
      put(body, wedge(eaves, [y + RIDGE - 0.16, y + RIDGE - 0.16, y + EAVE, y + EAVE], [y + RIDGE, y + RIDGE, y + EAVE + 0.16, y + EAVE + 0.16]), tile);
      put(body, wedge(sector(bay, bay + 1, gallery - 0.4, gallery - 0.1), y + RIDGE - 0.1, y + RIDGE + 0.1), ridge);
      for (let k = 1; k < 9; k += 1) {
        const t = bay + k / 9;
        put(body, wedge(sector(t - 0.015, t + 0.015, gallery - 0.35, r + 0.5), [y + RIDGE, y + RIDGE, y + EAVE + 0.14, y + EAVE + 0.14], [y + RIDGE + 0.06, y + RIDGE + 0.06, y + EAVE + 0.22, y + EAVE + 0.22]), k % 2 ? ridge : tile);
      }
      for (const t of [0, 0.5]) {
        const p = on(bay + t, gallery - 0.05);
        const post = new THREE.CylinderGeometry(0.08, 0.1, RIDGE - 5.2, 8);
        post.translate(p.x, y + (RIDGE + 5.2) / 2 - 0.1, p.z);
        put(body, post, iron);
      }

      // Fachada: se dibuja de cara, con +Z hacia la calle.
      const a = def.gate + bay * step;
      const front = new THREE.Group();
      front.position.set(def.x + Math.sin(a) * chord(r), y, def.z + Math.cos(a) * chord(r));
      front.rotation.y = a;
      body.add(front);
      const wide = r * Math.sin(step / 2) * 2;
      const slab = (material: THREE.Material, w: number, h: number, d: number, x: number, base: number): void => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.translate(x, base + h / 2, d / 2);
        put(front, g, material);
      };
      const cut = (material: THREE.Material, shape: THREE.Shape, x: number, base: number, d: number): void => {
        const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 7 });
        g.translate(x, base, 0);
        put(front, g, material);
      };
      slab(brick, 0.95, EAVE + 1, 0.3, -wide / 2, -1);
      slab(stone, 1.15, 0.28, 0.4, -wide / 2, 2.75);
      for (const h of [FIRST, SECOND, EAVE - 0.3]) slab(stone, wide, 0.26, 0.24, 0, h);
      const half = wide / 2 - 0.5;
      const band = archShape(half, 2.95, 2.2);
      band.holes.push(new THREE.Path(archShape(half - 0.42, 2.95, 1.8).getPoints(7)));
      cut(brick, band, 0, 0, 0.14);
      if (open) {
        // Hojas abiertas contra las jambas.
        for (const side of [-1, 1]) {
          const g = new THREE.BoxGeometry(0.1, 3.5, 2.1);
          g.translate(side * (PASSAGE - 0.08), 1.75, -1.1);
          put(front, g, red);
        }
        slab(stone, PASSAGE * 2 + 0.5, 0.3, 0.12, 0, 3.65);
      } else {
        cut(dark, archShape(0.95, 0, 0.85), 0, 3.3, 0.03);
        if (bay % 3 === 1) {
          slab(stone, 2.7, 2.75, 0.06, 0, 0);
          slab(red, 2.2, 2.5, 0.1, 0, 0);
          slab(dark, 0.05, 2.5, 0.12, 0, 0);
        } else if (bay % 3 === 2) slab(dark, 1.1, 0.75, 0.04, 0, 1.3);
      }
      for (const [base, tall] of [[FIRST + 0.95, 1.05], [SECOND + 0.95, 0.75]] as const) {
        for (const x of [-0.72, 0.72]) {
          const blind = (bay * 7 + (x > 0 ? 3 : 0) + (base > 8 ? 1 : 0)) % 5 === 0;
          cut(blind ? stone : dark, archShape(0.46, tall), x, base, blind ? 0.02 : 0.04);
        }
      }

      for (const p of pieces(arena, r)) this.solids.push({ poly: p, top: y + EAVE });
      for (const p of pieces(r - WALL, r)) put(plan, wedge(p, y - 1.5, y + 0.9), white);
      for (const p of pieces(stands, stands + 0.3)) put(plan, wedge(p, y - 1, y + 0.9), white);
    }
    this.screens = [
      { poly: sector(from, from + PER_ARC, gallery - 0.4, r + 0.5), top: y + RIDGE },
      { poly: sector(from, from + PER_ARC, stands, gallery), top: y + 4.9 },
    ];
    for (const g of [body, plan]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
      this.root.add(g);
    }
    plan.visible = false;
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    return this.screens.some(({ poly, top }) => segmentHitsPrism(from, camera, poly, top));
  }

  setHidden(hidden: boolean): void {
    this.body.visible = !hidden;
    this.plan.visible = hidden;
  }
}

export const RING_ARCS = BAYS / PER_ARC;

const turn = (def: BullringDef, bay: number, r: number): Vec2 => {
  const a = def.gate + ((bay - 0.5) * Math.PI * 2) / BAYS;
  return { x: def.x + Math.sin(a) * r, z: def.z + Math.cos(a) * r };
};

/** Centro de un tramo: decide a qué trozo del mapa pertenece. */
export const arcCentre = (def: BullringDef, index: number): Vec2 => turn(def, (index + 0.5) * PER_ARC, def.r * 0.85);

/** Planta de un tramo, de la grada a la fachada. */
export const arcPlan = (def: BullringDef, index: number): Vec2[] => {
  const outer = Array.from({ length: PER_ARC + 1 }, (_, k) => turn(def, index * PER_ARC + k, def.r));
  const inner = Array.from({ length: PER_ARC + 1 }, (_, k) => turn(def, index * PER_ARC + k, def.r * ARENA));
  return [...outer, ...inner.reverse()];
};
export const RING_TOP = EAVE;
