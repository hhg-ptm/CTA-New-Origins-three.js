import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { firstWallDistance } from './weapons';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Crowd, crowdSpots, type Incident, type Presence } from './mind';
import { NpcManager, type NpcAgent } from './npc';

const DT = 1 / 30;

function street(seed = 5) {
  const world = new World(new Materials(), PROTOTIPO);
  world.updateChunks(0, -2);
  const npcs = new NpcManager();
  npcs.syncPopulation(world.npcSpawns);
  const grid = new PathGrid(world, world.zone.bounds);
  const reports: Incident[][] = [];
  const log = { calls: 0, punches: 0, reports };
  const crowd = new Crowd(npcs, grid, crowdSpots(world.zone), {
    sees(from, x, z) {
      const d = Math.hypot(x - from.x, z - from.z);
      return d < 0.4 || firstWallDistance(world, from.x, from.z, (x - from.x) / d, (z - from.z) / d, d, from.floor) >= d - 0.35;
    },
    punch: () => { log.punches += 1; },
    calling: () => { log.calls += 1; },
    reported: (list) => { reports.push([...list]); },
  }, seed);
  const p: Presence = { x: 40, z: 40, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      npcs.syncPopulation(world.npcSpawns);
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      each?.();
    }
  };
  const folk = npcs.agents.filter((a) => a.role === 'civilian');
  /** Coloca a uno, le da carácter y lo deja sin nada que hacer. */
  const put = (a: NpcAgent, x: number, z: number, traits: Partial<ReturnType<Crowd['mind']>['traits']> = {}) => {
    const m = crowd.mind(a);
    Object.assign(a, { x, z });
    Object.assign(m.traits, { brave: 0.3, temper: 0.3, curious: 0.2, chatty: 0.1, owl: false }, traits);
    Object.assign(m, { act: 'idle', left: 60, sense: 0 });
    return m;
  };
  /** Quita de la calle a todos menos a los que se piden. */
  const only = (...keep: NpcAgent[]): void => {
    for (const a of folk) if (!keep.includes(a)) a.away = true;
    p.hour = 23;
    for (const a of keep) crowd.mind(a).traits.owl = true;
  };
  return { world, npcs, crowd, p, run, folk, put, only, log };
}

describe('Gente de la calle', () => {
  it('cada uno va a lo suyo: pasea, se sienta, mira el móvil y charla', () => {
    const { run, folk, crowd, world } = street();
    const acts = new Set<string>();
    const gestures = new Set<string>();
    const walked = new Map<NpcAgent, number>();
    let last = folk.map((a) => ({ x: a.x, z: a.z }));
    let stuck = 0;
    let samples = 0;
    let still = 0;
    run(300, () => {
      folk.forEach((a, i) => {
        acts.add(crowd.mind(a).act);
        if (a.gesture) gestures.add(a.gesture);
        const step = Math.hypot(a.x - last[i]!.x, a.z - last[i]!.z);
        walked.set(a, (walked.get(a) ?? 0) + step);
        samples += 1;
        if (step < 1e-4) still += 1;
        if (a.goal && step < 1e-4) stuck += 1;
        if (!a.pin && crowd.mind(a).act !== 'idle' && step > 0 && world.collide(a.x, a.z, 0.15, 0) && !world.collide(last[i]!.x, last[i]!.z, 0.2, 0)) {
          throw new Error(`${a.id} atraviesa algo en ${a.x}, ${a.z}`);
        }
      });
      last = folk.map((a) => ({ x: a.x, z: a.z }));
    });
    for (const act of ['idle', 'stroll', 'sit', 'phone', 'chat', 'visit']) expect(acts, act).toContain(act);
    for (const g of ['sit', 'phone', 'call', 'talk']) expect(gestures, g).toContain(g);
    for (const a of folk) expect(walked.get(a)!, `vecino ${a.id}`).toBeGreaterThan(30);
    // Ni estatuas ni gente que no para.
    expect(still / samples).toBeGreaterThan(0.2);
    expect(still / samples).toBeLessThan(0.8);
    expect(stuck / samples).toBeLessThan(0.02);
  });

  it('de noche se van a casa y por la mañana vuelven', () => {
    const { run, folk, crowd, p } = street();
    p.hour = 23.5;
    run(120);
    const out = folk.filter((a) => a.active);
    expect(out.length).toBeLessThan(folk.length / 2);
    for (const a of out) expect(crowd.mind(a).traits.owl).toBe(true);
    p.hour = 9;
    run(5);
    expect(folk.every((a) => a.active)).toBe(true);
  });

  it('ante un disparo cada carácter responde a su manera', () => {
    const { run, folk, crowd, put, only, p } = street();
    const [a, b, c] = folk as [NpcAgent, NpcAgent, NpcAgent];
    only(a, b, c);
    put(a, 3, -9, { brave: 0.9 });
    const curious = put(b, -14, -10, { curious: 0.9 });
    put(c, 6, -10, { brave: 0.6 });
    Object.assign(p, { x: 3, z: -5 });
    crowd.gunshot(p.x, p.z);
    expect(curious.act).toBe('watch');
    expect(crowd.mind(a).act).toBe('flee');
    const before = Math.hypot(a.x - p.x, a.z - p.z);
    run(4);
    expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(before + 5);
  });

  it('un testigo llama y solo entonces se entera la policía', () => {
    const { run, folk, crowd, put, only, p, log } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    put(a, 9, -9);
    Object.assign(p, { x: 3, z: -5 });
    expect(crowd.witness('assault', p.x, p.z, 14)).toBe(1);
    crowd.violence(p.x, p.z);
    run(1.5);
    expect(log.reports).toHaveLength(0);
    run(35);
    expect(log.calls).toBeGreaterThan(0);
    expect(log.reports).toHaveLength(1);
    expect(log.reports[0]![0]!.kind).toBe('assault');
  });

  it('si se le echan encima, cuelga; y si nadie lo vio, no hay denuncia', () => {
    const { run, folk, crowd, put, only, p, log } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 6, -10);
    Object.assign(p, { x: 3, z: -5 });
    crowd.witness('assault', p.x, p.z, 14);
    Object.assign(m, { act: 'call', age: 0, left: 4.5, landed: true });
    run(1);
    expect(a.gesture).toBe('call');
    Object.assign(p, { x: a.x + 2, z: a.z });
    run(0.5);
    expect(m.act).toBe('flee');
    expect(log.reports).toHaveLength(0);
    // Al otro extremo de la calle no lo ve nadie.
    crowd.settle();
    expect(crowd.witness('assault', 20, 15, 6)).toBe(0);
    expect(crowd.incidents).toHaveLength(0);
  });

  it('levanta las manos si lo encañonan y corre en cuanto puede', () => {
    const { run, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -9);
    Object.assign(p, { x: 3, z: -5, weapon: 'gun', aiming: true, dirX: 0, dirZ: -1 });
    run(0.6);
    expect(m.act).toBe('handsup');
    expect(a.gesture).toBe('handsup');
    p.aiming = false;
    run(1.5);
    expect(m.act).toBe('flee');
  });

  it('el valiente devuelve los golpes y el miedoso huye', () => {
    const { run, folk, npcs, put, only, p, log } = street();
    const [a, b] = folk as [NpcAgent, NpcAgent];
    only(a, b);
    const bold = put(a, 3, -6, { brave: 0.9, temper: 0.9 });
    const shy = put(b, 4, -5.6, { brave: 0.1, temper: 0.1 });
    Object.assign(p, { x: 3, z: -5 });
    npcs.damageAgent(a, 15, 0, -1);
    npcs.damageAgent(b, 15, 1, 0);
    run(4);
    expect(bold.act).toBe('fight');
    expect(log.punches).toBeGreaterThan(1);
    expect(['flee', 'watch']).toContain(shy.act);
    expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(6);
    // Al sacar un arma se acaba la pelea.
    p.weapon = 'gun';
    run(0.2);
    expect(bold.act).toBe('flee');
  });

  it('se aparta y protesta si lo empujan; contesta si lo saludan', () => {
    const { run, folk, crowd, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -6);
    Object.assign(p, { x: 3, z: -5.6, speed: 2 });
    run(0.2);
    expect(a.say).toBeDefined();
    expect(m.grudge).toBeGreaterThan(0);
    expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(0.55);
    p.speed = 0;
    m.grudge = 0;
    expect(crowd.greeted(p)).toBe(a);
    expect(a.gesture).toBe('wave');
  });

  it('tras una pelea alguien acaba llamando', () => {
    const { run, folk, npcs, crowd, put, only, p, log } = street();
    const [a, b, c] = folk as [NpcAgent, NpcAgent, NpcAgent];
    only(a, b, c);
    const bold = put(a, -11, 14.2, { brave: 0.95, temper: 0.95 });
    const nosy = put(b, -14.5, 15.4, { curious: 0.95 });
    // El que mejor lo ve está fuera del alcance del susto y sigue a lo suyo.
    const far = put(c, 3.5, 14.2, { brave: 0.9, temper: 0.1 });
    Object.assign(p, { x: -10, z: 14.2 });
    for (let i = 0; i < 4; i += 1) {
      npcs.damageAgent(a, 18, -1, 0);
      crowd.witness('assault', p.x, p.z, 14);
      crowd.violence(p.x, p.z, 13, a);
      run(0.8);
    }
    const trail: string[] = [];
    run(40, () => { const t = `${bold.act}${bold.mustCall ? '!' : ''}/${nosy.act}${nosy.mustCall ? '!' : ''}/${far.act}${far.mustCall ? '!' : ''}`; if (trail[trail.length - 1] !== t) trail.push(t); });
    expect(log.reports.length, trail.join(' ')).toBe(1);
    // Y al final la calle vuelve a su vida.
    run(40);
    for (const m of [bold, nosy, far]) expect(['flee', 'watch', 'call']).not.toContain(m.act);
  });

  it('auxilia a quien está en el suelo', () => {
    const { run, folk, npcs, put, only } = street();
    const [a, b] = folk as [NpcAgent, NpcAgent];
    only(a, b);
    put(a, 3, -9, { brave: 0.8 });
    put(b, 6, -9);
    npcs.damageAgent(b, 200);
    run(4);
    expect(a.gesture).toBe('kneel');
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1);
  });
});
