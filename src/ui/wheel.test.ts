import { describe, expect, it } from 'vitest';
import { aimed, following } from './wheel';

/** Manos, dos cortas y dos largas, con la segunda corta libre. */
const FREE = [false, false, true, false, false];

describe('rueda de armas', () => {
  it('abajo van las manos, a la izquierda las cortas y a la derecha las largas', () => {
    const all = [false, false, false, false, false];
    expect(aimed(0, 100, all)).toBe(0);
    expect(aimed(-100, 30, all)).toBe(1);
    expect(aimed(-60, -90, all)).toBe(2);
    expect(aimed(60, -90, all)).toBe(3);
    expect(aimed(100, 30, all)).toBe(4);
  });

  it('sin mover el ratón, o sobre un hueco libre, no cambia nada', () => {
    expect(aimed(10, 10, FREE)).toBeNull();
    expect(aimed(-60, -90, FREE)).toBeNull();
  });

  it('con las teclas se saltan los libres, en los dos sentidos', () => {
    expect(following(1, 1, FREE)).toBe(3);
    expect(following(3, -1, FREE)).toBe(1);
    expect(following(0, -1, FREE)).toBe(4);
    expect(following(0, 1, [false, true, true, true, true])).toBe(0);
  });
});
