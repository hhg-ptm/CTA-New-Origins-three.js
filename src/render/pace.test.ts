import { describe, expect, it } from 'vitest';
import { Pace } from './pace';

const run = (pace: Pace, frame: (scale: number) => number, busy: number, frames = 90): void => {
  for (let i = 0; i < frames; i += 1) pace.note(frame(pace.scale), busy);
};

describe('resolución según lo que aguanta la gráfica', () => {
  it('si va fluido no toca nada', () => {
    const pace = new Pace();
    run(pace, () => 16.7, 5, 900);
    expect(pace.scale).toBe(1);
  });

  it('con la gráfica ahogada baja hasta que llega', () => {
    const pace = new Pace();
    run(pace, (scale) => 27 * scale * scale, 5, 900);
    expect(pace.scale).toBe(0.82);
    // De dibujar con una vez y media más a menos de lo que tiene la pantalla.
    const weak = new Pace();
    run(weak, (scale) => 70 * scale * scale, 5, 900);
    expect(weak.scale).toBe(0.5);
  });

  it('si el lento es el procesador, no sirve de nada bajarla', () => {
    const pace = new Pace();
    run(pace, () => 30, 26, 900);
    expect(pace.scale).toBe(1);
  });

  it('en una pantalla a 30 Hz prueba una vez y la devuelve', () => {
    const pace = new Pace();
    run(pace, () => 33.3, 5, 90);
    expect(pace.scale).toBe(0.82);
    run(pace, () => 33.3, 5, 900);
    expect(pace.scale).toBe(1);
  });
});
