/** Cada cuánto se prueba un desvío, y lo más que se desvía uno a pie: más es empujar de frente. */
const STEP = 0.14;
export const FOOT_SLIDE = 1.4;

/**
 * Avance (dx, dz) resbalando por lo que haya delante, esté como esté orientado: el desvío más corto
 * que deja pasar, y de lo que se avanza solo queda la parte que va en ese sentido. `null` si no hay por dónde.
 */
export function slide(free: (dx: number, dz: number) => boolean, dx: number, dz: number, most = FOOT_SLIDE): { dx: number; dz: number; turn: number } | null {
  const at = (turn: number): { dx: number; dz: number; turn: number } => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return { dx: (dx * c + dz * s) * c, dz: (dz * c - dx * s) * c, turn };
  };
  const clear = (turn: number): boolean => {
    const go = at(turn);
    return free(go.dx, go.dz);
  };
  for (let far = STEP; far < most + STEP; far += STEP) {
    for (const side of [1, -1]) {
      let [shut, open] = [side * (far - STEP), side * Math.min(far, most)];
      if (!clear(open)) continue;
      for (let i = 0; i < 4; i += 1) {
        const mid = (shut + open) / 2;
        if (clear(mid)) open = mid;
        else shut = mid;
      }
      return at(open);
    }
  }
  return null;
}
