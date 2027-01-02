import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { mulberry32 } from '../core/rng';
import { goodById } from '../empire/catalog';
import { Empire } from '../empire/empire';
import { MEET_S, type Order } from '../empire/orders';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { Crowd, type Presence } from '../game/mind';
import { NpcManager } from '../game/npc';
import { findPlaces } from '../game/places';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Meetings } from './meetings';

const DT = 1 / 30;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 20);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const places = findPlaces(PROTOTIPO, world, grid, { x: 0, z: 14 });
const SPOT = { x: 0, z: 14, name: 'Plaza' };
const hierba = goodById('hierba')!;

function town(seed = 3) {
  const npcs = new NpcManager();
  const crowd = new Crowd(npcs, grid, { sees: () => true, punch() {}, calling() {}, reported() {} }, 5);
  const empire = new Empire([], mulberry32(seed));
  const wallet = new Wallet(1000);
  const inventory = new Inventory(roomFor);
  const told: string[] = [];
  const dealt: unknown[] = [];
  const p: Presence = { x: 0, z: 55, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12, sees: () => false };
  const meetings = new Meetings({
    trade: empire.trade, crowd, wallet, inventory, stops: [SPOT], road: () => false, hall: () => undefined, business: () => undefined,
    tell: (from, text) => told.push(`${from}: ${text}`), note() {}, sound() {}, hand() {}, dealt: (at) => dealt.push(at),
  });
  crowd.setPlaces(places);
  crowd.populate(PROTOTIPO.population, p);
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += DT) {
      meetings.update(DT, p);
      crowd.update(DT, p);
      crowd.populate(PROTOTIPO.population, p, DT);
      npcs.update(DT, world, p.x, p.z);
    }
  };
  /** El jugador se acerca a quien lo espera. */
  const meet = (order: Order): void => {
    run(2);
    const at = meetings.where(order)!;
    Object.assign(p, { x: at.x + 1.3, z: at.z });
    run(1);
  };
  run(1);
  return { npcs, crowd, empire, trade: empire.trade, wallet, inventory, told, dealt, p, meetings, run, meet };
}

describe('citas en la calle', () => {
  it('el mayorista espera en el sitio, y la mercancía cambia de manos a mitad del gesto', () => {
    const g = town();
    const order = g.trade.request(5) ?? (g.trade.meetSupplier(), g.trade.request(5)!);
    g.meet(order);
    expect(g.crowd.guest(order.who)?.act).toBe('deal');
    expect(g.meetings.prompt(g.p)).toContain('Comprar 5');
    expect(g.meetings.interact(g.p)).toBe(true);
    expect(g.inventory.count('hierba')).toBe(0);
    g.run(1);
    expect(g.inventory.count('hierba')).toBe(5);
    expect(g.wallet.balance).toBe(950);
    expect(g.dealt).toHaveLength(1);
    g.run(2);
    // Hecho el trato, vuelve a ser un vecino más.
    expect(g.crowd.guest(order.who)).toBeNull();
  });

  it('si no puede pisar el sitio, espera al lado en vez de dar vueltas', () => {
    const g = town();
    g.p.sees = () => true;
    Object.assign(g.p, { x: 0, z: 30 });
    const order = g.trade.request(5)!;
    // Algo ocupa justo el punto: el camino no termina nunca.
    const lead = g.crowd.lead.bind(g.crowd);
    g.crowd.lead = (m, to, speed, dt, near) => (lead(m, to, speed, dt, near), false);
    g.run(90);
    const at = g.meetings.where(order)!;
    const who = g.meetings.person(order.who);
    expect(who).not.toBeNull();
    expect(Math.hypot(who!.x - at.x, who!.z - at.z)).toBeLessThan(6);
    Object.assign(g.p, { x: who!.x + 1.3, z: who!.z });
    g.run(0.5);
    expect(g.meetings.prompt(g.p)).toContain('Comprar 5');
  });

  it('si el jugador se va a mitad, no se cobra ni se entrega', () => {
    const g = town();
    const order = g.trade.request(5)!;
    g.meet(order);
    g.meetings.interact(g.p);
    g.p.x += 12;
    g.run(2);
    expect(g.inventory.count('hierba')).toBe(0);
    expect(g.wallet.balance).toBe(1000);
  });

  it('un cliente compra en persona, y sin mercancía solo se queja', () => {
    const g = town();
    g.trade.deliver(g.trade.request(5)!, g.inventory, g.wallet);
    for (let t = 0; t < 400 && !g.trade.orders.some((o) => o.state === 'asked'); t += 5) g.empire.update(5);
    const order = g.trade.orders[0]!;
    expect(g.told.some((t) => t.includes('¿Tienes'))).toBe(true);
    g.trade.accept(order);
    g.inventory.remove('hierba', 5);
    g.meet(order);
    const { balance } = g.wallet;
    g.meetings.interact(g.p);
    g.run(2);
    expect(g.wallet.balance).toBe(balance);
    g.inventory.add(hierba, 20);
    expect(g.meetings.prompt(g.p)).toContain('Vender');
    g.meetings.interact(g.p);
    g.run(2);
    expect(g.wallet.balance).toBe(balance + order.qty * order.price);
  });

  it('nadie más es ese vecino mientras espera, y solo hay uno', () => {
    const g = town();
    const order = g.trade.request(5)!;
    g.meet(order);
    g.run(20);
    expect(g.npcs.agents.filter((a) => a.who === order.who)).toHaveLength(1);
  });

  it('lejos no gasta nada, y al acabarse el tiempo se va', () => {
    const g = town();
    const order = g.trade.request(5)!;
    Object.assign(g.p, { x: 400, z: 400 });
    g.run(2);
    expect(g.crowd.guest(order.who)).toBeNull();
    for (let t = 0; t <= MEET_S; t += 5) g.empire.update(5);
    expect(g.trade.orders).toHaveLength(0);
    expect(g.told.some((t) => t.includes('No espero más'))).toBe(true);
  });

  it('a quien se le hace daño deja de hacer tratos', () => {
    const g = town();
    const order = g.trade.request(5)!;
    g.meet(order);
    g.crowd.guest(order.who)!.wronged = true;
    g.run(1);
    expect(g.trade.orders).toHaveLength(0);
  });
});
