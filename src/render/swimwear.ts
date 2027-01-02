import type { Outfit } from './outfit';

/** La piel pintada del modelo, vista de lejos: tiñe el torso al aire. */
const BARE = 0xcf9f7c;
const mul = (a: number, b: number): number => [16, 8, 0].reduce((out, at) => out | (Math.round((((a >> at) & 255) * ((b >> at) & 255)) / 255) << at), 0);

/** Con el bañador puesto: descalzo, y sin nada de lo que no se moja. Ellas, con bañador entero. */
export function swimwear(look: Outfit, color = 0x2d4f6e): Outfit {
  const { face, hair, hairStyle, beard, beardStyle, build, female, skin } = look;
  return {
    skin, hair, pants: color, shorts: true, shortSleeves: true, barefoot: true, shirt: female ? color : mul(skin, BARE),
    ...(face ? { face } : {}), ...(hairStyle ? { hairStyle } : {}), ...(beard ? { beard } : {}), ...(beardStyle ? { beardStyle } : {}), ...(build ? { build } : {}), ...(female ? { female } : {}),
  };
}
