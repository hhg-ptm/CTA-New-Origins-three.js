import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { HOMES } from '../estate/catalog';
import { LISTINGS } from '../flats/listings';
import { SITES } from '../world/zones/caceres-locales';
import type { Business } from './business';
import { GOODS, priceOf, type PremisesKind, type Site } from './catalog';
import { Empire } from './empire';
import { waiting } from './orders';
import type { Role } from './staff';
import { WHOLESALE } from './trade';

/**
 * Horas de partida sin gráficos. Cada jugador hace una cosa detrás de otra, y todas le cuestan tiempo: ir a una cita, al
 * mayorista o a un local. No comete delitos ni gana dinero de otra manera.
 */
interface Player {
  /** Segundos que le cuesta cada recado, y parte del tiempo que dedica a otras cosas. */
  trip: number;
  idle: number;
  /** Contrata gente. */
  hires: boolean;
  /** Atiende a clientes en persona; si no, lo deja todo en manos de su gente. */
  sells: boolean;
}
interface Start { owns?: readonly PremisesKind[]; money?: number; grows?: boolean }
interface Run { firstAt: number; at: number[]; worth: number[]; empire: Empire }

const ORDER: readonly PremisesKind[] = ['trastero', 'cultivo', 'procesado', 'laboratorio', 'centro'];
const cheapest = (kind: PremisesKind): Site => SITES.filter((s) => s.kind === kind).sort((a, b) => priceOf(a) - priceOf(b))[0]!;
const ACTIVE: Player = { trip: 150, idle: 0.05, hires: true, sells: true };
const CAREFUL: Player = { trip: 200, idle: 0.35, hires: false, sells: true };
const AUTOMATIC: Player = { trip: 150, idle: 0.05, hires: true, sells: false };

function play(who: Player, hours: number, seed: number, { owns = [], money = 180, grows = true }: Start = {}, retires = Infinity): Run {
  const rnd = mulberry32(seed);
  const empire = new Empire(SITES, rnd);
  const { trade, businesses } = empire;
  const wallet = new Wallet(1e9);
  const inventory = new Inventory(roomFor);
  trade.market = { places: () => 'x', carries: (good) => inventory.count(good) > 0, lost: () => false, away: () => false };
  const staff = (b: Business): void => {
    const sign = (role: Role, to: string | null = null): void => {
      const one = trade.candidates(role, empire.shift)[0];
      if (one !== undefined && trade.vacancies(b.site.id, role) > 0 && !(role === 'trabajador' && trade.at(b.site.id).some((e) => e.role === role))) trade.hire(one, role, b.site.id, wallet, to);
    };
    if (b.type.recipe) { sign('encargado'); sign('trabajador'); }
    const mill = businesses.find((o) => o.kind === 'procesado');
    if (b.kind === 'cultivo' && mill) sign('conductor', mill.site.id);
    if (b.kind !== 'cultivo' || !mill) sign('distribuidor', `barrio-${b.site.id}`);
  };
  for (const kind of owns) empire.buy(cheapest(kind), wallet);
  if (who.hires) businesses.forEach(staff);
  for (const b of businesses) b.deposit(600);
  wallet.balance = money;
  const run: Run = { firstAt: Infinity, at: [], worth: [], empire };
  const errand: { run: (() => void) | null } = { run: null };
  let busy = 0;
  const go = (then: () => void, trips = 1): void => { busy = who.trip * trips * (0.7 + rnd() * 0.6); errand.run = then; };
  const wages = (b: Business): number => trade.at(b.site.id).reduce((n, e) => n + e.wage, 0);
  /** Lo que conviene tener en la caja: dos jornadas y un pedido de material. */
  const till = (b: Business): number => (b.type.upkeep + wages(b)) * 2 + (b.type.feed ? b.type.feed.price * b.type.recipe!.batch * 3 : 0);
  const visit = (b: Business): void => {
    const { feed, recipe } = b.type;
    if (b.cash < till(b)) { const n = Math.min(till(b) - b.cash, Math.floor(wallet.balance * 0.6)); if (n > 0 && wallet.spend(n)) b.deposit(n); }
    if (b.cash > till(b) * 1.5) { const all = b.withdraw(); b.deposit(till(b)); wallet.earn(all - till(b)); }
    if (feed && recipe) empire.supply(b, Math.min(b.feedSpace, recipe.batch * 4, Math.floor(wallet.balance / 2 / feed.price)), wallet);
    if (who.hires && b.type.recipe) staff(b);
    if (!who.sells) return;
    // Deja lo que lleve y coge un poco de todo, empezando por lo que le han pedido.
    for (const g of GOODS) { const n = Math.min(inventory.count(g.id), b.space); if (n > 0 && inventory.remove(g.id, n)) b.put(g.id, n); }
    for (const o of trade.orders) if (o.kind === 'street') { const g = GOODS.find((one) => one.id === o.good)!; const n = Math.min(o.qty - inventory.count(g.id), b.stock[g.id], inventory.room(g)); if (n > 0) { b.take(g.id, n); inventory.add(g, n); } }
    for (const g of [...GOODS].reverse()) if (recipe?.from !== g.id) {
      const n = Math.min(b.stock[g.id], inventory.room(g), 6);
      if (n > 0) { b.take(g.id, n); inventory.add(g, n); }
    }
  };
  /** Quien se retira pasa todos sus clientes a su gente. */
  const delegate = (): void => {
    for (const c of trade.clients) if (c.dealer === null) for (const e of trade.staff) if (trade.assign(c, e)) break;
  };
  /** Con demasiados clientes, los que menos cuentan van a los distribuidores. */
  const share = (): void => {
    for (const c of [...trade.clients].sort((a, b) => b.trust - a.trust).slice(12)) if (c.dealer === null) for (const e of trade.staff) if (trade.assign(c, e)) break;
  };
  const act = (): void => {
    if (rnd() < who.idle) { busy = 120; return; }
    if (who.hires && who.sells) share();
    const next = grows ? ORDER[businesses.length] : undefined;
    if (next && wallet.balance >= priceOf(cheapest(next)) * 1.05) {
      go(() => {
        const b = empire.buy(cheapest(next), wallet);
        if (b && who.hires && b.type.recipe) staff(b);
      });
      return;
    }
    if (who.sells) {
      const ready = trade.orders.filter((o) => o.kind === 'street' && waiting(o) && inventory.count(o.good) >= o.qty).sort((a, b) => a.left - b.left)[0];
      if (ready) { go(() => void trade.deliver(ready, inventory, wallet)); return; }
      const asked = trade.orders.find((o) => o.state === 'asked' && inventory.count(o.good) >= o.qty);
      if (asked) { trade.accept(asked); return; }
    }
    const mill = businesses.find((b) => b.kind === 'procesado');
    const farm = businesses.find((b) => b.kind === 'cultivo');
    if (who.sells && mill && mill.stock.hierba < 10 && mill.space >= 20) {
      const from = farm && farm.stock.hierba >= 10 ? farm : null;
      if (from) { go(() => void mill.put('hierba', from.take('hierba', 20)), 1.5); return; }
      if (wallet.spend(20 * WHOLESALE.price)) { go(() => void mill.put('hierba', 20), 1.5); return; }
    }
    const short = (b: Business): boolean => (who.sells && trade.orders.some((o) => o.state === 'asked' && inventory.count(o.good) < o.qty && b.stock[o.good] >= o.qty));
    const undone = (b: Business): boolean => who.hires && b.type.recipe !== null && b.type.recipe !== undefined && !trade.at(b.site.id).some((e) => e.role === 'encargado');
    const hungry = (b: Business): boolean => undone(b) || b.cash < b.type.upkeep + wages(b) || b.cash > till(b) * 4 || (b.type.feed !== null && b.type.feed !== undefined && b.feed + b.ordered < b.type.recipe!.batch * 2);
    const call = businesses.find(short) ?? (wallet.balance > 100 ? businesses.find(hungry) : undefined);
    if (call) { go(() => visit(call)); return; }
    if (who.sells && inventory.count('hierba') < 5) {
      const pack = [20, 10, 5].find((n) => n * WHOLESALE.price <= wallet.balance && n <= inventory.room(GOODS[0]!));
      const order = pack ? trade.request(pack) : null;
      if (order) go(() => void trade.deliver(order, inventory, wallet));
    }
  };
  trade.meetSupplier();
  for (let t = 0; t < hours * 3600; t += 5) {
    if (t >= retires * 3600 && t % 720 === 0) { who = AUTOMATIC; delegate(); }
    empire.update(5);
    busy -= 5;
    if (busy <= 0) {
      const { run: done } = errand;
      errand.run = null;
      done?.();
      if (busy <= 0) act();
    }
    while (run.at.length < businesses.length) run.at.push(t / 3600);
    if (t % 3600 === 0) run.worth.push(wallet.balance + businesses.reduce((n, b) => n + b.cash - b.debt + priceOf(b.site), 0));
  }
  run.firstAt = run.at[0] ?? Infinity;
  return run;
}

const SEEDS = [3, 4, 5, 6];
/** Euros por hora una vez en marcha, con estos locales y sin comprar más. */
const rate = (owns: readonly PremisesKind[], who: Player, retires?: number): number => {
  const each = SEEDS.map((seed) => {
    const { worth } = play(who, 26, seed, { owns, money: 15000, grows: false }, retires);
    return (worth[25]! - worth[10]!) / 15;
  });
  return each.reduce((a, b) => a + b, 0) / each.length;
};

describe('la economía en muchas horas de juego', () => {
  const long = SEEDS.map((seed) => play(ACTIVE, 60, seed));

  it('el primer local llega entre las dos y las cuatro horas, desde 180 €', () => {
    for (const { firstAt } of long) {
      expect(firstAt).toBeGreaterThan(2);
      expect(firstAt).toBeLessThan(4);
    }
  });

  it('quien juega con calma tarda más, pero llega', () => {
    for (const seed of SEEDS) {
      const { firstAt, at } = play(CAREFUL, 40, seed);
      expect(firstAt).toBeGreaterThan(4);
      expect(firstAt).toBeLessThan(18);
      expect(at.length).toBeGreaterThan(1);
    }
  });

  it('cada local nuevo cuesta horas: en sesenta no se tienen todos', () => {
    for (const { at } of long) {
      expect(at.length).toBeGreaterThan(2);
      expect(at.length).toBeLessThan(5);
      for (let i = 1; i < at.length; i += 1) expect(at[i]! - at[i - 1]!).toBeGreaterThan(5);
    }
  });

  it('ningún local se paga en menos de seis horas', () => {
    let before = rate([], ACTIVE);
    for (let n = 1; n <= ORDER.length; n += 1) {
      const now = rate(ORDER.slice(0, n), ACTIVE);
      expect((now - before) * 6, ORDER[n - 1]).toBeLessThan(priceOf(cheapest(ORDER[n - 1]!)));
      before = now;
    }
  });

  it('delegarlo todo da dinero, pero como mucho algo más de la mitad que atenderlo', () => {
    for (const n of [2, 3, 4]) {
      const owns = ORDER.slice(0, n);
      const [active, automatic] = [rate(owns, ACTIVE), rate(owns, ACTIVE, 8)];
      expect(automatic, owns.join('+')).toBeGreaterThan(200);
      expect(automatic / active, owns.join('+')).toBeLessThan(0.55);
    }
  });

  it('las viviendas se ganan poco a poco: la primera en una tarde larga, el ático nunca antes de las cuarenta horas', () => {
    const price = (tier: string): number => Math.min(...LISTINGS.filter((l) => l.tier === tier).map((l) => l.price));
    const penthouse = Math.min(price('atico'), HOMES.atico.price);
    for (const { worth } of long) {
      expect(worth[20]!).toBeGreaterThan(price('economica'));
      expect(worth[10]!).toBeLessThan(price('media'));
      expect(worth[50]!).toBeGreaterThan(price('media'));
      expect(worth[40]!).toBeLessThan(price('lujo'));
      // Ni juntando todo lo que tiene.
      expect(worth[59]!).toBeLessThan(penthouse);
    }
    // Pero con el negocio entero en marcha se llega: si no, sería de adorno.
    for (const seed of SEEDS) {
      const { worth } = play(ACTIVE, 41, seed, { owns: ORDER, money: 15000, grows: false });
      expect((worth[40]! - worth[10]!) / 30).toBeGreaterThan(penthouse / 150);
    }
  });

  it('ningún taller se queda parado para siempre', () => {
    for (const { empire, worth } of long) {
      for (let h = 10; h + 8 < worth.length; h += 1) expect(worth[h + 8]!, `hora ${h}`).toBeGreaterThan(worth[h]!);
      for (const b of empire.businesses) expect(b.stored).toBeLessThanOrEqual(b.room);
    }
  });

  it('con todo comprado, el ritmo no se dispara', () => {
    for (const seed of SEEDS) {
      const { worth } = play(ACTIVE, 41, seed, { owns: ORDER, money: 15000, grows: false });
      expect(worth[40]! - worth[25]!).toBeLessThan((worth[25]! - worth[10]!) * 1.4);
    }
  });
});
