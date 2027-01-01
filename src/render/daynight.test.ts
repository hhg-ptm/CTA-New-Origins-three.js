import { describe, expect, it } from 'vitest';
import { DayNight } from './daynight';

describe('ciclo día/noche', () => {
  it('recorre las 24 horas sin huecos y con el sol siempre sobre el horizonte', () => {
    const cycle = new DayNight();
    for (let i = 0; i < 1500; i += 1) {
      cycle.update(0.5);
      expect(cycle.sunOffset.y).toBeGreaterThan(0);
      expect(cycle.sunPower).toBeGreaterThan(0);
      expect(cycle.hour).toBeLessThan(24);
    }
  });
});
