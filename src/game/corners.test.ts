import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { mulberry32 } from '../core/rng';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { CACERES } from '../world/zones/caceres';
import { PROTOTIPO } from '../world/zones/prototipo';
import type { CornerDef, Stage, Talk, Task } from './corners';
import { Crowd, type Presence } from './mind';
import { NpcManager } from './npc';
import { findPlaces } from './places';
import { FIRST_ROLE, roleId } from './roles';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 20);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const places = findPlaces(PROTOTIPO, world, grid, { x: 0, z: 14 });

const trio: CornerDef = {
  id: 'trio', name: 'El trío', hint: 'Tres.', x: 0, z: 15, angle: 0, hours: [[10, 14], [22, 25]],
  cast: [
    { name: 'Uno', title: 'el primero', at: [-1, 0], turn: 0, does: ['talk'], lines: ['Uno dice algo.'] },
    { name: 'Dos', title: 'la segunda', female: true, at: [1, 0], turn: 0, does: ['hips'], lines: ['Dos dice algo.'] },
    { name: 'Tres', title: 'el tercero', at: [0, -1.4], turn: 0, does: ['clap'], lines: ['Tres dice algo.'] },
  ],
  chats: [[[0, '¿Qué hay?'], [1, 'Aquí andamos.']]],
  talk: () => ({ text: '¿Qué quieres?', replies: [
    { say: 'Comprar.', cost: 10, then: () => 'Trato hecho.' },
    { say: 'Trabajar.', then: (c) => { c.task({ steps: [{ ...c.world([3, 3]), label: 'Ve allí', hold: 1 }, { ...c.world([0, 1.2]), label: 'Vuelve', load: true }], seconds: 20, who: 0, done: (k) => { k.earn(25); return 'Bien hecho.'; }, fail: () => 'Lástima.' }); return 'Venga.'; } },
    { say: 'Preguntar.', then: () => ({ who: 1, text: '¿Sí?', replies: [{ say: 'Nada.', then: () => 'Vale.' }] }) },
    { say: 'Que me sigas.', then: (c) => { c.task({ steps: [{ ...c.world([5, 6]), label: 'Llévala' }], seconds: 40, escort: 1, done: () => 'Llegamos.', fail: () => 'Me vuelvo.' }); return 'Vamos.'; } },
  ] }),
  incidents: [{ id: 'lio', note: 'Pasa algo.', prompt: 'Meterse', seconds: 12, who: 2, beats: [{ at: 0, who: 2, say: '¡Socorro!', loud: true }, { at: 2, who: 0, say: 'Voy.', to: [2, 2] }], offer: () => ({ text: '¿Me ayudas?', replies: [{ say: 'Sí.', then: (c) => { c.earn(5); return 'Gracias.'; } }] }), missed: (c) => c.say(2, 'Ya está.') }],
};

function town(hour = 12, defs: readonly CornerDef[] = [trio]) {
  const npcs = new NpcManager();
  const crowd = new Crowd(npcs, grid, { sees: () => true, indoors: () => false, punch() {}, calling() {}, reported() {} }, 5);
  const p: Presence = { x: 0, z: 17.4, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: -1, inCar: false, alive: true, hour };
  crowd.setPlaces(places);
  crowd.setCorners(defs);
  const purse = { cash: 100, notes: [] as string[], found: [] as string[] };
  crowd.corners.desk = {
    money: () => purse.cash, spend: (n) => purse.cash >= n && ((purse.cash -= n), true), earn: (n) => { purse.cash += n; },
    note: (t) => purse.notes.push(t), flash() {}, dress() {}, found: (d) => purse.found.push(d.id),
  };
  crowd.populate(0, p);
  const said = new Set<string>();
  const run = (seconds: number, each?: () => boolean | void): void => {
    for (let t = 0; t < seconds; t += DT) {
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      for (const a of npcs.agents) if (a.say) said.add(a.say.text);
      if (each?.()) return;
    }
  };
  const cast = () => npcs.agents.filter((a) => a.active && (a.who ?? 0) >= FIRST_ROLE);
  return { npcs, crowd, p, purse, run, said, cast };
}

describe('gente de los rincones', () => {
  it('están a sus horas, cada uno en su sitio y una sola vez', () => {
    const { cast, run, purse, crowd, p } = town(12);
    run(3);
    expect(cast().map((a) => a.who).sort()).toEqual([0, 1, 2].map((i) => roleId(0, i)));
    for (const a of cast()) {
      const [x, z] = trio.cast[a.who! - roleId(0, 0)]!.at;
      expect(Math.hypot(a.x - x, a.z - 15 - z)).toBeLessThan(0.6);
    }
    expect(purse.found).toEqual(['trio']);
    // Cierran: se marchan por su pie.
    p.hour = 15;
    run(25);
    for (const a of cast()) expect(Math.hypot(a.x, a.z - 15)).toBeGreaterThan(2.5);
    expect(crowd.corners.prompt(p)).toBeNull();
    const late = town(18);
    late.run(3);
    expect(late.cast()).toEqual([]);
    const night = town(0.5);
    night.run(3);
    expect(night.cast()).toHaveLength(3);
  });

  it('se habla con ellos, se elige respuesta y se paga', () => {
    const { crowd, p, run, purse, said } = town();
    run(2);
    expect(crowd.corners.prompt(p)).toMatch(/^Hablar con /);
    expect(crowd.corners.engage(p)).toBe(true);
    crowd.corners.answer(2);
    expect(crowd.corners.card).toMatchObject({ name: 'Dos', text: '¿Sí?' });
    crowd.corners.answer(0);
    expect(crowd.corners.card).toBeNull();
    run(0.1);
    expect(said.has('Vale.')).toBe(true);
    crowd.corners.engage(p);
    crowd.corners.answer(0);
    expect(purse.cash).toBe(90);
    purse.cash = 3;
    crowd.corners.engage(p);
    expect(crowd.corners.card!.replies[0]!.ok).toBe(false);
    crowd.corners.answer(0);
    expect(purse.cash).toBe(3);
    // Al sacar un arma se acaba la conversación.
    p.weapon = 'gun';
    run(0.1);
    expect(crowd.corners.card).toBeNull();
  });

  it('un encargo se cumple yendo a los puntos, y si no, se pierde', () => {
    const { crowd, p, run, purse, said } = town();
    run(2);
    crowd.corners.engage(p);
    crowd.corners.answer(1);
    expect(crowd.corners.goal).toMatchObject({ label: 'Ve allí', step: 1, of: 2 });
    [p.x, p.z] = [3, 18];
    run(1.2);
    expect(crowd.corners.loaded).toBe(true);
    [p.x, p.z] = [0, 16.2];
    run(0.2);
    expect(crowd.corners.goal).toBeNull();
    expect(purse.cash).toBe(125);
    expect(said.has('Bien hecho.')).toBe(true);
    crowd.corners.engage(p);
    crowd.corners.answer(1);
    [p.x, p.z] = [0, 17.4];
    run(21);
    expect(crowd.corners.goal).toBeNull();
    expect(purse.cash).toBe(125);
  });

  it('quien acompaña al jugador lo sigue y después vuelve a su sitio', () => {
    const { crowd, p, run, cast } = town();
    run(2);
    crowd.corners.engage(p);
    crowd.corners.answer(3);
    expect(crowd.corners.goal!.label).toBe('Llévala');
    [p.x, p.z] = [5, 21];
    run(12, () => crowd.corners.goal === null);
    const guest = cast().find((a) => a.who === roleId(0, 1))!;
    expect(Math.hypot(guest.x - 5, guest.z - 21)).toBeLessThan(6.1);
    run(16);
    expect(Math.hypot(guest.x - 1, guest.z - 15)).toBeLessThan(0.7);
  });

  it('hay incidentes, se puede intervenir y todos vuelven a lo suyo', () => {
    const { crowd, p, run, purse, said, cast } = town();
    run(60, () => crowd.corners.sites[0]!.incident !== null);
    expect(crowd.corners.sites[0]!.incident).not.toBeNull();
    run(3);
    expect(said.has('¡Socorro!')).toBe(true);
    expect(purse.notes).toContain('Pasa algo.');
    expect(crowd.corners.prompt(p)).toBe('Meterse');
    crowd.corners.engage(p);
    crowd.corners.answer(0);
    expect(purse.cash).toBe(105);
    expect(crowd.corners.sites[0]!.incident).toBeNull();
    run(8);
    const one = cast().find((a) => a.who === roleId(0, 0))!;
    expect(Math.hypot(one.x + 1, one.z - 15)).toBeLessThan(0.7);
    // Si nadie hace nada, también se acaba.
    crowd.corners.begin(crowd.corners.sites[0]!, trio.incidents[0]!);
    run(14);
    expect(said.has('Ya está.')).toBe(true);
  });

  it('huyen de un tiroteo como cualquiera', () => {
    const { crowd, p, run, cast } = town();
    run(2);
    p.weapon = 'gun';
    crowd.violence(p.x, p.z, 16, null);
    run(4);
    expect(cast().some((a) => Math.hypot(a.x, a.z - 15) > 3)).toBe(true);
    expect(crowd.corners.prompt(p)).toBeNull();
  });
});

describe('contenido de los rincones de Cáceres', () => {
  const defs = CACERES.corners!;

  it('nadie se llama igual ni hay rincones repetidos', () => {
    expect(defs.length).toBeGreaterThanOrEqual(14);
    expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
    const names = defs.flatMap((d) => d.cast.map((c) => c.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(defs.map((d) => [d.id, d] as const))('%s: todas las conversaciones llevan a algún sitio', (_, def) => {
    const seats = def.cast.length;
    const tasks: Task[] = [];
    let texts = 0;
    for (const bag of [new Set<string>(), new Set(['queso', 'manta', 'cinturon'])]) for (const seed of [1, 2, 3]) {
      const rnd = mulberry32(seed);
      const stage: Stage = {
        def, hour: 12, memory: {}, bag, money: 500, me: { x: 0, z: 0 }, rnd,
        earn: (n) => expect(n).toBeGreaterThan(0),
        say: (seat, text) => { expect(seat).toBeLessThan(seats); expect(text.length).toBeGreaterThan(0); },
        act: (seat) => expect(seat ?? 0).toBeLessThan(seats),
        move() {}, note() {}, cheer() {}, flash() {},
        hearsay: (text) => expect(text.length).toBeGreaterThan(10),
        task: (t) => tasks.push(t),
        world: ([x, z]) => ({ x, z }),
      };
      const walk = (talk: Talk, depth: number): void => {
        texts += 1;
        expect(talk.text.length).toBeGreaterThan(0);
        expect(talk.text.length).toBeLessThan(190);
        expect(talk.who ?? 0).toBeLessThan(seats);
        expect(talk.replies.length).toBeGreaterThan(0);
        expect(talk.replies.length).toBeLessThanOrEqual(4);
        expect(depth).toBeLessThan(6);
        for (const r of talk.replies) {
          expect(r.say.length).toBeLessThan(70);
          const next = r.then(stage);
          if (next && typeof next === 'object') walk(next, depth + 1);
          else expect(next).toBeTruthy();
        }
      };
      for (let seat = 0; seat < seats; seat += 1) walk(def.talk(stage, seat), 0);
      for (const k of def.incidents) {
        expect(k.who).toBeLessThan(seats);
        expect(Math.max(...k.beats.map((b) => b.at))).toBeLessThan(k.seconds);
        for (const b of k.beats) expect(b.who).toBeLessThan(seats);
        walk(k.offer(stage), 0);
        k.missed?.(stage);
      }
      for (const t of tasks.splice(0)) {
        expect(t.who ?? t.escort ?? 0).toBeLessThan(seats);
        expect(t.done(stage).length).toBeGreaterThan(0);
        expect(t.fail(stage).length).toBeGreaterThan(0);
      }
    }
    expect(texts).toBeGreaterThan(6);
    for (const chat of def.chats) for (const [seat] of chat) expect(seat).toBeLessThan(seats);
    for (const c of def.chants?.list ?? []) expect(c.who).toBeLessThan(seats);
  });
});
