import { describe, expect, it } from 'vitest';
import { pointInPolygon } from '../../core/geom';
import { localToWorld } from '../building';
import { CACERES } from './caceres';

describe('hueco de los locales, casas y portales en su bloque', () => {
  it('ningún bloque mete un muro dentro: ni el suyo ni el de al lado', () => {
    const walled: string[] = [];
    for (const def of CACERES.buildings) {
      if (!def.under) continue;
      const middle = localToWorld(def, def.x0 + def.w / 2, def.z0 + def.d / 2);
      const reach = Math.hypot(def.w, def.d) / 2;
      for (const block of CACERES.blocks) {
        const ring = block.flats?.notch?.poly ?? block.poly;
        const [xs, zs] = [ring.map((p) => p.x), ring.map((p) => p.z)];
        if (Math.min(...xs) > middle.x + reach || Math.max(...xs) < middle.x - reach || Math.min(...zs) > middle.z + reach || Math.max(...zs) < middle.z - reach) continue;
        let inside = 0;
        for (let x = 0.1; x < def.w; x += 0.2) for (let z = 0.1; z < def.d; z += 0.2) {
          const p = localToWorld(def, def.x0 + x, def.z0 + z);
          if (pointInPolygon(p.x, p.z, ring)) inside += 0.04;
        }
        if (inside > 0) walled.push(`${def.id}: bloque ${block.id}, ${inside.toFixed(1)} m²`);
      }
    }
    expect(walled).toEqual([]);
  }, 60000);
});
