import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import type { Vec2 } from '../core/geom';
import { PathGrid } from '../core/path';
import { mulberry32 } from '../core/rng';
import type { Site } from '../empire/catalog';
import { Empire } from '../empire/empire';
import { GANGS } from '../empire/gangs';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import type { Presence } from '../game/mind';
import { NpcManager, type NpcAgent } from '../game/npc';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Crews } from './crews';

const world = new World(new Materials(), PROTOTIPO);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const DT = 1 / 30;
const DOOR: Vec2 = { x: 2, z: -9 };
const SITE: Site = { id: 'bajo', kind: 'trastero', name: 'BAJO', rate: 1 };

function start(seed = 1) {
  const empire = new Empire([SITE], mulberry32(seed), mulberry32(seed + 9));
  const wallet = new Wallet(1e6);
  const { war, trade, missions } = empire;
  let n = 0;
  trade.market = { places: () => `p${(n += 1) % 5}`, carries: () => true, lost: () => false, away: () => false };
  missions.equip(wallet, new Inventory(roomFor));
  empire.buy(SITE, wallet);
  war.zoneOf = () => 'Centro';
  const npcs = new NpcManager();
  const me: Presence = { x: 2, z: -6, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  const log = { you: 0, others: 0, told: [] as string[], notes: [] as string[] };
  const crews = new Crews({
    empire, npcs, grid, hidden: (x, z) => Math.hypot(x - me.x, z - me.z) > 12, sees: () => true, open: () => true,
    shoot(a, foe) {
      if (!foe) log.you += 1;
      else {
        log.others += 1;
        npcs.damageAgent(foe, 20, foe.x - a.x, foe.z - a.z);
      }
      return true;
    },
    door: () => DOOR, place: () => ({ ...DOOR, name: 'Una parada' }), beat: () => null, stops: [], tell: (_, text) => log.told.push(text), note: (text) => log.notes.push(text), sound() {}, dress() {},
  });
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += DT) {
      crews.update(DT, me);
      npcs.update(DT, world, me.x, me.z);
    }
  };
  const guard = (): void => { trade.hire(trade.candidates('seguridad', trade.staff.length)[0]!, 'seguridad', 'bajo', wallet, null); };
  const attack = (count: number): void => { war.attack = { gang: 'tunel', kind: 'robo', site: 'bajo', who: null, stage: 'here', left: 110, count }; };
  const rivals = (): NpcAgent[] => npcs.agents.filter((a) => a.crew === GANGS.tunel.tint && a.alive);
  const kill = (a: NpcAgent): void => { npcs.damageAgent(a, 500, 1, 0); crews.struck(a); };
  return { empire, war, trade, missions, npcs, me, log, crews, run, guard, attack, rivals, kill };
}

describe('bandas en la calle', () => {
  it('sin nada que hacer no hay nadie', () => {
    const g = start();
    g.run(5);
    expect(g.crews.size).toBe(0);
    expect(g.crews.label).toBeNull();
  });

  it('el ataque llega con gente, nunca más de ocho, y fuera de la vista', () => {
    const g = start();
    g.attack(12);
    const born: number[] = [];
    const { spawn } = g.npcs;
    g.npcs.spawn = (...args) => { const a = spawn.apply(g.npcs, args); born.push(Math.hypot(a.x - g.me.x, a.z - g.me.z)); return a; };
    g.run(20);
    expect(g.rivals().length).toBeGreaterThan(3);
    expect(g.crews.size).toBeLessThanOrEqual(8);
    expect(Math.min(...born)).toBeGreaterThan(12);
    expect(g.crews.label).toContain('Los del Túnel');
  });

  it('a quien mira desarmado de lejos no le disparan; al que apunta, sí', () => {
    const g = start();
    Object.assign(g.me, { x: 2, z: 9 });
    g.attack(2);
    g.run(20);
    expect(g.log.you).toBe(0);
    Object.assign(g.me, { weapon: 'firearm', aiming: true });
    g.run(8);
    expect(g.log.you).toBeGreaterThan(0);
  });

  it('echarlos gana el ataque: se cuentan las bajas y los demás se van', () => {
    const g = start();
    const people = g.war.bands.tunel.people;
    g.attack(3);
    g.run(12);
    for (const a of g.rivals().slice(0, 2)) g.kill(a);
    g.run(2);
    expect(g.war.attack).toBeNull();
    expect(g.war.bands.tunel.people).toBe(people - 2);
    expect(g.war.bands.tunel.truce).toBeGreaterThan(0);
    expect(g.war.turf.share('Centro', 'you')).toBeGreaterThan(0);
    Object.assign(g.me, { x: 400, z: 400 });
    g.run(3);
    expect(g.crews.size).toBe(0);
    expect(g.npcs.agents).toHaveLength(0);
  });

  it('los vigilantes guardan la puerta y pelean sin el jugador; si caen, su puesto queda libre', () => {
    const g = start();
    g.guard();
    g.run(25);
    expect(g.crews.size).toBe(1);
    const own = g.npcs.agents[0]!;
    expect(Math.hypot(own.x - DOOR.x, own.z - DOOR.z)).toBeLessThan(5);
    expect(own.gun).toBeUndefined();
    Object.assign(g.me, { x: 2, z: 20 });
    g.attack(4);
    g.run(40);
    expect(g.log.others).toBeGreaterThan(4);
    if (!own.alive) expect(g.trade.staff).toHaveLength(0);
    else expect(g.war.attack).toBeNull();
  });

  it('pegar a un vigilante propio lo desanima', () => {
    const g = start();
    g.guard();
    g.run(8);
    const before = g.trade.staff[0]!.morale;
    expect(g.crews.struck(g.npcs.agents[0]!)).toBe(true);
    expect(g.trade.staff[0]!.morale).toBeLessThan(before);
  });

  it('un encargo de echar a alguien se cumple echándolos, y volver no los repone', () => {
    const g = start();
    const a = g.missions.accept('reconquista')!;
    expect(a).not.toBeNull();
    const count = Number(a.data.count);
    const gang = a.data.gang as keyof typeof GANGS;
    const foes = (): NpcAgent[] => g.npcs.agents.filter((o) => o.crew === GANGS[gang].tint && o.alive);
    g.run(15);
    expect(foes()).toHaveLength(count);
    g.kill(foes()[0]!);
    const home = { x: g.me.x, z: g.me.z };
    Object.assign(g.me, { x: 400, z: 400 });
    g.run(3);
    expect(g.crews.size).toBe(0);
    Object.assign(g.me, home);
    g.run(15);
    expect(foes()).toHaveLength(count - 1);
    for (const o of foes()) g.kill(o);
    g.run(2);
    expect(g.missions.active).toHaveLength(0);
    expect(g.war.turf.share('Centro', 'you')).toBeGreaterThanOrEqual(20);
  });

  it('un vecino cualquiera no es cosa suya', () => {
    const g = start();
    const a = g.npcs.spawn(5, [{ x: 0, z: 0 }], 0, 1, 'civilian');
    expect(g.crews.struck(a)).toBe(false);
  });
});
