import { describe, expect, it } from 'vitest';
import { above, between, doorway, footing } from './slope';

const wall = { origin: { x: 0, z: 0 }, along: { x: 1, z: 0 }, out: { x: 0, z: 1 } };

describe('fachadas en cuesta', () => {
  it('cada tramo pisa su propio trozo de calle', () => {
    const foot = footing((x) => x * 0.1, wall);
    expect(foot(0, 2)).toEqual({ low: 0, high: expect.closeTo(0.2) });
    expect(foot(10, 12).low).toBeCloseTo(1);
    expect(foot(10, 12).high).toBeCloseTo(1.2);
  });

  it('el zócalo se corta en las puertas', () => {
    expect(between(0, 10, [[6, 7], [1, 2]])).toEqual([[0, 1], [2, 6], [7, 10]]);
    expect(between(0, 10, [[-1, 1], [9, 12]])).toEqual([[1, 9]]);
  });

  it('las molduras se cortan donde la calle las alcanza', () => {
    const hill = (_: number, b: number): { low: number; high: number } => ({ low: 0, high: b * 0.5 });
    expect(above(10, hill, 3, 1)).toEqual([[0, 4]]);
    expect(above(10, () => ({ low: 0, high: 0 }), 3, 1)).toEqual([[0, 10]]);
    expect(above(10, () => ({ low: 3, high: 3 }), 3, 1)).toEqual([]);
  });

  it('la puerta se queda donde estaba si cabe', () => {
    expect(doorway(5, 3, () => 3.7, 2.7)).toBe(3);
  });

  it('la puerta baja al hueco más próximo con altura', () => {
    expect(doorway(5, 4, (k) => 3.7 - k * 0.5, 2.7)).toBe(2);
  });

  it('sin altura en ninguno, elige el más alto', () => {
    expect(doorway(3, 2, (k) => 2 - k * 0.5, 2.7)).toBe(0);
  });
});
