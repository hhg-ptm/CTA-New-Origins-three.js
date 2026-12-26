import type * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { Quads } from './quads';
import type { StopPaint } from './signalPosts';
import type { ZebraDef } from './zone';

/** Lo que se separa la pintura del asfalto para que no parpadee. */
const LIFT = 0.022;

/** Letras de la calzada, por trozos: desde la izquierda y desde los pies, de 0 a 1. */
const LETTERS: Readonly<Record<string, readonly (readonly [number, number, number, number])[]>> = {
  B: [[0, 0.26, 0, 1], [0.26, 0.8, 0, 0.14], [0.26, 0.8, 0.43, 0.57], [0.26, 0.8, 0.86, 1], [0.74, 1, 0.08, 0.46], [0.74, 1, 0.54, 0.92]],
  U: [[0, 0.26, 0.08, 1], [0.74, 1, 0.08, 1], [0.14, 0.86, 0, 0.14]],
  S: [[0.1, 0.9, 0, 0.14], [0.1, 0.9, 0.43, 0.57], [0.1, 0.9, 0.86, 1], [0.74, 1, 0.08, 0.48], [0, 0.26, 0.52, 0.92], [0, 0.26, 0.06, 0.2], [0.74, 1, 0.8, 0.94]],
};
/** Lo que ocupa un autobús parado: desde el poste hacia atrás y un poco por delante. */
const BAY = { front: 1.6, back: 12.4, wide: 2.7, line: 0.12 } as const;
/** Del poste al borde de la calzada. */
const KERB_M = 0.75;

/** Rayas recortadas que caben, como mucho, donde el bordillo va en diagonal. */
const SPARE = 5;

/** Pasos de cebra y separación de carriles, pegados al relieve. */
export function addMarkings(
  parent: THREE.Object3D,
  mats: Materials,
  zebras: readonly ZebraDef[],
  marks: readonly (readonly [number, number, number])[],
  heightAt: (x: number, z: number) => number,
  stops: readonly StopPaint[] = [],
  halts: readonly (Vec2 & { angle: number })[] = [],
  onRoad: (x: number, z: number) => boolean = () => true,
  hatches: readonly (readonly Vec2[])[] = [],
  stripes: readonly (readonly [number, number, number, number])[] = [],
): void {
  if (stripes.length + hatches.length + zebras.length + marks.length + stops.length + halts.length === 0) return;
  const paint = mats.marking(0xf1eee6);
  const quads = new Quads();
  const y = (x: number, z: number): number => heightAt(x, z) + LIFT;
  /** `x` hacia la derecha de la marcha y `z` hacia atrás. */
  const aim = (at: Vec2, angle: number): Quads => {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    return quads.frame(at, { x: -c, z: s }, { x: -s, z: -c });
  };
  /** Lo demás se corta al llegar a un paso: las bandas quedan limpias. */
  const clean = (x: number, z: number): boolean => !zebras.some((o) => inZebra(o, x, z, 0.3));
  for (const zebra of zebras) {
    aim(zebra, zebra.angle);
    // Rayas de medio metro, con el mismo hueco a los dos bordillos.
    const wide = zebra.left + zebra.right;
    const bars = Math.max(1, Math.floor(wide + 0.5));
    // Donde el bordillo se abre hay sitio para otras más, recortadas: así no queda una esquina de asfalto sin pintar.
    // Con el bordillo en diagonal cada una es más corta que la anterior; si no mengua, eso ya es otra calle.
    const paintBar = (i: number, longest = 8): number => {
      const x = -zebra.left + (wide - bars + 0.5) / 2 + i;
      // Por trozos: la calzada puede ir en cuesta, y la raya se acaba donde empieza la acera.
      const [s, c] = [Math.sin(zebra.angle), Math.cos(zebra.angle)];
      const dry = (z: number): boolean => [0.05, 0.45].every((d) => onRoad(zebra.x - c * (x + d) - s * z, zebra.z + s * (x + d) - c * z));
      const cells = Array.from({ length: 8 }, (_, k) => -2 + k * 0.5).filter((z) => dry(z + 0.05) && dry(z + 0.45));
      // De la recortada solo interesa si llega a banda: un pedazo suelto parece un error.
      const [spare, edge] = [i < 0 || i >= bars, i < 0 ? x - 0.25 : x + 0.75];
      const room = (z: number): boolean => onRoad(zebra.x - c * edge - s * (z + 0.25), zebra.z + s * edge - c * (z + 0.25));
      const kept = spare ? cells.filter(room) : cells;
      if (spare && (kept.length < (longest < 8 ? 2 : 3) || kept.length >= longest)) return 0;
      for (const z of kept) quads.floor(paint, x, x + 0.5, z, z + 0.5, y);
      return kept.length;
    };
    for (let i = 0; i < bars; i += 1) paintBar(i);
    for (const [first, way] of [[-1, -1], [bars, 1]] as const) for (let k = 0, last = 8; k < SPARE && last > 0; k += 1) last = paintBar(first + k * way, last);
  }
  // Línea de detención, por trozos para seguir el bombeo de la calle.
  for (const stop of stops) {
    aim(clearOf(stop, zebras), stop.angle);
    for (let x = -stop.left; x < stop.right; x += 1.2) quads.floor(paint, x, Math.min(stop.right, x + 1.2), -0.2, 0.2, y);
  }
  // Parada: recuadro amarillo pegado al bordillo, con su letrero para quien llega.
  const yellow = mats.marking(0xe2b02e);
  for (const halt of halts) {
    const frame = aim(halt, halt.angle);
    const [s, c] = [Math.sin(halt.angle), Math.cos(halt.angle)];
    const patch = (x0: number, x1: number, z0: number, z1: number): void => {
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      if (onRoad(halt.x - c * x - s * z, halt.z + s * x - c * z)) frame.floor(yellow, x0, x1, z0, z1, y);
    };
    const [near, far] = [-KERB_M, -KERB_M - BAY.wide];
    for (let z = -BAY.front; z < BAY.back; z += 1) {
      patch(far, far + BAY.line, z, z + 1);
      patch(near - BAY.line, near, z, z + 1);
    }
    for (const z of [-BAY.front, BAY.back]) for (let x = far; x < near - 0.05; x += 0.675) patch(x, x + 0.675, z - BAY.line / 2, z + BAY.line / 2);
    [...'BUS'].forEach((letter, i) => {
      const [left, foot] = [far + 0.33 + i * 0.72, 7.2];
      for (const [a, b, low, high] of LETTERS[letter]!) patch(left + a * 0.56, left + b * 0.56, foot - high * 2.2, foot - low * 2.2);
    });
  }
  for (const poly of hatches) hatch(poly, quads, paint, y, clean);
  for (const [x, z, u, v] of stripes) {
    const len = Math.hypot(u - x, v - z);
    const along = { x: (u - x) / len, z: (v - z) / len };
    const n = Math.ceil(len / 0.8);
    for (let k = 0; k < n; k += 1) if (clean(x + (along.x * len * (k + 0.5)) / n, z + (along.z * len * (k + 0.5)) / n)) quads.frame({ x, z }, along, { x: -along.z, z: along.x }).floor(paint, (len * k) / n, (len * (k + 1)) / n, -0.06, 0.06, y);
  }
  for (const [x, z, angle] of marks) aim({ x, z }, angle).floor(paint, -0.06, 0.06, -1, 1, y);
  quads.build(parent, false);
}

/** ¿Cae el punto en las bandas de un paso, o a menos de `room` de ellas? */
export function inZebra(zebra: ZebraDef, x: number, z: number, room = 0): boolean {
  const [s, c] = [Math.sin(zebra.angle), Math.cos(zebra.angle)];
  const right = (zebra.x - x) * c + (z - zebra.z) * s;
  return Math.abs((x - zebra.x) * s + (z - zebra.z) * c) < 2 + room && right > -zebra.left - room && right < zebra.right + room;
}

/** La línea de detención va antes del paso, nunca encima: si cae dentro, se retira hasta dejarle 70 cm. */
export function clearOf<T extends Vec2 & { angle: number }>(stop: T, zebras: readonly ZebraDef[]): Vec2 {
  const [s, c] = [Math.sin(stop.angle), Math.cos(stop.angle)];
  let back = 0;
  for (const z of zebras) {
    if (Math.abs(Math.cos(z.angle - stop.angle)) < 0.7) continue;
    // Metros del paso por delante de la línea, y a un lado.
    const ahead = (z.x - stop.x) * s + (z.z - stop.z) * c;
    const aside = (z.x - stop.x) * c - (z.z - stop.z) * s;
    if (Math.abs(ahead) < 2.9 && Math.abs(aside) < Math.max(z.left, z.right) + 1) back = Math.max(back, 2.9 - ahead);
  }
  return { x: stop.x - s * back, z: stop.z - c * back };
}

/** Cebreado: el triángulo entre carriles en el que no se puede entrar, a franjas y con su borde. */
function hatch(poly: readonly Vec2[], quads: Quads, paint: THREE.Material, y: (x: number, z: number) => number, clean: (x: number, z: number) => boolean): void {
  let [long, turn] = [0, 0];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (len > long) [long, turn] = [len, Math.atan2(q.z - p.z, q.x - p.x)];
    if (len < 0.4) return;
    const along = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
    const n = Math.ceil(len / 0.8);
    for (let k = 0; k < n; k += 1) if (clean(p.x + (along.x * len * (k + 0.5)) / n, p.z + (along.z * len * (k + 0.5)) / n)) quads.frame(p, along, { x: -along.z, z: along.x }).floor(paint, (len * k) / n, (len * (k + 1)) / n, -0.07, 0.07, y);
  });
  const along = { x: Math.cos(turn + Math.PI / 4), z: Math.sin(turn + Math.PI / 4) };
  const out = { x: -along.z, z: along.x };
  const spots = poly.map((p) => ({ s: p.x * along.x + p.z * along.z, t: p.x * out.x + p.z * out.z }));
  const frame = quads.frame({ x: 0, z: 0 }, along, out);
  for (let t = Math.min(...spots.map((p) => p.t)) + 0.6; t < Math.max(...spots.map((p) => p.t)) - 0.3; t += 1.35) {
    const cuts: number[] = [];
    spots.forEach((p, i) => {
      const q = spots[(i + 1) % spots.length]!;
      if (p.t > t !== q.t > t) cuts.push(p.s + ((t - p.t) * (q.s - p.s)) / (q.t - p.t));
    });
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const [a, b] = [cuts[k]! + 0.1, cuts[k + 1]! - 0.1];
      const n = Math.ceil((b - a) / 0.8);
      for (let i = 0; i < n; i += 1) {
        const s = a + ((b - a) * (i + 0.5)) / n;
        if (clean(along.x * s + out.x * t, along.z * s + out.z * t)) frame.floor(paint, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, t - 0.24, t + 0.24, y);
      }
    }
  }
}
