import { describe, expect, it } from 'vitest';
import { houseLock, LockPick } from './lock';

/** Avanza hasta que la ganzúa esté (o no) en la muesca. */
function until(pick: LockPick, inside: boolean): void {
  for (let i = 0; i < 2000; i += 1) {
    if (!pick.jammed && Math.abs(pick.at - pick.centre) < pick.width / 2 - 0.01 === inside && (inside || Math.abs(pick.at - pick.centre) > pick.width)) return;
    pick.advance(1 / 60);
  }
  throw new Error('la ganzúa no llega');
}

describe('forzar una cerradura', () => {
  it('se abre fijando todos los pernos a tiempo', () => {
    const pick = new LockPick(houseLock(2));
    for (let i = 0; i < pick.spec.pins; i += 1) {
      until(pick, true);
      expect(pick.strike()).toBe(i === pick.spec.pins - 1 ? 'open' : 'set');
    }
  });

  it('fuera de la muesca se traba, y a la tercera se rompe la ganzúa', () => {
    const pick = new LockPick(houseLock(2));
    until(pick, false);
    expect(pick.strike()).toBe('slip');
    expect(pick.strike()).toBe('jammed');
    expect(pick.slips).toBe(1);
    until(pick, false);
    expect(pick.strike()).toBe('slip');
    until(pick, false);
    expect(pick.strike()).toBe('broken');
    expect(pick.pin).toBe(0);
  });

  it('cada perno es más difícil y la muesca siempre cabe entera', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const pick = new LockPick(houseLock(3), () => ((seed * 37) % 50) / 49);
      let before = 1;
      while (pick.pin < pick.spec.pins) {
        expect(pick.centre - pick.width / 2).toBeGreaterThanOrEqual(0);
        expect(pick.centre + pick.width / 2).toBeLessThanOrEqual(1);
        expect(pick.width).toBeLessThan(before);
        before = pick.width;
        until(pick, true);
        pick.strike();
      }
    }
  });
});
