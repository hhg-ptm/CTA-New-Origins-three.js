import { describe, expect, it } from 'vitest';
import { swung } from './carDoor';

describe('hoja de una puerta', () => {
  const run = (level: number, open: boolean, seconds: number): number[] => {
    const out: number[] = [];
    let pace = 0;
    for (let t = 0; t < seconds; t += 1 / 60) {
      [level, pace] = swung(level, pace, open, 1 / 60);
      out.push(level);
    }
    return out;
  };

  it('se abre, cede un poco en el tope y se queda abierta', () => {
    const levels = run(0, true, 2);
    expect(Math.max(...levels)).toBeGreaterThan(1.02);
    expect(Math.max(...levels)).toBeLessThan(1.25);
    expect(levels.at(-1)).toBeCloseTo(1, 2);
  });

  it('al cerrarla va cada vez más deprisa y no pasa del marco', () => {
    const levels = run(1, false, 1);
    const shut = levels.indexOf(0);
    expect(shut).toBeGreaterThan(15);
    expect(shut).toBeLessThan(30);
    expect(levels[0]! - levels[1]!).toBeLessThan(levels[shut - 3]! - levels[shut - 2]!);
    expect(Math.min(...levels)).toBe(0);
  });

  it('da igual a cuántas imágenes por segundo vaya', () => {
    let [slow, a] = [0, 0];
    let [fast, b] = [0, 0];
    for (let i = 0; i < 10; i += 1) [slow, a] = swung(slow, a, true, 0.05);
    for (let i = 0; i < 60; i += 1) [fast, b] = swung(fast, b, true, 0.5 / 60);
    expect(Math.abs(slow - fast)).toBeLessThan(0.02);
  });
});
