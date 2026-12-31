import type { Vec2 } from '../core/geom';
import type { Lie } from './medics';

/** Del pecho a la coronilla y del pecho a las rodillas, tendido. */
const HEAD_M = 0.5;
const KNEES_M = 0.75;
/** A qué distancia del eje del cuerpo se para quien anda. */
const ROOM_M = 0.36;
/** Lo deprisa que lo aparta, en m/s: más de lo que corre, para que no lo cruce. */
const PUSH_MS = 7;
/** Con los pies más altos que esto, pasa por encima. */
export const OVER_M = 0.28;

/**
 * Un cuerpo en el suelo estorba como un bulto alargado: quien topa con él resbala
 * por el lado. Mueve `walker` y dice si lo ha tocado. No lo empuja contra una pared.
 */
export function roundBody(walker: Vec2, lie: Lie, dt: number, free: (x: number, z: number) => boolean): boolean {
  const [px, pz] = [walker.x - lie.x, walker.z - lie.z];
  const along = Math.max(-KNEES_M, Math.min(HEAD_M, px * lie.dx + pz * lie.dz));
  let [ox, oz] = [px - lie.dx * along, pz - lie.dz * along];
  let off = Math.hypot(ox, oz);
  if (off >= ROOM_M) return false;
  // Justo encima no hay lado por el que salir: por el costado.
  if (off < 1e-3) [ox, oz, off] = [lie.dz, -lie.dx, 1];
  const step = Math.min(ROOM_M - (off === 1 ? 0 : off), PUSH_MS * dt);
  const [mx, mz] = [(ox / off) * step, (oz / off) * step];
  if (free(walker.x + mx, walker.z + mz)) {
    walker.x += mx;
    walker.z += mz;
  } else if (free(walker.x + mx, walker.z)) walker.x += mx;
  else if (free(walker.x, walker.z + mz)) walker.z += mz;
  return true;
}
