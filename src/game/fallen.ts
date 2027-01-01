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

/** Lo que se empuja contra un cuerpo sin avanzar antes de pasarle por encima, y lo que hay que moverse para que cuente como avance. */
const INSIST_S = 0.5;
const HEADWAY_M = 0.15;
/** Por encima de un cuerpo se pisa con cuidado: parte de lo andado que se conserva. */
const OVER_PACE = 0.5;

/** De quien anda al eje del cuerpo: hacia dónde queda y a cuánto. */
function offset(walker: Vec2, lie: Lie): readonly [x: number, z: number, far: number] {
  const [px, pz] = [walker.x - lie.x, walker.z - lie.z];
  const along = Math.max(-KNEES_M, Math.min(HEAD_M, px * lie.dx + pz * lie.dz));
  const [ox, oz] = [px - lie.dx * along, pz - lie.dz * along];
  return [ox, oz, Math.hypot(ox, oz)];
}

/**
 * En una escalera o en una puerta un cuerpo puede ocupar todo el ancho. Quien insiste sin lograr rodearlo le
 * pasa por encima, despacio: nadie se queda encerrado por un muerto.
 */
export class StepOver {
  /** Está pasando por encima: los cuerpos no lo paran. */
  over = false;
  private pushed = 0;
  private readonly start = { x: 0, z: 0 };
  private readonly last = { x: 0, z: 0 };

  /** Tras mirar los cuerpos de este fotograma: `touching` si toca alguno y `pushing` si intenta andar. */
  update(walker: Vec2, dt: number, touching: boolean, pushing: boolean): void {
    const { start, last } = this;
    if (!touching) {
      this.over = false;
      this.pushed = 0;
    } else if (this.over) {
      walker.x = last.x + (walker.x - last.x) * OVER_PACE;
      walker.z = last.z + (walker.z - last.z) * OVER_PACE;
    } else if (pushing) {
      if (this.pushed === 0) Object.assign(start, { x: walker.x, z: walker.z });
      this.pushed += dt;
      if (this.pushed >= INSIST_S) {
        this.over = Math.hypot(walker.x - start.x, walker.z - start.z) < HEADWAY_M;
        this.pushed = 0;
      }
    } else this.pushed = 0;
    last.x = walker.x;
    last.z = walker.z;
  }
}

/** ¿Lo está tocando? */
export const touches = (walker: Vec2, lie: Lie): boolean => offset(walker, lie)[2] < ROOM_M;

/**
 * Un cuerpo en el suelo estorba como un bulto alargado: quien topa con él resbala
 * por el lado. Mueve `walker` y dice si lo ha tocado. No lo empuja contra una pared.
 */
export function roundBody(walker: Vec2, lie: Lie, dt: number, free: (x: number, z: number) => boolean): boolean {
  let [ox, oz, off] = offset(walker, lie);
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
