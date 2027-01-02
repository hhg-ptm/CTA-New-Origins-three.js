import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid, Walker } from '../core/path';
import { Materials } from '../render/materials';
import { firstWallDistance } from './weapons';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { staysIn } from './npc-mind/schedule';
import { citizenLook } from '../render/citizens';
import { JOBS, serviceOf } from './persona';
import type { LocalDef } from '../world/zone';
import { findPlaces, type Spot } from './places';
import { Crowd, type Incident, type Presence } from './mind';
import { NpcManager, type NpcAgent } from './npc';
import { Vehicle, footCollisionWorld } from './vehicle';

const DT = 1 / 30;

// El mapa no cambia: se monta una vez para todas las pruebas.
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, -2);
const grid = new PathGrid(world, world.zone.bounds);
const places = findPlaces(world.zone, world, grid, world.zone.spawn);

function street(seed = 5) {
  const npcs = new NpcManager();
  npcs.syncPopulation(world.npcSpawns);
  const reports: Incident[][] = [];
  const log = { calls: 0, punches: 0, reports };
  const crowd = new Crowd(npcs, grid, {
    sees(from, x, z) {
      const d = Math.hypot(x - from.x, z - from.z);
      return d < 0.4 || firstWallDistance(world, from.x, from.z, (x - from.x) / d, (z - from.z) / d, d, from.floor) >= d - 0.35;
    },
    punch: () => { log.punches += 1; },
    calling: () => { log.calls += 1; },
    reported: (list) => { reports.push([...list]); },
  }, seed);
  const p: Presence = { x: 40, z: 40, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  crowd.setPlaces(places);
  crowd.populate(world.zone.population, { ...p, x: 0, z: 0 });
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      npcs.syncPopulation(world.npcSpawns);
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      each?.();
    }
  };
  const folk = npcs.agents.filter((a) => a.role === 'civilian' && !serviceOf(a.who ?? 0));
  /** Coloca a uno, le da carácter y lo deja sin nada que hacer. */
  const put = (a: NpcAgent, x: number, z: number, traits: Partial<ReturnType<Crowd['mind']>['traits']> = {}) => {
    const m = crowd.mind(a);
    Object.assign(a, { x, z });
    Object.assign(m.traits, { brave: 0.3, temper: 0.3, curious: 0.2, chatty: 0.1, owl: false, elder: false, jogger: false, pace: 1.4 }, traits);
    Object.assign(m, { act: 'idle', left: 60, sense: 0, friend: null, talk: null, spot: null });
    return m;
  };
  /** Quita de la calle a todos menos a los que se piden. */
  const only = (...keep: NpcAgent[]): void => {
    for (const a of folk) if (!keep.includes(a)) Object.assign(a, { away: true, active: false });
    p.hour = 23;
    for (const a of keep) Object.assign(crowd.mind(a).traits, { owl: true });
    for (const a of folk) crowd.mind(a).indoors = 1e9;
  };
  return { world, npcs, crowd, p, run, folk, put, only, log };
}

describe('Gente de la calle', () => {
  it('al llegar de lejos no sale todo el mundo por la misma esquina', () => {
    const npcs = new NpcManager();
    const crowd = new Crowd(npcs, grid, { sees: () => false, punch() {}, calling() {}, reported() {} }, 3);
    const at = { ...world.zone.spawn };
    const p: Presence = { ...at, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
    // Aún se estudia el sitio: lo que se conoce queda a cincuenta metros y solo toca lo que se ve por un borde.
    crowd.setPlaces({ ...places, center: { x: at.x + 50, z: at.z } });
    for (let n = 0; n < 6; n += 1) crowd.populate(80, p, 1);
    expect(npcs.agents.length).toBe(0);
    crowd.setPlaces({ ...places, center: at });
    crowd.populate(80, p, 1);
    const out = npcs.agents.filter((a) => a.active && !a.away && !serviceOf(a.who ?? 0) && !crowd.mind(a).party && !crowd.mind(a).friend);
    expect(out.length).toBeGreaterThan(20);
    const packed = out.filter((a) => out.filter((o) => o !== a && Math.hypot(o.x - a.x, o.z - a.z) < 2.5).length > 2);
    expect(packed.length).toBe(0);
    // En un camino con cuatro losas no caben ochenta.
    const few = new NpcManager();
    const road = new Crowd(few, grid, { sees: () => false, punch() {}, calling() {}, reported() {} }, 3);
    road.setPlaces({ spots: [], landmarks: [], strolls: places.strolls.slice(0, 40), center: at });
    road.populate(80, p, 1);
    expect(few.agents.filter((a) => a.resident).length).toBeLessThanOrEqual(12);
  });

  it('cada uno va a lo suyo: pasea, se sienta, mira el móvil y charla', () => {
    const { run, folk, crowd, world } = street();
    const acts = new Set<string>();
    const gestures = new Set<string>();
    const visited = new Set<string>();
    const walked = new Map<NpcAgent, number>();
    let last = folk.map((a) => ({ x: a.x, z: a.z }));
    let stuck = 0;
    let samples = 0;
    let still = 0;
    run(420, () => {
      folk.forEach((a, i) => {
        const { act, spot, landed } = crowd.mind(a);
        acts.add(act);
        if (spot && landed) visited.add(spot.kind);
        if (!a.active) return;
        if (a.gesture) gestures.add(a.gesture);
        if (a.base) gestures.add(a.base);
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
    for (const act of ['idle', 'stroll', 'stay', 'phone', 'chat', 'follow']) expect(acts, act).toContain(act);
    for (const g of ['sit', 'lean', 'phone', 'call', 'talk', 'read', 'sweep']) expect(gestures, g).toContain(g);
    for (const kind of ['bench', 'view', 'lean', 'sweep', 'counter', 'home']) expect(visited, kind).toContain(kind);
    // A las doce hay quien está en el trabajo, y de ahí no sale.
    const about = folk.filter((a) => !staysIn(crowd.mind(a).phase));
    expect(about.length).toBeGreaterThan(folk.length / 2);
    for (const a of about) expect(walked.get(a)!, `vecino ${a.id}`).toBeGreaterThan(30);
    // Ni estatuas ni gente que no para.
    expect(still / samples).toBeGreaterThan(0.2);
    expect(still / samples).toBeLessThan(0.8);
    expect(stuck / samples).toBeLessThan(0.02);
  }, 20000);

  it('nadie se sienta con la mochila puesta', () => {
    const { crowd, npcs, run } = street(9);
    let seated = 0;
    // La mitad del barrio lleva mochila.
    for (const a of npcs.agents) if (a.role === 'civilian') crowd.mind(a).pack = a.id % 2 === 0;
    run(150, () => {
      for (const a of npcs.agents) {
        if (a.base !== 'sit' || a.seat || !crowd.mind(a).pack) continue;
        seated += 1;
        expect(a.unload).toBe(true);
      }
    });
    expect(seated).toBeGreaterThan(0);
  });

  it('de noche se van a casa y por la tarde están en la calle', () => {
    const { run, folk, crowd, p } = street();
    p.hour = 23.5;
    run(120);
    const out = folk.filter((a) => a.active);
    expect(out.length).toBeLessThan(folk.length / 2);
    for (const a of out) expect(crowd.mind(a).traits.owl).toBe(true);
    // A las siete ya ha salido casi todo el mundo del trabajo.
    p.hour = 19;
    run(80);
    expect(folk.filter((a) => a.active).length).toBeGreaterThan(folk.length * 0.6);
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
    // De cara a él: a la espalda no lo vería.
    Object.assign(m, { lastX: a.x, lastZ: a.z, heading: 0 });
    run(0.6);
    expect(m.act).toBe('handsup');
    expect(a.gesture).toBe('handsup');
    p.aiming = false;
    run(1.5);
    expect(m.act).toBe('flee');
  });

  it('un arma solo asusta a quien la ve: de espaldas no se entera, ni pegado ni encañonado', () => {
    for (const aiming of [false, true]) for (const gap of [1.2, 4, 8]) {
      const { run, folk, put, only, p, crowd, log } = street();
      const [a] = folk as [NpcAgent];
      only(a);
      const m = put(a, 3, -9, { brave: 0.1 });
      Object.assign(p, { x: 3, z: -9 + gap, weapon: 'gun', aiming, dirX: 0, dirZ: -1 });
      const back = (): void => void Object.assign(m, { act: 'idle', age: 0, left: 9, heading: Math.PI, lastX: a.x, lastZ: a.z });
      for (let i = 0; i < 20; i += 1) {
        back();
        run(0.1);
        expect(m.act).toBe('idle');
      }
      expect(m.fear).toBe(0);
      expect(crowd.incidents).toHaveLength(0);
      // Se vuelve, y entonces sí.
      back();
      m.heading = 0;
      run(0.6);
      expect(m.act).not.toBe('idle');
      expect(m.fear).toBeGreaterThan(0);
      expect(log.reports).toHaveLength(0);
    }
  });

  it('parado, ve hacia donde está vuelto, no hacia donde venía andando', () => {
    for (const [face, sees] of [[0, true], [Math.PI, false]] as const) {
      const { run, folk, put, only, p, crowd } = street();
      const [a] = folk as [NpcAgent];
      only(a);
      const m = put(a, 3, -9);
      crowd.stage(a, 3, -9, face);
      Object.assign(m, { lastX: a.x, lastZ: a.z, heading: face + Math.PI });
      Object.assign(p, { x: 3, z: -5, weapon: 'gun' });
      run(1);
      expect(m.fear > 0).toBe(sees);
    }
  });

  it('que uno vea el arma no se la enseña al que está de espaldas a su lado', () => {
    const { folk, put, only, p, crowd } = street();
    const [a, b] = folk as [NpcAgent, NpcAgent];
    only(a, b);
    const facing = put(a, 3, -7);
    const away = put(b, 4, -7);
    facing.heading = 0;
    away.heading = Math.PI;
    Object.assign(p, { x: 3.5, z: -4 });
    expect(crowd.witness('brandish', p.x, p.z, 10, false, true)).toBe(1);
    expect(facing.fear).toBeGreaterThan(0);
    expect(away.fear).toBe(0);
  });

  it('quien ha quedado con el jugador no huye de él por un tiroteo ni lo denuncia, salvo que le haga daño', () => {
    const { run, folk, crowd, npcs, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -9, { brave: 0.1, temper: 0.1 });
    Object.assign(p, { x: 3, z: -4 });
    crowd.guests = { expected: () => true, perform: () => {} };
    expect(crowd.summon(a.who!, a, p, true)).toBe(m);
    a.face = 0;
    expect(crowd.witness('assault', p.x, p.z, 30)).toBe(0);
    m.fear = 150;
    run(1);
    expect(m.act).toBe('deal');
    expect(m.mustCall).toBe(false);
    npcs.damageAgent(a, 15, 0, -1);
    expect(crowd.witness('assault', p.x, p.z, 30)).toBe(1);
    run(0.6);
    expect(m.act).not.toBe('deal');
    expect(m.wronged).toBe(true);
  });

  it('si lo persiguen no deja de huir, y al volver a verlo sale corriendo', () => {
    const { run, folk, crowd, npcs, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -6, { brave: 0.1, temper: 0.1 });
    Object.assign(p, { x: 3, z: -5, speed: 4 });
    npcs.damageAgent(a, 15, 0, -1);
    // El jugador va detrás más de un minuto, sin pegarse del todo.
    let calm = 0;
    let time = 0;
    run(70, () => {
      if (!a.active || a.away) return;
      time += DT;
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d > 4) Object.assign(p, { x: p.x + ((a.x - p.x) / d) * 4.6 * DT, z: p.z + ((a.z - p.z) / d) * 4.6 * DT });
      if (m.act !== 'flee' && m.act !== 'cower') calm += DT;
    });
    expect(time).toBeGreaterThan(5);
    expect(calm).toBeLessThan(1);
    // Lo pierde de vista un minuto y luego se lo encuentra de frente.
    Object.assign(p, { x: 400, z: 400 });
    run(60);
    Object.assign(a, { active: true, away: false });
    put(a, 3, -9, { brave: 0.1, temper: 0.1 });
    Object.assign(p, { x: 3, z: -4 });
    run(0.6);
    expect(m.act).toBe('flee');
    // Si le hizo daño, ni con el tiempo se fía.
    m.fear = 0;
    put(a, 3, -9, { brave: 0.1, temper: 0.1 });
    run(0.6);
    expect(m.act).toBe('avoid');
    expect(crowd.mind(a).wronged).toBe(true);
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

  it('no charlan con un pilar en medio: uno lo rodea', () => {
    const { run, folk, crowd, put, only } = street();
    const [a, b] = folk as [NpcAgent, NpcAgent];
    // Un pilar del soportal con sitio libre a los dos lados.
    const spots: { x: number; z: number }[] = [];
    for (let x = -12; x < -4; x += 0.1) for (let z = -6; z < 0; z += 0.1) {
      if (world.collide(x, z, 0.05, 0) && !world.contains(x, z) && [[0.62, 0], [-0.62, 0], [0.62, 0.7], [-0.62, 0.7], [0, 0.8]].every(([dx, dz]) => !world.collide(x + dx!, z + dz!, 0.3, 0) && !grid.blocked({ x: x + dx!, z: z + dz! }))) spots.push({ x, z });
    }
    expect(spots.length).toBeGreaterThan(0);
    const at = spots[Math.floor(spots.length / 2)]!;
    only(a, b);
    const m = put(a, at.x - 0.62, at.z);
    const n = put(b, at.x + 0.62, at.z);
    Object.assign(m, { act: 'meet', left: 14, partner: n });
    Object.assign(n, { act: 'meet', left: 14, partner: m });
    let talked = false;
    run(10, () => {
      if (!talked && m.act === 'chat') {
        talked = true;
        expect(grid.between(a, b)).toBe(true);
      }
    });
    expect(talked).toBe(true);
    expect(crowd.mind(a)).toBe(m);
  });

  it('nadie atraviesa al jugador, ande quien ande', () => {
    const open = { ...world, collide: () => false, groundAt: () => 0, contains: () => false } as unknown as World;
    for (const role of ['civilian', 'police', 'clerk'] as const) {
      const npcs = new NpcManager();
      const a = npcs.spawn(1, [{ x: 0, z: 0 }, { x: 6, z: 0 }], 0, 1.8, role);
      // El agente camina hacia el jugador parado y lo rodea.
      const still = { x: 3, z: 0, floor: 0 };
      for (let i = 0; i < 180; i += 1) {
        npcs.update(DT, open);
        npcs.partFrom(still, DT, open);
        expect(Math.hypot(a.x - still.x, a.z - still.z)).toBeGreaterThan(0.45);
      }
      if (role === 'police') expect(Math.hypot(still.x - 3, still.z)).toBeLessThan(0.01);
      // Y el jugador que embiste a alguien sentado no pasa por encima.
      a.pin = { x: a.x, z: a.z };
      const body = { x: a.x - 1, z: a.z, floor: 0 };
      for (let i = 0; i < 20; i += 1) {
        body.x += 5 * DT;
        npcs.partFrom(body, DT, open);
        if (body.x > a.x) break;
        expect(Math.hypot(a.x - body.x, a.z - body.z)).toBeGreaterThan(0.3);
      }
      expect(a.x).toBe(a.pin.x);
    }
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

  it('la población se genera sola y sigue al jugador', () => {
    const { crowd, folk, npcs, p } = street();
    expect(folk).toHaveLength(PROTOTIPO.population);
    expect(new Set(folk.map((a) => a.who)).size).toBe(folk.length);
    // Lejos de todos: se reciclan en gente nueva cerca del jugador, sin que haya más.
    const who = folk.map((a) => a.who);
    Object.assign(p, { x: 28, z: 0 });
    for (const a of folk.slice(0, 5)) a.x = -60;
    crowd.populate(PROTOTIPO.population, p, 1);
    expect(npcs.agents.filter((a) => a.resident && !serviceOf(a.who ?? 0))).toHaveLength(PROTOTIPO.population);
    folk.slice(0, 5).forEach((a, i) => {
      expect(a.who).not.toBe(who[i]);
      expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeLessThan(62);
    });
  });

  it('indica dónde queda la armería, dice la hora y se ofende si lo provocan', () => {
    const { crowd, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -6);
    Object.assign(p, { x: 3, z: -5, hour: 17.5 });
    crowd.questioned(p);
    expect(a.say?.text).toMatch(/armería.*metros/);
    expect(a.gesture).toBe('point');
    crowd.questioned(p);
    expect(a.say?.text).toBe('Son las 17:30.');
    crowd.provoked(p);
    expect(m.act).toBe('avoid');
    Object.assign(m.traits, { temper: 0.9, brave: 0.9 });
    crowd.provoked(p);
    expect(m.act).toBe('confront');
  });

  describe('coche parado en medio de la calle', () => {
    const car = new Vehicle({ x: 2.5, z: -10.6, heading: Math.PI / 2 });
    car.settle(world);
    const solid = footCollisionWorld(world, car);
    const route = new PathGrid(world, world.zone.bounds);
    route.obstacles = [car];
    /** Lleva a alguien de un punto a otro y cuenta lo que tarda y lo que pasa parado. */
    const trip = (from: { x: number; z: number }, to: { x: number; z: number }, paths = route) => {
      const npcs = new NpcManager();
      const a = npcs.spawn(900, [from]);
      a.led = true;
      const walker = new Walker();
      let still = 0;
      let t = 0;
      for (; t < 25 && !walker.lost && Math.hypot(a.x - to.x, a.z - to.z) > 0.35; t += DT) {
        const next = walker.next(paths, a, to, DT);
        a.goal = next ? { ...next, speed: 1.4 } : undefined;
        const { x, z } = a;
        npcs.update(DT, solid);
        if (Math.hypot(a.x - x, a.z - z) < 1e-3) still += DT;
      }
      return { t, still, lost: walker.lost };
    };

    it('lo rodean sin pararse', () => {
      for (const [from, to] of [[{ x: 2.5, z: -12.4 }, { x: 2.5, z: -8.6 }], [{ x: -1.5, z: -10.6 }, { x: 6.5, z: -10.6 }]] as const) {
        for (const result of [trip(from, to), trip(to, from)]) {
          expect(result.lost).toBe(false);
          expect(result.t).toBeLessThan(9);
          expect(result.still).toBeLessThan(0.3);
        }
      }
    });

    it('desisten si el destino ha quedado debajo o el estorbo no se conoce', () => {
      expect(trip({ x: -1.5, z: -10.6 }, { x: 2.5, z: -10.6 }).lost).toBe(true);
      expect(trip({ x: 2.5, z: -12.4 }, { x: 2.5, z: -8.6 }, grid).t).toBeLessThan(8);
    });
  });

  it('se presenta con su nombre y su oficio cuando hay confianza', () => {
    const { crowd, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -6);
    Object.assign(p, { x: 3, z: -5 });
    crowd.greeted(p);
    expect(crowd.nameOf(a)).toBeNull();
    crowd.greeted(p);
    expect(a.say?.text).toContain(m.person.name);
    expect(crowd.nameOf(a)).toBe(m.person.name);
    // Primero lo suyo, por entregas; después, cosas del oficio.
    for (const part of m.life.story.told) {
      crowd.greeted(p);
      expect(a.say?.text).toBe(part);
    }
    crowd.greeted(p);
    expect(JOBS[m.person.job].lines).toContain(a.say?.text);
  });
  it('quien se marcha del barrio y vuelve se acuerda de lo vivido con el jugador', () => {
    const { crowd, folk, put, only, p } = street();
    const [a, b] = folk as [NpcAgent, NpcAgent];
    only(a);
    put(a, 0, 18);
    Object.assign(p, { x: 0, z: 19.5 });
    for (let i = 0; i < 3; i += 1) crowd.greeted(p);
    const { who } = a;
    const before = crowd.mind(a);
    expect(before.told).toBe(1);
    Object.assign(before, { wronged: true, grudge: 2 });
    const swap = crowd as unknown as { reborn(m: typeof before): void; newcomer(): number };
    swap.reborn(before);
    expect(a.who).not.toBe(who);
    expect(before.met).toBe(false);
    const draw = swap.newcomer;
    swap.newcomer = () => who!;
    swap.reborn(crowd.mind(b));
    swap.newcomer = draw;
    const back = crowd.mind(b);
    expect(back.person.name).toBe(crowd.nameOf(b));
    expect(back.told).toBe(1);
    expect(back.wronged).toBe(true);
    expect(crowd.portrait(b)).toContain('Vive en');
  });

  it('hacen recados: entran en los comercios abiertos, compran y salen', () => {
    const { crowd, npcs, folk, put, run, p, only } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    p.hour = 12;
    const m = put(a, 0, 14);
    a.bag = false;
    const local: LocalDef = { edge: 0, a: 0, b: 4, kind: 'bakery', name: 'Pan de prueba' };
    const at = { x: a.x + 1.5, z: a.z };
    (crowd as unknown as { begin(m: unknown, s: Spot): void }).begin(m, { id: 'shop-x', kind: 'shop', face: 0, local, ...at });
    expect(crowd.doing(a)).toContain('Pan de prueba');
    let hidden = 0;
    let bagged = false;
    run(45, () => {
      hidden += a.away && !bagged ? DT : 0;
      // Después ya puede irse a otro recado o a casa.
      if (hidden > 0 && !a.away && a.bag) bagged = true;
    });
    expect(hidden).toBeGreaterThan(6);
    expect(hidden).toBeLessThan(18);
    expect(bagged).toBe(true);
    expect(npcs.agents).toContain(a);
  });


  it('no hay dos vecinos iguales a la vista', () => {
    const { crowd, folk } = street();
    const people = folk.map((a) => crowd.mind(a).person);
    expect(new Set(people.map((o) => o.name)).size).toBe(people.length);
    expect(new Set(people.map((o) => o.job)).size).toBeGreaterThanOrEqual(8);
    const looks = folk.map((a) => JSON.stringify(citizenLook(a.who!)));
    expect(new Set(looks).size).toBe(looks.length);
    // La misma persona siempre es la misma.
    expect(JSON.stringify(citizenLook(folk[0]!.who!))).toBe(looks[0]);
  });

  it('entrega el dinero una sola vez si lo atracan; el valiente se niega', () => {
    const { crowd, folk, put, only, p } = street();
    const [a, b] = folk as [NpcAgent, NpcAgent];
    only(a, b);
    put(a, 3, -6);
    put(b, -10, -9.5, { brave: 0.9, temper: 0.9 });
    Object.assign(p, { x: 3, z: -5 });
    expect(crowd.robbed(p)).toBe(0);
    p.weapon = 'gun';
    expect(crowd.robbed(p)).toBeGreaterThan(4);
    expect(crowd.robbed(p)).toBe(0);
    Object.assign(p, { x: -10, z: -8.5 });
    expect(crowd.robbed(p)).toBe(0);
    expect(crowd.mind(b).act).toBe('confront');
  });

  it('ante un arma colgada se aparta sin huir ni llamar a la policía, y no insiste', () => {
    const { run, folk, put, only, p, log } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -6, { brave: 0.1 });
    Object.assign(p, { x: 3, z: -3, slung: true });
    // Recién puesto ahí: que no parezca que viene andando de otro sitio.
    Object.assign(m, { lastX: a.x, lastZ: a.z, heading: Math.atan2(p.x - a.x, p.z - a.z) });
    const acts = new Set<string>();
    run(12, () => acts.add(m.act));
    expect(acts).toContain('avoid');
    for (const act of ['flee', 'handsup', 'call', 'cower', 'scream']) expect(acts).not.toContain(act);
    expect(log.calls + log.reports.length).toBe(0);
    const left = m.uneasy;
    run(6);
    expect(m.uneasy).toBe(left);
  });

  it('espera a que pase el coche y se aparta si le pitan', () => {
    const { run, crowd, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 0, -7.6);
    Object.assign(m, { act: 'stroll', target: { x: 0, z: -13.6 } });
    Object.assign(p, { x: -9, z: -10.5, inCar: true, car: { x: -9, z: -10.5, heading: Math.PI / 2, speed: 6 } });
    run(1);
    expect(a.z).toBeGreaterThan(-9.2);
    p.cars = [];
    run(2);
    expect(a.z).toBeLessThan(-9.2);
    put(a, 0, -10.5);
    crowd.honked(-6, -10.5, Math.PI / 2);
    run(3);
    expect(Math.abs(a.z + 10.5)).toBeGreaterThan(2);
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

  it('desde una planta alta no se trata con quien está en la calle', () => {
    const { crowd, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    put(a, 3, -9);
    Object.assign(p, { x: 3, z: -8, floor: 1, weapon: 'gun' });
    expect(crowd.mark(p)).toBeNull();
    expect(crowd.approach(p)).toBeNull();
    p.weapon = 'none';
    expect(crowd.pocket(p)).toBeNull();
    p.floor = 0;
    expect(crowd.approach(p)).toBe(a);
  });

  it('quien solo conoce al jugador de una ronda en el bar también sabe qué contestar', () => {
    const { crowd, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    put(a, 3, -9);
    Object.assign(p, { x: 3, z: -8 });
    expect(crowd.treat(p)).toBe(1);
    for (let i = 0; i < 4; i += 1) {
      crowd.greeted(p);
      expect(a.say?.text).toBeTruthy();
    }
  });

  it('da la hora en singular a la una', () => {
    const { crowd, folk, put, only, p } = street();
    const [a] = folk as [NpcAgent];
    only(a);
    const m = put(a, 3, -9);
    Object.assign(p, { x: 3, z: -8, hour: 1.5 });
    m.asked = 1;
    crowd.questioned(p);
    expect(a.say?.text).toBe('Es la 1:30.');
  });
});
