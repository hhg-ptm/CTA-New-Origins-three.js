import type { Outfit } from './outfit';

/** Lo que llevan los de una banda y los vigilantes sobre su ropa: chaqueta oscura y algo del color de los suyos. */
export function crewLook(tint: number, seed: number): Partial<Outfit> {
  const cap = seed % 3 === 0;
  return {
    jacket: seed % 2 ? 0x24272b : tint, shirt: tint, pattern: undefined, shortSleeves: false, shorts: false, hood: seed % 2 === 1,
    cap: cap ? tint : undefined, backpack: undefined, satchel: undefined, camera: false, headphones: undefined, ...(cap ? {} : { scarf: tint }),
  };
}
