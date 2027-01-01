import { describe, expect, it } from 'vitest';
import { GroundWeapons } from './groundWeapons';
import { weaponById } from './weapons';

const slot = (id: string) => ({ item: weaponById(id)!, qty: 1, meta: { serial: 'L-1', rounds: 3 } });

describe('armas soltadas', () => {
  it('caen separadas, donde se puede, y se recogen', () => {
    const g = new GroundWeapons();
    const at = { x: 0, z: 0, floor: 0 };
    // Al este hay una pared.
    const free = (x: number): boolean => x < 0.3;
    const drops = ['bat', 'smg', 'shotgun', 'knife'].map((id) => g.drop(slot(id), at, () => 2, free, Math.PI / 2));
    for (const a of drops) {
      expect(a.x).toBeLessThan(0.3);
      expect(a.y).toBe(2);
      for (const b of drops) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.7);
    }
    expect(g.near(drops[1]!.x, drops[1]!.z, 0, 1.1, () => true)).toBe(drops[1]);
    expect(g.near(0, 0, 1, 1.5, () => true)).toBeNull();
    expect(g.near(0, 0, 0, 1.5, () => false)).toBeNull();
    for (const d of drops) g.lift(d);
    expect(g.list).toHaveLength(0);
    expect(g.root.children).toHaveLength(0);
  });
});
