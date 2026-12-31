import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { rotate } from '../core/geom';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { isShop } from '../world/shops';
import { CACERES } from '../world/zones/caceres';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Doorman } from './doorman';

const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 60);
const shop = world.buildings.find((b) => isShop(b.def.kind))!;
/** Un paso a cada lado de la puerta. */
const around = Array.from({ length: 16 }, (_, i) => ({ x: shop.door.x + Math.sin((i * Math.PI) / 8) * 1.2, z: shop.door.z + Math.cos((i * Math.PI) / 8) * 1.2 }));
const inside = around.find((p) => shop.contains(p.x, p.z))!;
const outside = around.find((p) => !shop.contains(p.x, p.z))!;

describe('quién entra en los locales', () => {
  const door = new Doorman(world);
  const ask = (from: { x: number; z: number }, wanted: number, armed = false): boolean => {
    door.watch({ ...from, floor: 0, wanted, armed });
    return door.blocks(inside.x, inside.z, 0);
  };

  it('en las tiendas, nadie a quien busca la policía, salvo si entra a atracar', () => {
    expect(shop.contains(inside.x, inside.z)).toBe(true);
    expect(shop.contains(outside.x, outside.z)).toBe(false);
    expect(ask(outside, 0)).toBe(false);
    expect(door.refused()).toBeNull();
    expect(ask(outside, 1)).toBe(true);
    expect(door.refused()).toBe('wanted');
    expect(ask(outside, 1, true)).toBe(false);
  });

  it('a quien ya está dentro no lo encierra', () => {
    expect(ask(inside, 3)).toBe(false);
    expect(door.blocks(outside.x, outside.z, 0)).toBe(false);
  });

  it('en el taller solo se entra en un vehículo', () => {
    const garages = CACERES.halls!.filter((h) => h.kind === 'garage');
    expect(garages.length).toBeGreaterThan(2);
    const guard = new Doorman({ buildings: [], zone: CACERES });
    for (const h of garages) {
      const [a, b] = [1, -1].map((k) => { const p = rotate(0, k, h.angle); return { x: h.x + p.x, z: h.z + p.z }; }) as [typeof inside, typeof inside];
      guard.watch({ ...a, floor: 0, wanted: 0, armed: true });
      expect(guard.blocks(b.x, b.z, 0)).toBe(true);
      expect(guard.refused()).toBe('onFoot');
      guard.watch(null);
      expect(guard.blocks(b.x, b.z, 0)).toBe(false);
      guard.watch({ ...b, floor: 0, wanted: 0, armed: false });
      expect(guard.blocks(b.x, b.z, 0)).toBe(false);
    }
  });
});
