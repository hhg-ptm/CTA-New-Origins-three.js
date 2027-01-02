import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { NpcManager } from './npc';
import { Patrols } from './patrol';
import { PoliceForce, type Suspect } from './police';
import { Traffic } from './traffic';
import { footCollisionWorld, type Vehicle } from './vehicle';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, -2);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const DOOR = { x: 10, z: 40 };

function town() {
  const npcs = new NpcManager();
  let list: Vehicle[] = [];
  const traffic: Traffic = new Traffic(PROTOTIPO.traffic, PROTOTIPO.roads, world, () => list, {
    honk() {}, bail() {}, stayed: (a) => npcs.remove(a), struck() {}, crashed() {}, hidden: () => true, renew: (car, to) => { car.renew(to); car.settle(world); },
  }, 9, undefined, 3);
  const patrols = new Patrols(traffic, PROTOTIPO.roads, { landed: (a) => npcs.adopt(a), gone: (a) => npcs.remove(a), hidden: () => true });
  const task = { on: false };
  const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, {
    sees: () => true, shoot: () => {}, warn: () => {}, aboard: () => patrols.aboard, ride: (a) => patrols.ride(a), embark: (a) => patrols.embark(a), motorised: () => true,
    task: () => (task.on ? { ...DOOR, direct: false } : null),
  });
  const suspect: Suspect = { x: 0, z: 0, floor: 0, speed: 0, armed: false, inCar: false, alive: true };
  const feet = footCollisionWorld(world, () => list, (car) => Math.abs(car.speed) < 0.5);
  const run = (seconds: number, level = 0, done: () => boolean = () => false): void => {
    for (let t = 0; t < seconds && !done(); t += DT) {
      list = traffic.cars.filter((c) => c.out).map((c) => c.car);
      grid.obstacles = list.filter((c) => Math.abs(c.speed) < 0.5);
      force.update(DT, level, suspect);
      patrols.update(DT, level, suspect, force.lastSeen);
      traffic.update(DT, 12, npcs.agents, { x: 0, z: 0, onFoot: true, aiming: false, dirX: 0, dirZ: 1 });
      npcs.update(DT, feet, 0, 0);
    }
  };
  const landed = () => npcs.agents.filter((a) => a.temporary && a.role === 'police' && a.active);
  return { patrols, run, landed, task };
}

describe('recados de la policía en calma', () => {
  it('a vigilar va un coche, para cerca y nadie baja', () => {
    const g = town();
    g.patrols.errand = { at: DOOR, units: 1, stop: false };
    g.run(60, 0, () => g.patrols.waiting(DOOR));
    expect(g.patrols.waiting(DOOR)).toBe(true);
    g.run(3);
    expect(g.landed()).toHaveLength(0);
    g.patrols.errand = null;
    g.run(2);
    expect(g.patrols.waiting(DOOR)).toBe(false);
  });

  it('a registrar bajan, van a la puerta y luego vuelven al coche', () => {
    const g = town();
    g.task.on = true;
    g.patrols.errand = { at: DOOR, units: 1, stop: true };
    const there = (): boolean => g.landed().some((a) => Math.hypot(a.x - DOOR.x, a.z - DOOR.z) < 2);
    g.run(80, 0, there);
    expect(there()).toBe(true);
    g.task.on = false;
    g.patrols.errand = null;
    g.run(60, 0, () => g.landed().length === 0);
    expect(g.landed()).toHaveLength(0);
  });

  it('si persiguen al jugador, el recado espera', () => {
    const g = town();
    g.patrols.errand = { at: { x: -19, z: 3 }, units: 1, stop: false };
    g.run(25, 1);
    expect(g.landed().length).toBeGreaterThan(0);
  });
});
