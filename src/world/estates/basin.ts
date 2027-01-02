import * as THREE from 'three';
import type { Vec2 } from '../../core/geom';
import type { Materials } from '../../render/materials';
import type { PoolDef } from '../zone';

/** Lo que baja el agua del borde, y lo que sobresale el borde del suelo. */
export const RIM_M = 0.16;
export const WATER_M = RIM_M - 0.06;
/** El vaso, bajo el suelo. */
export const DEEP_M = 1.7;
/** Ancho del borde, hacia dentro. */
const COPING_M = 0.42;

/** Una piscina rectangular con sus ejes: `long` por el lado de la escalerilla y `n`, hacia dentro desde él. */
export interface Basin {
  x: number;
  z: number;
  long: Vec2;
  n: Vec2;
  /** Medio largo y medio ancho de la lámina de agua, ya sin el borde. */
  half: { long: number; n: number };
  /** Donde la escalerilla toca el agua. */
  ladder: Vec2;
}

const known = new WeakMap<PoolDef, Basin>();
/** Ejes de una piscina en la que se puede nadar. La escalerilla va en medio del primer lado largo. */
export function basinOf(pool: PoolDef): Basin {
  const old = known.get(pool);
  if (old) return old;
  const { poly } = pool;
  const side = (i: number): number => { const [a, b] = [poly[i]!, poly[(i + 1) % 4]!]; return Math.hypot(b.x - a.x, b.z - a.z); };
  const i = side(0) >= side(1) ? 0 : 1;
  const [p, q, r] = [poly[i]!, poly[(i + 1) % 4]!, poly[(i + 2) % 4]!];
  const [len, wide] = [side(i), side((i + 1) % 4)];
  const long = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
  const n = { x: (r.x - q.x) / wide, z: (r.z - q.z) / wide };
  const basin: Basin = {
    x: (p.x + r.x) / 2, z: (p.z + r.z) / 2, long, n, half: { long: len / 2 - COPING_M, n: wide / 2 - COPING_M },
    ladder: { x: (p.x + q.x) / 2 + n.x * COPING_M, z: (p.z + q.z) / 2 + n.z * COPING_M },
  };
  known.set(pool, basin);
  return basin;
}

/** Un punto en los ejes de la piscina. */
export function inBasin(b: Basin, x: number, z: number): { long: number; n: number } {
  const [dx, dz] = [x - b.x, z - b.z];
  return { long: dx * b.long.x + dz * b.long.z, n: dx * b.n.x + dz * b.n.z };
}
export const fromBasin = (b: Basin, long: number, n: number): Vec2 => ({ x: b.x + b.long.x * long + b.n.x * n, z: b.z + b.long.z * long + b.n.z * n });

/** Metros hasta el agua desde fuera; negativo, dentro. */
export function toWater(b: Basin, x: number, z: number): number {
  const p = inBasin(b, x, z);
  const [a, c] = [Math.abs(p.long) - b.half.long, Math.abs(p.n) - b.half.n];
  return a < 0 && c < 0 ? Math.max(a, c) : Math.hypot(Math.max(0, a), Math.max(0, c));
}

/** El vaso alicatado, con su cenefa, las líneas del fondo y la escalerilla. `y`, el suelo de alrededor. */
export function addBasin(parent: THREE.Object3D, mats: Materials, pool: PoolDef, y: number): void {
  const b = basinOf(pool);
  const group = new THREE.Group();
  group.position.set(b.x, y, b.z);
  group.rotation.y = Math.atan2(-b.long.z, b.long.x);
  // En los ejes del grupo, +Z es hacia dentro o hacia fuera según cómo gire el contorno.
  const way = -b.long.z * b.n.x + b.long.x * b.n.z > 0 ? 1 : -1;
  const { long: l, n: w } = b.half;
  const box = (mat: THREE.Material, bw: number, bh: number, bd: number, x: number, h: number, z: number): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(x, h, z * way);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const tile = mats.solid(0x9ad3dc, 0.35);
  const deep = mats.solid(0x7fc3d2, 0.35);
  const band = mats.solid(0x2c6f92, 0.3);
  const joint = mats.solid(0xbfe3e6, 0.5);
  const white = mats.solid(0xe8e2d4, 0.85);
  const tall = DEEP_M + RIM_M - 0.08;
  box(deep, l * 2 + 0.2, 0.1, w * 2 + 0.2, 0, -DEEP_M - 0.05, 0);
  for (const s of [-1, 1]) {
    box(tile, l * 2 + 0.2, tall, 0.1, 0, -DEEP_M + tall / 2, s * (w + 0.05));
    box(tile, 0.1, tall, w * 2, s * (l + 0.05), -DEEP_M + tall / 2, 0);
    // Cenefa a la altura del agua.
    box(band, l * 2, 0.16, 0.012, 0, WATER_M - 0.1, s * (w - 0.006));
    box(band, 0.012, 0.16, w * 2, s * (l - 0.006), WATER_M - 0.1, 0);
    box(band, l * 2 - 1.2, 0.01, 0.12, 0, -DEEP_M + 0.005, s * w * 0.42);
  }
  // Juntas del alicatado.
  for (let x = -Math.floor(l / 0.5) * 0.5; x < l; x += 0.5) {
    box(joint, 0.014, 0.006, w * 2, x, -DEEP_M + 0.002, 0);
    for (const s of [-1, 1]) box(joint, 0.014, tall - 0.2, 0.006, x, -DEEP_M + tall / 2 - 0.1, s * (w - 0.002));
  }
  for (let z = -Math.floor(w / 0.5) * 0.5; z < w; z += 0.5) {
    box(joint, l * 2, 0.006, 0.014, 0, -DEEP_M + 0.002, z);
    for (const s of [-1, 1]) box(joint, 0.006, tall - 0.2, 0.014, s * (l - 0.002), -DEEP_M + tall / 2 - 0.1, z);
  }
  for (let h = -DEEP_M + 0.5; h < -0.2; h += 0.5) for (const s of [-1, 1]) {
    box(joint, l * 2, 0.014, 0.006, 0, h, s * (w - 0.002));
    box(joint, 0.006, 0.014, w * 2, s * (l - 0.002), h, 0);
  }
  // Borde de piedra.
  for (const s of [-1, 1]) {
    box(white, l * 2 + 0.88, 0.24, 0.44, 0, RIM_M - 0.12, s * (w + 0.22));
    box(white, 0.44, 0.24, w * 2, s * (l + 0.22), RIM_M - 0.12, 0);
  }
  // Escalerilla: dos pasamanos que salen del agua, pasan por encima del borde y se clavan en él.
  const steel = mats.solid(0xcfd4d6, 0.22, 0.85);
  for (const s of [-0.25, 0.25]) {
    const path = new THREE.CatmullRomCurve3([[0.12, -1.25], [0.12, -0.3], [0.12, 0.5], [0.02, 0.82], [-0.16, 0.88], [-0.3, 0.74], [-0.34, RIM_M]].map(([z, h]) => new THREE.Vector3(s, h!, (-w + z!) * way)), false, 'catmullrom', 0.25);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(path, 30, 0.021, 7), steel);
    rail.castShadow = true;
    group.add(rail);
  }
  for (const h of [-1.15, -0.85, -0.55, -0.25]) box(steel, 0.5, 0.03, 0.08, 0, h, -w + 0.12);
  group.updateMatrixWorld(true);
  for (const mesh of [...group.children]) {
    mesh.applyMatrix4(group.matrixWorld);
    parent.add(mesh);
  }
}
