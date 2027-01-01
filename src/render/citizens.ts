import { mulberry32 } from '../core/rng';
import { personOf, type Service } from '../game/persona';
import { roleOf } from '../game/roles';
import type { Outfit, Pattern } from './outfit';
import type { Build, Face } from './physique';

/** Cómo se mueve: encorvado, braceo, contoneo y barbilla. */
export interface Manner {
  stoop: number;
  swing: number;
  sway: number;
  chin: number;
}

export interface Look extends Outfit {
  width: number;
  height: number;
  manner?: Manner;
}

const TOPS = [0x7a4632, 0x9a4a3c, 0xcfd3cf, 0x5d5474, 0x6f8a8c, 0x34495c, 0xc9a13f, 0xe2ddd0, 0x8c3f45, 0x5b7a4e, 0xb3806a, 0x44545e, 0xa8b0b8, 0x2f6b66, 0xb5607a, 0x3b3a40, 0xd08a4e, 0x7f9a5a] as const;
const PANTS = [0x4a5a72, 0x55606e, 0x575048, 0x2f3138, 0x5a4632, 0x6b6558, 0x3f4a63, 0x3a3a3e, 0x6a6f78, 0x8a7a5c, 0x6e4038] as const;
const SKIRTS = [0x8c3f45, 0x34495c, 0x5b7a4e, 0xa08a4a, 0x2f3138, 0x7a4a6a, 0x8a4f3a, 0xb9b09c] as const;
const HAIR = [0x1d1713, 0x35241a, 0x4a3626, 0xb98a48, 0x7a3320, 0x241a15, 0x5f4630, 0xd0a868, 0x15110f] as const;
export const DYED: readonly number[] = [0x9a2f4a, 0x3a5f8a, 0xe0c890] as const;
const GREY = [0xb9b5ac, 0xd8d4cc, 0xa8a39b, 0x8f8a84] as const;
const SKIN = [0xffffff, 0xf4ddcc, 0xf0d3be, 0xe0bda4, 0xd2a98c, 0xc79a7c, 0x9a7660, 0x8a6650, 0x6f5040] as const;
const EYES = [0x2c1c12, 0x3a2415, 0x55391c, 0x4a6a3c, 0x3f6a8c, 0x6a7a80] as const;
const HATS = [0xa58a62, 0x5a5148, 0x8a5a34, 0x3b4a5a, 0xd8cba8] as const;
const SPORT = [0xd4562e, 0x2f7fae, 0x4a9a58, 0xd8c23a, 0xb0408a] as const;
const BAGS = [0x9a3b30, 0x2f5a7a, 0x4a5a3a, 0xc08a2e, 0x35353a] as const;

/** Ropa de trabajo: solo la lleva quien está de servicio. */
function uniform(look: Look, service: Service, pick: <T>(list: readonly T[]) => T, chance: (p: number) => boolean): void {
  const tidy = look.hairStyle === 'short' || look.hairStyle === 'cropped' || look.hairStyle === 'bald' || look.hairStyle === 'quiff' || look.hairStyle === 'ponytail';
  switch (service) {
    case 'cartero':
      Object.assign(look, { shirt: 0xd9b23a, vest: 0x2c3f66, pants: 0x2c3650, cap: tidy && chance(0.6) ? 0x2c3f66 : undefined, satchel: 0xc79a2e });
      break;
    case 'barrendero':
      Object.assign(look, { shirt: 0x5f7a4a, vest: 0xc8d83a, reflective: true, pants: 0x3f5a3c, gloves: true, cap: tidy ? 0x3f5a3c : undefined });
      break;
    case 'camarero':
      Object.assign(look, { shirt: 0xe8e6e0, apron: pick([0x2a2a2e, 0x5a2a2a, 0x2f4a3a]), pants: 0x25262b, shortSleeves: chance(0.4) });
      break;
    case 'obrero':
      Object.assign(look, { shirt: pick([0x6f7f8c, 0x8a5a3a, 0x9a9a90]), pants: pick([0x35507a, 0x6b6558]), boots: 0xd0a060, vest: 0xe07a28, reflective: true, gloves: true, cap: tidy ? 0xe8c83a : undefined });
      break;
    case 'conductor':
      Object.assign(look, { shirt: 0xa9c0d6, vest: 0x26364f, pants: 0x232a38 });
      break;
    case 'propio':
  }
}

/**
 * Aspecto de un vecino: sale de su número, así que cabe una ciudad entera. El
 * oficio decide las prendas; cara, cuerpo, pelo y andares son solo suyos.
 */
export function citizenLook(who: number): Look {
  const { elder, female, jogger, job, service, temper, chatty } = personOf(who);
  const rnd = mulberry32(who * 104729 + 71);
  rnd();
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const about = (spread: number): number => (rnd() + rnd() - 1) * spread;
  const chance = (p: number): boolean => rnd() < p;

  // Más gente normal que delgada o gruesa.
  const heft = Math.max(-0.9, Math.min(1.25, about(0.95) + (elder ? 0.3 : 0.08) - (jogger ? 0.6 : 0)));
  const build: Build = { heft, shoulders: about(0.09) + (female ? -0.02 : 0.02) + (job === 'obrero' ? 0.06 : 0) };
  const tone = Math.floor(rnd() * SKIN.length);
  const skin = SKIN[tone]!;
  // Con piel oscura, pelo y ojos oscuros.
  const dark = tone >= 5;
  const hair = elder ? pick(GREY) : chance(0.06) ? pick(DYED) : dark ? pick([0x15110f, 0x1d1713, 0x241a15]) : pick(HAIR);
  const face: Face = {
    width: about(0.09) + Math.max(0, heft) * 0.07, jaw: about(0.2) + (female ? -0.07 : 0.06), length: about(0.08), nose: about(0.018) + (elder ? 0.007 : 0.002),
    droop: about(0.012), cheeks: about(0.05) + Math.max(0, heft) * 0.07, chin: about(0.014),
    eyes: dark ? pick([0x2c1c12, 0x3a2415]) : pick(EYES), brows: elder ? 0x8f8a84 : hair, browWidth: (female ? 0.75 : 1.25) + rnd() * 0.6, lips: female && chance(0.45) ? pick([0xa03038, 0xb8505a, 0x8a3a48]) : undefined,
    stubble: !female && chance(0.4) ? 0.35 + rnd() * 0.45 : 0, wrinkles: elder ? 0.6 + rnd() * 0.4 : chance(0.25) ? 0.3 : 0, freckles: !elder && chance(0.18) ? 1 : 0,
  };
  const look: Look = {
    female, build, face, skin, hair, pants: pick(PANTS), boots: pick([0xffffff, 0x8a7a70, 0xd8c0a0, 0x9a9aa8]),
    width: 0.96 + rnd() * 0.06,
    height: (female ? 0.91 : 0.96) + rnd() * 0.1 - (elder ? 0.03 : 0),
    manner: {
      stoop: elder ? 0.45 + rnd() * 0.55 : job === 'estudiante' ? 0.25 : rnd() * 0.15, swing: elder ? 0.55 : 0.7 + chatty * 0.75, sway: (female ? 0.03 : 0.015) + rnd() * 0.035 + Math.max(0, heft) * 0.035,
      chin: (temper - 0.5) * 0.16,
    },
  };

  // Peinado.
  if (female) {
    look.hairStyle = elder ? pick(['curly', 'bun', 'bob', 'short'] as const) : jogger ? 'ponytail' : pick(['long', 'long', 'bob', 'bun', 'ponytail', 'curly', 'short'] as const);
  } else {
    look.hairStyle = elder ? pick(['bald', 'cropped', 'short', 'bald'] as const) : pick(['short', 'short', 'quiff', 'curly', 'bald', 'cropped', 'quiff', 'long'] as const);
    if (chance(0.42)) look.beardStyle = pick(['full', 'moustache', 'full', 'goatee'] as const);
  }
  if (chance(elder ? 0.6 : 0.2)) look.glasses = 'clear';
  else if (!elder && chance(0.12)) look.glasses = 'sun';

  // Ropa de calle.
  const top = pick(TOPS);
  const pattern = (): Pattern | undefined => {
    const roll = rnd();
    const second = pick([0x2f2b30, 0xe8e0cc, 0x34495c, 0x8c3f45]);
    if (roll < 0.2) return { kind: 'plaid', b: 0x2f2b30, c: 0xd8c7a0 };
    if (roll < 0.36) return { kind: 'stripes', b: second, c: second };
    if (roll < 0.46) return { kind: 'pinstripe', b: second, c: second };
    if (roll < 0.56 && female) return { kind: 'dots', b: 0xf0e8d8, c: 0xf0e8d8 };
    return undefined;
  };
  const dress = (): void => {
    if (chance(0.34)) {
      look.jacket = top;
      look.hood = !elder && chance(0.55);
      return;
    }
    look.shirt = top;
    const p = pattern();
    if (p) look.pattern = p;
    look.shortSleeves = chance(0.45);
    if (!p && chance(0.2)) look.vest = pick(PANTS);
  };
  const cover = (odds: number): void => {
    if (look.hairStyle === 'curly' || look.hairStyle === 'bun' || look.hairStyle === 'long' || !chance(odds)) return;
    if (chance(0.6)) look.hat = pick(HATS);
    else look.beanie = pick(HATS);
  };
  const role = roleOf(who);
  if (role) {
    if (elder) cover(0);
    dress();
    // Lo suyo manda: una camisa quita la chaqueta que hubiera salido.
    if (role.look.shirt !== undefined) Object.assign(look, { jacket: undefined, pattern: undefined, vest: undefined });
    if (role.look.jacket !== undefined) Object.assign(look, { pattern: undefined, vest: undefined });
    Object.assign(look, role.look);
    return look;
  }
  if (service) {
    uniform(look, service, pick, chance);
    return look;
  }
  switch (job) {
    case 'deportista':
      Object.assign(look, { shirt: pick(SPORT), shortSleeves: true, pants: 0x24272e, shorts: chance(0.6), boots: 0xe4e4e0, headphones: chance(0.5) ? 0x2a2a2e : undefined });
      break;
    case 'estudiante':
      dress();
      Object.assign(look, { backpack: pick(BAGS), boots: 0xe4e4e0, headphones: chance(0.35) ? pick(BAGS) : undefined });
      break;
    case 'turista':
      Object.assign(look, { shirt: pick([0x4f93a8, 0xd98a4e, 0xe8dcb8, 0xc45a5a, 0x7fae6a]), shortSleeves: true, pants: pick([0xb8a888, 0x8a9070, 0x6b7f96]), shorts: chance(0.75), camera: true, boots: 0xd8c0a0 });
      if (chance(0.5)) look.pattern = { kind: 'dots', b: 0xf6f0dc, c: 0xf6f0dc };
      if (chance(0.55)) look.backpack = pick(BAGS);
      if (chance(0.5)) look.glasses = 'sun';
      cover(0.7);
      break;
    case 'oficinista':
      if (chance(0.5)) look.jacket = pick([0x2f343c, 0x3f4a63, 0x575048]);
      else Object.assign(look, { shirt: pick([0xdfe4ea, 0xb9cbdc, 0xe8e0e4]), pattern: chance(0.4) ? { kind: 'pinstripe', b: 0x6a7f9a, c: 0x6a7f9a } : undefined });
      Object.assign(look, { pants: pick([0x2f3138, 0x3f4a63, 0x4a4a50]), satchel: chance(0.6) ? 0x4a3020 : undefined });
      break;
    case 'cartero':
    case 'barrendero':
    case 'camarero':
    case 'obrero':
      dress();
      cover(0.15);
      break;
    case 'artista':
      dress();
      look.scarf = pick([0x9a3b30, 0x2f6b66, 0xc9a13f]);
      if (look.hairStyle === 'short' || look.hairStyle === 'cropped' || look.hairStyle === 'bald' || look.hairStyle === 'quiff') look.beanie = 0x35353a;
      break;
    case 'jubilado':
      if (chance(0.6)) Object.assign(look, { shirt: pick(TOPS), vest: pick([0x575048, 0x6e4038, 0x44545e]) });
      else dress();
      look.shortSleeves = false;
      cover(female ? 0 : 0.55);
      if (chance(0.25)) look.scarf = pick(TOPS);
      break;
    case 'vecino':
      dress();
      cover(0.15);
      if (chance(0.15)) look.scarf = pick(TOPS);
  }
  if (look.scarf !== undefined) look.shortSleeves = false;
  if (female && !look.shorts && !look.apron && ['jubilado', 'vecino', 'artista', 'oficinista', 'estudiante'].includes(job) && chance(0.5)) {
    look.skirt = pick(SKIRTS);
    look.pants = pick([0x2a2628, 0x4a3a36, 0x3a3f4a]);
  }
  return look;
}
