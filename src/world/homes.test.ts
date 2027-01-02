import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { ESTATE, HOUSES } from './zones/caceres-propiedades';
import { CACERES } from './zones/caceres';
import { Materials } from '../render/materials';
import { World } from './world';

describe('casas en venta', () => {
  it('en todas cabe lo previsto, y la llave abre solo la que es suya', () => {
    const world = new World(new Materials(), CACERES);
    const homes = ESTATE.filter((s) => s.class === 'home').map((s) => ({ site: s, house: HOUSES.get(s.id)! }));
    const mine = homes[0]!.house;
    world.unlock(new Set([mine]));
    for (const { site, house } of homes) {
      const def = CACERES.buildings.find((b) => b.id === house)!;
      world.updateChunks(def.x0 + def.w / 2, def.z0 + def.d / 2);
      const built = world.buildings.find((b) => b.def.id === house)!;
      expect(built.missed.flat(), site.name).toEqual([]);
      expect(built.locked, site.name).toBe(house !== mine);
    }
  }, 30000);
});
