import { describe, expect, it } from 'vitest';
import { LEG_M, legPose, stepLength } from './gait';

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
});
