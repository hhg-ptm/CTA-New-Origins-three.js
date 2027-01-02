import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { mulberry32 } from '../core/rng';
import type { Site } from '../empire/catalog';
import { Empire } from '../empire/empire';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import type { Presence } from '../game/mind';
import { Materials } from '../render/materials';
import { Tasks } from './tasks';

const SITES: Site[] = [{ id: 'cultivo', kind: 'cultivo', name: 'C', rate: 1 }, { id: 'trastero', kind: 'trastero', name: 'T', rate: 1 }];
function start(buys = 2) {
  const empire = new Empire(SITES, mulberry32(4));
  const wallet = new Wallet(1e6);
  const inventory = new Inventory(roomFor);
  let n = 0;
  empire.trade.market = { places: () => `p${(n += 1) % 6}`, carries: () => true, lost: () => false, away: () => false };
  empire.missions.equip(wallet, inventory);
  for (const s of [SITES[1]!, SITES[0]!].slice(0, buys)) empire.buy(s, wallet);
  const scene = new Group();
  const said: string[] = [];
  const p: Presence = { x: 500, z: 0, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  const place = (name: string) => ({ x: Number(name.slice(1)) * 20 || 0, z: 0, name });
  const tasks = new Tasks({
    empire, scene, mats: new Materials(), ground: () => 2, place, person: (who) => { const c = tasks.contacts.find((o) => o.who === who); return c ? place(c.place) : null; },
    say: (_, text) => said.push(text), tell: (_, text) => said.push(text), note: (text) => said.push(text), sound() {}, dress() {}, reach() {},
  });
  return { empire, missions: empire.missions, wallet, inventory, scene, tasks, p, place, said };
}

describe('encargos en la calle', () => {
  it('los bultos salen en su sitio, se abren y desaparecen', () => {
    const g = start();
    const a = g.missions.accept('perdida')!;
    g.p.x = 0;
    g.tasks.update(1, g.p);
    const shown = (): number => g.scene.children.filter((c) => c.visible).length;
    expect(shown()).toBe(3);
    expect(g.scene.children[0]!.position.y).toBe(2);
    expect(g.tasks.label).toContain('0 de 3');
    for (const key of ['p', 'q', 'r'] as const) if (g.missions.active.length > 0) {
      g.p.x = g.place(String(a.data[key])).x;
      g.tasks.update(1, g.p);
      expect(g.tasks.prompt(g.p)).toBe('Abrir el bulto');
      expect(g.tasks.interact(g.p)).toBe(true);
    }
    g.tasks.update(1, g.p);
    expect(g.inventory.items().length).toBe(1);
    expect(shown()).toBe(0);
    expect(g.tasks.label).toBeNull();
  });

  it('se habla con la tarjeta: lo que no se puede pagar no se elige, y al alejarse se cierra', () => {
    const g = start(0);
    g.empire.trade.income = 400;
    const a = g.missions.accept('prestamo')!;
    g.tasks.update(1, g.p);
    const who = Number(a.data.who);
    expect(g.tasks.contacts).toEqual([{ who, place: a.data.place }]);
    g.p.x = g.place(String(a.data.place)).x + 1;
    g.tasks.open(who);
    expect(g.tasks.card?.replies).toHaveLength(3);
    const before = g.wallet.balance;
    g.tasks.answer(1);
    expect(g.tasks.card?.replies[1]!.ok).toBe(false);
    g.tasks.answer(1);
    g.tasks.answer(0);
    expect(g.wallet.balance).toBe(before + 2500);
    expect(g.tasks.card).toBeNull();
    g.wallet.balance = 10;
    g.tasks.update(1, g.p);
    g.tasks.open(who);
    g.tasks.answer(0);
    expect(a.step).toBe(1);
    g.p.x += 50;
    g.tasks.update(0.1, g.p);
    expect(g.tasks.card).toBeNull();
  });
});
