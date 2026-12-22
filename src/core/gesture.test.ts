import { describe, expect, it } from 'vitest';
import { ANKLE_M, HIP_M } from './gait';
import { gesturePose, LEAN_M } from './gesture';

/** Talón y punta de la suela derecha: `ahead` hacia el frente, `up` sobre el suelo. */
function sole(name: 'lean'): { ahead: number; up: number }[] {
  const { bones, drop } = gesturePose(name, 0);
  const thigh = bones.LegRight![0];
  const shin = thigh + bones.KneeRight![0];
  const foot = shin + bones.FootRight![0];
  const ankle = { ahead: 0.38 * (Math.sin(thigh) + Math.sin(shin)), up: HIP_M - drop - 0.38 * (Math.cos(thigh) + Math.cos(shin)) };
  return [-0.09, 0.17].map((along) => ({
    ahead: ankle.ahead + along * Math.cos(foot) + ANKLE_M * Math.sin(foot),
    up: ankle.up + along * Math.sin(foot) - ANKLE_M * Math.cos(foot),
  }));
}

describe('apoyado en la pared', () => {
  it('la suela queda de plano en el zócalo, sin meterse en el muro', () => {
    for (const { ahead, up } of sole('lean')) {
      const gap = ahead + LEAN_M;
      expect(gap).toBeGreaterThan(0.035);
      expect(gap).toBeLessThan(0.08);
      expect(up).toBeGreaterThan(0.15);
    }
  });
});
