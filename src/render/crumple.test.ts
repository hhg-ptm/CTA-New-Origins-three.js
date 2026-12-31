import { describe, expect, it } from 'vitest';
import { crumple, folds, MAX_DENT, YIELD } from './crumple';

describe('abolladuras', () => {
  it('un toque no hunde la chapa y un golpe fuerte la hunde más que uno flojo', () => {
    expect(crumple(0, 0, 0, 0, 0.6, YIELD - 0.01, false).push).toBe(0);
    const [soft, hard] = [0.3, 1].map((f) => crumple(0, 0, 0, 0, 0.6, f, false).push);
    expect(hard).toBeGreaterThan(soft! * 1.8);
    expect(hard).toBeLessThan(MAX_DENT);
  });

  it('se queda en la zona del golpe y apenas toca los montantes', () => {
    expect(crumple(0.9, 0, 0, 0.9, 0.6, 1, false).push).toBe(0);
    expect(crumple(0, 0.4, 0, 0, 1.1, 1, false).push).toBeLessThan(0.05);
  });

  it('los costados ceden mucho menos que el morro', () => {
    expect(crumple(0, 0, 0, 0, 0.6, 1, true).push).toBeLessThan(0.1);
  });

  it('dobla por líneas: hay crestas vivas, no una onda suave', () => {
    let sharpest = 0;
    for (let u = -1; u < 1; u += 0.005) sharpest = Math.max(sharpest, Math.abs(folds(u + 0.005, 0.5) - 2 * folds(u, 0.5) + folds(u - 0.005, 0.5)));
    expect(sharpest).toBeGreaterThan(0.015);
  });
});
