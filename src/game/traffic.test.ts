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
import { bayOf, SWING, swingPose, Traffic, trafficAt, type RoadUser } from './traffic';
import { footCollisionWorld, NUDGE, Vehicle } from './vehicle';
import { nearestOnRoad, Route } from '../core/roads';
import { Signals } from '../core/signals';
import { signalsOf } from '../world/signalPosts';
import { CACERES } from '../world/zones/caceres';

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

describe('Atascos en Cáceres', () => {
  it.each([[614, -790, 3], [614, -790, 21], [480, -845, 8]])('ningún coche se queda encajado con otro junto a %i, %i', (cx, cz, seed) => {
    const city = new World(new Materials(), CACERES);
    city.updateChunks(cx, cz);
    const outer = {
      collide: (x: number, z: number, r: number, floor: number) => city.touches(x, z, r, floor), groundAt: (x: number, z: number) => city.groundAt(x, z), contains: (x: number, z: number) => city.contains(x, z),
      stairHeightAt: (x: number, z: number, y: number) => city.stairHeightAt(x, z, y), maxFloorAt: (x: number, z: number) => city.maxFloorAt(x, z), stepsAt: (x: number, z: number) => city.stepsAt(x, z),
    };
    let list: Vehicle[] = [];
    let t = 0;
    const off = (x: number, z: number): number => Math.hypot(x - cx, z - cz);
    // Quien mira está en el centro: ahí nadie desaparece para arreglar un atasco.
    const traffic: Traffic = new Traffic(12, CACERES.roads, outer, () => list, {
      honk() {}, bail() {}, struck() {}, crashed() {}, hidden: (x, z) => t < 3 || off(x, z) > 55, renew: (c, at) => { c.renew(at); c.settle(city); }, inRange: (x, z, m) => off(x, z) < (m ? 95 : 80),
    }, seed, undefined, 0);
    traffic.signals = new Signals(signalsOf(CACERES).plan);
    let worst = 0;
    for (; t < 120; t += DT) {
      list = traffic.cars.filter((c) => c.out).map((c) => c.car);
      traffic.signals.advance(DT);
      traffic.update(DT, 12, [], { x: 9999, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 });
      worst = Math.max(worst, ...traffic.cars.filter((c) => c.out).map((c) => c.jam));
    }
    expect(worst).toBeLessThan(30);
  }, 60000);
});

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
    run(6);
    expect(Math.abs(car.speed)).toBeLessThan(0.1);
    expect(Math.hypot(car.x - me.x, car.z - me.z)).toBeGreaterThan(2.4);
    expect(log.player).toBe(0);
    expect(log.honks).toBeGreaterThan(0);
    me.onFoot = false;
    run(4);
    expect(car.speed).toBeGreaterThan(2);
  });

  it('el de mal genio, harto de esperar, avisa y lo embiste', () => {
    const { traffic, run, me, log } = town(1);
    run(3);
    const t = traffic.cars[0]!;
    t.nerve = 0.95;
    const { car } = t;
    Object.assign(me, { onFoot: true, x: car.x + Math.sin(car.heading) * 9, z: car.z + Math.cos(car.heading) * 9 });
    // Antes aguanta un rato: da tiempo de sobra a quitarse.
    run(6);
    expect(log.player).toBe(0);
    let warned = -1;
    run(14, (at) => { if (t.ram > 0 && warned < 0) warned = at; if (log.player) me.onFoot = false; });
    expect(warned).toBeGreaterThan(0);
    expect(log.player).toBeGreaterThan(0);
    const { x, z } = car;
    run(6);
    expect(Math.hypot(car.x - x, car.z - z)).toBeGreaterThan(5);
  });

  it('a quien sacan a tirones acaba en el suelo, fuera del coche, y luego se levanta', () => {
    const { traffic, npcs, run } = town(1);
    run(3);
    const { car, driver } = traffic.cars[0]!;
    car.speed = 0;
    traffic.evict(car, true);
    const still = { x: driver!.x, z: driver!.z };
    npcs.update(DT, world);
    // Mientras sale por la puerta no echa a andar.
    expect({ x: driver!.x, z: driver!.z }).toEqual(still);
    let fell = 0;
    for (let s = 0; s < 1.2; s += DT) { npcs.update(DT, world); fell = Math.max(fell, driver!.down); }
    expect(fell).toBeGreaterThan(1.5);
    for (let s = 0; s < 4; s += DT) npcs.update(DT, world);
    expect(driver!.down).toBe(0);
    expect(driver!.alive).toBe(true);
    expect(driver!.leaving).toBeFalsy();
  });

  it('si no se aparta, al rato lo rodea sin tocarlo', () => {
    const { traffic, run, me, log } = town(1);
    run(3);
    traffic.cars[0]!.nerve = 0.2;
    const { car } = traffic.cars[0]!;
    Object.assign(me, { onFoot: true, x: car.x + Math.sin(car.heading) * 9, z: car.z + Math.cos(car.heading) * 9 });
    const start = { x: car.x, z: car.z };
    run(30);
    expect(Math.hypot(car.x - start.x, car.z - start.z)).toBeGreaterThan(14);
    expect(log.player).toBe(0);
  });

  it('el que no puede salir se retira cuando nadie lo ve', () => {
    const { traffic, run, extra, log } = town(1);
    run(3);
    const t = traffic.cars[0]!;
    const { car, driver } = t;
    // Encerrado por delante y por detrás, de lado a lado.
    for (const ahead of [6, -6]) for (const side of [-3.6, -1.8, 0, 1.8, 3.6]) {
      extra.push(new Vehicle({ x: car.x + Math.sin(car.heading) * ahead + Math.cos(car.heading) * side, z: car.z + Math.cos(car.heading) * ahead - Math.sin(car.heading) * side, heading: car.heading }));
    }
    run(20);
    expect(t.driver).toBe(driver);
    run(25);
    expect(driver!.active).toBe(false);
    expect(log.crashes).toBe(0);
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

  it('con el conductor muerto el coche se detiene, y los demás lo rodean', () => {
    const { traffic, run } = town(3);
    run(6);
    const hit = traffic.cars.find((t) => t.driver)!;
    hit.driver!.alive = false;
    run(4);
    expect(hit.car.speed).toBe(0);
    expect(hit.driver!.seat).toBe(hit.car);
    traffic.alarm(hit.car.x, hit.car.z);
    expect(hit.driver!.say).toBeUndefined();
    const { x, z } = hit.car;
    run(60);
    expect(Math.hypot(hit.car.x - x, hit.car.z - z)).toBeLessThan(0.3);
    for (const t of traffic.cars) if (t !== hit && t.driver) expect(t.jam).toBeLessThan(25);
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

describe('Coches de los vecinos', () => {
  const bays = PROTOTIPO.parking.map((at) => bayOf(PROTOTIPO.roads, at));

  it('todas las plazas tienen calle al lado y se entra y se sale sin rozar nada', () => {
    bays.forEach((bay, i) => {
      expect(bay, `plaza ${i}`).not.toBeNull();
      const others = [PROTOTIPO.car, ...PROTOTIPO.parking.filter((_, k) => k !== i)].map((at) => new Vehicle(at));
      for (let s = 0; s <= SWING; s += 0.2) {
        const p = swingPose(bay!, s);
        expect(Math.abs(p.steer)).toBeLessThan(0.75);
        for (const c of [-1.1, 0, 1.1]) {
          const x = p.x + Math.sin(p.heading) * c;
          const z = p.z + Math.cos(p.heading) * c;
          expect(world.collide(x, z, 0.95, 0), `plaza ${i} a ${s.toFixed(1)} m`).toBe(false);
          expect(others.some((o) => o.collides(x, z, 0.93)), `plaza ${i} a ${s.toFixed(1)} m`).toBe(false);
        }
      }
      // Acaba en el carril y mirando hacia donde se circula.
      expect(swingPose(bay!, SWING).heading).toBeCloseTo(bay!.heading, 5);
    });
  });

  it('el dueño sale de su plaza, da una vuelta, aparca y se baja', () => {
    const npcs = new NpcManager();
    const out: NpcAgent[] = [];
    let hits = 0;
    let crashes = 0;
    let list: Vehicle[] = [];
    let id = 100;
    const traffic: Traffic = new Traffic(3, PROTOTIPO.roads, world, () => list, {
      honk() {}, bail() {}, struck: (h) => { hits += h.length; }, crashed: () => { crashes += 1; }, hidden: () => true,
      renew: (car, at) => { car.renew(at); car.settle(world); },
      alight: (driver) => { out.push(driver); npcs.adopt(driver); },
      claim: () => npcs.spawn((id += 1), [{ x: 0, z: 0 }]),
    }, 4, { bays: PROTOTIPO.parking, owned: 5 });
    const me: RoadUser = { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };
    const run = (seconds: number): void => {
      for (let t = 0; t < seconds; t += DT) {
        list = [new Vehicle(PROTOTIPO.car), ...traffic.cars.filter((c) => c.out).map((c) => c.car)];
        traffic.update(DT, 12, [], me);
      }
    };
    run(1);
    const mine = traffic.cars.filter((t) => t.owned);
    expect(mine).toHaveLength(5);
    expect(mine.every((t) => t.stage === 'parked' && t.owner?.car === t.car)).toBe(true);
    expect(new Set(mine.map((t) => t.bay)).size).toBe(5);
    for (const t of mine.slice(0, 3)) expect(traffic.board(t.owner!, t.car)).toBe(true);
    let driven = 0;
    for (let i = 0; i < 300 && out.length < 3; i += 1) {
      run(1);
      driven = Math.max(driven, mine.filter((t) => t.stage === 'drive' && t.driver).length);
    }
    expect(driven).toBe(3);
    expect(out).toHaveLength(3);
    expect(crashes).toBe(0);
    expect(hits).toBe(0);
    for (const t of mine) {
      expect(t.stage).toBe('parked');
      expect(t.driver).toBeNull();
      const bay = traffic.bays[t.bay]!;
      expect(Math.hypot(t.car.x - bay.x, t.car.z - bay.z)).toBeLessThan(0.05);
    }
    for (const a of out) expect(a.seat).toBeUndefined();
  }, 20000);

  it('tras un toque se baja a mirar el coche y puede volver a subirse', () => {
    const { traffic, run, npcs } = town(1);
    const got: boolean[] = [];
    (traffic as unknown as { hooks: { alight(a: NpcAgent, c: Vehicle, upset: boolean): void } }).hooks.alight = (a, _, upset) => { got.push(upset); npcs.adopt(a); };
    run(3);
    const { car, driver } = traffic.cars[0]!;
    traffic.bumped(car, 0.3);
    run(3);
    expect(got).toEqual([true]);
    expect(driver!.seat).toBeUndefined();
    npcs.remove(driver!);
    expect(traffic.board(driver!, car)).toBe(true);
    run(6);
    expect(car.speed).toBeGreaterThan(1);
  });
});

describe('modelos sin descargar', () => {
  it('no sale a la calle ningún coche que aún no se puede dibujar', () => {
    const open = { collide: () => false, groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0 };
    let ready = false;
    const traffic: Traffic = new Traffic(3, PROTOTIPO.roads, open, () => [], {
      honk() {}, bail() {}, struck() {}, crashed() {}, hidden: () => true, renew: (car, at) => car.renew(at), ready: () => ready,
    }, 4);
    const me: RoadUser = { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };
    const run = (): number => {
      for (let t = 0; t < 10; t += DT) traffic.update(DT, 12, [], me);
      return traffic.cars.filter((c) => c.out).length;
    };
    expect(run()).toBe(0);
    ready = true;
    expect(run()).toBeGreaterThan(0);
  });
});

describe('sirenas', () => {
  /** Una calle ancha de ida y vuelta, sin nada a los lados. */
  const open = { collide: () => false, groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0, stepsAt: () => false };
  const net = { nodes: [{ x: 0, z: -300 }, { x: 0, z: 0 }, { x: 0, z: 300 }, { x: 300, z: 0 }], links: [[0, 1], [1, 0], [1, 2], [2, 1], [1, 3], [3, 1]].map(([from, to]) => ({ from: from!, to: to!, speed: 9, side: 1.6 })) };
  function street() {
    let list: Vehicle[] = [];
    const traffic: Traffic = new Traffic(3, net, open as never, () => list, {
      honk() {}, bail() {}, struck() {}, crashed() {}, hidden: () => true, renew: (c, at) => { c.renew(at); },
    }, 4, undefined, 1);
    const put = (t: (typeof traffic.cars)[number], link: number, along: number, goal: { x: number; z: number }): void => {
      if (!t.out) traffic.launch(t, true);
      t.route = new Route(net, link, () => 0.5);
      t.route.along = along;
      t.route.head(nearestOnRoad(net, goal));
      const at = t.route.at(0);
      t.car.renew({ x: at.x, z: at.z, heading: Math.atan2(at.dx, at.dz) });
      t.car.speed = 7;
      Object.assign(t, { side: 0, wanted: 0 });
    };
    const run = (seconds: number, each?: (t: number) => void): void => {
      for (let t = 0; t < seconds; t += DT) {
        list = traffic.cars.filter((c) => c.out).map((c) => c.car);
        traffic.update(DT, 12, [], { x: 0, z: 900, onFoot: false, aiming: false, dirX: 0, dirZ: 1 });
        each?.(t);
      }
    };
    return { traffic, put, run };
  }

  it('los de su sentido y los de frente se arriman y paran hasta que pasa', () => {
    const { traffic, put, run } = street();
    const unit = traffic.cars.find((t) => t.unit > 0)!;
    const [same, facing] = traffic.cars.filter((t) => !t.unit);
    run(0.1);
    put(unit, 0, 20, { x: 0, z: 290 });
    put(same!, 0, 80, { x: 0, z: 290 });
    put(facing!, 1, 80, { x: 0, z: -290 });
    unit.siren = true;
    const least = new Map([[same!, 9], [facing!, 9]]);
    const aside = new Map([[same!, 0], [facing!, 0]]);
    let passed = -1;
    const after = new Map([[same!, 0], [facing!, 0]]);
    run(25, (t) => {
      if (passed >= 0) for (const o of [same!, facing!]) after.set(o, Math.max(after.get(o)!, o.car.speed));
      for (const o of [same!, facing!]) {
        least.set(o, Math.min(least.get(o)!, Math.abs(o.car.speed)));
        aside.set(o, Math.min(aside.get(o)!, o.side));
      }
      if (passed < 0 && unit.car.z > same!.car.z + 3) passed = t;
    });
    for (const o of [same!, facing!]) {
      expect(least.get(o)).toBeLessThan(0.3);
      expect(aside.get(o)).toBeLessThan(-1.2);
      // Ya ha pasado: vuelven a lo suyo.
      expect(o.way).toBe('none');
      expect(after.get(o)).toBeGreaterThan(4);
    }
    expect(passed).toBeGreaterThan(0);
    expect(passed).toBeLessThan(16);
  });

  it('en un cruce se espera a que pase', () => {
    const { traffic, put, run } = street();
    const unit = traffic.cars.find((t) => t.unit > 0)!;
    const side = traffic.cars.find((t) => !t.unit)!;
    run(0.1);
    put(unit, 0, 262, { x: 0, z: 290 });
    put(side, 5, 275, { x: 0, z: 290 });
    unit.siren = true;
    let first = true;
    run(8, () => { if (unit.car.z < 2 && side.car.x < 3) first = false; });
    expect(first).toBe(true);
    expect(unit.car.z).toBeGreaterThan(10);
  });
});
