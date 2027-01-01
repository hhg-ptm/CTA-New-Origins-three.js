import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Route } from '../core/roads';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { CACERES } from '../world/zones/caceres';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Medics } from './medics';
import { NpcManager } from './npc';
import { Traffic } from './traffic';
import { footCollisionWorld, Vehicle } from './vehicle';

const DT = 1 / 30;
const NOBODY = { x: 9999, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };

describe('Camilla entre coches', () => {
  const world = new World(new Materials(), PROTOTIPO);
  world.updateChunks(0, -2);
  const grid = new PathGrid(world, PROTOTIPO.bounds);

  it.each([0.4, 1, 1.8])('con un coche parado a %f m de los portones, se hacen sitio y no lo atraviesan', (gap) => {
    const npcs = new NpcManager();
    const extra: Vehicle[] = [];
    let list: Vehicle[] = [];
    let landed = 0;
    let taken = false;
    const traffic: Traffic = new Traffic(0, PROTOTIPO.roads, world, () => list, {
      honk() {}, bail() {}, struck() {}, crashed() {}, hidden: () => true, renew: (car, at) => { car.renew(at); car.settle(world); },
    }, 9, undefined, 0, 0, true);
    const medics = new Medics(traffic, PROTOTIPO.roads, grid, npcs, {
      sees: () => true, hidden: () => false, landed: (a) => { landed += 1; npcs.adopt(a); }, gone: (a) => npcs.remove(a), taken: () => { taken = true; },
    });
    const foot = footCollisionWorld(world, () => list, (car) => Math.abs(car.speed) < 0.5);
    const hurt = npcs.spawn(1, [{ x: -4, z: -9 }], 0, 1.4, 'civilian');
    npcs.damageAgent(hurt, 200, 1, 0);
    hurt.dead = 1;
    medics.report(hurt);
    let deepest = 0;
    for (let t = 0; t < 180 && !taken; t += DT) {
      list = [...extra, ...traffic.cars.filter((c) => c.out).map((c) => c.car)];
      grid.obstacles = list.filter((c) => Math.abs(c.speed) < 0.5);
      medics.update(DT);
      traffic.update(DT, 12, npcs.agents, NOBODY);
      npcs.update(DT, foot, 500, 500);
      if (landed > 0 && extra.length === 0) {
        const { car } = medics.unit!;
        extra.push(new Vehicle({ ...car.behind(gap + 2.1), heading: car.heading }));
      }
      const { bed } = medics;
      if (bed && bed.inside < 0.5) {
        for (const s of [-0.75, 0, 0.75]) deepest = Math.max(deepest, extra[0]!.depth(bed.x + Math.sin(bed.yaw) * s, bed.z + Math.cos(bed.yaw) * s, 0.25));
      }
    }
    expect(taken).toBe(true);
    expect(deepest).toBeLessThan(0.1);
  }, 60_000);
});

describe('Enganchado en algo fijo', () => {
  // Carriles de Cáceres con algo sólido en medio: antes reculaba y volvía a topar para siempre. En el último, tras recular, daba vueltas.
  it.each([[6991, 6992], [7278, 7280], [7281, 7279], [11471, 11257]])('sale del enlace %i al %i', (from, to) => {
    const net = CACERES.roads;
    const city = new World(new Materials(), CACERES);
    const outer = {
      collide: (x: number, z: number, r: number, floor: number) => city.touches(x, z, r, floor), groundAt: (x: number, z: number) => city.groundAt(x, z), contains: (x: number, z: number) => city.contains(x, z),
      stairHeightAt: (x: number, z: number, y: number) => city.stairHeightAt(x, z, y), maxFloorAt: (x: number, z: number) => city.maxFloorAt(x, z), stepsAt: (x: number, z: number) => city.stepsAt(x, z),
    };
    let list: Vehicle[] = [];
    const traffic: Traffic = new Traffic(1, net, outer, () => list, { honk() {}, bail() {}, struck() {}, crashed() {}, hidden: () => false, renew: (c, at) => { c.renew(at); c.settle(city); } }, 9, undefined, 0);
    const route = new Route(net, from, () => 0.4, [to]);
    route.along = Math.max(0, route.length() - 13);
    const at = route.at(0);
    city.updateChunks(at.x, at.z);
    const unit = traffic.cars[0]!;
    // Ponerlo en un carril concreto es cosa interna del tráfico.
    (traffic as unknown as { enter(t: unknown, route: Route, at: { x: number; z: number; heading: number }): void }).enter(unit, route, { x: at.x, z: at.z, heading: Math.atan2(at.dx, at.dz) });
    list = [unit.car];
    for (let t = 0; t < 60 && unit.route.link === from; t += DT) traffic.update(DT, 12, [], NOBODY);
    expect(unit.route.link).toBe(to);
    for (let t = 0; t < 30 && unit.pinch > 0; t += DT) traffic.update(DT, 12, [], NOBODY);
    // Ya fuera, vuelve a topar como todos.
    expect(unit.pinch).toBe(0);
  }, 60_000);
});
