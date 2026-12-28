import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Crowd } from './mind';
import { Medics } from './medics';
import type { MedicHooks } from './medics';
import type { Ward } from '../world/zones/caceres-hospitales';
import { NpcManager, type NpcAgent } from './npc';
import { Patrols } from './patrol';
import { PoliceForce } from './police';
import { Traffic } from './traffic';
import { footCollisionWorld, type Vehicle } from './vehicle';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, -2);
const grid = new PathGrid(world, PROTOTIPO.bounds);

function town(hooks: Partial<MedicHooks> = {}, wards: Ward[] = []) {
  const npcs = new NpcManager();
  let list: Vehicle[] = [];
  const log = { called: 0, admitted: [] as NpcAgent[], bed: 0, landed: 0, gone: 0, siren: false, pump: 0 };
  const traffic: Traffic = new Traffic(0, PROTOTIPO.roads, world, () => list, {
    honk: () => {}, bail: () => {}, struck: () => {}, crashed: () => {}, hidden: () => true,
    renew: (car, to) => { car.renew(to); car.settle(world); },
  }, 9, undefined, 2, 0, true);
  const medics: Medics = new Medics(traffic, PROTOTIPO.roads, grid, npcs, {
    sees: () => true, hidden: () => true,
    landed: (a) => { log.landed += 1; npcs.adopt(a); },
    gone: (a) => { log.gone += 1; npcs.remove(a); },
    called: () => { log.called += 1; },
    admitted: (a) => { log.admitted.push(a); },
    ...hooks,
  }, wards);
  const crowdWorld = footCollisionWorld(world, () => list, (car) => Math.abs(car.speed) < 0.5);
  const run = (seconds: number, until: () => boolean = () => false): void => {
    for (let t = 0; t < seconds && !until(); t += DT) {
      list = traffic.cars.filter((c) => c.out).map((c) => c.car);
      grid.obstacles = list.filter((c) => Math.abs(c.speed) < 0.5);
      medics.update(DT);
      log.siren ||= medics.unit!.siren;
      if (npcs.agents.some((a) => a.gesture === 'pump')) log.pump += DT;
      if (medics.bed?.patient) log.bed += DT;
      traffic.update(DT, 12, npcs.agents, { x: 60, z: 60, onFoot: false, aiming: false, dirX: 0, dirZ: 1 });
      npcs.update(DT, crowdWorld, 500, 500);
    }
  };
  const fall = (id: number, x: number, z: number, role: 'civilian' | 'police' = 'civilian'): NpcAgent => {
    const a = npcs.spawn(id, [{ x, z }], 0, 1.4, role);
    npcs.damageAgent(a, 200, 1, 0);
    a.dead = 1;
    return a;
  };
  return { npcs, traffic, medics, log, run, fall };
}

describe('ambulancia', () => {
  it('no cuenta como patrulla ni circula por su cuenta', () => {
    const s = town();
    const patrols = new Patrols(s.traffic, PROTOTIPO.roads, { landed: () => {}, gone: () => {}, hidden: () => true });
    expect(s.medics.unit!.car.kind).toBe('ambulancia');
    expect(patrols.units).toHaveLength(2);
    s.run(20);
    expect(s.medics.unit!.out).toBe(false);
  });

  it('acude al aviso, se lleva a los caídos en camilla, uno por viaje, y se marcha', () => {
    const s = town();
    const one = s.fall(1, -4, -9);
    const two = s.fall(2, 2, -9);
    expect(s.medics.report(one)).toBe(true);
    expect(s.medics.report(one)).toBe(false);
    s.run(80, () => s.log.bed > 0);
    // Nadie se levanta en la calle: va tumbado, con la camilla.
    expect(s.medics.bed!.patient).toMatchObject({ alive: false, tended: true, litter: { rest: 1 } });
    s.run(300, () => s.log.admitted.length === 2);
    expect(s.log.called).toBe(1);
    expect(s.log.siren).toBe(true);
    expect(s.log.landed).toBe(4);
    expect(s.log.bed).toBeGreaterThan(4);
    expect(s.log.pump).toBeGreaterThan(4);
    expect(new Set(s.log.admitted)).toEqual(new Set([one, two]));
    s.run(60, () => !s.medics.unit!.out);
    for (const a of [one, two]) expect(s.npcs.agents).not.toContain(a);
    expect(s.medics.bed).toBeNull();
    expect(s.log.gone).toBe(4);
    expect(s.medics.unit!.out).toBe(false);
    expect(s.npcs.agents.filter((a) => a.role === 'medic')).toHaveLength(0);
  }, 90_000);

  it('en un hospital con urgencias lo entran por la puerta', () => {
    const roads = PROTOTIPO.roads;
    const [a, b] = [roads.nodes[roads.links[0]!.from]!, roads.nodes[roads.links[0]!.to]!];
    const stop = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const door = grid.refuge({ x: stop.x + 5, z: stop.z + 5 })!;
    const ward: Ward = { ...door, name: 'Hospital', to: 'al hospital', stop, bays: [] };
    const s = town({}, [ward]);
    const hurt = s.fall(1, -4, -9);
    s.medics.report(hurt);
    let near = Infinity;
    s.run(300, () => { if (hurt.litter?.bed) near = Math.min(near, Math.hypot(hurt.x - door.x, hurt.z - door.z)); return s.log.admitted.length === 1; });
    expect(s.log.admitted).toEqual([hurt]);
    expect(near).toBeLessThan(2.5);
    s.run(60, () => s.log.gone === 4);
    expect(s.log.gone).toBe(4);
  }, 90_000);

  it('si le roban la ambulancia con el herido dentro, se queda en la calle y se vuelve a avisar', () => {
    const s = town({ hidden: () => false });
    const hurt = s.fall(1, -4, -9);
    s.medics.report(hurt);
    s.run(150, () => s.medics.carrying === hurt && s.log.gone === 2);
    expect(s.npcs.agents).not.toContain(hurt);
    s.medics.unit!.car.occupied = true;
    s.run(1);
    expect(s.npcs.agents).toContain(hurt);
    expect(hurt).toMatchObject({ active: true, alive: false, tended: false });
    expect(hurt.litter).toBeUndefined();
  }, 60_000);

  it('la policía retira a los suyos al acabar, no a los paramédicos', () => {
    const s = town();
    s.medics.report(s.fall(1, -4, -9));
    s.run(110, () => s.log.landed === 2);
    const force = new PoliceForce(s.npcs, grid, PROTOTIPO.policeEntries, { sees: () => false, shoot: () => {}, warn: () => {}, hidden: () => true });
    for (let i = 0; i < 60; i += 1) force.update(DT, 0, { x: 90, z: 90, floor: 0, speed: 0, armed: false, inCar: false, alive: true });
    expect(s.npcs.agents.filter((a) => a.role === 'medic' && a.active)).toHaveLength(2);
  }, 40_000);

  it('un agente que da con un cuerpo la pide por radio', () => {
    const s = town();
    s.fall(1, -4, -9);
    s.run(3);
    expect(s.medics.open).toBe(0);
    const cop = s.npcs.spawn(9, [{ x: 0, z: -9 }], 0, 1.8, 'police');
    s.run(3);
    expect(s.medics.open).toBe(1);
    expect(cop.say?.text ?? '').not.toBe('');
  });

  it('nadie ocupa el sitio del herido mientras viene; si no hay por dónde llegar, se olvida', () => {
    const s = town({ danger: () => true });
    const a = s.fall(1, -4, -9);
    s.medics.report(a);
    s.run(60);
    expect(a.alive).toBe(false);
    expect(a.tended).toBe(true);
    const far = town({ roads: () => false });
    const b = far.fall(1, -4, -9);
    far.medics.report(b);
    far.run(12);
    expect(far.medics.open).toBe(0);
    expect(far.medics.report(b)).toBe(false);
  });

  it('bajo los tiros se agachan y no siguen hasta que acaban', () => {
    let shots = false;
    const s = town({ danger: () => shots });
    const a = s.fall(1, -4, -9);
    s.medics.report(a);
    s.run(110, () => s.log.landed === 2);
    shots = true;
    s.run(15);
    expect(a.alive).toBe(false);
    expect(s.npcs.agents.filter((m) => m.role === 'medic').every((m) => m.gesture === 'cower')).toBe(true);
    shots = false;
    s.run(90, () => s.log.admitted.length === 1);
    expect(s.log.admitted).toEqual([a]);
  }, 40_000);

  it('quien encuentra un cuerpo llama él mismo, y no llaman dos', () => {
    const s = town();
    let calls = 0;
    const crowd = new Crowd(s.npcs, grid, {
      sees: () => true, punch: () => {}, calling: () => {}, reported: () => {},
      needsMedic: (b) => !s.medics.known(b),
      medicCalled: (b, from) => { calls += 1; s.medics.report(b, from); },
    });
    const body = s.fall(1, -4, -9);
    for (let i = 0; i < 4; i += 1) s.npcs.spawn(20 + i, [{ x: -6 + i * 2, z: -7 }], 0, 1.4);
    for (let t = 0; t < 40 && calls === 0; t += DT) {
      crowd.update(DT, { x: 60, z: 60, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 });
      s.npcs.update(DT, world, 60, 60);
    }
    expect(calls).toBe(1);
    expect(s.medics.known(body)).toBe(true);
  }, 30_000);
});
