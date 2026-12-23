import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { pointInPolygon } from '../../core/geom';
import { Route } from '../../core/roads';
import { Materials } from '../../render/materials';
import { localToWorld } from '../building';
import { surfaceAt } from '../chunks';
import { DOOR_WIDTH, doorOf } from '../shops';
import { World } from '../world';
import { isRoad } from '../zone';
import { CANOVAS } from './canovas';

const world = new World(new Materials(), CANOVAS);
const goTo = (x: number, z: number): void => void world.updateChunks(x, z);
const inBlock = (x: number, z: number): boolean => CANOVAS.blocks.some((b) => pointInPolygon(x, z, b.flats?.notch?.poly ?? b.poly));

describe('Cánovas', () => {
  it('se sale a pie llano y sin tropezar de cada comercio', () => {
    expect(CANOVAS.buildings.map((b) => b.kind).sort()).toEqual(['bar', 'barber', 'clothes', 'gunshop', 'store']);
    for (const def of CANOVAS.buildings) {
      const out = localToWorld(def, def.x0 + doorOf(def.kind) + DOOR_WIDTH / 2, def.z0 + def.d + 0.6);
      goTo(out.x, out.z);
      const shop = world.buildings.find((b) => b.def.id === def.id)!;
      expect(Math.abs(world.terrain.heightAt(out.x, out.z) - shop.baseY)).toBeLessThan(0.25);
      for (const clear of [0.6, 1.2]) {
        const p = localToWorld(def, def.x0 + doorOf(def.kind) + DOOR_WIDTH / 2, def.z0 + def.d + clear);
        expect(world.collide(p.x, p.z, 0.24, 0), `${def.name} a ${clear} m`).toBe(false);
      }
    }
  });

  it('las calles van por el asfalto y no cruzan edificios', () => {
    const { nodes, links } = CANOVAS.roads!;
    for (const [i, link] of links.entries()) {
      const a = nodes[link.from]!;
      const b = nodes[link.to]!;
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
      for (let k = 0; k <= steps; k += 1) {
        const x = a.x + ((b.x - a.x) * k) / steps;
        const z = a.z + ((b.z - a.z) * k) / steps;
        expect(inBlock(x, z), `tramo ${i}`).toBe(false);
        // El autobús también pasa por alguna calle de plataforma única, enlosada.
        expect(isRoad(surfaceAt(CANOVAS, x, z)) || (link.bus && surfaceAt(CANOVAS, x, z) === 'slabs'), `tramo ${i} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
      // De cada tramo se puede seguir: nadie se queda en un callejón.
      expect(link.bus || links.some((o) => o.from === link.to), `salida del tramo ${i}`).toBe(true);
    }
  });

  it('los pasos de peatones van de bordillo a bordillo y no se pisan', () => {
    const zebras = CANOVAS.zebras ?? [];
    const road = (x: number, z: number): boolean => isRoad(surfaceAt(CANOVAS, x, z));
    expect(zebras.length).toBeGreaterThan(30);
    let off = 0;
    zebras.forEach((zebra, i) => {
      const sin = Math.sin(zebra.angle);
      const cos = Math.cos(zebra.angle);
      for (const [side, reach] of [[-1, zebra.left], [1, zebra.right]] as const) {
        const at = (d: number): boolean => road(zebra.x - side * d * cos, zebra.z + side * d * sin);
        // Llega casi al bordillo y no se sube a la acera.
        if (!at(reach - 0.6) || at(reach + 1.2)) off += 1;
      }
      for (const other of zebras.slice(i + 1)) expect(Math.hypot(other.x - zebra.x, other.z - zebra.z)).toBeGreaterThan(3.8);
    });
    expect(off).toBeLessThanOrEqual(4);
  });

  it('ninguna plaza de aparcamiento invade un carril', () => {
    const { nodes, links } = CANOVAS.roads!;
    for (const bay of CANOVAS.parking!) {
      for (const s of [-1.9, 0, 1.9]) {
        const [x, z] = [bay.x + Math.sin(bay.heading) * s, bay.z + Math.cos(bay.heading) * s];
        const near = Math.min(...links.map(({ from, to }) => {
          const [a, b] = [nodes[from]!, nodes[to]!];
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
          return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
        }));
        expect(near, `plaza en ${bay.x}, ${bay.z}`).toBeGreaterThan(2);
      }
    }
  });

  it('en las glorietas el conductor conoce suficiente recorrido', () => {
    const { nodes, links } = CANOVAS.roads!;
    links.forEach((_, i) => {
      const route = new Route(CANOVAS.roads!, i, () => 0.4);
      const p = route.at(18);
      const a = nodes[links[i]!.from]!;
      expect(Math.hypot(p.x - a.x, p.z - a.z)).toBeGreaterThan(4);
    });
  });

  it('las plazas de aparcamiento, los bancos y el inicio están libres de edificios', () => {
    for (const p of [...CANOVAS.parking!, ...CANOVAS.benches, ...CANOVAS.lamps, ...CANOVAS.trees, CANOVAS.spawn]) expect(inBlock(p.x, p.z)).toBe(false);
    goTo(CANOVAS.spawn.x, CANOVAS.spawn.z);
    expect(world.collide(CANOVAS.spawn.x, CANOVAS.spawn.z, 0.27, 0)).toBe(false);
  });

  it('prepara lo que viene y lo activa al terminarlo', () => {
    const before = world.activated.length;
    goTo(CANOVAS.spawn.x - 40, CANOVAS.spawn.z + 75);
    const eager = world.activated.length;
    for (let i = 0; i < 60; i += 1) world.prefetch(CANOVAS.spawn.x - 40, CANOVAS.spawn.z + 75, 50);
    expect(before).toBeGreaterThan(0);
    expect(world.updateChunks(CANOVAS.spawn.x - 40, CANOVAS.spawn.z + 75) || eager > 0).toBe(true);
    expect(world.updateChunks(CANOVAS.spawn.x - 40, CANOVAS.spawn.z + 75)).toBe(false);
  });
});
