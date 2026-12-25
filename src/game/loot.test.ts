import { describe, expect, it } from 'vitest';
import { REFILL_S, rummage, Rummaged, STASHES, type StashKind } from './loot';

describe('registrar una casa', () => {
  it('a veces no hay nada, y lo que hay está dentro de lo previsto', () => {
    for (const kind of Object.keys(STASHES) as StashKind[]) {
      const { cash: [least, most], nothing } = STASHES[kind];
      const seen = Array.from({ length: 400 }, (_, i) => rummage(kind, (() => { let k = i; return () => ((k = (k * 7919 + 131) % 1009) / 1009); })()));
      expect(seen.some((s) => s.cash === 0)).toBe(true);
      expect(seen.some((s) => s.cash > 0)).toBe(true);
      for (const { cash, text } of seen) {
        if (cash === 0) expect(nothing).toContain(text);
        else expect(cash).toBeGreaterThanOrEqual(least - 5);
        expect(cash).toBeLessThanOrEqual(most + 5);
      }
    }
  });

  it('cada mueble se vacía por su cuenta y se rellena al día siguiente', () => {
    const done = new Rummaged();
    done.mark(300, 'desk', 100);
    expect(done.has(300, 'desk', 200)).toBe(true);
    expect(done.has(300, 'wardrobe', 200)).toBe(false);
    expect(done.has(301, 'desk', 200)).toBe(false);
    expect(done.has(300, 'desk', 100 + REFILL_S)).toBe(false);
  });
});
