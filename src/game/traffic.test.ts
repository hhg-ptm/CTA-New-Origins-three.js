import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Crowd, type Presence } from './mind';
import { NpcManager, type NpcAgent } from './npc';
import { findPlaces } from './places';
import { Traffic, trafficAt, type RoadUser } from './traffic';
import { footCollisionWorld, NUDGE, Vehicle } from './vehicle';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, -2);

function town(count = PROTOTIPO.traffic, seed = 9) {
  const parked = new Vehicle(PROTOTIPO.car);
  const npcs = new NpcManager();
  const log = { honks: 0, bailed: [] as NpcAgent[], hard: 0, player: 0, crashes: 0 };
  const extra: Vehicle[] = [];
  // Como en el juego: la lista se rehace una vez por fotograma, no en cada consulta.
  let list: Vehicle[] = [parked];
  const fleet = (): Vehicle[] => list;
  const traffic: Traffic = new Traffic(count, PROTOTIPO.roads, world, fleet, {
    honk: () => { log.honks += 1; },
    bail: (driver) => { log.bailed.push(driver); npcs.adopt(driver); },
    struck: (hits) => {
      for (const h of hits) {
        if (h.impact <= NUDGE) continue;
        if (h.who.id === -1) log.player += 1;
        else {
          log.hard += 1;
          npcs.runOver(h.who as NpcAgent, (h.impact - 1) * 11, h.vx, h.vz);
        }
      }
    },
    crashed: () => { log.crashes += 1; },
    hidden: () => true,
    renew: (car, at) => { car.renew(at); car.settle(world); },
  }, seed);
  const me: RoadUser = { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };
  const run = (seconds: number, each?: (t: number) => void, hour = 12): void => {
    for (let t = 0; t < seconds; t += DT) {
      each?.(t);
      list = [parked, ...extra, ...traffic.cars.filter((c) => c.out).map((c) => c.car)];
      traffic.update(DT, hour, npcs.agents, me);
    }
  };
  return { traffic, npcs, parked, extra, fleet, me, run, log };
}

describe('Tráfico', () => {
  it('da vueltas sin chocar ni quedarse parado, también junto al coche aparcado', () => {
    const { traffic, run, log } = town();
    const gone = new Map<Vehicle, number>();
    const last = new Map<Vehicle, { x: number; z: number }>();
    run(120, () => {
      for (const { car, out } of traffic.cars) {
        if (!out) continue;
        const l = last.get(car);
        if (l) gone.set(car, (gone.get(car) ?? 0) + Math.hypot(car.x - l.x, car.z - l.z));
        last.set(car, { x: car.x, z: car.z });
      }
    });
    expect(traffic.drivers).toHaveLength(PROTOTIPO.traffic);
    // Más de dos vueltas al circuito de 130 m cada uno.
    for (const { car } of traffic.cars) expect(gone.get(car)!).toBeGreaterThan(300);
    expect(log.crashes).toBe(0);
  });

  it('frena ante quien se planta delante, pita y sigue cuando se aparta', () => {
    const { traffic, run, me, log } = town(1);
    run(1);
    const { car, route } = traffic.cars[0]!;
    const at = route.at(9);
    Object.assign(me, { x: at.x, z: at.z, onFoot: true });
    run(12);
    expect(Math.abs(car.speed)).toBeLessThan(0.1);
    expect(Math.hypot(car.x - me.x, car.z - me.z)).toBeGreaterThan(2.4);
    expect(log.player).toBe(0);
    expect(log.honks).toBeGreaterThan(0);
    me.onFoot = false;
    run(4);
    expect(car.speed).toBeGreaterThan(2);
  });

  it('rodea un coche abandonado en mitad de la calle', () => {
    const { traffic, run, extra, log } = town(1);
    extra.push(new Vehicle({ x: 0, z: 15.2, heading: Math.PI / 2 }));
    let passed = 0;
    let before = 99;
    run(90, () => {
      const { car } = traffic.cars[0]!;
      if (car.z > 11 && before > 0 && car.x <= 0 && before < 5) passed += 1;
      before = car.z > 11 ? car.x : 99;
    });
    expect(passed).toBeGreaterThan(1);
    expect(log.crashes).toBe(0);
  });

  it('convive con los vecinos sin arrollarlos ni atascarse', () => {
    const { traffic, npcs, run, log, fleet } = town();
    const grid = new PathGrid(world, world.zone.bounds);
    npcs.syncPopulation(world.npcSpawns);
    const crowd = new Crowd(npcs, grid, { sees: () => false, punch() {}, calling() {}, reported() {} }, 3);
    const p: Presence = { x: 60, z: 60, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
    crowd.setPlaces(findPlaces(world.zone, world, grid, world.zone.spawn));
    crowd.populate(world.zone.population, { ...p, x: 0, z: 0 });
    const still = (car: Vehicle): boolean => Math.abs(car.speed) < 0.5;
    const foot = footCollisionWorld(world, fleet, still);
    let waiting = 0;
    let samples = 0;
    let chats = 0;
    let roadChats = 0;
    run(150, () => {
      npcs.syncPopulation(world.npcSpawns);
      grid.obstacles = fleet().filter(still);
      p.cars = fleet().filter((car) => !still(car));
      crowd.update(DT, p);
      npcs.update(DT, foot, p.x, p.z, p.cars as Vehicle[]);
      for (const m of crowd.minds.values()) {
        if (m.act !== 'chat') continue;
        chats += 1;
        if (world.surfaceAt(m.self.x, m.self.z) === 'setts') roadChats += 1;
      }
      for (const t of traffic.cars) {
        samples += 1;
        if (t.wait > 4) waiting += 1;
      }
    });
    expect(chats).toBeGreaterThan(0);
    // Alguno se arrima al bordillo mientras habla, pero no se quedan en medio.
    expect(roadChats / chats).toBeLessThan(0.02);
    expect(log.hard).toBeLessThanOrEqual(1);
    expect(log.crashes).toBeLessThanOrEqual(1);
    expect(waiting / samples).toBeLessThan(0.08);
  }, 20000);

  it('entrega el coche: el conductor sale a la calle y el coche queda libre', () => {
    const { traffic, run, log } = town(1);
    run(3);
    const { car, driver } = traffic.cars[0]!;
    expect(driver!.seat).toBe(car);
    expect(traffic.evict(car)).toBe(driver);
    expect(log.bailed).toEqual([driver]);
    expect(driver!.seat).toBeUndefined();
    expect(Math.hypot(driver!.x - car.x, driver!.z - car.z)).toBeLessThan(3);
    run(3);
    expect(car.speed).toBe(0);
    expect(car.canEnter(car.x, car.z)).toBe(true);
    // Abandonado un rato, vuelve a circular con otra persona.
    run(40);
    expect(traffic.driverOf(car)).not.toBeNull();
    expect(traffic.driverOf(car)).not.toBe(driver);
  });

  it('huye de los tiros y, encañonado sin salida, abandona el coche', () => {
    const { traffic, run, me, log } = town(1);
    run(4);
    const t = traffic.cars[0]!;
    traffic.alarm(t.car.x, t.car.z);
    let top = 0;
    run(8, () => { top = Math.max(top, t.car.speed); });
    expect(top).toBeGreaterThan(6.3);
    run(12);
    const at = t.route.at(8);
    Object.assign(me, { x: at.x, z: at.z, onFoot: true, aiming: true });
    run(8, () => { me.dirX = t.car.x - me.x; me.dirZ = t.car.z - me.z; });
    expect(log.bailed).toHaveLength(1);
    expect(log.player).toBe(0);
  });

  it('de noche circulan menos', () => {
    expect(trafficAt(12, 4)).toBe(4);
    expect(trafficAt(22, 4)).toBe(2);
    expect(trafficAt(3, 4)).toBe(1);
    const { traffic, run } = town();
    run(3);
    run(5, undefined, 3);
    expect(traffic.drivers).toHaveLength(1);
  });
});
