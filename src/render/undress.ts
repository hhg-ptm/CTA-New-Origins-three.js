import type { Outfit } from './outfit';

/** Por dónde se coge cada prenda para quitársela. */
export type Layer = 'head' | 'over' | 'top' | 'shoes' | 'legs';

export interface Step {
  layer: Layer;
  /** Cómo queda sin ella y sin las de antes. */
  look: Outfit;
}

/** El tono de la piel sin el dibujo de la tela: un maniquí liso. */
const SMOOTH = 0xd2a583;

/**
 * Lo que queda debajo: un cuerpo liso, sin ningún detalle y con una malla corta de su color. Encima, además, va siempre
 * el pixelado de `Finish`.
 */
function under(look: Outfit, without: ReadonlySet<Layer>): Outfit {
  const { hat, beanie, cap, glasses, headphones, scarf, backpack, satchel, camera, gloves, jacket, vest, apron, hood, reflective, skirt, ...base } = look;
  const out: Outfit = base;
  if (!without.has('head')) Object.assign(out, given({ hat, beanie, cap, glasses, headphones, scarf, backpack, satchel, camera, gloves }));
  if (!without.has('over')) Object.assign(out, given({ jacket, vest, apron, hood, reflective }));
  if (without.has('top')) {
    delete out.pattern;
    Object.assign(out, { shirt: look.female ? SMOOTH : look.skin, shortSleeves: true }, look.female ? {} : { bareChest: true });
  } else out.shirt ??= look.jacket ?? SMOOTH;
  if (without.has('shoes')) out.barefoot = true;
  if (without.has('legs')) Object.assign(out, { pants: SMOOTH, shorts: true });
  else Object.assign(out, given({ skirt }));
  return out;
}

const given = (pieces: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(pieces).filter(([, v]) => v !== undefined));

/** Las prendas que lleva, en el orden en que se las quita. */
export function undressing(look: Outfit): Step[] {
  const worn: Record<Layer, boolean> = {
    head: [look.hat, look.beanie, look.cap, look.glasses, look.headphones, look.scarf, look.backpack, look.satchel].some((p) => p !== undefined) || look.camera === true || look.gloves === true,
    over: [look.jacket, look.vest, look.apron].some((p) => p !== undefined),
    top: look.bareChest !== true,
    shoes: look.barefoot !== true,
    legs: true,
  };
  const off = new Set<Layer>();
  return (Object.keys(worn) as Layer[]).filter((layer) => worn[layer]).map((layer) => {
    off.add(layer);
    return { layer, look: under(look, off) };
  });
}
