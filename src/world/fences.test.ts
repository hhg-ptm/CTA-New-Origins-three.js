import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Materials } from '../render/materials';
import { addFences, FENCES } from './fences';

const code = (kind: (typeof FENCES)[number]): number => FENCES.indexOf(kind);

describe('las tapias de los patios', () => {
  const mats = new Materials();
  const build = (defs: number[][], ground = () => 0) => addFences(new THREE.Group(), mats, defs, ground);

  it('la cancela deja pasar y la verja no', () => {
    const solids = build([[code('railed'), 0, 0, 400, 0], [code('wicket'), 400, 0, 110, 0]]);
    const blocked = (x: number): boolean => solids.some((s) => { const xs = s.poly.map((p) => p.x); return x > Math.min(...xs) && x < Math.max(...xs); });
    expect(blocked(1)).toBe(true);
    expect(blocked(4.55)).toBe(false);
  });

  it('sigue la cuesta por tramos', () => {
    const solids = build([[code('party'), 0, 0, 900, 0]], ((x: number) => x * 0.1) as () => number);
    expect(solids).toHaveLength(3);
    expect(solids[2]!.slope!.topB - solids[0]!.slope!.topA).toBeCloseTo(0.9, 5);
  });
});
