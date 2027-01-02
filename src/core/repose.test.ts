import { describe, expect, it } from 'vitest';
import { ANKLE_M, HIP_M, inFrame, inMap, legBend, lieDown, Passage, sitDown, standing } from './repose';

/** Dónde cae el tobillo con esos ángulos, desde la cadera. */
function ankle(reach: number, drop: number, lean: number): { reach: number; drop: number } {
  const { thigh, knee } = legBend(reach, drop, lean);
  const [a, b] = [thigh + lean, thigh + lean + knee];
  return { reach: 0.38 * (Math.sin(a) + Math.sin(b)), drop: 0.38 * (Math.cos(a) + Math.cos(b)) };
}

describe('Posturas de reposo', () => {
  it('las piernas ponen el tobillo donde se les pide, de pie, sentado y tumbado', () => {
    for (const [reach, drop, lean] of [[0, 0.7, 0], [0.45, 0.45, 0], [0.7, 0.02, 1.5], [-0.3, 0.5, -1.2]] as const) {
      const at = ankle(reach, drop, lean);
      expect(at.reach).toBeCloseTo(reach, 4);
      expect(at.drop).toBeCloseTo(drop, 4);
    }
    expect(legBend(0.3, 0.5).knee).toBeLessThan(0);
  });

  it('al sentarse los pies no se mueven del suelo', () => {
    const keys = sitDown(0.49);
    const way = new Passage([...keys]);
    for (let i = 0; i < 200 && !way.done; i += 1) {
      way.move(0.02, 1);
      const { f, reach, y, ankle: h } = way.now;
      expect(f + reach).toBeCloseTo(0.54, 1);
      expect(h).toBe(ANKLE_M);
      expect(Math.hypot(reach, y - h)).toBeLessThanOrEqual(0.7601);
    }
    expect(way.done).toBe(true);
  });

  it('se puede dar la vuelta a medio camino y acaba de pie', () => {
    const way = new Passage([standing(0.6, 0.1, 2), ...lieDown(0.62, 0.49)]);
    way.move(1.3, 1);
    expect(way.at).toBeGreaterThan(1);
    expect(way.move(0.1, -1)).toBe(false);
    expect(way.move(10, -1)).toBe(true);
    expect(way.now.y).toBe(HIP_M);
  });

  it('los ejes de lo que se usa van y vuelven', () => {
    for (const face of [0, 1, Math.PI, 4.5]) {
      const p = inMap({ x: 10, z: -4 }, face, 0.7, -0.3);
      const back = inFrame({ x: 10, z: -4 }, face, p.x, p.z);
      expect(back.f).toBeCloseTo(0.7);
      expect(back.s).toBeCloseTo(-0.3);
    }
  });
});
