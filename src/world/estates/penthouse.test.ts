import { describe, expect, it } from 'vitest';
import { FLOOR_M, PLAYER } from '../../config';
import { pointInPolygon, rectPolygon } from '../../core/geom';
import { Materials } from '../../render/materials';
import { Building } from '../building';
import { CACERES } from '../zones/caceres';
import { LUXURY_LIFTS } from '../zones/caceres-lujo';
import { Villa } from './villa';

const mats = new Materials();
const lofts = [...LUXURY_LIFTS].map(([portal, { loft }]) => ({
  portal: CACERES.buildings.find((b) => b.id === portal)!,
  def: CACERES.villas!.find((b) => b.id === loft)!,
}));

describe('áticos', () => {
  it('cada uno va en la azotea de su bloque, sin asomar, y se sube desde un portal que tiene al lado', () => {
    expect(lofts.length).toBeGreaterThan(0);
    for (const { portal, def } of lofts) {
      const { poly, y1 } = def.host!;
      for (const p of rectPolygon(def.x0 + def.w / 2, def.z0 + def.d / 2, def.w, def.d, def.angle ?? 0)) {
        expect(pointInPolygon(p.x, p.z, poly)).toBe(true);
      }
      const floor = def.y! + def.villa!.level! * FLOOR_M;
      expect(floor - y1).toBeGreaterThan(0.1);
      expect(floor - y1).toBeLessThan(0.6);
      expect(portal.portal && portal.lift === def.id).toBe(true);
      expect(Math.hypot(portal.x0 - def.x0, portal.z0 - def.z0)).toBeLessThan(40);
    }
  });

  it('del ascensor se llega a todos los sitios y de la terraza no se cae nadie', () => {
    for (const { def } of lofts) {
      const house = new Villa(mats, { ...def, x0: 0, z0: 0, angle: 0, y: 0 });
      house.load();
      const level = def.villa!.level!;
      const start = house.lift!.stand;
      const seen = new Set<string>();
      const queue: [number, number][] = [[Math.round(start.x * 10), Math.round(start.z * 10)]];
      while (queue.length > 0) {
        const [i, j] = queue.pop()!;
        if (seen.has(`${i},${j}`) || house.collide(i / 10, j / 10, PLAYER.radius, level, level * FLOOR_M + 1.3)) continue;
        // Ni saltando por encima del cristal se sale.
        expect(i > 0 && j > 0 && i / 10 < def.w && j / 10 < def.d).toBe(true);
        seen.add(`${i},${j}`);
        queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      const reached = [...seen].map((key) => { const [x, z] = key.split(',').map(Number); return { x: x! / 10, z: z! / 10 }; });
      for (const spot of house.spots) expect(reached.some((p) => Math.hypot(p.x - spot.stand.x, p.z - spot.stand.z) < 0.25), spot.kind).toBe(true);
      expect(reached.some((p) => house.openAir(p.x, p.z))).toBe(true);
      expect(house.openAir(start.x, start.z)).toBe(false);
    }
  });

  it('en el portal hay cabina y se puede esperar delante', () => {
    for (const { portal } of lofts) {
      const lobby = new Building(mats, portal);
      lobby.load();
      const { stand, at } = lobby.lift!;
      expect(lobby.contains(at.x, at.z)).toBe(true);
      expect(lobby.collide(stand.x, stand.z, PLAYER.radius, 0)).toBe(false);
      expect(lobby.collide(at.x, at.z, PLAYER.radius, 0)).toBe(true);
    }
  });
});
