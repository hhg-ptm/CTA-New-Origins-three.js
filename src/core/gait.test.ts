import { describe, expect, it } from 'vitest';
import { ANKLE_M, gaitStep, HIP_M, legsPose, type LegPose } from './gait';

const BONE = 0.38;
/** Cinemática directa: tobillo respecto al suelo bajo la cadera e inclinación del pie. */
function ankle(leg: LegPose, drop: number): { x: number; y: number; pitch: number } {
  const shin = leg.hip + leg.knee;
  return {
    x: BONE * (Math.sin(leg.hip) + Math.sin(shin)),
    y: HIP_M - drop - BONE * (Math.cos(leg.hip) + Math.cos(shin)),
    pitch: shin + leg.foot,
  };
}
const cycle = (from: number, to: number): number[] => Array.from({ length: 21 }, (_, i) => Math.PI / 2 + Math.PI * 2 * (from + ((to - from) * i) / 20));

describe('marcha', () => {
  it('no arrastra el pie apoyado mientras el cuerpo avanza', () => {
    for (const [speed, run, from, to] of [[1.3, 0, 0.12, 0.29], [2, 0, 0.12, 0.29], [5.3, 1, 0.045, 0.085]] as const) {
      const spots = cycle(from, to).map((phase) => {
        const pose = legsPose(phase, speed, run);
        const foot = ankle(pose.left, pose.drop);
        expect(foot.pitch).toBeCloseTo(0, 5);
        expect(Math.abs(foot.y - ANKLE_M)).toBeLessThan(0.01);
        return foot.x + (phase / Math.PI) * gaitStep(speed, run);
      });
      expect(Math.max(...spots) - Math.min(...spots)).toBeLessThan(0.01);
    }
  });

  it('ningún pie atraviesa el suelo y las rodillas doblan hacia su lado', () => {
    for (const [speed, run] of [[1.3, 0], [2, 0], [5.3, 1]] as const) {
      for (const phase of cycle(0, 1)) {
        const pose = legsPose(phase, speed, run);
        for (const leg of [pose.left, pose.right]) {
          const foot = ankle(leg, pose.drop);
          const toe = foot.y + 0.13 * Math.sin(foot.pitch) - ANKLE_M * Math.cos(foot.pitch);
          expect(toe).toBeGreaterThan(-0.035);
          expect(leg.knee).toBeLessThanOrEqual(0);
          expect(leg.knee).toBeGreaterThan(-2.5);
        }
      }
    }
  });

  it('avanza sin saltos entre fotogramas ni entre andar y correr', () => {
    for (let phase = 0; phase < 6.3; phase += 0.02) {
      for (const [speed, run] of [[2, 0], [3.5, 0.5], [5.3, 1]] as const) {
        const a = legsPose(phase, speed, run);
        const b = legsPose(phase + 0.02, speed, run);
        expect(Math.abs(a.left.hip - b.left.hip)).toBeLessThan(0.08);
        expect(Math.abs(a.left.knee - b.left.knee)).toBeLessThan(0.14);
        expect(Math.abs(a.drop - b.drop)).toBeLessThan(0.006);
      }
    }
  });
});
