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
import { NpcManager } from './npc';
import { findPlaces } from './places';
import { SCENES, sceneOpen, type SceneKind } from './scenes';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 20);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const places = findPlaces(PROTOTIPO, world, grid, { x: 0, z: 14 });
const KINDS = Object.keys(SCENES) as SceneKind[];

function town(hour: number, seed = 5, cops = false) {
  const npcs = new NpcManager();
  npcs.syncPopulation(world.npcSpawns);
  const crowd = new Crowd(npcs, grid, { sees: () => true, indoors: () => false, punch() {}, calling() {}, reported() {} }, seed);
  // De pie en la plaza, sin llamar la atención.
  const p: Presence = { x: 0, z: 16, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: true, alive: true, hour };
  crowd.setPlaces(places);
  crowd.populate(PROTOTIPO.population, p);
  if (!cops) for (const a of npcs.agents) if (a.role === 'police') a.active = false;
  const said = new Set<string>();
  const run = (seconds: number, each?: () => boolean | void): void => {
    for (let t = 0; t < seconds; t += DT) {
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      for (const a of npcs.agents) if (a.say) said.add(a.say.text);
      if (each?.()) return;
    }
  };
  return { npcs, crowd, p, run, said };
}

describe('sucesos de día y de noche', () => {
  it('cada uno tiene su horario, también pasada la medianoche', () => {
    const at = (hour: number): SceneKind[] => KINDS.filter((k) => sceneOpen(k, hour));
    expect(at(12)).toEqual(['loteria', 'turista', 'reparto', 'compra', 'perro', 'mareo', 'reencuentro', 'ruptura']);
    expect(at(1)).toEqual(['borracho', 'pelea', 'merodeador', 'llaves', 'grafiti', 'timbres', 'trapicheo', 'ligue']);
    expect(at(23.8)).toEqual(['borracho', 'pelea', 'merodeador', 'reencuentro', 'pedida', 'llaves', 'grafiti', 'timbres', 'trapicheo', 'ligue', 'ruptura']);
    expect(at(6.5)).toEqual([]);
  });

  it.each([11.5, 1])('salen solos, y nunca fuera de su hora (a las %d)', (hour) => {
    const seen = new Set<SceneKind>();
    const { crowd, run } = town(hour);
    run(300, () => {
      if (crowd.scenes.current) seen.add(crowd.scenes.current.kind);
      return seen.size > 1;
    });
    expect(seen.size, `a las ${hour}`).toBeGreaterThanOrEqual(2);
    for (const kind of seen) expect(sceneOpen(kind, hour), kind).toBe(true);
  }, 60_000);

  it.each(['pedida', 'ruptura', 'ligue', 'reencuentro'] as SceneKind[])('%s: si se encuentran en la calzada, hablan en la acera', (kind) => {
    const { crowd, run, p } = town(kind === 'ligue' ? 1 : 21);
    // Una calle de este a oeste en medio de la plaza.
    const road = (_x: number, z: number): boolean => z > 14 && z < 20;
    const strolls = places.strolls.filter((s) => !road(s.x, s.z));
    crowd.setPlaces({ ...places, strolls, road });
    let stopped = 0;
    let begun = false;
    for (let i = 0; i < 40 && !begun; i += 1) { run(2); begun = crowd.scenes.begin(kind, p); }
    expect(begun).toBe(true);
    const [one, two] = crowd.scenes.current!.cast;
    [one!.self.x, one!.self.z, two!.self.x, two!.self.z] = [-1.5, 17, 1.5, 17];
    run(90, () => {
      const s = crowd.scenes.current;
      if (!s) return true;
      if (s.step === 'go' || s.step === 'over') return false;
      stopped += 1;
      expect(road(one!.self.x, one!.self.z), s.step).toBe(false);
      return false;
    });
    expect(stopped).toBeGreaterThan(30);
  });

  it('en la pelea hay golpes, mirones y uno acaba en el suelo, sin daño real', () => {
    const { crowd, run, p, npcs } = town(22);
    expect(crowd.scenes.begin('pelea', p)).toBe(true);
    const cast = crowd.scenes.current!.cast.map((m) => m.self);
    let mob = 0;
    let floored = 0;
    run(60, () => {
      mob = Math.max(mob, crowd.scenes.current?.crowd.length ?? 0);
      floored = Math.max(floored, ...cast.map((a) => a.down));
      return !crowd.scenes.current;
    });
    expect(cast.reduce((n, a) => n + (a.strikes ?? 0), 0)).toBeGreaterThan(5);
    expect(floored).toBeGreaterThan(3);
    expect(mob).toBeGreaterThan(0);
    expect(cast.every((a) => a.alive && a.health === 100)).toBe(true);
    expect(npcs.agents.some((a) => crowd.mind(a).act === 'scene')).toBe(false);
  });

  it.each(['compra', 'mareo', 'reencuentro', 'pedida', 'llaves', 'perro', 'grafiti', 'timbres', 'trapicheo', 'ligue', 'ruptura'] as SceneKind[])('%s llega a su final y no deja nada por medio', (kind) => {
    const { crowd, run, p, npcs } = town(['llaves', 'grafiti', 'timbres'].includes(kind) ? 23 : 21);
    if (kind === 'perro') npcs.agents.find((a) => a.resident && !crowd.mind(a).person.service && !crowd.mind(a).traits.jogger)!.dog = 1;
    const chosen = kind === 'perro' ? [...crowd.minds.values()].filter((m) => m.self.dog !== undefined).slice(0, 1) : [];
    expect(crowd.scenes.begin(kind, p, chosen)).toBe(true);
    const steps = new Set<string>();
    let age = 0;
    run(SCENES[kind].seconds + 1, () => {
      const s = crowd.scenes.current;
      if (s?.kind === kind) {
        steps.add(s.step);
        age = s.age;
      }
      return !s;
    });
    const last = { compra: 'thanks', mareo: 'up', reencuentro: 'talk', pedida: 'yes', llaves: 'call', perro: 'pet', grafiti: 'admire', timbres: 'ring', trapicheo: 'swap', ligue: 'answer', ruptura: 'over' }[kind as string];
    expect([...steps], kind).toContain(last);
    expect(age).toBeLessThan(SCENES[kind].seconds);
    expect(crowd.scenes.fruit).toHaveLength(0);
    expect(npcs.agents.some((a) => crowd.mind(a).act === 'scene')).toBe(false);
  });

  it('un trapicheo se deshace si llega la policía o si alguien se acerca a mirar', () => {
    for (const by of ['police', 'player']) {
      const { crowd, run, p, npcs, said } = town(22);
      expect(crowd.scenes.begin('trapicheo', p)).toBe(true);
      const cast = crowd.scenes.current!.cast;
      run(40, () => crowd.scenes.current?.step === 'talk');
      expect(cast.every((m) => m.life.age >= 20)).toBe(true);
      const a = cast[0]!.self;
      if (by === 'police') Object.assign(npcs.agents.find((o) => o.role === 'police')!, { active: true, x: a.x + 4, z: a.z });
      else Object.assign(p, { inCar: false, x: a.x + 1.5, z: a.z });
      run(1);
      expect(crowd.scenes.current).toBeNull();
      if (by === 'police') expect(cast[0]!.act).toBe('flee');
      else expect(said.has('¿Y tú qué miras? Aquí no pasa nada.')).toBe(true);
    }
  });

  it('la pelea se corta si llega la policía o si alguien se mete en medio', () => {
    for (const by of ['police', 'player']) {
      const { crowd, run, p, npcs, said } = town(22);
      crowd.scenes.begin('pelea', p);
      const [a, b] = crowd.scenes.current!.cast.map((m) => m.self) as [typeof npcs.agents[number], typeof npcs.agents[number]];
      run(40, () => crowd.scenes.current?.step === 'fight');
      expect(crowd.scenes.current?.step).toBe('fight');
      if (by === 'police') Object.assign(npcs.agents.find((o) => o.role === 'police')!, { active: true, x: a.x + 4, z: a.z });
      else Object.assign(p, { inCar: false, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      run(1);
      expect(crowd.scenes.current).toBeNull();
      if (by === 'police') expect(crowd.mind(a).act).toBe('flee');
      else expect(said.has('¡Vale, vale, ya está!')).toBe(true);
    }
  });

  it('el borracho avanza dando tumbos y se cae', () => {
    const { crowd, run, p } = town(1);
    expect(crowd.scenes.begin('borracho', p)).toBe(true);
    const a = crowd.scenes.current!.cast[0]!.self;
    let way = 0;
    let falls = 0;
    let was = { x: a.x, z: a.z };
    let down = false;
    run(60, () => {
      way += Math.hypot(a.x - was.x, a.z - was.z);
      was = { x: a.x, z: a.z };
      if (a.down > 0 && !down) falls += 1;
      down = a.down > 0;
      return !crowd.scenes.current;
    });
    expect(way).toBeGreaterThan(8);
    expect(falls).toBeGreaterThanOrEqual(1);
  });

  it('el merodeador hurga en una puerta, huye si lo ven y si no entra', () => {
    for (const caught of [true, false]) {
      const { crowd, run, p } = town(2);
      expect(crowd.scenes.begin('merodeador', p)).toBe(true);
      const a = crowd.scenes.current!.cast[0]!.self;
      run(50, () => crowd.scenes.current?.step === 'work');
      expect(crowd.scenes.current?.step).toBe('work');
      if (caught) Object.assign(p, { inCar: false, x: a.x, z: a.z + 3 });
      run(caught ? 1 : 26, () => !crowd.scenes.current);
      if (caught) expect(crowd.mind(a).act).toBe('flee');
      else expect(a.away).toBe(true);
    }
  });

  it('de día se pregona lotería, se pregunta el camino y se dejan paquetes', () => {
    const heard = { loteria: /34\.507|gordo|no juega|quedan dos/, turista: /Plaza Mayor|Arco de la Estrella|perdido/, reparto: /Pues ahí/ };
    for (const kind of ['loteria', 'turista', 'reparto'] as const) {
      const { crowd, run, p, said } = town(12);
      expect(crowd.scenes.begin(kind, p), kind).toBe(true);
      run(75, () => !crowd.scenes.current);
      expect([...said].some((t) => heard[kind].test(t)), kind).toBe(true);
    }
  });
});
