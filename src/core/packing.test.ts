import { describe, expect, it } from 'vitest';
import type { BoneName } from './gait';
import { packPose } from './packing';

describe('quitarse la mochila', () => {
  it('no da saltos de principio a fin', () => {
    for (const where of ['floor', 'lap'] as const) {
      let last = packPose(0, where);
      for (let t = 0; t <= 1; t += 0.005) {
        const now = packPose(t, where);
        for (const name of Object.keys(now.bones) as BoneName[]) {
          const before = last.bones[name];
          now.bones[name]!.forEach((v, i) => expect(Math.abs(v - (before?.[i] ?? v)), `${where} ${name} ${t}`).toBeLessThan(0.12));
        }
        last = now;
      }
    }
  });
});
