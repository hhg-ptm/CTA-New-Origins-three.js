import type { Vec2 } from '../core/geom';
import { pointInPolygon } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Quads } from './quads';

const SHEETS = [0xf2efe6, 0xd9e4ea, 0xc8574a, 0x4f7fa8, 0xe6c26a, 0x7fa07a, 0xe9e2d2, 0x3b4356];

/** Ropa tendida en una cuerda, de `x0` a `x1`, colgando de la cota `y`. */
export function laundry(quads: Quads, mats: Materials, rnd: () => number, x0: number, x1: number, y: number, out: number): void {
  const rope = mats.solid(0xd8d4c8, 0.9);
  quads.box(rope, x0, x1, y, y + 0.012, 0.012, out);
  for (let x = x0 + 0.05; x < x1 - 0.3;) {
    const w = 0.24 + rnd() * 0.42;
    if (rnd() < 0.82) quads.box(mats.cloth(SHEETS[Math.floor(rnd() * SHEETS.length)]!), x, Math.min(x1, x + w), y - 0.35 - rnd() * 0.4, y, 0.02, out - 0.004 + rnd() * 0.02);
    x += w + 0.05 + rnd() * 0.12;
  }
}

/** Aparato de aire: caja clara con la rejilla del ventilador. */
export function airUnit(quads: Quads, mats: Materials, x: number, y: number, back = 0): void {
  quads.box(mats.solid(0xdfe0dc, 0.6), x - 0.4, x + 0.4, y, y + 0.55, 0.3, back);
  quads.box(mats.solid(0x4a4e50, 0.7), x - 0.32, x + 0.14, y + 0.06, y + 0.49, 0.31, back);
  for (let k = 0; k < 4; k += 1) quads.box(mats.solid(0xb9bbb8, 0.6), x - 0.32, x + 0.14, y + 0.1 + k * 0.1, y + 0.13 + k * 0.1, 0.325, back);
  if (back === 0) for (const s of [-0.3, 0.3]) quads.box(mats.solid(0x55595c, 0.6, 0.4), x + s - 0.02, x + s + 0.02, y - 0.05, y, 0.3);
}

/** Parabólica en su brazo, mirando al sur y arriba. */
export function dish(quads: Quads, mats: Materials, x: number, y: number, z: number): void {
  const arm = mats.solid(0x7d8184, 0.5, 0.5);
  quads.box(arm, x - 0.018, x + 0.018, y - 0.5, y, 0.036, z);
  quads.shield(mats.solid(0xd9dad6, 0.55), x, y + 0.12, z + 0.1, 0.33, 0.5);
  quads.box(arm, x - 0.01, x + 0.01, y + 0.02, y + 0.05, 0.34, z + 0.1);
  quads.box(mats.solid(0x3a3c3e, 0.6), x - 0.035, x + 0.035, y + 0.02, y + 0.09, 0.07, z + 0.42);
}

const toEdge = (p: Vec2, poly: readonly Vec2[]): number => Math.min(...poly.map((a, i) => {
  const b = poly[(i + 1) % poly.length]!;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}));

/** Lo que hay en una azotea: casetón de la escalera, antenas, tendederos, aparatos de aire y tubos. */
export function dressRoof(quads: Quads, mats: Materials, poly: readonly Vec2[], along: Vec2, y: number, wall: ReturnType<Materials['solid']>, rnd: () => number, loft: readonly Vec2[] = []): void {
  const out = { x: -along.z, z: along.x };
  const xs = poly.map((p) => p.x);
  const zs = poly.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const taken: (Vec2 & { r: number })[] = [];
  /** Un sitio libre a `r` metros de todo. */
  const spot = (r: number): boolean => {
    for (let i = 0; i < 14; i += 1) {
      const p = { x: x0 + rnd() * (x1 - x0), z: z0 + rnd() * (z1 - z0) };
      if (!pointInPolygon(p.x, p.z, poly) || toEdge(p, poly) < r + 0.3 || (loft.length > 0 && (pointInPolygon(p.x, p.z, loft) || toEdge(p, loft) < r + 0.3)) || taken.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r)) continue;
      taken.push({ ...p, r });
      quads.frame(p, along, out);
      return true;
    }
    return false;
  };
  const metal = mats.solid(0x8b8f91, 0.45, 0.6);
  const dark = mats.solid(0x2a2d30, 0.6, 0.3);
  if (spot(2)) {
    quads.box(wall, -1.5, 1.5, y, y + 2.3, 1.1, -1.1);
    quads.box(mats.surface('concrete'), -1.65, 1.65, y + 2.3, y + 2.42, 1.25, -1.25);
    quads.box(mats.solid(0x6d7a80, 0.5, 0.4), -0.45, 0.4, y + 0.04, y + 2, 0.03, 1.1);
    // Antenas de televisión sobre el casetón.
    for (const x of rnd() < 0.5 ? [-0.9] : [-0.9, 0.8]) {
      const top = y + 4.1 + rnd() * 0.9;
      quads.box(metal, x - 0.02, x + 0.02, y + 2.42, top, 0.02, -0.02);
      quads.box(metal, x - 0.55, x + 0.55, top - 0.18, top - 0.15, 0.015, -0.015);
      for (let k = -0.5; k <= 0.51; k += 0.2) quads.box(metal, x + k - 0.008, x + k + 0.008, top - 0.175, top - 0.16, 0.24 - Math.abs(k) * 0.16, -0.24 + Math.abs(k) * 0.16);
    }
  }
  for (let k = Math.floor(rnd() * 4); k > 0; k -= 1) if (spot(0.7)) airUnit(quads, mats, 0, y + 0.12, -0.15);
  if (rnd() < 0.5 && spot(2.1)) {
    for (const x of [-1.8, 1.8]) quads.box(metal, x - 0.025, x + 0.025, y, y + 1.75, 0.025, -0.025);
    laundry(quads, mats, rnd, -1.75, 1.75, y + 1.7, 0.001);
  }
  // Con su propio reparto: placas, depósitos y parabólicas.
  const extra = rnd();
  if (extra < 0.3) for (let k = 0; k < 3; k += 1) if (spot(1.5)) {
    const panel = mats.solid(0x1c2a44, 0.22, 0.35);
    const rail = mats.solid(0xb9bcbd, 0.4, 0.6);
    for (const x of [-1.05, 0, 1.05]) {
      quads.tilt(rail, x - 0.51, x + 0.51, 0.72, y + 0.22, -0.68, y + 1.0);
      quads.tilt(panel, x - 0.48, x + 0.48, 0.68, y + 0.255, -0.64, y + 0.99);
      quads.box(rail, x - 0.02, x + 0.02, y, y + 0.94, 0.03, -0.66);
    }
  }
  if (extra > 0.6 && spot(0.9)) {
    // Depósito de agua sobre dos muretes.
    for (const x of [-0.42, 0.3]) quads.box(wall, x, x + 0.14, y, y + 0.4, 0.45, -0.45);
    quads.box(mats.solid(extra > 0.8 ? 0xb9b6ac : 0x3f6f9c, 0.7), -0.6, 0.6, y + 0.4, y + 1.25, 0.48, -0.48);
    quads.box(mats.solid(extra > 0.8 ? 0x9d9a91 : 0x2f587f, 0.7), -0.64, 0.64, y + 1.25, y + 1.33, 0.52, -0.52);
  }
  for (let k = extra > 0.35 ? 2 : 1; k > 0; k -= 1) if (spot(0.45)) dish(quads, mats, 0, y + 0.55, 0);
  for (let k = Math.floor(rnd() * 4); k > 0; k -= 1) if (spot(0.5)) {
    // Chimenea o respiradero.
    const h = 0.8 + rnd() * 0.7;
    quads.box(rnd() < 0.5 ? wall : metal, -0.22, 0.22, y, y + h, 0.22, -0.22);
    quads.box(dark, -0.28, 0.28, y + h, y + h + 0.07, 0.28, -0.28);
  }
}
