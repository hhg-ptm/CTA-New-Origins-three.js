import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { nearestOnRoad, Route } from '../core/roads';
import { Scene } from 'three';
import { SpikeStrips } from '../render/spikes';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { NpcManager } from './npc';
import { Patrols } from './patrol';
import { PoliceForce, type Suspect } from './police';
import { Traffic } from './traffic';
import { footCollisionWorld, Vehicle } from './vehicle';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, -2);
const grid = new PathGrid(world, PROTOTIPO.bounds);

function town(at: Partial<Suspect>) {
  const npcs = new NpcManager();
  let list: Vehicle[] = [];
  const log = { arrest: 0, crashes: 0, honks: 0 };
  const traffic: Traffic = new Traffic(PROTOTIPO.traffic, PROTOTIPO.roads, world, () => list, {
    honk: () => { log.honks += 1; },
    bail: () => {},
    stayed: (a) => npcs.remove(a),
    struck: (hits) => { for (const h of hits) if (h.who.id !== -1) npcs.shove(h.who as never, h.vx * 0.05, h.vz * 0.05, world); },
    crashed: () => { log.crashes += 1; },
    hidden: () => true,
    renew: (car, to) => { car.renew(to); car.settle(world); },
  }, 9, undefined, 3);
  const patrols = new Patrols(traffic, PROTOTIPO.roads, {
    landed: (a) => npcs.adopt(a), gone: (a) => npcs.remove(a), hidden: () => true,
  });
  const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, {
    sees: () => true, shoot: () => {}, warn: () => {}, aboard: () => patrols.aboard, ride: (a) => patrols.ride(a), embark: (a) => patrols.embark(a), motorised: () => true,
  });
  const suspect: Suspect = { x: 0, z: 0, floor: 0, speed: 0, armed: false, inCar: false, alive: true, ...at };
  const crowdWorld = footCollisionWorld(world, () => list, (car) => Math.abs(car.speed) < 0.5);
  const run = (seconds: number, level: number, each?: (t: number) => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      each?.(t);
      list = traffic.cars.filter((c) => c.out).map((c) => c.car);
      grid.obstacles = list.filter((c) => Math.abs(c.speed) < 0.5);
      if (force.update(DT, level, suspect).arrest) log.arrest += 1;
      patrols.update(DT, level, suspect, force.lastSeen);
      traffic.update(DT, 12, npcs.agents, { x: suspect.x, z: suspect.z, onFoot: !suspect.inCar, aiming: false, dirX: 0, dirZ: 1 });
      npcs.update(DT, crowdWorld, suspect.x, suspect.z);
    }
  };
  const out = (): number => patrols.units.filter((u) => u.t.out).length;
  return { npcs, traffic, patrols, force, suspect, run, log, out };
}

describe('coches patrulla', () => {
  it('el camino lleva al sitio por el lado corto', () => {
    for (const to of [{ x: 10, z: 40 }, { x: -19, z: 3 }, { x: 0, z: 16 }]) {
      const route = new Route(PROTOTIPO.roads, 0, Math.random);
      const goal = nearestOnRoad(PROTOTIPO.roads, to);
      route.head(goal);
      const seen = [route.link];
      while (route.link !== goal.link && seen.length < 8) {
        const { to: node } = PROTOTIPO.roads.links[route.link]!;
        route.advance(PROTOTIPO.roads.nodes[node]!, 1);
        seen.push(route.link);
      }
      expect(seen.length).toBeLessThan(5);
    }
  });

  it('en calma uno hace la ronda sin sirena y sin chocar', () => {
    const s = town({ x: 6, z: 25 });
    s.run(60, 0);
    expect(s.out()).toBe(1);
    expect(s.patrols.aboard.length).toBe(2);
    expect(s.patrols.units.some((u) => u.t.siren)).toBe(false);
    expect(s.log.crashes).toBe(0);
  });

  it('acuden, bajan los agentes, detienen y luego vuelven al coche', () => {
    const s = town({ x: 0, z: 32 });
    s.run(5, 0);
    let landed = 0;
    s.run(40, 2, () => { landed = Math.max(landed, s.force.officers.length); });
    // Cuatro de los dos coches y uno que andaba por el barrio.
    expect(landed).toBe(5);
    expect(s.log.arrest).toBeGreaterThan(0);
    s.run(40, 0);
    expect(s.force.officers.length).toBe(0);
    expect(s.patrols.aboard.length).toBe(2);
    expect(s.patrols.units.some((u) => u.t.car.beacons)).toBe(false);
  });

  it('con más nivel llegan más coches y siguen a quien huye en coche', () => {
    const s = town({ x: 19.6, z: 0, inCar: true, speed: 6 });
    s.run(4, 0);
    let near = Infinity;
    // Da vueltas al circuito a 6 m/s.
    const { nodes } = PROTOTIPO.roads;
    const loop = [nodes[0]!, nodes[1]!, nodes[2]!, nodes[4]!, nodes[5]!, nodes[3]!];
    let leg = 1;
    let done = 0;
    s.run(60, 5, (t) => {
      const a = loop[leg]!;
      const b = loop[(leg + 1) % loop.length]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      done += 6 * DT;
      if (done > length) { done = 0; leg = (leg + 1) % loop.length; }
      s.suspect.x = a.x + ((b.x - a.x) * done) / length;
      s.suspect.z = a.z + ((b.z - a.z) * done) / length;
      if (t > 15) for (const u of s.patrols.units) if (u.t.out) near = Math.min(near, Math.hypot(u.t.car.x - s.suspect.x, u.t.car.z - s.suspect.z));
    });
    expect(s.out()).toBe(3);
    expect(near).toBeLessThan(9);
    // Al volver la calma sobran dos.
    s.suspect.inCar = false;
    s.run(30, 0);
    expect(s.out()).toBe(1);
    expect(s.patrols.strips).toEqual([]);
  });

  it('el corte cruza el coche en la calle, y los pinchos revientan las ruedas que los pisan', () => {
    const s = town({ x: 0, z: 0 });
    const { t: unit } = s.patrols.units[0]!;
    const { links } = PROTOTIPO.roads;
    const at = links.reduce<ReturnType<typeof s.traffic.barricade>>((got, _, link) => got ?? s.traffic.barricade(unit, link, 14), null)!;
    expect(unit.out).toBe(true);
    // Atravesado: el morro mira a la acera.
    expect(Math.abs(Math.cos(unit.car.heading - at.heading))).toBeLessThan(0.05);

    const spikes = new SpikeStrips(new Scene(), () => 0);
    const strip = { x: 0, z: 10, heading: 0, half: 3 };
    const car = new Vehicle({ x: 1, z: 0, heading: 0 }, 'sedan');
    const burst: number[] = [];
    for (let z = 0; z < 20; z += 0.15) {
      car.z = z;
      spikes.update([strip], car, (wheel) => { burst.push(wheel); car.shot('tyre', 0, 0, wheel); });
    }
    expect(burst).toEqual([0, 1, 2, 3]);
    // Por fuera de la tira no pasa nada.
    const other = new Vehicle({ x: 6, z: 10, heading: 0 }, 'sedan');
    spikes.update([strip], other, () => { throw new Error('no debía pincharse'); });
  });
});

describe('salidas de los coches patrulla', () => {
  it('acuden aunque la calle quede lejos del jugador, y no siempre por la misma', () => {
    const { traffic } = town({});
    const car = traffic.cars[0]!;
    const from = new Set<string>();
    for (let i = 0; i < 12; i += 1) {
      car.out = false;
      expect(traffic.launch(car, true, { x: 0, z: 0, r: 130 })).toBe(true);
      from.add(`${Math.round(car.car.x / 25)},${Math.round(car.car.z / 25)}`);
    }
    expect(from.size).toBeGreaterThanOrEqual(3);
  });
});

describe('agentes muertos dentro del coche', () => {
  const ready = () => {
    const s = town({ x: 0, z: 32 });
    s.run(3, 0);
    const { t } = s.patrols.units.find((u) => u.t.out)!;
    return { ...s, t, driver: t.driver!, mate: t.mate! };
  };

  it('se quedan en su asiento aunque el coche tenga que parar junto al sospechoso', () => {
    const { t, driver, mate, npcs, run, patrols } = ready();
    npcs.damageAgent(driver, 200);
    npcs.damageAgent(mate, 200);
    run(20, 2);
    expect([driver.seat, mate.seat]).toEqual([t.car, t.car]);
    expect([t.driver, t.mate]).toEqual([driver, mate]);
    expect(npcs.agents).not.toContain(driver);
    expect(npcs.agents).not.toContain(mate);
    expect(patrols.manned(t.car)).toBe(false);
    expect(patrols.aboard).not.toContain(driver);
  });

  it('el compañero vivo sale solo y no vuelve a un coche sin conductor', () => {
    const { t, driver, mate, npcs, run, patrols } = ready();
    npcs.damageAgent(driver, 200);
    run(4, 2);
    expect(mate.seat).toBeUndefined();
    expect(npcs.agents).toContain(mate);
    expect(driver.seat).toBe(t.car);
    expect(patrols.ride(mate)).toBeNull();
  });

  it('con el compañero muerto, el conductor baja y lo deja en el coche', () => {
    const { t, driver, mate, npcs, traffic } = ready();
    npcs.damageAgent(mate, 200);
    t.car.speed = 0;
    expect(traffic.unload(t)).toEqual([driver]);
    expect(mate.seat).toBe(t.car);
  });

  it('al que matan sin haberse levantado vuelve a quedar sentado; si ya estaba fuera, cae en la calle', () => {
    for (const [wait, stays] of [[0.2, true], [1.3, false]] as const) {
      const { t, driver, npcs, patrols, traffic, run } = ready();
      t.car.speed = 0;
      patrols.deploy(t.car);
      expect(npcs.agents).toContain(driver);
      expect(traffic.rising(t.car)).toContain(driver);
      run(wait, 2);
      npcs.damageAgent(driver, 200);
      run(0.2, 2);
      expect(driver.seat === t.car).toBe(stays);
      expect(npcs.agents.includes(driver)).toBe(!stays);
      expect(driver.leaving).toBeUndefined();
    }
  });
});
