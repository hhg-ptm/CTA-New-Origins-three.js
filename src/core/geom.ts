/** Geometría plana (XZ) compartida por colisión, oclusión y datos de zona. */
export interface Vec2 {
  x: number;
  z: number;
}

/**
 * Gira un vector local a mundo con el mismo convenio que `rotation.y` de
 * Three.js: con 90° el eje local +Z pasa a +X.
 */
export function rotate(x: number, z: number, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c + z * s, z: -x * s + z * c };
}

/** Rectángulo girado: `w` a lo largo del eje local X y `d` a lo largo de Z. */
export function rectPolygon(cx: number, cz: number, w: number, d: number, angle = 0): Vec2[] {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
    const p = rotate((sx! * w) / 2, (sz! * d) / 2, angle);
    return { x: cx + p.x, z: cz + p.z };
  });
}

/** Polígono de un tramo recto con grosor. */
export function segmentPolygon(a: Vec2, b: Vec2, thick: number): Vec2[] {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  return rectPolygon((a.x + b.x) / 2, (a.z + b.z) / 2, len, thick, Math.atan2(-(b.z - a.z), b.x - a.x));
}

export function pointInPolygon(x: number, z: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Vale para polígonos cóncavos: dentro, o más cerca que `radius` de una arista. */
export function circleHitsPolygon(x: number, z: number, radius: number, poly: readonly Vec2[]): boolean {
  if (pointInPolygon(x, z, poly)) return true;
  const r2 = radius * radius;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[j]!;
    const b = poly[i]!;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    if ((x - a.x - ex * t) ** 2 + (z - a.z - ez * t) ** 2 < r2) return true;
  }
  return false;
}

const side = (a: Vec2, b: Vec2, c: Vec2): number => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);

export const segmentsCross = (p: Vec2, q: Vec2, a: Vec2, b: Vec2): boolean => side(p, q, a) > 0 !== side(p, q, b) > 0 && side(a, b, p) > 0 !== side(a, b, q) > 0;

export function segmentHitsPolygon(p: Vec2, q: Vec2, poly: readonly Vec2[]): boolean {
  if (pointInPolygon(p.x, p.z, poly)) return true;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    if (segmentsCross(p, q, poly[j]!, poly[i]!)) return true;
  }
  return false;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/** ¿El tramo `from`→`to` atraviesa un prisma vertical por debajo de `top`? */
export function segmentHitsPrism(from: Vec3Like, to: Vec3Like, poly: readonly Vec2[], top: number): boolean {
  if (from.y >= top) return false;
  const t = to.y > top ? (top - from.y) / (to.y - from.y) : 1;
  return segmentHitsPolygon(from, { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }, poly);
}
