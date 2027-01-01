import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import { bakeMetricUv, type Materials } from '../render/materials';
import type { LeafKind } from '../render/textures';
import type { TreeKind } from './zone';

/** Orden en que el mapa guarda la especie de cada árbol. */
export const TREE_KINDS: readonly TreeKind[] = ['orange', 'cypress', 'plane', 'palm', 'olive', 'sophora', 'privet', 'plum', 'cedar', 'pine', 'holm', 'fanpalm'];

/**
 * Las especies que se ven en las calles y jardines de Cáceres. De cada una hay unos
 * cuantos ejemplares distintos, que se comparten girados y a otra escala: así plantar
 * una avenida no cuesta más que plantar un árbol.
 */
export interface Specimen {
  /** Tronco y ramas, sin fundir: se unen al resto del decorado del trozo. */
  wood: readonly THREE.Mesh[];
  crown: THREE.BufferGeometry;
  leaf: LeafKind;
  /** Medio lado del tronco a la altura de la cadera, en metros. */
  girth: number;
  centre: THREE.Vector3;
  radius: number;
}

type Rnd = () => number;
type Tints = readonly [number, number];

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Junta hojas sueltas en una sola malla: posición, normal de copa, dibujo y color. */
export class Leaves {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly from = new THREE.Color();
  private readonly to = new THREE.Color();
  private readonly v = V(0, 0, 0);

  get empty(): boolean {
    return this.position.length === 0;
  }

  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, c: THREE.Color): void {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.color.push(c.r, c.g, c.b);
  }

  /** Color entre los dos de la especie, con su luz. */
  tint([a, b]: Tints, t: number, light: number): THREE.Color {
    return this.from.set(a).lerp(this.to.set(b), t).multiplyScalar(light);
  }

  /** Ramillete plano. Con `foot`, el dibujo nace en `at` y crece hacia arriba. */
  card(at: THREE.Vector3, turn: THREE.Quaternion, w: number, h: number, n: THREE.Vector3, c: THREE.Color, foot = false): void {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      this.v.set(x * w * 0.5, foot ? (y + 1) * h * 0.5 : y * h * 0.5, 0).applyQuaternion(turn).add(at);
      this.vertex(this.v, n, (x + 1) / 2, (y + 1) / 2, c);
    }
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return geometry;
  }
}

interface Mass {
  at: THREE.Vector3;
  r: THREE.Vector3;
}

interface Foliage {
  cards: number;
  size: number;
  tints: Tints;
  /** `skin`: recortada con tijera, con la hoja pegada a la superficie. */
  skin?: boolean;
  /** Luz al pie de la copa; arriba siempre es 1. */
  shade?: number;
}

/** Copa hecha de masas de hojas; las normales salen del centro de cada masa. */
export function cloud(leaves: Leaves, masses: readonly Mass[], { cards, size, tints, skin, shade = 0.45 }: Foliage, rnd: Rnd): void {
  const low = Math.min(...masses.map((m) => m.at.y - m.r.y));
  const high = Math.max(...masses.map((m) => m.at.y + m.r.y));
  const q = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const e = new THREE.Euler();
  const n = V(0, 0, 0);
  const at = V(0, 0, 0);
  for (const mass of masses) {
    for (let i = 0; i < cards; i += 1) {
      const a = rnd() * Math.PI * 2;
      const h = rnd() * 2 - 1;
      const ring = Math.sqrt(1 - h * h);
      const depth = skin ? 0.9 + rnd() * 0.12 : 0.6 + rnd() * 0.45;
      n.set(Math.cos(a) * ring, h, Math.sin(a) * ring);
      at.copy(n).multiplyScalar(depth).multiply(mass.r).add(mass.at);
      if (skin) q.setFromUnitVectors(V(0, 0, 1), n).multiply(spin.setFromEuler(e.set((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, rnd() * 6)));
      else q.setFromEuler(e.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI));
      const s = size * (0.75 + rnd() * 0.5);
      // El fondo de la copa y su base quedan más oscuros: da volumen.
      const light = (shade + (1 - shade) * ((at.y - low) / (high - low))) * (0.6 + 0.42 * depth) * (0.85 + rnd() * 0.3);
      n.y += 0.35;
      n.normalize();
      leaves.card(at, q, s, s, n, leaves.tint(tints, rnd(), light));
    }
  }
}

/** Tubo que se estrecha a lo largo de una curva. `scales`: relieve en rombos, de palma cortada. */
function limb(points: THREE.Vector3[], r0: number, r1: number, { rows = 7, sides = 8, scales = 0 } = {}): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, rows, 1, sides, false);
  const p = geometry.getAttribute('position');
  const centre = V(0, 0, 0);
  const v = V(0, 0, 0);
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    curve.getPointAt(t, centre);
    for (let i = 0; i <= sides; i += 1) {
      const k = row * (sides + 1) + i;
      const knot = scales ? 1 + (((i % sides) + row) % 2 ? scales : -scales) : 1 + Math.sin((i % sides) * 2.1 + row * 1.7) * 0.08;
      v.fromBufferAttribute(p, k).sub(centre).multiplyScalar((r0 + (r1 - r0) * t) * knot).add(centre);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Placas de corteza de otro color, pegadas al tronco: el plátano de sombra las va soltando. */
function flakes(trunk: THREE.BufferGeometry, share: number, rnd: Rnd): THREE.BufferGeometry {
  const p = trunk.getAttribute('position');
  const n = trunk.getAttribute('normal');
  const index = trunk.index!;
  const position: number[] = [];
  const normal: number[] = [];
  for (let quad = 0; quad < index.count; quad += 6) {
    if (rnd() > share) continue;
    // Una mancha de borde irregular que se sale un poco de su cuadro: en cuadros enteros parecía un tablero.
    const own = [...new Set([0, 1, 2, 3, 4, 5].map((k) => index.getX(quad + k)))];
    const mean = (of: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.Vector3 => own.reduce((s, i) => s.add(V(of.getX(i), of.getY(i), of.getZ(i))), V(0, 0, 0)).divideScalar(own.length);
    const [middle, out] = [mean(p), mean(n).normalize()];
    const side = V(0, 1, 0).cross(out).normalize();
    const up = out.clone().cross(side);
    const [wide, tall] = [0.05 + rnd() * 0.03, 0.07 + rnd() * 0.09];
    const spin = rnd() * 6;
    const rim = Array.from({ length: 7 }, (_, i) => {
      const [a, k] = [(i / 7) * Math.PI * 2, 0.7 + 0.3 * Math.sin(spin + i * 2.3)];
      return middle.clone().addScaledVector(side, Math.cos(a) * wide * k).addScaledVector(up, Math.sin(a) * tall * k).addScaledVector(out, 0.006);
    });
    for (let i = 1; i < 6; i += 1) for (const v of [rim[0]!, rim[i]!, rim[i + 1]!]) {
      position.push(v.x, v.y, v.z);
      normal.push(out.x, out.y, out.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

/** Palma: nervio arqueado con foliolos en uve a los dos lados. */
function frond(leaves: Leaves, at: THREE.Vector3, a: number, lift: number, length: number, wide: number, tints: Tints, light: number): void {
  const dir = V(Math.cos(a), 0, Math.sin(a));
  const side = V(-dir.z, 0, dir.x);
  const rows = 8;
  const point = (t: number): THREE.Vector3 => at.clone().addScaledVector(dir, length * t * (1 - 0.2 * t)).add(V(0, length * (lift * t - (0.4 + lift * 0.7) * t * t), 0));
  const span = (t: number): number => wide * Math.sin(Math.PI * Math.min(0.97, 0.14 + t * 0.84)) + 0.02;
  for (let i = 0; i < rows; i += 1) {
    const [t0, t1] = [i / rows, (i + 1) / rows];
    const [p, q] = [point(t0), point(t1)];
    const c = leaves.tint(tints, t0 * 0.7, light * (0.7 + t0 * 0.4)).clone();
    for (const s of [-1, 1]) {
      const n = V(side.x * s * 0.35, 0.9, side.z * s * 0.35);
      const p1 = p.clone().addScaledVector(side, s * span(t0)).add(V(0, -span(t0) * 0.5, 0));
      const q1 = q.clone().addScaledVector(side, s * span(t1)).add(V(0, -span(t1) * 0.5, 0));
      const u = 0.5 + s * 0.5;
      leaves.vertex(p, n, 0.5, t0, c);
      leaves.vertex(q, n, 0.5, t1, c);
      leaves.vertex(q1, n, u, t1, c);
      leaves.vertex(p, n, 0.5, t0, c);
      leaves.vertex(q1, n, u, t1, c);
      leaves.vertex(p1, n, u, t0, c);
    }
  }
}

interface Draft {
  wood: [THREE.BufferGeometry, THREE.Material][];
  leaves: Leaves;
  leaf: LeafKind;
  girth: number;
}

/** Ramas que salen de `fork` y acaban en cada masa de hojas. */
function boughs(draft: Draft, bark: THREE.Material, fork: THREE.Vector3, masses: readonly Mass[], r: number): void {
  for (const { at } of masses) {
    const elbow = V(fork.x + (at.x - fork.x) * 0.55, fork.y + (at.y - fork.y) * 0.42, fork.z + (at.z - fork.z) * 0.55);
    draft.wood.push([limb([fork.clone().add(V(0, -0.2, 0)), elbow, at], r, r * 0.28, { rows: 5, sides: 6 }), bark]);
  }
}

/** Corona de masas alrededor de un centro. */
function ring(n: number, out: number, y: number, r: THREE.Vector3, rnd: Rnd, loose = 0.3): Mass[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.7;
    const k = out * (1 - loose / 2 + rnd() * loose);
    return { at: V(Math.cos(a) * k, y + (rnd() - 0.5) * r.y * 1.1, Math.sin(a) * k), r: r.clone().multiplyScalar(0.85 + rnd() * 0.3) };
  });
}

const GROW: Record<TreeKind, (mats: Materials, rnd: Rnd) => Draft> = {
  /** Plátano de sombra: tronco claro a manchas, cruz alta y copa ancha. */
  plane(mats, rnd) {
    const fork = V((rnd() - 0.5) * 0.3, 2.7, (rnd() - 0.5) * 0.3);
    const trunk = limb([V(0, -0.2, 0), V((rnd() - 0.5) * 0.24, 1.3, (rnd() - 0.5) * 0.2), fork], 0.34, 0.24, { rows: 13, sides: 11 });
    const bark = mats.timber(0x968a70, 0.95);
    const draft: Draft = {
      wood: [[trunk, bark], [flakes(trunk, 0.36, rnd), mats.solid(0x9c9276, 0.95)], [flakes(trunk, 0.2, rnd), mats.solid(0x6f6751, 0.95)]],
      leaves: new Leaves(), leaf: 'leaf', girth: 0.34,
    };
    const outer = ring(6, 2.15, 5.1, V(1.45, 1.15, 1.45), rnd);
    const upper = ring(3, 1, 6.9, V(1.5, 1.2, 1.5), rnd);
    boughs(draft, bark, fork, [...outer, upper[0]!], 0.13);
    cloud(draft.leaves, [...outer, ...upper], { cards: 58, size: 1.2, tints: [0x567a34, 0x8ea650] }, rnd);
    return draft;
  },
  /** Sófora: tronco oscuro y echado, y copa clara a pisos que deja pasar la luz. */
  sophora(mats, rnd) {
    const lean = 0.35 + rnd() * 0.5;
    const fork = V(lean, 2.3, (rnd() - 0.5) * 0.3);
    const bark = mats.timber(0x51463a, 0.98);
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(lean * 0.35, 1.1, 0.06), fork], 0.2, 0.14), bark]], leaves: new Leaves(), leaf: 'fine', girth: 0.24 };
    const masses = [...ring(5, 1.7, 4.2, V(1.3, 0.62, 1.3), rnd, 0.5), ...ring(3, 0.8, 5.5, V(1.35, 0.7, 1.35), rnd, 0.8)].map((m) => ({ ...m, at: m.at.add(V(lean, 0, 0)) }));
    boughs(draft, bark, fork, masses, 0.075);
    cloud(draft.leaves, masses, { cards: 52, size: 1.05, tints: [0x7b9f42, 0xbccd6c], shade: 0.6 }, rnd);
    return draft;
  },
  /** Naranjo amargo de acera: bola densa con fruta. */
  orange(mats, rnd) {
    const bark = mats.timber(0x75624c, 0.95);
    const top = V((rnd() - 0.5) * 0.12, 1.75, (rnd() - 0.5) * 0.12);
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V((rnd() - 0.5) * 0.12, 0.8, 0.03), top], 0.11, 0.08), bark]], leaves: new Leaves(), leaf: 'citrus', girth: 0.2 };
    const masses = [{ at: V(0, 2.6, 0), r: V(1.02, 0.92, 1.02) }, ...ring(4, 0.42, 2.55, V(0.72, 0.68, 0.72), rnd)];
    boughs(draft, bark, top, masses.slice(1), 0.045);
    cloud(draft.leaves, masses, { cards: 66, size: 0.68, tints: [0xc4d4b0, 0xffffff], skin: true }, rnd);
    return draft;
  },
  /** Aligustre: bola recortada, oscura y cerrada, en calle estrecha. */
  privet(mats, rnd) {
    const bark = mats.timber(0x6b6256, 0.95);
    const top = V((rnd() - 0.5) * 0.1, 2.1, (rnd() - 0.5) * 0.1);
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(0.03, 1, 0.02), top], 0.1, 0.075), bark]], leaves: new Leaves(), leaf: 'leaf', girth: 0.2 };
    const masses = [{ at: V(0, 3, 0), r: V(1.12, 1.15, 1.12) }];
    boughs(draft, bark, top, ring(4, 0.55, 2.8, V(0.1, 0.1, 0.1), rnd), 0.045);
    cloud(draft.leaves, masses, { cards: 270, size: 0.62, tints: [0x3a5a26, 0x6f8f42], skin: true }, rnd);
    return draft;
  },
  /** Ciruelo japonés: hoja granate y ramas abiertas desde abajo. */
  plum(mats, rnd) {
    const bark = mats.timber(0x4a3b38, 0.95);
    const fork = V(0.02, 1.25, 0);
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(-0.04, 0.6, 0.03), fork], 0.12, 0.1), bark]], leaves: new Leaves(), leaf: 'leaf', girth: 0.2 };
    const masses = [...ring(5, 0.8, 2.7, V(0.75, 0.85, 0.75), rnd), { at: V(0, 3.3, 0), r: V(0.85, 0.85, 0.85) }];
    boughs(draft, bark, fork, masses, 0.055);
    cloud(draft.leaves, masses, { cards: 50, size: 0.72, tints: [0x4a1c28, 0x8a3c46] }, rnd);
    return draft;
  },
  /** Ciprés: huso prieto y oscuro. */
  cypress(mats, rnd) {
    const height = 8.4 + rnd() * 1.6;
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(0.03, 1, 0), V(0, height * 0.5, 0)], 0.17, 0.05), mats.timber(0x6d5a45, 0.95)]], leaves: new Leaves(), leaf: 'needle', girth: 0.24 };
    const fat = 0.72 + rnd() * 0.16;
    const masses = [0.15, 0.3, 0.45, 0.6, 0.75, 0.89].map((t, i) => ({
      at: V((rnd() - 0.5) * 0.12, height * t, (rnd() - 0.5) * 0.12),
      r: V(fat, height * 0.13, fat).multiplyScalar([0.86, 1, 0.98, 0.84, 0.62, 0.36][i]!),
    }));
    cloud(draft.leaves, masses, { cards: 84, size: 0.66, tints: [0x9fb094, 0xe2e8cc], skin: true, shade: 0.6 }, rnd);
    return draft;
  },
  /** Cedro llorón: pisos de ramas que caen, casi azules. */
  cedar(mats, rnd) {
    const height = 9.4 + rnd();
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(0.05, height * 0.5, 0), V(0, height - 0.3, 0)], 0.27, 0.04, { rows: 9 }), mats.timber(0x564a40, 0.98)]], leaves: new Leaves(), leaf: 'needle', girth: 0.3 };
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const levels = 10;
    for (let level = 0; level < levels; level += 1) {
      const t = level / (levels - 1);
      const y = 2.7 + (height - 3) * t;
      const reach = 3.1 * (1 - t) ** 0.8 + 0.35;
      const n = Math.round(8 - t * 4);
      for (let i = 0; i < n; i += 1) {
        const a = ((i + level * 0.5) / n) * Math.PI * 2 + rnd() * 0.4;
        const long = reach * (0.8 + rnd() * 0.3);
        const steps = Math.max(1, Math.round(long / 0.5));
        for (let k = 0; k < steps; k += 1) {
          const d = ((k + 0.6) / steps) * long;
          const drop = 0.3 * d + 0.07 * d * d;
          const s = 1.15 * (1 - (k / steps) * 0.25);
          const c = draft.leaves.tint([0x8fa79c, 0xd6e2d2], rnd(), (0.55 + 0.45 * (d / reach)) * (0.7 + 0.3 * t)).clone();
          const at = V(Math.cos(a) * d, y - drop, Math.sin(a) * d);
          draft.leaves.card(at, q.setFromEuler(e.set(-Math.PI / 2 + 0.35 + rnd() * 0.4, -a + Math.PI / 2 + (rnd() - 0.5) * 0.7, 0)), s, s, V(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4).normalize(), c);
          // Lo que cuelga de la rama.
          draft.leaves.card(at.clone().add(V(0, -0.24, 0)), q.setFromEuler(e.set(0, -a + rnd() * 0.8, 0)), s * 0.95, s * 0.75, V(Math.cos(a) * 0.8, 0.5, Math.sin(a) * 0.8).normalize(), c.multiplyScalar(0.8));
        }
      }
    }
    return draft;
  },
  /** Pino piñonero: tronco rojizo y sombrilla. */
  pine(mats, rnd) {
    const lean = (rnd() - 0.5) * 1.1;
    const fork = V(lean, 4.6, (rnd() - 0.5) * 0.4);
    const bark = mats.timber(0x87604a, 0.98);
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(lean * 0.25, 2.2, 0.1), fork], 0.25, 0.16, { rows: 9 }), bark]], leaves: new Leaves(), leaf: 'needle', girth: 0.28 };
    const masses = [...ring(6, 1.9, 6.1, V(1.35, 0.55, 1.35), rnd), { at: V(0, 6.6, 0), r: V(1.7, 0.7, 1.7) }].map((m) => ({ ...m, at: m.at.add(V(lean, 0, 0)) }));
    boughs(draft, bark, fork, masses, 0.085);
    cloud(draft.leaves, masses, { cards: 60, size: 1, tints: [0xb8d08c, 0xf0f4b8], shade: 0.4 }, rnd);
    return draft;
  },
  /** Olivo: pies retorcidos y copa baja y plateada. */
  olive(mats, rnd) {
    const bark = mats.timber(0x7b7363, 0.98);
    const draft: Draft = { wood: [], leaves: new Leaves(), leaf: 'fine', girth: 0.34 };
    const masses: Mass[] = [];
    const feet = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < feet; i += 1) {
      const a = (i / feet) * Math.PI * 2 + rnd();
      const fork = V(Math.cos(a) * 0.5, 1.15 + rnd() * 0.3, Math.sin(a) * 0.5);
      draft.wood.push([limb([V(Math.cos(a) * 0.12, -0.2, Math.sin(a) * 0.12), V(Math.cos(a + 1.3) * 0.26, 0.55, Math.sin(a + 1.3) * 0.26), fork], 0.21, 0.1), bark]);
      const own = ring(3, 0.65, 2.2, V(0.82, 0.62, 0.82), rnd, 0.5).map((m) => ({ ...m, at: m.at.add(V(fork.x * 1.5, 0, fork.z * 1.5)) }));
      boughs(draft, bark, fork, own, 0.05);
      masses.push(...own);
    }
    cloud(draft.leaves, masses, { cards: Math.round(330 / masses.length), size: 0.72, tints: [0x6d7b58, 0xb9c2a0], shade: 0.5 }, rnd);
    return draft;
  },
  /** Encina: cúpula apretada, casi negra por debajo. */
  holm(mats, rnd) {
    const bark = mats.timber(0x575046, 0.98);
    const fork = V((rnd() - 0.5) * 0.4, 1.6, (rnd() - 0.5) * 0.4);
    const draft: Draft = { wood: [[limb([V(0, -0.2, 0), V(0.08, 0.8, -0.05), fork], 0.25, 0.17), bark]], leaves: new Leaves(), leaf: 'leaf', girth: 0.3 };
    const masses = [...ring(6, 1.45, 2.9, V(1.05, 0.9, 1.05), rnd), { at: V(0, 3.6, 0), r: V(1.5, 1, 1.5) }];
    boughs(draft, bark, fork, masses, 0.09);
    cloud(draft.leaves, masses, { cards: 68, size: 0.78, tints: [0x39482a, 0x71804a], shade: 0.35 }, rnd);
    return draft;
  },
  /** Palmera canaria: tronco grueso de rombos, piña naranja y palmas que caen hasta media altura. */
  palm(mats, rnd) {
    const top = 4.3 + rnd() * 1.4;
    const lean = (rnd() - 0.5) * 0.35;
    const draft: Draft = {
      wood: [
        [limb([V(0, -0.2, 0), V(lean * 0.4, top * 0.5, 0), V(lean, top, 0)], 0.43, 0.36, { rows: Math.round(top / 0.2), sides: 14, scales: 0.07 }), mats.timber(0x76634c, 0.98)],
      ],
      leaves: new Leaves(), leaf: 'frond', girth: 0.42,
    };
    const heart = new THREE.SphereGeometry(0.62, 12, 9);
    heart.scale(1, 0.95, 1);
    heart.translate(lean, top, 0);
    draft.wood.push([heart, mats.timber(0x8d6a3e, 0.95)]);
    // Racimos de dátiles entre las palmas bajas.
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.1 + rnd();
      const bunch = new THREE.IcosahedronGeometry(0.2, 1);
      bunch.scale(1, 1.7, 1);
      bunch.translate(lean + Math.cos(a) * 0.82, top - 0.12 - rnd() * 0.25, Math.sin(a) * 0.82);
      draft.wood.push([bunch, mats.solid(0xc77a24, 0.8)]);
    }
    const from = V(lean, top + 0.25, 0);
    for (let level = 0; level < 5; level += 1) {
      const n = [9, 13, 16, 17, 14][level]!;
      for (let i = 0; i < n; i += 1) {
        const a = ((i + level * 0.5) / n) * Math.PI * 2 + rnd() * 0.22;
        frond(draft.leaves, from, a, [1.5, 1, 0.6, 0.22, -0.18][level]! + rnd() * 0.12, 3.5 + rnd() * 0.5, 0.52, [0x9fb096, 0xe6ead0], 1.08 - level * 0.13);
      }
    }
    // Las secas, que cuelgan pegadas al tronco.
    for (let i = 0; i < 9; i += 1) frond(draft.leaves, from.clone().add(V(0, -0.35, 0)), (i / 9) * Math.PI * 2 + rnd() * 0.3, -0.9 - rnd() * 0.3, 1.9, 0.3, [0xc39a68, 0xe6c088], 0.8);
    return draft;
  },
  /** Palmera de abanico: fina y altísima, con la falda de hojas secas bajo la copa. */
  fanpalm(mats, rnd) {
    const top = 8.2 + rnd() * 1.4;
    const lean = (rnd() - 0.5) * 0.5;
    const draft: Draft = {
      wood: [[limb([V(0, -0.2, 0), V(lean * 0.2, 0.7, 0), V(lean * 0.5, top * 0.5, 0), V(lean, top, 0)], 0.32, 0.17, { rows: 26, sides: 10, scales: 0.025 }), mats.timber(0x857463, 0.98)]],
      leaves: new Leaves(), leaf: 'fan', girth: 0.32,
    };
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const fan = (a: number, lift: number, out: number, s: number, tints: Tints, light: number): void => {
      const foot = V(lean + Math.cos(a) * Math.cos(lift) * out, top + 0.15 + Math.sin(lift) * out, Math.sin(a) * Math.cos(lift) * out);
      const n = V(Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55).normalize();
      // La hoja sigue al rabo y se dobla hacia abajo en la punta.
      draft.leaves.card(foot, q.setFromEuler(e.set(Math.PI / 2 - lift + 0.35, Math.PI / 2 - a, (rnd() - 0.5) * 0.5)), s, s, n, draft.leaves.tint(tints, rnd(), light), true);
    };
    for (let level = 0; level < 5; level += 1) for (let i = 0; i < 9; i += 1) fan(((i + level * 0.4) / 9) * Math.PI * 2 + rnd() * 0.3, 1.25 - level * 0.42 + rnd() * 0.15, 0.55 + rnd() * 0.25, 1.35 + rnd() * 0.25, [0x5f7d3c, 0x9fb35c], 1.05 - level * 0.09);
    for (let i = 0; i < 26; i += 1) {
      const down = V(0, -0.1 - rnd() * 1.5, 0);
      const a = i * 2.4;
      const n = V(Math.cos(a), 0.3, Math.sin(a)).normalize();
      draft.leaves.card(V(lean + Math.cos(a) * 0.2, top, Math.sin(a) * 0.2).add(down), q.setFromEuler(e.set(Math.PI - 0.28, Math.PI / 2 - a, 0)), 0.85, 1.05, n, draft.leaves.tint([0x8a6b45, 0xc09c68], rnd(), 0.85), true);
    }
    return draft;
  },
};

/** Ejemplares distintos de cada especie. */
const VARIANTS = 4;
const grown = new WeakMap<Materials, Map<string, Specimen>>();

export function specimen(mats: Materials, kind: TreeKind, pick: number): Specimen {
  let known = grown.get(mats);
  if (!known) grown.set(mats, known = new Map());
  const variant = ((pick % VARIANTS) + VARIANTS) % VARIANTS;
  const key = `${kind}:${variant}`;
  let one = known.get(key);
  if (!one) {
    const draft = GROW[kind](mats, mulberry32(variant * 7919 + kind.length * 131 + kind.charCodeAt(1)));
    const wood = new THREE.Group();
    for (const [geometry, material] of draft.wood) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wood.add(mesh);
    }
    bakeMetricUv(wood);
    // La veta de un tronco corre a lo alto, no a lo ancho.
    for (const { geometry, material } of wood.children as THREE.Mesh[]) {
      if ((material as THREE.Material).userData.surface !== 'timber' || kind === 'palm' || kind === 'fanpalm') continue;
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i));
    }
    const crown = draft.leaves.geometry();
    // Al olvidar un trozo se sueltan sus mallas; estas son de todos.
    crown.userData.shared = true;
    const box = new THREE.Box3().setFromBufferAttribute(crown.getAttribute('position') as THREE.BufferAttribute);
    one = {
      wood: wood.children as THREE.Mesh[], crown, leaf: draft.leaf, girth: draft.girth,
      centre: box.getCenter(V(0, 0, 0)), radius: Math.min(box.max.x - box.min.x, box.max.y - box.min.y) * 0.46,
    };
    known.set(key, one);
  }
  return one;
}

export { UP, V };
