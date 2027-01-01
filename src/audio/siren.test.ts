import { describe, expect, it } from 'vitest';
import { callAt, carried, doppler, HEARD_M } from './siren';
import { SIRENS, sirenLoop, type Call, type Service } from './sirenWave';
import { RATE, type Wave } from './synth';

const all = (Object.keys(SIRENS) as Service[]).flatMap((s) => (['far', 'near'] as Call[]).map((c) => [s, c] as const));
/** Energía de una frecuencia en un trozo (Goertzel). */
const power = (w: Wave, hz: number, from = 0, to = w.length): number => {
  const k = 2 * Math.cos((2 * Math.PI * hz) / RATE);
  let a = 0;
  let b = 0;
  for (let i = from; i < to; i += 1) [a, b] = [w[i]! + k * a - b, a];
  return a * a + b * b - k * a * b;
};
/** Nota más fuerte entre dos frecuencias. */
const note = (w: Wave, at: number, low: number, high: number): number => {
  const from = Math.floor(at * RATE);
  let best = low;
  let top = 0;
  for (let hz = low; hz <= high; hz += 5) {
    const p = power(w, hz, from, from + 2205);
    if (p > top) [top, best] = [p, hz];
  }
  return best;
};

describe('Sirenas', () => {
  it('ninguna recorta, sale muda ni se le nota la costura', () => {
    for (const [service, call] of all) {
      const w = sirenLoop(service, call);
      let step = 0;
      let peak = 0;
      for (let i = 1; i < w.length; i += 1) [step, peak] = [Math.max(step, Math.abs(w[i]! - w[i - 1]!)), Math.max(peak, Math.abs(w[i]!))];
      expect(w.every(Number.isFinite), `${service} ${call}`).toBe(true);
      expect(peak).toBeCloseTo(0.8, 1);
      expect(Math.abs(w[0]! - w[w.length - 1]!), `${service} ${call}`).toBeLessThanOrEqual(step);
    }
  });

  it('la ambulancia alterna dos notas y la policía sube y baja', () => {
    const medic = sirenLoop('medic', 'far');
    expect(note(medic, 0.3, 380, 680)).toBeCloseTo(598, -1);
    expect(note(medic, 0.9, 380, 680)).toBeCloseTo(448, -1);
    const police = sirenLoop('police', 'far');
    const heard = [0, 0.8, 1.6, 3, 4.2].map((at) => note(police, at, 560, 1560));
    expect(heard[1]).toBeGreaterThan(heard[0]! * 1.4);
    expect(heard[2]).toBeGreaterThan(1350);
    expect(heard[3]).toBeLessThan(heard[2]!);
    expect(heard[4]).toBeLessThan(720);
  });

  it('de lejos llega más floja y apagada, y al pasar baja de tono', () => {
    expect(carried(10).gain).toBeGreaterThan(carried(100).gain * 3);
    expect(carried(10).dull).toBeGreaterThan(carried(150).dull * 3);
    expect(carried(HEARD_M).gain).toBe(0);
    expect(doppler(20)).toBeCloseTo(1.062, 2);
    expect(doppler(-20)).toBeCloseTo(0.945, 2);
    expect(doppler(0)).toBe(1);
  });

  it('cerca de la gente usa sobre todo el toque corto', () => {
    const near = (dist: number) => Array.from({ length: 306 }, (_, i) => callAt(i / 2, dist)).filter((c) => c === 'near').length / 306;
    expect(near(20)).toBeGreaterThan(0.5);
    expect(near(150)).toBeLessThan(0.2);
  });
});
