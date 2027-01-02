import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { goodById, type PremisesKind, type Site } from './catalog';
import { Empire } from './empire';
import { ACTIVE_MOST, MISSIONS, Missions, type Active, type MissionNews } from './missions';
import type { Talk, Thing } from './missions/types';
import { eligible } from './people';
import { WHOLESALE } from './trade';

const SITES = (['trastero', 'cultivo'] as const).map((kind: PremisesKind): Site => ({ id: kind, kind, name: kind, rate: 1 }));
function start(seed = 1, buys = 2) {
  const empire = new Empire(SITES, mulberry32(seed));
  const [wallet, inventory] = [new Wallet(1e6), new Inventory(roomFor)];
  let n = 0;
  empire.trade.market = { places: () => `sitio-${(n += 1) % 7}`, carries: () => true, lost: () => false, away: () => false };
  empire.missions.equip(wallet, inventory);
  for (const s of SITES.slice(0, buys)) empire.buy(s, wallet);
  const news: MissionNews[] = [];
  empire.missions.onNews = (m) => news.push(m);
  return { empire, missions: empire.missions, trade: empire.trade, wallet, inventory, news };
}
type Game = ReturnType<typeof start>;
const answer = (g: Game, a: Active, n: number): string => {
  const reply = (g.missions.scenes(a)[0] as Talk).replies[n]!;
  const turn = reply.run();
  g.missions.settle(a, turn);
  return turn.go;
};
const clients = (g: Game): void => {
  g.trade.meetSupplier();
  g.trade.deliver(g.trade.request(5)!, g.inventory, g.wallet);
  for (const c of g.trade.clients) c.trust = 40;
};

describe('encargos', () => {
  it('cada uno tiene título, recompensa y pasos', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    for (const m of MISSIONS) {
      expect(m.title && m.reward && m.from).toBeTruthy();
      expect(m.steps.length).toBeGreaterThan(0);
    }
  });

  it('el préstamo se cobra, se devuelve y no vuelve', () => {
    const g = start(1, 0);
    expect(g.missions.accept('prestamo')).toBeNull();
    g.trade.income = 2000;
    const a = g.missions.accept('prestamo')!;
    expect(eligible(Number(a.data.who))).toBe(true);
    const before = g.wallet.balance;
    expect(answer(g, a, 1)).toBe('stay');
    answer(g, a, 0);
    expect(g.wallet.balance).toBe(before + 2500);
    expect(a.step).toBe(1);
    answer(g, a, 0);
    expect(g.wallet.balance).toBe(before + 2500 - 2900);
    expect(g.missions.finished('prestamo')).toBe(true);
    expect(g.missions.offers().map((m) => m.id)).not.toContain('prestamo');
  });

  it('no devolverlo sale más caro; no llegar a cobrarlo no cuesta nada', () => {
    const g = start(1, 0);
    g.trade.income = 400;
    const before = g.wallet.balance;
    g.missions.abandon(g.missions.accept('prestamo')!);
    expect(g.wallet.balance).toBe(before);
    g.missions.rest = {};
    const a = g.missions.accept('prestamo')!;
    answer(g, a, 0);
    a.left = 5;
    g.missions.tick();
    expect(before - g.wallet.balance).toBe(3250 * 1.2 - 2500);
    expect(g.news.at(-1)).toMatchObject({ what: 'lost' });
  });

  it('los contactos nuevos se ganan con muestras', () => {
    const g = start();
    clients(g);
    const n = g.trade.clients.length;
    const held = g.inventory.count(WHOLESALE.good);
    const a = g.missions.accept('contactos')!;
    answer(g, a, 0);
    answer(g, a, 0);
    expect(g.trade.clients.length).toBe(n + 2);
    expect(g.inventory.count(WHOLESALE.good)).toBe(held - 2);
    expect(g.missions.active).toHaveLength(0);
  });

  it('el bulto está en uno de tres sitios, y se coge lo que quepa', () => {
    const g = start();
    const a = g.missions.accept('perdida')!;
    expect(new Set([a.data.p, a.data.q, a.data.r]).size).toBe(3);
    const good = goodById(String(a.data.good))!;
    const qty = Number(a.data.qty);
    const wrong = (g.missions.scenes(a) as Thing[]).find((_, i) => i !== a.data.right)!;
    g.missions.settle(a, wrong.run());
    expect(g.missions.scenes(a)).toHaveLength(2);
    for (const s of g.missions.scenes(a) as Thing[]) if (g.missions.active.includes(a)) g.missions.settle(a, s.run());
    expect(g.inventory.count(good.id)).toBe(qty);
    expect(g.missions.finished('perdida')).toBe(true);
  });

  it('arreglar lo del proveedor abarata el material, también al recargar', () => {
    const g = start();
    const grow = g.empire.of('cultivo')!;
    const before = g.empire.feedCost(grow, 100);
    grow.made = 24;
    answer(g, g.missions.accept('proveedor')!, 0);
    expect(g.empire.feedCost(grow, 100)).toBeLessThan(before);
    const other = new Empire(SITES);
    other.load(JSON.parse(JSON.stringify(g.empire.save())));
    expect(other.feedCost(other.of('cultivo')!, 100)).toBe(g.empire.feedCost(grow, 100));
  });

  it('se saca al detenido y se levanta el precinto', () => {
    const g = start();
    g.trade.hire(g.trade.candidates('trabajador', 0)[0]!, 'trabajador', 'cultivo', g.wallet);
    const e = g.trade.staff[0]!;
    const grow = g.empire.of('cultivo')!;
    g.trade.detain(e);
    grow.sealed = 1440;
    answer(g, g.missions.accept('rescate')!, 0);
    expect(g.trade.staff).toContain(e);
    const a = g.missions.accept('precinto')!;
    answer(g, a, 0);
    expect(grow.sealed).toBe(1440);
    const [tape] = g.missions.scenes(a) as Thing[];
    expect(tape!.place).toBe('puerta:cultivo');
    g.missions.settle(a, tape!.run());
    expect(grow.sealed).toBe(0);
  });

  it('el guardado conserva el paso, el tiempo y los papeles, y descarta lo que no existe', () => {
    const g = start();
    const a = g.missions.accept('perdida')!;
    a.left = 123;
    const saved = JSON.parse(JSON.stringify(g.missions.save()));
    saved.active.push({ id: 'nada', step: 0, left: 1, data: {} }, { id: 'rescate', step: 9, left: 1, data: {} });
    const other = new Empire(SITES);
    other.missions.load(saved);
    expect(other.missions.active).toEqual([a]);
  });

  it('no se aceptan más de los que caben, y se ofrecen de uno en uno', () => {
    const g = start();
    g.missions.tick();
    expect(g.news.filter((n) => n.what === 'offered')).toHaveLength(1);
    g.missions.active = Array.from({ length: ACTIVE_MOST }, () => ({ id: 'rescate', step: 0, left: 99, data: {} }));
    expect(g.missions.accept('perdida')).toBeNull();
    expect(Missions.of('perdida')).toBeDefined();
  });
});
