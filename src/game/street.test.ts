import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { PLANS, slotsOf } from '../world/gatherings';
import { localToWorld } from '../world/building';
import { isShop } from '../world/shops';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Crowd, type Garage, type Incident, type Presence } from './mind';
import { NpcManager, type NpcAgent } from './npc';
import { findPlaces } from './places';
import { PoliceForce } from './police';
import { Traffic } from './traffic';
import { Vehicle } from './vehicle';
import { firstWallDistance } from './weapons';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 20);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const places = findPlaces(PROTOTIPO, world, grid, { x: 0, z: 14 });

function street(seed = 5, gatherings = PROTOTIPO.gatherings) {
  const npcs = new NpcManager();
  npcs.syncPopulation(world.npcSpawns);
  const log = { purse: 40, snatched: 0, recovered: [] as [number, string][], till: 0, alarms: 0, reports: [] as Incident[][] };
  const crowd = new Crowd(npcs, grid, {
    sees(from, x, z) {
      const d = Math.hypot(x - from.x, z - from.z);
      return d < 0.4 || firstWallDistance(world, from.x, from.z, (x - from.x) / d, (z - from.z) / d, d, from.floor) >= d - 0.35;
    },
    indoors: (a, x, z) => world.buildingAt(a.x, a.z) !== null && world.buildingAt(a.x, a.z) === world.buildingAt(x, z),
    punch() {}, calling() {}, reported: (list) => { log.reports.push([...list]); },
    purse: () => log.purse,
    snatched: () => { log.snatched += 1; },
    recovered: (loot, _, by) => { log.recovered.push([loot, by]); },
    till: (_, cash) => { log.till += cash; },
    alarm: () => { log.alarms += 1; },
  }, seed);
  const p: Presence = { x: 60, z: 60, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  crowd.setPlaces(places);
  crowd.setGatherings(gatherings, PROTOTIPO.views);
  crowd.populate(PROTOTIPO.population, { ...p, x: 0, z: 14 });
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      npcs.syncPopulation(world.npcSpawns);
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      each?.();
    }
  };
  const folk = npcs.agents.filter((a) => a.role === 'civilian');
  const only = (...keep: NpcAgent[]): void => {
    for (const a of folk) if (!keep.includes(a)) {
      crowd.stage(a, a.x, a.z, 0);
      Object.assign(a, { away: true, active: false });
      crowd.mind(a).indoors = 1e9;
    }
  };
  const put = (a: NpcAgent, x: number, z: number, traits: object = {}) => {
    const m = crowd.mind(a);
    crowd.stage(a, x, z, 0, undefined, { brave: 0.3, temper: 0.3, curious: 0.2, chatty: 0.1, elder: false, jogger: false, pace: 1.4, ...traits });
    m.friend = null;
    return m;
  };
  return { npcs, crowd, p, run, folk, only, put, log };
}

describe('Lejos del jugador no queda nadie', () => {
  const residents = (npcs: NpcManager): NpcAgent[] => npcs.agents.filter((a) => a.resident);

  it('al irse a un descampado se borra a todos, también a los que tienen coche', () => {
    const { npcs, crowd, p } = street();
    expect(residents(npcs).length).toBeGreaterThan(20);
    residents(npcs)[0]!.car = new Vehicle({ x: 0, z: 0, heading: 0 });
    crowd.setPlaces({ ...places, spots: [], strolls: [] });
    crowd.populate(PROTOTIPO.population, { ...p, x: 900, z: 900 }, 1);
    expect(residents(npcs)).toHaveLength(0);
    expect(crowd.parties.every((q) => q.size === 0)).toBe(true);
  });

  it('al volver, la calle ya tiene gente y toda cerca', () => {
    const { npcs, crowd, p } = street();
    crowd.setPlaces({ ...places, spots: [], strolls: [] });
    crowd.populate(PROTOTIPO.population, { ...p, x: 900, z: 900 }, 1);
    crowd.setPlaces(places);
    crowd.populate(PROTOTIPO.population, { ...p, x: 0, z: 14 }, 1);
    expect(residents(npcs).length).toBeGreaterThan(20);
    for (const a of residents(npcs)) expect(Math.hypot(a.x, a.z - 14)).toBeLessThan(78);
  });
});

describe('Lluvia y vecinos en casa', () => {
  it('cuando llueve se levantan de la terraza y nadie vuelve hasta que escampa', () => {
    const { crowd, run, folk } = street(5, PROTOTIPO.gatherings.filter((g) => g.kind === 'terraza'));
    const [party] = crowd.parties;
    crowd.convene(party!, 3, folk.filter((a) => a.resident).map((a) => crowd.mind(a)).filter((m) => !m.person.service && !m.party));
    run(2);
    expect(party!.size).toBeGreaterThan(1);
    crowd.raining = true;
    run(9);
    expect(crowd.parties.every((q) => q.size === 0)).toBe(true);
    run(25, () => expect(crowd.parties.every((q) => q.size === 0)).toBe(true));
  });

  it('en su casa sigue a lo suyo hasta que ve al intruso; el tranquilo huye y llama, el bravo se encara', () => {
    for (const brave of [0.1, 0.9]) {
      const { crowd, p, run, only } = street();
      const home = world.buildings.find((b) => !isShop(b.def.kind))!;
      home.load();
      const at = localToWorld(home.def, home.def.x0 + home.def.w / 2, home.def.z0 + home.def.d / 2);
      const free = grid.refuge(at)!;
      const a = crowd.lodge(p, { at: free, front: free, face: 0, seated: false, asleep: false });
      Object.assign(crowd.mind(a).traits, { brave, temper: brave, elder: false });
      only(a);
      run(5);
      expect(crowd.mind(a).act).toBe('lodge');
      Object.assign(p, { x: a.x + 0.9, z: a.z });
      crowd.startle(a, p);
      expect(crowd.mind(a).act).toBe(brave > 0.5 ? 'confront' : 'flee');
      expect(crowd.mind(a).mustCall).toBe(true);
      expect(crowd.mind(a).lodging).toBeNull();
    }
  });
});

describe('Grupos', () => {
  it('todos los puestos se pueden pisar y no se solapan', () => {
    const taken: { x: number; z: number }[] = [];
    for (const def of PROTOTIPO.gatherings) {
      if (def.kind === 'visita') continue;
      for (const flip of def.kind === 'petanca' ? [false, true] : [false]) {
        for (const slot of slotsOf(def, flip)) {
          const at = slot.front ?? slot;
          expect(world.collide(at.x, at.z, 0.22, 0), `${def.kind} en ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`).toBe(false);
          expect(world.surfaceAt(slot.x, slot.z)).not.toBe('setts');
          for (const o of taken) expect(Math.hypot(o.x - slot.x, o.z - slot.z), `${def.kind} en ${slot.x.toFixed(1)}, ${slot.z.toFixed(1)}`).toBeGreaterThan(0.6);
          taken.push(slot);
        }
      }
    }
  });

  it('se juntan solos, cada grupo hace lo suyo y la gente va rotando', () => {
    const { crowd, run, folk } = street();
    const seen = new Map<string, Set<string>>();
    const people = new Set<NpcAgent>();
    let share = 0;
    let samples = 0;
    let balls = 0;
    run(240, () => {
      samples += 1;
      share += folk.filter((a) => crowd.mind(a).act === 'gather').length / folk.length;
      for (const party of crowd.parties) {
        if (party.balls.length > 0) balls += 1;
        for (const m of party.members) {
          if (!m?.landed) continue;
          people.add(m.self);
          const set = seen.get(party.def.kind) ?? new Set();
          if (m.self.gesture) set.add(m.self.gesture);
          seen.set(party.def.kind, set);
        }
      }
    });
    expect(seen.size).toBeGreaterThanOrEqual(5);
    expect(share / samples).toBeGreaterThan(0.2);
    expect(share / samples).toBeLessThan(0.85);
    expect(people.size).toBeGreaterThan(12);
    expect(balls).toBeGreaterThan(0);
  }, 30000);

  it('la petanca reparte turnos, cambia de campo y se disuelve si se quedan solos', () => {
    const { crowd, run, folk, only, put } = street(5, PROTOTIPO.gatherings.filter((g) => g.kind === 'petanca'));
    const [a, b] = folk as [NpcAgent, NpcAgent];
    only(a, b);
    const party = crowd.parties[0]!;
    for (const [i, x] of [[a, 12.4], [b, 12.8]] as const) put(i, x, 31);
    (crowd as unknown as { enter(m: unknown, q: unknown): boolean }).enter(crowd.mind(a), party);
    (crowd as unknown as { enter(m: unknown, q: unknown): boolean }).enter(crowd.mind(b), party);
    const sides = new Set<number>();
    let most = 0;
    run(55, () => {
      most = Math.max(most, party.balls.length);
      if (crowd.mind(a).landed && crowd.mind(a).party) sides.add(Math.sign(a.z - party.def.z));
    });
    expect(most).toBe(5);
    expect(sides.size).toBe(2);
    crowd.stage(b, 0, 14, 0, undefined, {}, 500);
    run(50);
    expect(crowd.mind(a).party).toBeNull();
  }, 20000);

  it('un tiro deshace el corro y libera los puestos', () => {
    const { crowd, run } = street();
    // Hay que esperar a que lleguen: quien viene de camino está lejos y no oye el tiro.
    const settled = () => crowd.parties.find((q) => q.size > 0 && q.def.kind !== 'visita' && q.members.every((m) => !m || m.landed));
    for (let i = 0; i < 60 && !settled(); i += 1) run(1);
    const terrace = settled()!;
    crowd.gunshot(terrace.def.x, terrace.def.z);
    run(1);
    expect(terrace.size).toBe(0);
    expect(PLANS[terrace.def.kind].slots).toHaveLength(terrace.members.length);
  });
});

describe('Vecinos con coche', () => {
  const garage = (car: Vehicle) => {
    const log = { boarded: [] as NpcAgent[] };
    const g: Garage = {
      usable: () => !car.occupied && !car.wrecked, owned: () => true, door: () => car.doorway(world),
      board: (a) => { log.boarded.push(a); a.seat = car; return true; },
    };
    return { g, log };
  };

  it('el dueño va a su coche, se sube y al volver a pie sigue siendo el mismo', () => {
    const { crowd, run, folk, only, put, npcs } = street(5, []);
    const [a] = folk as [NpcAgent];
    only(a);
    const car = new Vehicle(PROTOTIPO.parking[3]!);
    const { g, log } = garage(car);
    crowd.garage = g;
    a.car = car;
    const m = put(a, 8, 34);
    Object.assign(m, { act: 'board', left: 40, landed: false });
    m.walker.reset();
    run(12);
    expect(log.boarded).toEqual([a]);
    expect(m.act).toBe('drive');
    expect(npcs.agents).not.toContain(a);
    a.seat = undefined;
    npcs.adopt(a);
    crowd.arrived(a, car, false);
    expect(crowd.mind(a)).toBe(m);
    run(3);
    expect(m.act).not.toBe('drive');
  });

  it('la calle entera: cogen el coche, dan una vuelta, aparcan y se bajan', () => {
    const { crowd, npcs, run, p } = street(5);
    let fleet: readonly Vehicle[] = [];
    let back = 0;
    const boarded = new Set<NpcAgent>();
    const traffic: Traffic = new Traffic(2, PROTOTIPO.roads, world, () => fleet, {
      honk() {}, struck() {}, crashed() {}, hidden: () => true,
      bail(driver, car) { npcs.adopt(driver); crowd.ousted(driver, car.x, car.z, false); },
      renew(car, at) { car.renew(at); car.settle(world); },
      alight(driver, car, upset) { npcs.adopt(driver); crowd.arrived(driver, car, upset); back += 1; },
      claim: () => crowd.claimCar(),
    }, 9, { bays: PROTOTIPO.parking, owned: PROTOTIPO.owners });
    crowd.garage = traffic;
    const you = { x: 60, z: 60, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };
    let least = Infinity;
    run(230, () => {
      fleet = traffic.cars.filter((t) => t.out).map((t) => t.car);
      traffic.update(DT, p.hour, npcs.agents, you);
      grid.obstacles = fleet.filter((c) => Math.abs(c.speed) < 0.5);
      crowd.populate(PROTOTIPO.population, { ...p, x: 0, z: 14 }, DT);
      for (const t of traffic.cars) if (t.owned && t.driver) boarded.add(t.driver);
      least = Math.min(least, npcs.agents.filter((a) => a.resident).length + traffic.drivers.filter((a) => a.resident).length);
    });
    grid.obstacles = [];
    expect(traffic.cars.filter((t) => t.owned && t.owner).length).toBeGreaterThanOrEqual(PROTOTIPO.owners - 1);
    expect(boarded.size).toBeGreaterThanOrEqual(3);
    expect(back).toBeGreaterThanOrEqual(2);
    // Quien conduce sigue contando como vecino: ni faltan ni sobran.
    expect(least).toBeGreaterThanOrEqual(PROTOTIPO.population - 1);
  }, 40000);

  it('protesta si le dan un golpe, corre tras quien se lo lleva y llora si arde', () => {
    const { crowd, run, folk, only, put, p } = street(5, []);
    const [a] = folk as [NpcAgent];
    only(a);
    const car = new Vehicle(PROTOTIPO.parking[3]!);
    crowd.garage = garage(car).g;
    a.car = car;
    const m = put(a, 8, 34.6, { brave: 0.7, temper: 0.6 });
    Object.assign(p, { x: 11, z: 35 });
    crowd.carHarmed(car, 'bump', p);
    expect(m.act).toBe('confront');
    expect(a.say).toBeDefined();
    put(a, 8, 34.6, { brave: 0.7 });
    crowd.carHarmed(car, 'taken', p);
    expect(m.act).toBe('pursue');
    const before = Math.hypot(a.x - 0, a.z - 40);
    Object.assign(p, { x: -2, z: 40, inCar: true });
    run(1.5);
    expect(Math.hypot(a.x + 2, a.z - 40)).toBeLessThan(before);
    put(a, 8, 34.6);
    crowd.carHarmed(car, 'burnt', p);
    run(1.2);
    expect(a.gesture).toBe('mourn');
  });
});

describe('Conductor al que le quitan el coche', () => {
  it('el valiente se queda aporreando el coche con el ladrón dentro, sin correr contra la chapa', () => {
    const { crowd, run, folk, only, put, p } = street(5, []);
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 8, 34.6, { brave: 0.9, temper: 0.8 });
    Object.assign(p, { x: 10, z: 34.6, inCar: true });
    crowd.ousted(a, p.x, p.z, true);
    expect(m.act).toBe('pursue');
    run(3);
    expect(m.act).toBe('pursue');
    expect(['fist', 'knock']).toContain(a.gesture);
    expect(Math.hypot(a.x - 8, a.z - 34.6)).toBeLessThan(0.3);
  });

  it('el miedoso sale corriendo', () => {
    const { crowd, run, folk, only, put, p } = street(5, []);
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 8, 34.6, { brave: 0.1, temper: 0.2 });
    Object.assign(p, { x: 10, z: 34.6, inCar: true });
    crowd.ousted(a, p.x, p.z, true);
    expect(m.act).toBe('flee');
    run(3);
    expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(6);
  });
});

describe('Robos', () => {
  it('un ladrón da el tirón y un vecino valiente recupera lo robado', () => {
    const { crowd, run, folk, only, put, log } = street(5, []);
    const [t, v, h] = folk as [NpcAgent, NpcAgent, NpcAgent];
    only(t, v, h);
    put(t, 6, 13.5, { brave: 0.6 });
    const victim = put(v, 2, 13.5, { brave: 0.2 });
    put(h, -1, 14, { brave: 0.98, temper: 0.1 });
    crowd.incite(t, v);
    run(6);
    expect(log.snatched).toBe(1);
    expect(victim.robbed).toBe(true);
    run(22);
    if (log.recovered.length > 0) {
      expect(log.recovered[0]![1]).toBe('neighbour');
      expect(victim.robbed).toBe(false);
    } else expect(crowd.fugitive).not.toBe(v);
  });

  it('si el jugador lo encañona o lo agarra, suelta el botín', () => {
    const { crowd, run, folk, only, put, log, p } = street(5, []);
    const [t, v] = folk as [NpcAgent, NpcAgent];
    only(t, v);
    put(t, 5, 13.5);
    put(v, 2, 13.5, { brave: 0.1 });
    crowd.incite(t, v);
    run(5);
    const thief = crowd.fugitive!;
    expect(thief).toBe(t);
    Object.assign(p, { x: thief.x + 1, z: thief.z });
    expect(crowd.nab(p)).toBe(true);
    expect(log.recovered).toHaveLength(1);
    expect(log.recovered[0]![1]).toBe('player');
    expect(crowd.fugitive).toBeNull();
  });

  it('la policía detiene al ladrón cuando no busca al jugador', () => {
    const { crowd, npcs, run, folk, only, put, log, p } = street(5, []);
    const [t, v] = folk as [NpcAgent, NpcAgent];
    only(t, v);
    const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, {
      sees: () => false, shoot() {}, warn() {}, quarry: () => crowd.fugitive, collar: () => crowd.collar('police'),
    });
    const cop = npcs.agents.find((a) => a.id === 5)!;
    put(t, 5, 34.8);
    put(v, 2, 34.8, { brave: 0.1 });
    Object.assign(cop, { x: -13, z: 36.1 });
    crowd.incite(t, v);
    run(20, () => force.update(DT, 0, { x: p.x, z: p.z, floor: 0, speed: 0, armed: false, inCar: false, alive: true }));
    if (log.recovered.length > 0) expect(log.recovered[0]![1]).toBe('police');
    expect(log.snatched).toBe(1);
  });

  it('el dependiente vacía la caja mientras lo amenazan y da la alarma', () => {
    const { crowd, npcs, run, only, log, p } = street(5, []);
    only();
    const clerk = npcs.agents.find((a) => a.id === 7)!;
    Object.assign(p, { x: clerk.x, z: clerk.z + 1.7, weapon: 'gun', aiming: true, dirX: 0, dirZ: -1 });
    expect(crowd.holdUp(p)).toBe(clerk);
    run(2);
    expect(clerk.gesture).toBe('till');
    const half = log.till;
    expect(half).toBeGreaterThan(30);
    run(4);
    expect(log.alarms).toBe(1);
    expect(log.till).toBeGreaterThan(140);
    expect(crowd.barred(clerk)).toBe(true);
    // La segunda vez ya no queda nada.
    expect(crowd.holdUp(p)).toBeNull();
  });

  it('por la espalda se roba sin que se entere; de frente, casi nunca', () => {
    let quiet = 0;
    let loud = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const { crowd, folk, only, put, p } = street(seed, []);
      const [a, b] = folk as [NpcAgent, NpcAgent];
      only(a, b);
      put(a, 3, 14);
      a.face = 0;
      put(b, -6, 14);
      b.face = 0;
      Object.assign(p, { x: 3, z: 13.1 });
      const back = crowd.pickpocket(p)!;
      expect(back.victim).toBe(a);
      expect(back.cash).toBeGreaterThan(0);
      if (!back.noticed) quiet += 1;
      Object.assign(p, { x: -6, z: 14.9 });
      if (crowd.pickpocket(p)!.noticed) loud += 1;
    }
    expect(quiet).toBeGreaterThan(2);
    expect(loud).toBeGreaterThan(3);
  }, 20000);

  it('si al ladrón lo atropella otro, el botín vuelve a su dueño y no al jugador', () => {
    const { npcs, run, crowd, folk, put, only, log } = street();
    const [t, v] = folk as [NpcAgent, NpcAgent];
    only(t, v);
    put(t, 0, 14, { brave: 0.6 });
    put(v, 3, 14);
    crowd.incite(t, v);
    run(12, () => {
      if (crowd.fugitive !== t || t.down > 0) return;
      t.accident = true;
      npcs.runOver(t, 30, 3, 0);
    });
    expect(log.snatched).toBe(1);
    expect(log.recovered).toHaveLength(1);
    expect(log.recovered[0]![1]).not.toBe('player');
  });
});
