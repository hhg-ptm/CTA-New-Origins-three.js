import { describe, expect, it } from 'vitest';
import { engineRpm, hear } from './sound';
import { ENGINE_RPM, engineLoop, noiseLoop, RATE, RECIPES, render, type SoundName, type Wave } from './synth';

const names = Object.keys(RECIPES) as SoundName[];
const energy = (w: Wave, from: number, to: number): number => {
  let sum = 0;
  for (let i = Math.floor(from * RATE); i < Math.min(w.length, to * RATE); i += 1) sum += w[i]! ** 2;
  return sum;
};
/** Energía de una frecuencia (Goertzel). */
const power = (w: Wave, hz: number): number => {
  const k = 2 * Math.cos((2 * Math.PI * hz) / RATE);
  let a = 0;
  let b = 0;
  for (const v of w) [a, b] = [v + k * a - b, a];
  return a * a + b * b - k * a * b;
};

describe('sonidos sintetizados', () => {
  it('ninguno recorta, chasquea al acabar ni sale mudo', () => {
    for (const name of names) {
      for (let v = 0; v < 3; v += 1) {
        const w = render(name, v);
        const peak = w.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
        expect(w.every(Number.isFinite), name).toBe(true);
        expect(peak, name).toBeGreaterThan(0.3);
        expect(peak, name).toBeLessThanOrEqual(1);
        expect(Math.abs(w[w.length - 1]!), name).toBeLessThan(0.001);
      }
    }
  });

  it('los disparos pegan al principio y la escopeta dura más que el subfusil', () => {
    for (const name of ['pistol', 'smg', 'shotgun'] as const) {
      const w = render(name);
      expect(energy(w, 0, 0.12) / energy(w, 0, 9)).toBeGreaterThan(0.6);
    }
    expect(energy(render('shotgun'), 0, 9)).toBeGreaterThan(energy(render('smg'), 0, 9) * 1.3);
  });

  it('el motor explota dos veces por vuelta y su bucle no tiene costura', () => {
    for (const load of [0, 1]) {
      const w = engineLoop(load);
      const firing = ENGINE_RPM / 30;
      expect(power(w, firing)).toBeGreaterThan(power(w, firing * 1.37) * 10);
      let step = 0;
      for (let i = 1; i < w.length; i += 1) step = Math.max(step, Math.abs(w[i]! - w[i - 1]!));
      expect(Math.abs(w[0]! - w[w.length - 1]!)).toBeLessThanOrEqual(step);
    }
    for (const kind of ['tyre', 'cobbles', 'skid'] as const) {
      const w = noiseLoop(kind);
      let step = 0;
      for (let i = 1; i < w.length; i += 1) step = Math.max(step, Math.abs(w[i]! - w[i - 1]!));
      expect(Math.abs(w[0]! - w[w.length - 1]!), kind).toBeLessThanOrEqual(step);
    }
  });

  it('las vueltas suben con la velocidad y caen al cambiar de marcha', () => {
    expect(engineRpm(0, 0)).toBeLessThan(1000);
    expect(engineRpm(3.3, 0)).toBeGreaterThan(engineRpm(3.6, 0) + 1000);
    for (let v = 0; v <= 11; v += 0.1) {
      expect(engineRpm(v, 1)).toBeGreaterThan(800);
      expect(engineRpm(v, 1)).toBeLessThan(4000);
    }
  });

  it('lo lejano suena menos y lo de la derecha, a la derecha', () => {
    const me = { x: 0, z: 0 };
    const right = { x: 0, z: -1 };
    const near = hear(me, right, { x: 0, z: -3 }, 9);
    const far = hear(me, right, { x: 0, z: 30 }, 9);
    expect(near.gain).toBeGreaterThan(far.gain * 3);
    expect(near.pan).toBeGreaterThan(0.1);
    expect(far.pan).toBeLessThan(-0.1);
    expect(far.dull).toBeLessThan(near.dull);
  });
});
