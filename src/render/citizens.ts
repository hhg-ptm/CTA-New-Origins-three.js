import { mulberry32 } from '../core/rng';
import { traitsOf } from '../game/persona';
import type { Outfit } from './outfit';

export interface Look extends Outfit {
  width: number;
  height: number;
}

const TOPS = [0x7a4632, 0x9a4a3c, 0xcfd3cf, 0x5d5474, 0x6f8a8c, 0x34495c, 0xc9a13f, 0xe2ddd0, 0x8c3f45, 0x5b7a4e, 0xb3806a, 0x44545e, 0xa8b0b8] as const;
const PANTS = [0x4a5a72, 0x55606e, 0x575048, 0x2f3138, 0x5a4632, 0x6b6558, 0x3f4a63, 0x3a3a3e, 0x6a6f78] as const;
const HAIR = [0x1d1713, 0x35241a, 0x4a3626, 0xb98a48, 0x7a3320, 0x241a15, 0x5f4630] as const;
const GREY = [0xb9b5ac, 0xd8d4cc, 0xa8a39b] as const;
const SKIN = [0xffffff, 0xf4ddcc, 0xf0d3be, 0xe0bda4, 0xd2a98c, 0xc79a7c, 0x9a7660, 0x8a6650] as const;
const HATS = [0xa58a62, 0x5a5148, 0x8a5a34, 0x3b4a5a] as const;
const SPORT = [0xd4562e, 0x2f7fae, 0x4a9a58, 0xd8c23a] as const;

/** Ropa y cuerpo de un vecino: sale de su número, así que cabe una ciudad entera. */
export function citizenLook(who: number): Look {
  const { elder, female, jogger } = traitsOf(who);
  const rnd = mulberry32(who * 104729 + 71);
  rnd();
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const look: Look = {
    female,
    pants: pick(PANTS),
    hair: elder ? pick(GREY) : pick(HAIR),
    skin: pick(SKIN),
    width: (elder ? 1.03 : 0.95) + rnd() * 0.1,
    height: (female ? 0.93 : 0.98) + rnd() * 0.06 - (elder ? 0.02 : 0),
  };
  const top = pick(TOPS);
  const style = rnd();
  if (jogger) {
    look.shirt = pick(SPORT);
    look.pants = 0x24272e;
    look.boots = 0xe4e4e0;
  } else if (style < 0.38) look.jacket = top;
  else {
    look.shirt = top;
    if (style < 0.58) look.pattern = { kind: 'plaid', b: 0x2f2b30, c: 0xd8c7a0 };
    else if (style < 0.72) look.vest = pick(PANTS);
  }
  if (female) look.longHair = !elder || rnd() < 0.3;
  else if (rnd() < 0.4) look.beard = true;
  const head = rnd();
  if (!jogger && !look.longHair) {
    if (head < (elder ? 0.5 : 0.12)) look.hat = pick(HATS);
    else if (head < (elder ? 0.6 : 0.3)) look.beanie = pick(HATS);
  }
  return look;
}
