import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CACERES } from './zones/caceres';
import { CLIMB_TOP, VAULT_TOP } from '../core/leap';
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

  it('a una jaula y a una reja se les ve a través; a una tapia, no', () => {
    for (const kind of ['cage', 'net', 'wire', 'rails', 'pale'] as const) expect(build([[code(kind), 0, 0, 600, 0]]).every((s) => s.airy), kind).toBe(true);
    for (const kind of ['party', 'slats', 'blockwork'] as const) expect(build([[code(kind), 0, 0, 600, 0]]).some((s) => s.airy), kind).toBe(false);
  });

  it('la jaula de una pista no se trepa y la valla de un parque infantil se salta', () => {
    expect(build([[code('cage'), 0, 0, 300, 0]])[0]!.top).toBeGreaterThan(CLIMB_TOP);
    expect(build([[code('slats'), 0, 0, 300, 0]])[0]!.top).toBeLessThan(VAULT_TOP);
  });

  it('en Cáceres están cerradas las pistas, las piscinas y los solares, y los parques infantiles que se ven con valla', () => {
    const metres = (kind: (typeof FENCES)[number]): number => CACERES.fences!.filter((f) => f[0] === code(kind)).reduce((sum, f) => sum + Math.hypot(f[3]!, f[4]!) / 100, 0);
    expect(metres('railed')).toBeGreaterThan(25_000);
    expect(metres('cage')).toBeGreaterThan(9_000);
    expect(metres('pale')).toBeGreaterThan(5_000);
    expect(metres('net')).toBeGreaterThan(1_500);
    expect(metres('slats')).toBeGreaterThan(200);
  });
});
