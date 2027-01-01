import { describe, expect, it } from 'vitest';
import { drawScale } from './finish';

describe('píxeles que se dibujan por cada uno de la pantalla', () => {
  it('en una pantalla corriente se dibuja una vez y media', () => {
    expect(drawScale(1920, 1080, 1, true)).toBe(1.5);
  });

  it('en una muy grande no pasa del tope, pero nunca baja de los suyos', () => {
    expect(drawScale(2560, 1440, 1, true)).toBeCloseTo(1.125);
    expect(drawScale(3840, 2160, 1, true)).toBe(1);
    expect(drawScale(1920, 1080, 2, true)).toBe(2);
  });

  it('sin máxima nitidez, uno por uno', () => {
    expect(drawScale(1920, 1080, 2, false)).toBe(1);
  });
});
