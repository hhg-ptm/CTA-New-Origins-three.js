import { describe, expect, it } from 'vitest';
import { gaitPose, LEG_M, legPose, stepLength } from './gait';

describe('marcha', () => {
  it('mantiene el pie apoyado quieto en el suelo mientras el cuerpo avanza', () => {
    for (const amp of [0.3, 0.6, 0.85]) {
      // La pierna izquierda apoya entre π/2 y 3π/2.
      const footAt = (phase: number): number =>
        (phase / Math.PI) * stepLength(amp) + LEG_M * Math.sin(legPose(phase, amp).hip);
      const start = footAt(Math.PI / 2);
      for (let i = 1; i <= 8; i += 1) {
        expect(footAt(Math.PI / 2 + (i / 8) * Math.PI)).toBeCloseTo(start, 6);
      }
    }
  });

  it('pasa de andar a correr sin saltos', () => {
    for (let phase = 0; phase < 6.3; phase += 0.4) {
      let previous = gaitPose(phase, 0.6, 0, 1);
      for (let run = 0.05; run <= 1.001; run += 0.05) {
        const next = gaitPose(phase, 0.6, run, 1);
        expect(Math.abs(next.hip - previous.hip)).toBeLessThan(0.1);
        expect(Math.abs(next.knee - previous.knee)).toBeLessThan(0.15);
        previous = next;
      }
    }
  });
});
