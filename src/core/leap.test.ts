import { describe, expect, it } from 'vitest';
import { vaultAhead, vaultAt, VAULT_TOP } from './leap';

/** Valla en z = 1, de `thick` de grueso y `top` de alto. */
const fence = (top: number, thick = 0.1, ground = (_x: number, _z: number): number => 0) => ({
  collide: (_x: number, z: number, r: number, _floor: number, y?: number) => z + r > 1 && z - r < 1 + thick && (y === undefined || y < top),
  contains: () => false,
  groundAt: ground,
});

describe('saltar vallas', () => {
  it('salta una valla baja y cae limpio al otro lado', () => {
    const world = fence(1);
    const v = vaultAhead(world, 0, 0.5, 0, 1)!;
    expect(v.to.z).toBeGreaterThan(1.3);
    expect(world.collide(v.to.x, v.to.z, 0.24, 0)).toBe(false);
    expect(v.top).toBeGreaterThanOrEqual(1);
    expect(vaultAt(v, 0)).toEqual(v.from);
    expect(vaultAt(v, 1).y).toBeCloseTo(0, 5);
  });

  it('no salta un muro alto, uno muy ancho ni de espaldas a la valla', () => {
    expect(vaultAhead(fence(2.8), 0, 0.5, 0, 1)).toBeNull();
    expect(vaultAhead(fence(1, 4), 0, 0.5, 0, 1)).toBeNull();
    expect(vaultAhead(fence(1), 0, 0.5, 0, -1)).toBeNull();
  });

  it('trepa a una tapia de dos metros sin atravesarla', () => {
    const v = vaultAhead(fence(2.05), 0, 0.5, 0, 1)!;
    expect(v.top).toBeGreaterThan(VAULT_TOP);
    expect(vaultAt(v, 0)).toEqual(v.from);
    expect(vaultAt(v, 1).y).toBeCloseTo(0, 5);
    expect(vaultAt(v, 1).z).toBeCloseTo(v.to.z, 5);
    for (let t = 0; t <= 1; t += 0.02) {
      const at = vaultAt(v, t);
      if (at.z > 1 && at.z < 1.1) expect(at.y + 0.5).toBeGreaterThan(2);
    }
  });

  it('no se tira por un desnivel grande, pero sí por uno pequeño', () => {
    expect(vaultAhead(fence(1, 0.1, (_x, z) => (z > 1 ? -4 : 0)), 0, 0.5, 0, 1)).toBeNull();
    expect(vaultAhead(fence(1, 0.1, (_x, z) => (z > 1 ? -1 : 0)), 0, 0.5, 0, 1)?.to.y).toBe(-1);
  });
});
