import { pointInPolygon, type Vec2 } from '../../core/geom';

/** Edificio del que se vacía un trozo. Lo que va por lados o por vértices se vuelve a numerar. */
export interface Host {
  id: number;
  poly: Vec2[];
  seen: number[];
  feet?: number[];
  fronts?: number[];
}

export interface Cut {
  /** Centro de la fachada del local, con lo que mira por fuera. */
  x: number;
  z: number;
  angle: number;
  /** Lo que queda del edificio, o nada si no merece la pena. */
  rest: Pick<Host, 'poly' | 'seen' | 'feet' | 'fronts'> | null;
}

/** Aire entre el local y lo que queda, para que los muros no coincidan. */
const AIR = 0.05;
/** Un resto más estrecho que esto al lado de la puerta se quita. */
const SLIVER = 1.2;

const areaOf = (poly: readonly Vec2[]): number => poly.reduce((sum, p, i) => { const q = poly[(i + 1) % poly.length]!; return sum + p.x * q.z - q.x * p.z; }, 0) / 2;

/** Lado que pasa por `near`, o −1. */
export function edgeAt(poly: readonly Vec2[], near: Vec2, reach = 0.4): number {
  return poly.findIndex((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const [ux, uz] = [q.x - p.x, q.z - p.z];
    const t = Math.max(0, Math.min(1, ((near.x - p.x) * ux + (near.z - p.z) * uz) / (ux * ux + uz * uz || 1)));
    return Math.hypot(near.x - p.x - ux * t, near.z - p.z - uz * t) < reach;
  });
}

/** Saca del edificio un local de `w` × `d` metros con la fachada en `near`, como hace `tools/build_ciudad.mjs` con las naves. */
export function cutOut({ poly, seen, feet, fronts }: Host, near: Vec2, w: number, d: number): Cut | null {
  const i = edgeAt(poly, near);
  if (i < 0) return null;
  const n = poly.length;
  const [p, q] = [poly[i]!, poly[(i + 1) % n]!];
  const len = Math.hypot(q.x - p.x, q.z - p.z);
  if (len < w) return null;
  const along = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
  const turn = Math.sign(areaOf(poly));
  const deep = { x: -along.z * turn, z: along.x * turn };
  const s = Math.max(0, Math.min(len - w, (near.x - p.x) * along.x + (near.z - p.z) * along.z - w / 2));
  const at = (u: number, v: number): Vec2 => ({ x: p.x + along.x * u + deep.x * v, z: p.z + along.z * u + deep.z * v });
  const middle = at(s + w / 2, 0);

  /** ¿Sale el lado de al lado en ángulo recto? Solo entonces se puede quitar la esquina. */
  const square = (from: Vec2, to: Vec2): boolean => {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    return long > d + AIR + 0.5 && Math.abs(((to.x - from.x) * along.x + (to.z - from.z) * along.z) / long) < 0.03;
  };
  const noStart = s < SLIVER && square(p, poly[(i + n - 1) % n]!);
  const noEnd = len - s - w < SLIVER && square(q, poly[(i + 2) % n]!);
  /** Vértices nuevos en lugar de los dos de la fachada: el punto, lo que se ve del lado que empieza en él y de qué lado era. */
  const [front, blind, next] = [seen[i] ?? -1, -1, seen[(i + 1) % n] ?? -1];
  const foot = (k: number): number => feet?.[k % n] ?? 0;
  const fresh: { p: Vec2; seen: number; foot: number; was: number }[] = [
    ...(noStart
      ? [{ p: at(0, d + AIR), seen: blind, foot: foot(i), was: -1 }]
      : [{ p, seen: front, foot: foot(i), was: i }, { p: at(s - AIR, 0), seen: blind, foot: foot(i), was: -1 }, { p: at(s - AIR, d + AIR), seen: blind, foot: foot(i), was: -1 }]),
    ...(noEnd
      ? [{ p: at(len, d + AIR), seen: next, foot: foot(i + 1), was: (i + 1) % n }]
      : [{ p: at(s + w + AIR, d + AIR), seen: blind, foot: foot(i), was: -1 }, { p: at(s + w + AIR, 0), seen: front, foot: foot(i), was: -1 }, { p: q, seen: next, foot: foot(i + 1), was: (i + 1) % n }]),
  ];
  // Desde el lado siguiente a la fachada, dando la vuelta.
  const kept = Array.from({ length: n - 2 }, (_, k) => (i + 2 + k) % n).map((k) => ({ p: poly[k]!, seen: seen[k] ?? -1, foot: foot(k), was: k }));
  const ring = [...fresh, ...kept];
  const rest = ring.map((o) => o.p);
  const big = Math.sign(areaOf(rest)) === turn && Math.abs(areaOf(rest)) > Math.abs(areaOf(poly)) * 0.25;
  const edges = new Map(ring.flatMap((o, k) => (o.was >= 0 && o.was !== i ? [[o.was, k] as const] : [])));
  return {
    ...middle, angle: Math.atan2(-deep.x, -deep.z),
    rest: big ? {
      poly: rest, seen: ring.map((o) => o.seen), ...(feet ? { feet: ring.map((o) => o.foot) } : {}),
      ...(fronts ? { fronts: Array.from({ length: Math.floor(fronts.length / 3) }, (_, k) => fronts.slice(k * 3, k * 3 + 3)).flatMap(([edge, a, b]) => (edges.has(edge!) ? [edges.get(edge!)!, a!, b!] : [])) } : {}),
    } : null,
  };
}

/** Busca en `plots` el edificio de esa fachada y le quita el local. Falla si el mapa ha cambiado y ya no está. */
export function takeOut(plots: Host[], near: Vec2, w: number, d: number, name: string): Cut {
  const at = plots.findIndex(({ poly }) => {
    const first = poly[0]!;
    if (Math.abs(first.x - near.x) > 200 || Math.abs(first.z - near.z) > 200 || edgeAt(poly, near) < 0) return false;
    // Dos naves pegadas comparten lado: la buena es la que queda detrás de la puerta.
    const cut = cutOut({ ...plots[0]!, poly, seen: [] }, near, w, d);
    return cut !== null && pointInPolygon(cut.x - Math.sin(cut.angle) * d * 0.5, cut.z - Math.cos(cut.angle) * d * 0.5, poly);
  });
  const cut = at < 0 ? null : cutOut(plots[at]!, near, w, d);
  if (!cut) throw new Error(`Ha cambiado el edificio de ${name}`);
  if (cut.rest) Object.assign(plots[at]!, cut.rest);
  else plots.splice(at, 1);
  return cut;
}
