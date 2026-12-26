import type { Vec2 } from '../../core/geom';
import type { Plot, StepsDef, Terrain } from '../terrain';
import type { WallDef } from '../zone';

/**
 * San Francisco Javier y su escalinata, en la plaza de San Jorge. La planta sigue a OpenStreetMap: peldaños al frente, dos tramos
 * que suben hacia fuera, doblan y vuelven al centro, y la terraza ante la puerta. Las cotas son las del relieve, que alisa el
 * desnivel: salen menos peldaños por tramo que los 24 de verdad.
 */
export const CHURCH = 6156;
/** Eje de la fachada: su centro, hacia dónde corre y hacia dónde mira. */
const C = { x: 649.3, z: -385.4 };
const A = { x: 0.8842, z: 0.4671 };
const N = { x: 0.4671, z: -0.8842 };
export const OUTWARD = Math.atan2(N.x, N.z);
/** `a`, a lo largo de la fachada; `n`, hacia la plaza. */
export const spot = (a: number, n: number): Vec2 => ({ x: C.x + A.x * a + N.x * n, z: C.z + A.z * a + N.z * n });
const within = (p: Vec2, reach: number): boolean => Math.hypot(p.x - spot(0, 10).x, p.z - spot(0, 10).z) < reach;

/** Los tramos que el generador pone sueltos en la cuesta, y la rampa del costado, que se queda. */
const isLoose = (s: StepsDef): boolean => within(s, 11.4) && s.length < 6;

export function companyStairs(relief: Terrain, before: readonly StepsDef[]): { steps: StepsDef[]; terraces: Plot[]; walls: WallDef[]; top: number } {
  let high = -Infinity;
  for (let a = -9.4; a <= 9.6; a += 0.5) for (let n = 0; n <= 9.4; n += 0.5) high = Math.max(high, relief.gridHeightAt(spot(a, n).x, spot(a, n).z));
  const top = high + 0.04;
  const foot = relief.gridHeightAt(spot(0, 16.6).x, spot(0, 16.6).z);
  // De la plaza al rellano, un tercio; de ahí a la vuelta y de la vuelta a la terraza, los otros dos.
  const landing = foot + (top - foot) * 0.32;
  const turn = (landing + top) / 2;
  const plot = (a0: number, a1: number, n0: number, n1: number, y: number): Plot => ({ ...spot((a0 + a1) / 2, (n0 + n1) / 2), w: a1 - a0, d: n1 - n0, angle: OUTWARD, y });
  const terraces = [plot(-9.4, 9.6, 0, 9.5, top), plot(-1.4, 1.4, 9.5, 12, top), plot(-2.7, 2.7, 12, 14.5, landing), plot(-9, -6.4, 9.5, 14.5, turn), plot(6.4, 9, 9.5, 14.5, turn)];
  /** Tramo que baja de `a0` a `a1` a lo largo de la fachada. */
  const flight = (a0: number, a1: number, n: number, width: number, yTop: number, yBottom: number): StepsDef => ({
    ...spot((a0 + a1) / 2, n), angle: Math.atan2(A.x * Math.sign(a1 - a0), A.z * Math.sign(a1 - a0)), width, length: Math.abs(a1 - a0), yTop, yBottom, count: Math.max(3, Math.round((yTop - yBottom) / 0.15)),
  });
  const steps = before.filter((s) => !isLoose(s));
  steps.push({ ...spot(0, 15.55), angle: OUTWARD, width: 9.6, length: 2.1, yTop: landing, yBottom: foot, count: Math.max(4, Math.round((landing - foot) / 0.15)) });
  const walls: WallDef[] = [];
  const wall = (a0: number, n0: number, a1: number, n1: number, topA: number, topB: number): void => { walls.push({ a: spot(a0, n0), b: spot(a1, n1), thick: 0.34, y0: foot - 1, topA, topB, bare: true }); };
  for (const s of [-1, 1]) {
    steps.push(flight(1.4 * s, 6.4 * s, 10.8, 2.5, top, turn), flight(6.4 * s, 2.7 * s, 13.25, 2.4, turn, landing));
    // Entre los dos tramos, de frente a la plaza y en la vuelta.
    wall(1.4 * s, 12, 6.4 * s, 12, top + 0.1, turn + 0.1);
    wall(2.7 * s, 14.6, 6.4 * s, 14.6, landing + 0.1, turn + 0.1);
    wall(6.4 * s, 14.6, 9 * s, 14.6, turn + 0.1, turn + 0.1);
    wall(9 * s, 14.6, 9 * s, 9.5, turn + 0.1, turn + 0.1);
    wall(1.4 * s, 9.5, 9.5 * s, 9.5, top + 0.05, top + 0.05);
  }
  wall(-1.4, 12, 1.4, 12, top + 0.05, top + 0.05);
  wall(-9.4, 9.5, -9.4, 2.4, top + 0.05, top + 0.05);
  wall(9.6, 9.5, 9.6, 7.7, top + 0.05, top + 0.05);
  return { steps, terraces, walls, top };
}
