import { describe, expect, it } from 'vitest';
import { boardPlace, boardPose, HAUL_FROM, haulPose, PUSH, type Pose } from './ride';

const LIMB = 0.43;
/** Pie respecto a la cadera: hacia fuera, abajo y adelante. */
function footOf(pose: Pose, side: 'Left' | 'Right'): { out: number; down: number; ahead: number } {
  const [flex, , spread] = pose[`Leg${side}`]!;
  const knee = pose[`Knee${side}`]![0];
  const long = LIMB * Math.cos(flex) + LIMB * Math.cos(flex + knee);
  return { out: Math.sin(Math.abs(spread)) * long, down: Math.cos(spread) * long, ahead: LIMB * Math.sin(flex) + LIMB * Math.sin(flex + knee) };
}
const largest = (a: Pose, b: Pose): number => Math.max(...Object.keys(a).flatMap((k) => a[k as keyof Pose]!.map((v, i) => Math.abs(v - (b[k as keyof Pose]?.[i] ?? 0)))));

describe('subir y bajar del coche', () => {
  it('acaba en la postura de conducir, por la puerta que sea', () => {
    expect(largest(boardPose(1, 0, 0, 1), boardPose(1, 0, 0, -1))).toBeLessThan(1e-9);
    expect(largest(boardPose(1), boardPose(1.0001))).toBeLessThan(0.01);
  });

  it('mientras se sienta, el pie de fuera no se despega del suelo ni lo atraviesa', () => {
    for (let p = 0.32; p <= 0.68; p += 0.02) {
      const hip = LIMB * 2 - 0.42 * boardPlace(p).sink;
      const { down, ahead } = footOf(boardPose(p, 0, 0, 1), 'Left');
      expect(Math.abs(down - hip), `p ${p.toFixed(2)}`).toBeLessThan(0.09);
      expect(Math.abs(ahead)).toBeLessThan(0.1);
    }
  });

  it('nada da tirones: de un fotograma a otro los huesos se mueven poco', () => {
    const step = 1 / 60 / 1.35;
    for (let p = 0; p < 1 + PUSH; p += step) expect(largest(boardPose(p), boardPose(p + step)), `subir ${p.toFixed(2)}`).toBeLessThan(0.3);
    for (let p = 0; p < HAUL_FROM; p += step) expect(largest(boardPose(p, 0, 1), boardPose(p + step, 0, 1)), `a rastras ${p.toFixed(2)}`).toBeLessThan(0.45);
    for (let p = 0; p < 1; p += step) expect(largest(haulPose(p), haulPose(p + step))).toBeLessThan(0.3);
  });
});
