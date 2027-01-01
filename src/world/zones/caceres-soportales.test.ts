import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { pointInPolygon, type Vec2 } from '../../core/geom';
import { edgeFrame } from '../flats';
import { arcadeGaps } from '../oldtown';
import { CACERES } from './caceres';

const off = (p: Vec2, a: Vec2, b: Vec2): number => {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
};

describe('soportales', () => {
  it('ni zócalos ni huecos cruzan el paso por los lados', () => {
    let open = 0;
    for (const { id, poly, flats } of CACERES.blocks) {
      const notch = flats?.notch;
      if (!notch?.arcade) continue;
      const n = poly.length;
      expect(arcadeGaps(poly, flats!, notch.edge), `casa ${id}`).toEqual([]);
      for (const i of [(notch.edge + 1) % n, (notch.edge + n - 1) % n]) {
        const { len } = edgeFrame(poly, i);
        if (len < notch.arcade) continue;
        const gaps = arcadeGaps(poly, flats!, i);
        // El paso va pegado al lado de los arcos y mide lo que el fondo del soportal.
        const at = i === (notch.edge + 1) % n ? len - 1 : 1;
        const gap = gaps.find(([a, b]) => a < at && b > at);
        expect(gap, `casa ${id}, lado ${i}`).toBeDefined();
        expect(gap![1] - gap![0], `casa ${id}, lado ${i}`).toBeLessThan(notch.arcade + 1.6);
        open += 1;
      }
    }
    expect(open).toBeGreaterThan(20);
  });

  it('por el costado de una casa con soportal no se puede cruzar la pared', () => {
    for (const { id, poly, flats } of CACERES.blocks) {
      const notch = flats?.notch;
      if (!notch?.arcade) continue;
      const n = poly.length;
      const [p, q] = [poly[notch.edge]!, poly[(notch.edge + 1) % n]!];
      poly.forEach((a, i) => {
        if (i === notch.edge) return;
        const b = poly[(i + 1) % n]!;
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = 0.3; s < len - 0.3; s += 0.4) {
          const at = { x: a.x + ((b.x - a.x) * s) / len, z: a.z + ((b.z - a.z) * s) / len };
          // El propio soportal sí se abre por los lados.
          if (off(at, p, q) < notch.arcade! + 1.6) continue;
          const wall = notch.poly.some((v, k) => off(at, v, notch.poly[(k + 1) % notch.poly.length]!) < 0.12);
          expect(wall || pointInPolygon(at.x, at.z, notch.poly as Vec2[]), `casa ${id}, lado ${i}, a ${s.toFixed(1)} m`).toBe(true);
        }
      });
    }
  });
});
