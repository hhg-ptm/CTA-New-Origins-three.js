import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../../core/path';
import { clockText, clubOpen } from '../../game/hours';
import { Site } from '../../game/corners';
import { Crowd, type Presence } from '../../game/mind';
import { NpcManager } from '../../game/npc';
import { FIRST_ROLE } from '../../game/roles';
import { onDanceFloor } from '../../render/clubShow';
import { Materials } from '../../render/materials';
import { localToWorld } from '../building';
import { World } from '../world';
import { CACERES } from './caceres';

const world = new World(new Materials(), CACERES);
const clubs = CACERES.buildings.filter((b) => b.fit?.club);
/** El rincón de cada sala, con su local. Los edificios se cargan al acercarse. */
const nights = clubs.map((club) => {
  const def = CACERES.corners!.find((c) => Math.hypot(c.x - club.x0 - club.w / 2, c.z - club.z0 - club.d / 2) < 0.1)!;
  const enter = () => {
    world.updateChunks(def.x, def.z);
    return world.buildings.find((b) => b.def.id === club.id)!;
  };
  return { def, enter };
});

describe('discotecas de La Madrila', () => {
  it('hay tres, todas en el barrio y cada una con su gente', () => {
    expect(clubs).toHaveLength(3);
    for (const { enter, def } of nights) {
      const b = enter();
      expect(def, b.def.name).toBeDefined();
      expect(Math.hypot(b.door.x + 270, b.door.z + 270), b.def.name).toBeLessThan(170);
      expect(def.hours).toEqual([b.def.fit!.club!.hours]);
    }
  });

  it('abren de noche y pasan de las doce', () => {
    const club = { hours: [23, 29.5] as const };
    expect([22.9, 23, 0, 5.4, 5.6, 14].map((h) => clubOpen(club, h))).toEqual([false, true, true, true, false, false]);
    expect(clubOpen(undefined, 4)).toBe(true);
    expect([24, 23.5, 30.5].map(clockText)).toEqual(['0:00', '23:30', '6:30']);
  });

  it('de día la puerta no abre; de noche sí, y quien se quede dentro puede salir', () => {
    for (const { enter } of nights) {
      const b = enter();
      const near = { ...b.doorstep(0.6), floor: 0 };
      const push = (at: { x: number; z: number; floor: number }, hour: number): void => { for (let i = 0; i < 30; i += 1) world.updateDoors(0.05, at, [], () => {}, hour); };
      push(near, 15);
      expect(world.lockedAt(near.x, near.z, 0)).toBe(b);
      expect(world.lockBlocks(b.door.x, b.door.z, 0.27, 0)).toBe(true);
      push(near, 1);
      expect(world.lockedAt(near.x, near.z, 0)).toBeNull();
      expect(b.ajar).toBe(true);
      push({ ...b.doorstep(-0.6), floor: 0 }, 12);
      expect(b.ajar).toBe(true);
    }
  });

  it('el reparto cabe dentro, el portero queda en la calle y la pista está despejada', () => {
    const wrong: string[] = [];
    for (const { enter, def } of nights) {
      const b = enter();
      const site = new Site(def, 0, () => 0.5);
      let dancers = 0;
      def.cast.forEach((c, i) => {
        const slot = site.slot(i);
        const at = slot.front ?? slot;
        if (b.contains(at.x, at.z) === /portero/.test(c.title)) wrong.push(`${c.name} fuera de su sitio`);
        if (world.collide(at.x, at.z, 0.22, 0)) wrong.push(`${def.id}: ${c.name} tropieza`);
        if (onDanceFloor(b.def, at.x, at.z)) dancers += 1;
      });
      expect(dancers, def.id).toBeGreaterThanOrEqual(3);
      const { floor } = b.def.fit!.club!;
      for (let u = -0.45; u <= 0.46; u += 0.15) for (let v = -0.45; v <= 0.46; v += 0.15) {
        const p = localToWorld(b.def, b.def.x0 + floor.x + u * floor.w, b.def.z0 + floor.z + v * floor.d);
        expect(onDanceFloor(b.def, p.x, p.z)).toBe(true);
        if (world.collide(p.x, p.z, 0.2, 0)) wrong.push(`${def.id}: algo estorba en la pista`);
      }
    }
    expect([...new Set(wrong)]).toEqual([]);
  });

  it('al llegar de noche ya están dentro; nadie aparece delante del jugador y desde la calle no se les habla', () => {
    const { enter, def } = nights[0]!;
    const b = enter();
    const npcs = new NpcManager();
    const grid = new PathGrid(world, CACERES.bounds);
    const crowd = new Crowd(npcs, grid, {
      sees: () => true, punch() {}, calling() {}, reported() {},
      indoors: (from, x, z) => world.contains(x, z) && world.buildingAt(from.x, from.z) === world.buildingAt(x, z),
    }, 5);
    crowd.setCorners([def]);
    const p: Presence = { ...b.doorstep(1.2), floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: -1, inCar: false, alive: true, hour: 1 };
    const cast = () => npcs.agents.filter((a) => a.active && (a.who ?? 0) >= FIRST_ROLE);
    const run = (seconds: number): void => { for (let t = 0; t < seconds; t += 1 / 30) { crowd.update(1 / 30, p); npcs.update(1 / 30, world, p.x, p.z); } };
    run(3);
    expect(cast()).toHaveLength(def.cast.length);
    expect(cast().filter((a) => b.contains(a.x, a.z))).toHaveLength(def.cast.length - 1);
    // En la acera solo se puede hablar con el portero.
    expect(crowd.corners.prompt(p)).toContain('portero');
    Object.assign(p, b.doorstep(-2.6));
    run(1);
    expect(crowd.corners.prompt(p)).not.toContain('portero');
    expect(crowd.corners.applaud(p)).toBe(true);
    const gone = cast().find((a) => b.contains(a.x, a.z))!;
    npcs.remove(gone);
    run(6);
    expect(cast().filter((a) => b.contains(a.x, a.z)).length).toBeLessThan(def.cast.length);
  }, 30_000);
});
