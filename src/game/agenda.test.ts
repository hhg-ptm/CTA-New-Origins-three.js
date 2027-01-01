import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { appeal, grow, newPlan, NOTICED, PLAN_IDS, PLANS, suits, type Needs, type PlanId } from './agenda';
import { lifeOf, TOWN } from './life';
import { Crowd, type Mind, type Presence } from './mind';
import { NpcManager, type NpcAgent } from './npc';
import { personOf } from './persona';
import { findPlaces } from './places';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 20);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const places = findPlaces(PROTOTIPO, world, grid, { x: 0, z: 14 });

function street(seed = 5) {
  const npcs = new NpcManager();
  const crowd = new Crowd(npcs, grid, { sees: () => true, punch() {}, calling() {}, reported() {} }, seed);
  const p: Presence = { x: 25, z: 70, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  crowd.setPlaces(places);
  crowd.populate(PROTOTIPO.population, { ...p, x: 0, z: 14 });
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      each?.();
    }
  };
  /** Deja a uno solo en la calle, con un carácter fijo. */
  const alone = (traits: object): { a: NpcAgent; m: Mind } => {
    const [a] = npcs.agents.filter((o) => o.resident && o.dog === undefined && !o.car && !crowd.mind(o).person.service).sort((x, y) => Number(crowd.mind(x).traits.jogger) - Number(crowd.mind(y).traits.jogger)) as [NpcAgent];
    for (const o of npcs.agents) {
      if (o === a) continue;
      crowd.stage(o, o.x, o.z, 0);
      Object.assign(o, { away: true, active: false });
      crowd.mind(o).indoors = 1e9;
    }
    const m = crowd.mind(a);
    crowd.stage(a, 0, 14, 0, undefined, { jogger: false, chatty: 0, elder: false, pace: 1.4, ...traits }, 0.1);
    m.friend = null;
    return { a, m };
  };
  return { npcs, crowd, p, run, alone };
}

const flat = (v: number): Needs => ({ food: v, rest: v, company: v, fun: v, chores: v });

describe('Planes', () => {
  it('manda lo que más falta hace, no el azar', () => {
    for (let who: number = TOWN.first; who < TOWN.first + 80; who += 1) {
      const { nature } = lifeOf(who);
      const hungry = { ...flat(0.15), food: 1 };
      for (const id of PLAN_IDS.filter((i) => PLANS[i].need !== 'food')) expect(appeal('comer', who, nature, hungry, 0)).toBeGreaterThan(appeal(id, who, nature, hungry, 1));
    }
  });

  it('dos vecinos con las mismas ganas no eligen siempre lo mismo, pero cada uno repite lo suyo', () => {
    const favourite = (who: number): PlanId => [...PLAN_IDS].filter((id) => suits(id, personOf(who), lifeOf(who), false, 12)).sort((a, b) => appeal(b, who, lifeOf(who).nature, flat(0.8), 0) - appeal(a, who, lifeOf(who).nature, flat(0.8), 0))[0]!;
    const chosen = Array.from({ length: 60 }, (_, i) => favourite(TOWN.first + i));
    expect(new Set(chosen).size).toBeGreaterThan(5);
    expect(Array.from({ length: 60 }, (_, i) => favourite(TOWN.first + i))).toEqual(chosen);
  });

  it('las ganas crecen con el tiempo y tienen tope', () => {
    const needs = flat(0);
    grow(needs, 60);
    expect(needs.fun).toBeGreaterThan(needs.food);
    grow(needs, 1e5);
    expect(Object.values(needs).every((n) => n === 1)).toBe(true);
  });

  it('la calle va a algo: hay planes variados, avanzan y se acaban', () => {
    const { crowd, run } = street();
    const seen = new Set<string>();
    let furthest = 0;
    const finished = new Set<string>();
    const last = new Map<Mind, string>();
    run(200, () => {
      for (const m of crowd.minds.values()) {
        if (m.plan) {
          seen.add(m.plan.id);
          furthest = Math.max(furthest, m.plan.at);
          last.set(m, m.plan.id);
        } else if (last.has(m) && m.needs[PLANS[last.get(m) as PlanId].need] < 0.02) finished.add(last.get(m)!);
      }
    });
    expect(seen.size).toBeGreaterThan(5);
    expect(furthest).toBeGreaterThan(0);
    expect(finished.size).toBeGreaterThan(1);
  }, 20000);

  it('lo que se deja a medias por una charla se retoma; un susto lo borra', () => {
    const { crowd, run, alone } = street();
    const { a, m } = alone({});
    m.plan = newPlan('descanso');
    run(1);
    expect(m.act).toBe('stay');
    expect(m.spot?.kind).toBe('bench');
    crowd.stage(a, a.x, a.z, 0, undefined, {}, 0.5);
    run(1.5);
    expect(m.plan?.id).toBe('descanso');
    expect(m.spot?.kind).toBe('bench');
    crowd.gunshot(a.x + 3, a.z);
    run(1);
    expect(m.plan).toBeNull();
  });

  it('si se ha dejado algo, da media vuelta, pasa por casa y sigue con lo suyo', () => {
    const { run, alone, p } = street();
    const { a, m } = alone({});
    Object.assign(p, { x: 14, z: 30 });
    Object.assign(a, places.strolls.find((s) => s.z > 34 && s.z < 44 && grid.find(s, { x: 0, z: 14 }) !== null)!);
    m.plan = newPlan('perro', true);
    const said = new Set<string>();
    let home = false;
    let resumed = false;
    run(90, () => {
      if (a.say) said.add(a.say.text);
      if (a.away) {
        home = true;
        m.indoors = Math.min(m.indoors, 1);
      }
      resumed ||= home && !a.away && m.plan?.id === 'perro' && m.act === 'stroll' && m.age > 1;
    });
    expect(NOTICED.forgot.some((t) => said.has(t))).toBe(true);
    expect(home).toBe(true);
    expect(resumed).toBe(true);
  });

  it('quien queda con alguien lo busca, charlan y se van juntos', () => {
    const { crowd, run } = street();
    let met = false;
    const all = [...crowd.minds.values()].filter((m) => m.self.resident && !m.person.service && !m.traits.jogger && !m.friend && !m.self.car);
    const pair = all.flatMap((m) => all.filter((o) => o !== m).map((o) => [m, o] as const)).find(([m, o]) => ['amigos', 'pareja', 'familia'].includes(crowd.bond(m, o) ?? ''));
    expect(pair).toBeDefined();
    const [m, o] = pair!;
    for (const each of crowd.minds.values()) each.friend = null;
    for (const each of all) if (each !== m && each !== o) each.traits.jogger = true;
    crowd.stage(m.self, 0, 14, 0, undefined, {}, 0.1);
    crowd.stage(o.self, 9, 14, 0, undefined, {}, 40);
    m.chatRest = 100;
    o.chatRest = 100;
    m.plan = newPlan('quedada');
    let talked = false;
    run(50, () => {
      talked ||= m.talk !== null && m.talk === o.talk;
      met ||= talked && o.friend === m && o.act === 'follow';
    });
    expect(talked).toBe(true);
    expect(met).toBe(true);
  });
});

describe('Se fijan en el jugador', () => {
  const tail = (traits: object, prepare: (m: Mind) => void = () => {}): { said: Set<string>; m: Mind } => {
    const { p, run, alone } = street();
    const { a, m } = alone(traits);
    prepare(m);
    const said = new Set<string>();
    run(60, () => {
      // El jugador, siempre tres metros por detrás.
      p.x = a.x - Math.sin(m.heading) * 3;
      p.z = a.z - Math.cos(m.heading) * 3;
      p.speed = m.pace;
      if (a.say) said.add(a.say.text);
      m.plan ??= newPlan('perro');
    });
    return { said, m };
  };
  const any = (said: Set<string>, lines: readonly string[]): boolean => lines.some((t) => said.has(t));

  it('si lo siguen, el atrevido pregunta, el tímido se escurre y el conocido invita', () => {
    expect(any(tail({ brave: 0.9, temper: 0.6 }).said, NOTICED.followedBold)).toBe(true);
    expect(any(tail({ brave: 0.1, temper: 0.1 }).said, NOTICED.followedShy)).toBe(true);
    expect(any(tail({ brave: 0.1, temper: 0.1 }, (m) => { m.met = true; m.grudge = 0; }).said, NOTICED.followedKind)).toBe(true);
  });

  it('plantado delante de alguien sentado, acaba diciendo algo', () => {
    const { p, run, alone } = street();
    const { a, m } = alone({ brave: 0.9, temper: 0.6 });
    m.plan = newPlan('descanso');
    const said = new Set<string>();
    run(60, () => {
      if (m.landed && m.spot?.kind === 'bench') Object.assign(p, { x: a.x + Math.sin(m.spot.face) * 1.3, z: a.z + Math.cos(m.spot.face) * 1.3 });
      if (a.say) said.add(a.say.text);
    });
    expect(any(said, NOTICED.staredBold)).toBe(true);
  });
});
