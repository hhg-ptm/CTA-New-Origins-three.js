import { describe, expect, it } from 'vitest';
import { Weather } from './weather';

const run = (w: Weather, seconds: number, each: () => void = () => undefined): void => {
  for (let t = 0; t < seconds; t += 0.25) {
    w.update(0.25);
    each();
  }
};

describe('Tiempo', () => {
  it('casi siempre hace bueno, y llueve de vez en cuando con el cielo ya cubierto', () => {
    let [rainy, clear, steps] = [0, 0, 0];
    for (let seed = 1; seed <= 6; seed += 1) {
      const w = new Weather(seed);
      run(w, 7200, () => {
        steps += 1;
        if (w.rain > 0.2) { rainy += 1; expect(w.cloud).toBeGreaterThan(0.6); }
        if (w.cloud < 0.1) clear += 1;
      });
    }
    expect(rainy / steps).toBeGreaterThan(0.03);
    expect(rainy / steps).toBeLessThan(0.25);
    expect(clear / steps).toBeGreaterThan(0.5);
  });

  it('la calle sigue mojada un rato después de escampar, y se seca', () => {
    const w = new Weather(1);
    w.hold('rain');
    run(w, 60);
    expect(w.pouring).toBe(true);
    expect(w.wet).toBe(1);
    w.hold('clear');
    run(w, 30);
    expect(w.rain).toBe(0);
    expect(w.wet).toBeGreaterThan(0.6);
    run(w, 240);
    expect(w.wet).toBe(0);
  });
});
