import { describe, expect, it } from 'vitest';
import { AGAIN_S, illegalShown, OpenCarry, unease } from './openCarry';
import { WEAPON_CATALOG } from './weapons';

function walk(first = true) {
  const now = { shown: first, seen: 1, asked: 0 };
  const carry = new OpenCarry(() => now.shown, () => { now.asked += 1; return now.seen; });
  const run = (seconds: number, out = true): number => {
    let told = 0;
    for (let i = 0; i < seconds * 60; i += 1) if (carry.update(1 / 60, out) > 0) told += 1;
    return told;
  };
  return { now, carry, run };
}

describe('armas a la vista', () => {
  it('las que tienen licencia, colgadas, enfundadas o en la mano, no son delito', () => {
    for (const weapon of WEAPON_CATALOG) {
      expect(illegalShown([{ weapon, legal: true, equipped: false }])).toBe(false);
      expect(illegalShown([{ weapon, legal: true, equipped: true }])).toBe(false);
    }
  });

  it('sin licencia cuentan la que va en la mano y la larga colgada, aunque lleve otra en regla', () => {
    const long = WEAPON_CATALOG.find((w) => w.twoHanded && w.ammoId)!;
    const short = WEAPON_CATALOG.find((w) => !w.twoHanded && w.ammoId)!;
    expect(illegalShown([{ weapon: short, legal: true, equipped: true }, { weapon: long, legal: false, equipped: false }])).toBe(true);
    expect(illegalShown([{ weapon: short, legal: false, equipped: true }])).toBe(true);
    expect(illegalShown([{ weapon: short, legal: false, equipped: false }])).toBe(false);
  });

  it('con todo en regla, un agente delante no dice nada', () => {
    const { now, carry, run } = walk(false);
    expect(run(90)).toBe(0);
    expect(now.asked).toBe(0);
    expect(carry.shown).toBe(false);
  });

  it('sin agentes delante no pasa nada', () => {
    const { now, run } = walk();
    now.seen = 0;
    expect(run(60)).toBe(0);
  });

  it('sin licencia es delito desde que la ven, pero no en cada fotograma', () => {
    const { run } = walk();
    expect(run(AGAIN_S - 1)).toBe(1);
    expect(run(2)).toBe(1);
  });

  it('dentro de un coche no se ve', () => {
    const { carry, run } = walk();
    expect(run(20, false)).toBe(0);
    expect(carry.shown).toBe(false);
  });

  it('no mira si lo ven en cada fotograma', () => {
    const { now, run } = walk();
    now.seen = 0;
    run(10);
    expect(now.asked).toBeLessThan(45);
  });
});

describe('lo que hace un vecino', () => {
  it('el miedoso se va por otro lado, el valiente mira y quien trabaja no deja su puesto', () => {
    expect(unease({ courage: 0.1, elder: true, posted: false }, 0.5)).toBe('cross');
    expect(unease({ courage: 0.5, elder: false, posted: false }, 0.5)).toBe('step');
    expect(unease({ courage: 0.9, elder: false, posted: false }, 0.5)).toBe('look');
    expect(unease({ courage: 0, elder: true, posted: true }, 1)).toBe('look');
  });
});
