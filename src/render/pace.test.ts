import { describe, expect, it } from 'vitest';
import { Pace } from './pace';

const run = (pace: Pace, frame: (scale: number, i: number) => number, busy: number, frames = 90): void => {
  for (let i = 0; i < frames; i += 1) pace.note(frame(pace.scale, i), busy);
};
/** Con la pantalla mandando: cada fotograma dura un número entero de refrescos, y la media es la de la gráfica. */
const synced = (hz: number, cost: (scale: number) => number): ((scale: number) => number) => {
  const beat = 1000 / hz;
  let debt = 0;
  return (scale) => {
    const need = Math.max(beat, cost(scale)) + debt;
    const beats = Math.max(1, Math.ceil(need / beat - 0.5));
    debt = need - beats * beat;
    return beats * beat;
  };
};
/** Con máxima nitidez se dibuja a ×1,5: un píxel por cada uno de la pantalla son dos tercios. */
const sharp = (): Pace => Object.assign(new Pace(), { sharp: 2 / 3 });

describe('resolución según lo que aguanta la gráfica', () => {
  it('si va fluido no toca nada', () => {
    const pace = sharp();
    run(pace, () => 16.7, 5, 900);
    run(pace, () => 6.9, 5, 900);
    expect(pace.scale).toBe(1);
  });

  it('con la gráfica ahogada baja hasta que llega', () => {
    const pace = sharp();
    run(pace, (scale) => 24 * scale * scale, 5, 1800);
    expect(pace.scale).toBe(0.82);
    const weak = sharp();
    run(weak, (scale) => 70 * scale * scale, 5, 1800);
    expect(weak.scale).toBe(0.5);
  });

  it('ve los fotogramas que se pierden con la pantalla mandando, aunque la mediana sea buena', () => {
    for (const hz of [60, 144]) {
      const pace = sharp();
      run(pace, synced(hz, (scale) => 20 * scale * scale), 13, 1800);
      expect(pace.scale).toBe(0.82);
    }
  });

  it('si el lento es el procesador, no sirve de nada bajarla', () => {
    const pace = sharp();
    run(pace, () => 30, 27, 1800);
    expect(pace.scale).toBe(1);
  });

  it('no baja de los píxeles de la pantalla si el procesador también aprieta', () => {
    const pace = sharp();
    run(pace, (scale) => Math.max(22, 40 * scale * scale), 17, 2700);
    expect(pace.scale).toBeCloseTo(2 / 3);
    // Sin máxima nitidez ya se está en ese tope.
    const plain = new Pace();
    run(plain, (scale) => 24 * scale * scale, 17, 1800);
    expect(plain.scale).toBe(1);
  });

  it('en una pantalla a 30 Hz prueba una vez, la devuelve y no insiste ni al viajar', () => {
    const pace = sharp();
    run(pace, () => 33.3, 5, 180);
    expect(pace.scale).toBe(0.82);
    run(pace, () => 33.3, 5, 900);
    expect(pace.scale).toBe(1);
    pace.forget();
    run(pace, () => 33.3, 5, 900);
    expect(pace.scale).toBe(1);
  });

  it('un tropiezo que dura menos de dos ventanas no baja nada', () => {
    const pace = sharp();
    for (let i = 0; i < 20; i += 1) {
      run(pace, () => 35, 5, 90);
      run(pace, () => 16.7, 5, 180);
    }
    expect(pace.scale).toBe(1);
  });

  it('los fotogramas de cargar y de viajar no se suman a los de jugar', () => {
    const pace = sharp();
    for (let i = 0; i < 40; i += 1) {
      run(pace, () => 45, 5, 89);
      pace.skip();
    }
    expect(pace.scale).toBe(1);
  });

  it('lo medido antes de viajar no se compara con lo de después', () => {
    const pace = sharp();
    run(pace, () => 20, 5, 180);
    expect(pace.scale).toBe(0.82);
    pace.forget();
    // El sitio nuevo cuesta más: no es que bajar no sirviera.
    run(pace, (scale) => 40 * scale * scale, 5, 1800);
    expect(pace.scale).toBeLessThan(0.82);
  });
});
