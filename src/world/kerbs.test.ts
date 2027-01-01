import { describe, expect, it } from 'vitest';
import { kerbLines, raised } from './kerbs';

const TILE = { x0: 0, x1: 32, z0: 0, z1: 32 };

describe('Bordillos', () => {
  it('no hay bordillo en el corte entre dos cuadros de ciudad', () => {
    const road = [{ x: 0, z: 10 }, { x: 32, z: 10 }, { x: 32, z: 16 }, { x: 0, z: 16 }];
    const lines = kerbLines(road, TILE);
    expect(lines).toHaveLength(2);
    // Cada uno mira hacia su acera.
    expect(lines.map((l) => [l[0]!.z, Math.sign(l[0]!.nz)]).sort((a, b) => a[0]! - b[0]!)).toEqual([[10, -1], [16, 1]]);
  });

  it('una isleta enganchada al contorno por una línea de ida y vuelta tiene bordillo, y el enganche no', () => {
    const outer = [{ x: 2, z: 2 }, { x: 30, z: 2 }, { x: 30, z: 30 }, { x: 2, z: 30 }];
    const hole = [{ x: 10, z: 10 }, { x: 10, z: 14 }, { x: 14, z: 14 }, { x: 14, z: 10 }];
    const lines = kerbLines([...outer, outer[0]!, ...hole, hole[0]!, outer[0]!], TILE);
    const total = lines.flatMap((l) => l.slice(1).map((p, i) => Math.hypot(p.x - l[i]!.x, p.z - l[i]!.z))).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(4 * 28 + 4 * 4, 5);
  });

  it('se rebaja en el paso de peatones', () => {
    const zebra = { x: 0, z: 0, angle: 0, left: 3, right: 3 };
    expect(raised({ x: 3.3, z: 0 }, [zebra])).toBe(0);
    expect(raised({ x: 3.3, z: 6 }, [zebra])).toBe(1);
  });
});
