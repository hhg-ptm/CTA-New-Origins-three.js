import type { Outfit } from './outfit';

export const SWIM_BLUE = 0x2d4f6e;

/** Con el bañador puesto: descalzo, y sin nada de lo que no se moja. Ellas, con bañador entero. */
export function swimwear(look: Outfit, color = SWIM_BLUE): Outfit {
  const { face, hair, hairStyle, beard, beardStyle, build, female, skin } = look;
  return {
    skin, hair, pants: color, shorts: true, shortSleeves: true, barefoot: true, shirt: female ? color : skin, ...(female ? {} : { bareChest: true }),
    ...(face ? { face } : {}), ...(hairStyle ? { hairStyle } : {}), ...(beard ? { beard } : {}), ...(beardStyle ? { beardStyle } : {}), ...(build ? { build } : {}), ...(female ? { female } : {}),
  };
}

/** El bañador que se pone uno en casa. Lo quita ponerse cualquier otra prenda. */
export class Bather {
  readonly color = SWIM_BLUE;
  private over: Outfit | null = null;
  private suit: Outfit | null = null;

  constructor(private readonly closet: { outfit: Outfit; show(outfit: Outfit): void }) {}

  get on(): boolean {
    return this.over !== null && this.over === this.closet.outfit;
  }

  look(): Outfit {
    if (!this.suit || this.over !== this.closet.outfit) this.suit = swimwear(this.closet.outfit);
    return this.suit;
  }

  /** Lo que lleva puesto de verdad. */
  get worn(): Outfit {
    return this.on ? this.suit! : this.closet.outfit;
  }

  wear(on: boolean): void {
    this.suit = on ? swimwear(this.closet.outfit) : null;
    this.over = on ? this.closet.outfit : null;
    this.closet.show(this.worn);
  }
}
