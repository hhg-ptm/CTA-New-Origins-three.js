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

describe('gestos de estar parado', () => {
  const IDLE = ['stretch', 'comb', 'yawn', 'neck', 'chin', 'cuff', 'tug'] as const;
  it.each(IDLE)('%s se mueve sin saltos y sin torcer codos', (name) => {
    let before = gesturePose(name, 0).bones;
    for (let t = 1 / 60; t < 14; t += 1 / 60) {
      const { bones } = gesturePose(name, t);
      for (const [bone, turn] of Object.entries(bones)) {
        const last = before[bone as keyof typeof before]!;
        // A 60 imágenes por segundo, ni la mano más rápida gira más de seis grados de golpe.
        turn.forEach((angle, i) => expect(Math.abs(angle - last[i]!)).toBeLessThan(0.11));
      }
      for (const elbow of [bones.ElbowLeft, bones.ElbowRight]) if (elbow) {
        expect(elbow[0]).toBeGreaterThanOrEqual(0);
        expect(elbow[0]).toBeLessThan(2.5);
      }
      before = bones;
    }
  });
});
