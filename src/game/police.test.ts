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
import { PoliceForce, WARNING_S, type Suspect } from './police';
import { Vehicle } from './vehicle';

const world = new World(new Materials(), PROTOTIPO);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const DT = 1 / 60;

function scene(suspect: Partial<Suspect>) {
  const npcs = new NpcManager();
  const cop = npcs.spawn(1, [{ x: -6, z: -9 }], 0, 1.8, 'police');
  const log = { shots: 0, warned: 0, firstShot: -1, arrest: false, most: 0 };
  let time = 0;
  const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, {
    sees: () => true,
    shoot: () => { log.shots += 1; if (log.firstShot < 0) log.firstShot = time; },
    warn: () => { log.warned += 1; },
  });
  const target: Suspect = { x: 2, z: -9, floor: 0, speed: 0, armed: false, inCar: false, alive: true, ...suspect };
  const run = (seconds: number, wanted: number): void => {
    for (let i = 0; i < seconds * 60 && !log.arrest; i += 1) {
      time += DT;
      log.arrest = force.update(DT, wanted, target).arrest;
      npcs.update(DT, world, target.x, target.z);
      log.most = Math.max(log.most, force.officers.length);
    }
  };
  return { npcs, cop, log, force, target, run };
}

describe('policía', () => {
  it('avisa antes de disparar a quien lleva un arma', () => {
    const s = scene({ armed: true });
    s.run(6, 3);
    expect(s.log.warned).toBe(1);
    expect(s.log.firstShot).toBeGreaterThan(WARNING_S);
    expect(s.log.shots).toBeGreaterThan(2);
    expect(s.log.arrest).toBe(false);
  });

  it('al ver un arma colgada se para a avisar y luego sigue su ronda', () => {
    const s = scene({});
    s.cop.waypoints.push({ x: 4, z: -9 });
    s.run(1, 0);
    s.force.admonish(s.cop, s.target);
    const from = { x: s.cop.x, z: s.cop.z };
    expect(s.cop.say?.text).toBeTruthy();
    s.run(2, 0);
    expect(Math.hypot(s.cop.x - from.x, s.cop.z - from.z)).toBeLessThan(0.3);
    s.run(5, 0);
    expect(s.cop.gesture).toBeUndefined();
    expect(Math.hypot(s.cop.x - from.x, s.cop.z - from.z)).toBeGreaterThan(1);
    expect(s.log.shots).toBe(0);
  });

  it('detiene sin tiros a quien guarda el arma', () => {
    const s = scene({ armed: true });
    s.run(1, 3);
    s.target.armed = false;
    s.run(8, 3);
    expect(s.log.shots).toBe(0);
    expect(s.log.arrest).toBe(true);
  });

  it('por algo leve se acerca a hablar y pone una multa', () => {
    const s = scene({ x: 2 });
    let fine = false;
    for (let i = 0; i < 20 * 60 && !fine; i += 1) {
      const step = s.force.update(DT, 1, s.target);
      expect(step.arrest).toBe(false);
      fine = step.fine;
      s.npcs.update(DT, world, s.target.x, s.target.z);
    }
    expect(fine).toBe(true);
    expect(s.cop.gun?.aiming ?? false).toBe(false);
    expect(s.log.shots).toBe(0);
  });

  it('a quien levanta las manos lo detiene sin disparar aunque sea grave', () => {
    const s = scene({ yields: true });
    s.run(15, 4);
    expect(s.log.arrest).toBe(true);
    expect(s.log.shots).toBe(0);
  });

  it('a quien está en la piscina lo saca desde el borde, sin tiros', () => {
    const s = scene({ afloat: true });
    s.run(12, 2);
    expect(s.log.arrest).toBe(true);
    // Sin llegar a pisar el agua.
    expect(Math.hypot(s.cop.x - s.target.x, s.cop.z - s.target.z)).toBeGreaterThan(3);
    expect(s.log.shots).toBe(0);
  });

  it('si lo pierde de vista lo busca, y al volver a verlo lo sabe', () => {
    const s = scene({ armed: true });
    let visible = true;
    Object.assign(s.force, { hooks: { sees: () => visible, shoot: () => {}, warn: () => {} } });
    s.run(1, 2);
    expect(s.force.unseen).toBe(0);
    visible = false;
    s.run(12, 2);
    expect(s.force.unseen).toBeGreaterThan(8);
    visible = true;
    s.run(6, 2);
    expect(s.force.unseen).toBeLessThan(6);
  });

  it('donde no entran coches llegan a pie por donde se les diga', () => {
    const s = scene({ armed: true });
    let asked = 0;
    Object.assign(s.force, { hooks: { sees: () => true, shoot: () => {}, warn: () => {}, motorised: () => false, entry: () => { asked += 1; return { x: 2, z: 16 }; } } });
    s.run(12, 3);
    expect(asked).toBeGreaterThan(0);
    expect(s.npcs.agents.some((a) => a.temporary && a.waypoints[0]!.z === 16)).toBe(true);
  });

  it('nadie da por perdido un sitio al que aún no ha llegado', () => {
    const s = scene({ x: 2, z: -9 });
    Object.assign(s.force, { hooks: { sees: () => false, shoot: () => {}, warn: () => {} } });
    s.force.tip(60, -9);
    s.force.update(DT, 2, s.target);
    expect(s.force.arrived).toBe(false);
    s.force.tip(s.cop.x + 3, s.cop.z);
    s.force.update(DT, 2, s.target);
    expect(s.force.arrived).toBe(true);
  });

  it('si un extremo de la ronda está ocupado, sigue por el otro', () => {
    const s = scene({ x: 40, z: 40 });
    const wall = { x: -6, z: -9 };
    for (let x = -30; x < 30 && !grid.blocked(wall); x += 0.5) for (let z = -30; z < 30 && !grid.blocked(wall); z += 0.5) if (grid.blocked({ x, z })) Object.assign(wall, { x, z });
    expect(grid.blocked(wall)).toBe(true);
    s.cop.waypoints = [{ x: -3, z: -9 }, wall];
    s.cop.waypointIndex = 1;
    s.run(0.2, 0);
    expect(s.cop.waypointIndex).toBe(0);
  });

  it('con más nivel llegan refuerzos y luego se retiran', () => {
    const s = scene({ armed: true });
    s.run(24, 5);
    expect(s.log.most).toBe(5);
    s.target.x = 200;
    s.run(1, 0);
    expect(s.force.officers.length).toBe(1);
  });

  it('encuentra el camino rodeando muros y por la escalinata', () => {
    const from = { x: 8, z: 1 };
    const to = { x: 8, z: 15 };
    expect(grid.straight(from, to)).toBe(false);
    const path = grid.find(from, to)!;
    expect(path).not.toBeNull();
    let last = from;
    for (const p of path) {
      expect(world.collide(p.x, p.z, 0.22, 0)).toBe(false);
      expect(Math.abs(world.groundAt(p.x, p.z) - world.groundAt(last.x, last.z))).toBeLessThan(0.8);
      last = p;
    }
    expect(Math.hypot(last.x - to.x, last.z - to.z)).toBeLessThan(0.6);
  });
});

describe('atropellos', () => {
  const drive = { throttle: 1, steer: 0, brake: false };
  const flat = { collide: () => false, stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 1, groundAt: () => 0 };

  it('golpea una vez, pierde algo de velocidad y no se para en seco', () => {
    const npcs = new NpcManager();
    const who = npcs.spawn(1, [{ x: 0, z: 12 }]);
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    let hits = 0;
    let before = 0;
    for (let i = 0; i < 180; i += 1) {
      const speed = car.speed;
      for (const hit of car.update(DT, drive, flat, npcs.agents)) {
        hits += 1;
        before = speed;
        npcs.runOver(hit.who, 45, hit.vx, hit.vz);
        expect(car.speed).toBeGreaterThan(speed * 0.7);
      }
      npcs.update(DT, flat);
    }
    expect(hits).toBe(1);
    expect(before).toBeGreaterThan(4);
    expect(who.z).toBeGreaterThan(13);
    expect(who.alive).toBe(true);
  });

  it('quien sobrevive vuelve al suelo y se levanta', () => {
    const npcs = new NpcManager();
    const who = npcs.spawn(1, [{ x: 0, z: 0 }]);
    npcs.runOver(who, 40, 0, 5);
    let top = 0;
    for (let i = 0; i < 300; i += 1) {
      npcs.update(DT, flat);
      top = Math.max(top, who.y);
    }
    expect(top).toBeGreaterThan(0.2);
    expect(who.y).toBe(0);
    expect(who.down).toBe(0);
  });

  it('un peatón se aparta de un coche que viene despacio', () => {
    const npcs = new NpcManager();
    const who = npcs.spawn(1, [{ x: 0.3, z: 9 }]);
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    let hits = 0;
    for (let i = 0; i < 240; i += 1) {
      hits += car.update(DT, { ...drive, throttle: car.speed < 3.5 ? 1 : 0 }, flat, npcs.agents).length;
      npcs.update(DT, flat, car.x, car.z, [car]);
    }
    expect(hits).toBe(0);
    expect(Math.abs(who.x)).toBeGreaterThan(1.2);
  });
});

describe('policía: calma y puntería', () => {
  it('al volver la calma, el agente sigue con su ronda', () => {
    const npcs = new NpcManager();
    const cop = npcs.spawn(1, [{ x: -14, z: -8.1 }, { x: 13, z: -8.1 }], 0, 1.8, 'police');
    const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, { sees: () => true, shoot() {}, warn() {} });
    const target: Suspect = { x: 2, z: -11, floor: 0, speed: 0, armed: false, inCar: false, alive: true };
    const run = (seconds: number, wanted: number): void => {
      for (let i = 0; i < seconds * 60; i += 1) {
        force.update(DT, wanted, target);
        npcs.update(DT, world, 40, 40);
      }
    };
    run(1.5, 2);
    expect(cop.goal).toBeDefined();
    run(4, 0);
    const at = { x: cop.x, z: cop.z };
    run(4, 0);
    expect(Math.hypot(cop.x - at.x, cop.z - at.z)).toBeGreaterThan(3);
  });

  it('si alguien se cruza no gasta la bala', () => {
    const npcs = new NpcManager();
    const cop = npcs.spawn(1, [{ x: -6, z: -9 }], 0, 1.8, 'police');
    const force = new PoliceForce(npcs, grid, PROTOTIPO.policeEntries, { sees: () => true, shoot: () => false, warn() {} });
    const target: Suspect = { x: 0, z: -9, floor: 0, speed: 0, armed: true, inCar: false, alive: true };
    for (let i = 0; i < 300; i += 1) force.update(DT, 3, target);
    expect(cop.gun?.aiming).toBe(true);
    expect(cop.gun?.shots).toBe(0);
  });
});

describe('policía: táctica', () => {
  const turn = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  it('de espaldas oye a quien corre, pero no a quien va agachado', () => {
    const notices = (behind: number, extra: Partial<Suspect>): boolean => {
      const s = scene({ x: -6, z: -9 - behind, ...extra });
      s.cop.face = 0;
      s.force.tip(30, 30);
      s.force.unseen = 10;
      return s.force.update(DT, 2, s.target).seen;
    };
    expect(notices(4, {})).toBe(true);
    expect(notices(4, { crouched: true, speed: 1 })).toBe(false);
    expect(notices(7, { speed: 1 })).toBe(false);
    expect(notices(7, { speed: 5 })).toBe(true);
  });

  it('atrincherado, uno lo entretiene y otro lo rodea', () => {
    const s = scene({ armed: true, x: 4, z: -9 });
    const mate = s.npcs.spawn(2, [{ x: -6.5, z: -8 }], 0, 1.8, 'police');
    Object.assign(s.force, { hooks: { sees: () => true, open: () => true, shoot: () => {}, warn: () => {} } });
    const bearing = (a: { x: number; z: number }): number => Math.atan2(a.x - s.target.x, a.z - s.target.z);
    let widest = 0;
    for (let i = 0; i < 28; i += 1) {
      s.run(0.5, 3);
      widest = Math.max(widest, turn(bearing(s.cop), bearing(mate)));
    }
    expect(widest).toBeGreaterThan(1);
  });

  it('encañonado y al descubierto se aparta de la línea de tiro', () => {
    const s = scene({ armed: true, x: 2, z: -9, aims: { dx: -1, dz: 0 } });
    s.run(4, 3);
    expect(Math.abs(s.cop.z - s.target.z)).toBeGreaterThan(0.8);
  });

  it('al perderlo calculan por dónde seguía, y no se quedan en el último sitio', () => {
    const s = scene({ x: 0, z: -9 });
    let visible = true;
    Object.assign(s.force, { hooks: { sees: () => visible, shoot: () => {}, warn: () => {} } });
    for (let i = 0; i < 60; i += 1) {
      s.target.x += 5 * DT;
      s.target.speed = 5;
      s.run(DT, 2);
    }
    visible = false;
    s.run(3, 2);
    expect(s.force.hunch!.x - s.force.lastSeen!.x).toBeGreaterThan(8);
    expect(Math.abs(s.force.hunch!.z - s.force.lastSeen!.z)).toBeLessThan(2);
    // Un aviso de un vecino no dice hacia dónde iba.
    s.force.tip(3, 3);
    s.force.unseen = 5;
    expect(s.force.hunch).toEqual({ x: 3, z: 3 });
  });

  it('no registran dos el mismo rincón', () => {
    const s = scene({ x: 0, z: -9 });
    s.npcs.spawn(2, [{ x: -5, z: -8 }], 0, 1.8, 'police');
    Object.assign(s.force, { hooks: { sees: () => false, shoot: () => {}, warn: () => {} } });
    s.force.tip(0, -9);
    s.run(9, 2);
    const probes = [...(s.force as unknown as { duties: Map<number, { probe: { x: number; z: number } | null }> }).duties.values()].flatMap((d) => (d.probe ? [d.probe] : []));
    expect(probes.length).toBeGreaterThan(1);
    expect(Math.hypot(probes[0]!.x - probes[1]!.x, probes[0]!.z - probes[1]!.z)).toBeGreaterThan(4);
  });

  it('busca refugio repartiendo las miradas entre fotogramas', () => {
    const s = scene({ armed: true, x: 2, z: -9 });
    let looks = 0;
    // Tapado todo lo que quede al norte de los agentes.
    const open = (a: { z: number }): boolean => {
      looks += 1;
      return a.z > -11.5;
    };
    Object.assign(s.force, { hooks: { sees: () => true, open, shoot: () => {}, warn: () => {} } });
    let most = 0;
    let hidden = false;
    for (let i = 0; i < 400; i += 1) {
      looks = 0;
      s.run(DT, 3);
      most = Math.max(most, looks);
      hidden ||= s.cop.z < -11.5;
    }
    expect(hidden).toBe(true);
    expect(most).toBeLessThan(16);
  });
});
