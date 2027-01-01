import { describe, expect, it } from 'vitest';
import { REFILL_S, rummage, Rummaged, someoneHome, STASHES, Swag, type StashKind } from './loot';

describe('registrar una casa', () => {
  it('a veces no hay nada, y lo que hay está dentro de lo previsto', () => {
    for (const kind of Object.keys(STASHES) as StashKind[]) {
      const { cash: [least, most], nothing, goods } = STASHES[kind];
      const seen = Array.from({ length: 400 }, (_, i) => rummage(kind, (() => { let k = i; return () => ((k = (k * 7919 + 131) % 1009) / 1009); })()));
      expect(seen.some((s) => s.cash === 0)).toBe(true);
      expect(seen.some((s) => s.cash > 0)).toBe(true);
      expect(seen.some((s) => s.item)).toBe(true);
      for (const { cash, text, item } of seen) {
        if (item) {
          expect(goods).toContain(item);
          expect(cash).toBe(0);
        } else if (cash === 0) expect(nothing).toContain(text);
        else expect(cash).toBeGreaterThanOrEqual(least - 5);
        expect(cash).toBeLessThanOrEqual(most + 5);
      }
    }
  });

  it('lo robado se vende por menos de lo que vale y solo una vez', () => {
    const swag = new Swag();
    swag.add({ name: 'Reloj', value: 200 });
    swag.add({ name: 'Anillo', value: 100 });
    expect(swag.offer).toBe(180);
    expect(swag.empty()).toHaveLength(2);
    expect(swag.offer).toBe(0);
  });

  it('de noche hay más gente en casa que de día, y nunca en todas', () => {
    const rate = (hour: number): number => Array.from({ length: 500 }, (_, i) => someoneHome(i, 1, hour)).filter(Boolean).length / 500;
    expect(rate(2)).toBeGreaterThan(rate(11) + 0.2);
    expect(rate(2)).toBeLessThan(0.95);
    expect(rate(11)).toBeGreaterThan(0.2);
    expect(someoneHome(7, 3, 12)).toBe(someoneHome(7, 3, 13));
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
