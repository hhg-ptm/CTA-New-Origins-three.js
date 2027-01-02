import { beforeEach, describe, expect, it } from 'vitest';
import type { Outfit } from './outfit';
import { DRY_S, Soaked } from './soaked';

const STREET: Outfit = { shirt: 1, pants: 2, hair: 3, skin: 4 };

describe('ropa mojada', () => {
  let wet: number;
  let drops: number;
  let dressed: Outfit[];
  let body: { clothes: Outfit; dress(o: Outfit): void; soak(k: number): void };
  let soaked: Soaked;
  const run = (seconds: number, under = false): void => { for (let t = 0; t < seconds; t += 0.1) soaked.update(0.1, under); };

  beforeEach(() => {
    wet = drops = 0;
    dressed = [];
    body = { clothes: STREET, dress(o) { body.clothes = o; dressed.push(o); wet = 0; }, soak(k) { wet = k; } };
    soaked = new Soaked(body, () => { drops += 1; });
  });

  it('en seco no toca nada', () => {
    run(5);
    expect([dressed, wet, drops]).toEqual([[], 0, 0]);
  });

  it('sale empapada, gotea cada vez menos y en un par de minutos está como antes', () => {
    run(4, true);
    expect(wet).toBe(1);
    expect(dressed).toHaveLength(1);
    expect(drops).toBe(0);
    run(20);
    const early = drops;
    expect(wet).toBe(1);
    run(40);
    expect(wet).toBeLessThan(0.7);
    expect(drops - early).toBeLessThan(early * 2);
    run(DRY_S - 55);
    expect(body.clothes).toBe(STREET);
    expect(soaked.level).toBe(0);
    expect(dressed).toHaveLength(2);
  });

  it('lo que se pone encima está seco, y no se le devuelve lo de antes', () => {
    run(1, true);
    const fresh: Outfit = { ...STREET, shirt: 9 };
    body.dress(fresh);
    run(DRY_S + 1);
    expect(body.clothes).toBe(fresh);
    expect(wet).toBe(0);
  });
});
