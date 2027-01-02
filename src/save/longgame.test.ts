import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { GOODS, goodById } from '../empire/catalog';
import { SHIFT_S, TICK_S } from '../empire/clock';
import { Empire } from '../empire/empire';
import { GANG_IDS } from '../empire/gangs';
import { waiting } from '../empire/orders';
import { UPGRADE_LIST } from '../empire/upgrades';
import type { EstateSite } from '../estate/catalog';
import { Domicile } from '../estate/domicile';
import { Estate } from '../estate/estate';
import { PIECES } from '../flats/catalog';
import { Flats, STORE_MOST } from '../flats/flats';
import { LISTINGS } from '../flats/listings';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { SITES } from '../world/zones/caceres-locales';
import { readSave, VERSION, writeSave, type SaveGame } from './format';

/** Lo que no son negocios ni viviendas. */
const REST = {
  at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, moves: [],
  look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [],
  deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } },
  people: { clock: 0, gone: [], known: [] }, swag: [], searched: {}, police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [], armoury: [],
};
const PLOTS: EstateSite[] = [
  { id: 'cochera', class: 'lockup', kind: 'cochera', name: 'Cochera', rate: 1 }, { id: 'casa', class: 'home', kind: 'casa', name: 'Casa', rate: 1 }, { id: 'villa', class: 'home', kind: 'villa', name: 'Villa', rate: 1 },
];
const HOURS = 60;
const ROLES = ['trabajador', 'encargado', 'conductor', 'distribuidor', 'seguridad'] as const;

/** Lo primero en que no coinciden dos partidas, con su sitio. */
function differs(a: unknown, b: unknown, at = ''): string | null {
  if (a === b) return null;
  // El reparto de una zona se ajusta a cien al abrir: una centésima arriba o abajo.
  if (typeof a === 'number' && typeof b === 'number' && !Number.isInteger(a) && Math.abs(a - b) < 0.02) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${at}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const found = differs((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`);
    if (found) return found;
  }
  return null;
}

/**
 * Sesenta horas de alguien que lo toca todo sin orden ni concierto: compra, contrata, mejora, se pelea, acepta encargos,
 * reforma y vende pisos, y cierra y vuelve a abrir la partida a cada rato. No busca ganar: busca estados imposibles.
 */
class Chaos {
  readonly wallet = new Wallet(3000);
  readonly inventory = new Inventory(roomFor);
  empire = this.raise();
  flats = new Flats<unknown>();
  estate = new Estate(PLOTS);
  domicile = new Domicile(this.estate, this.flats);
  did = new Set<string>();
  largest = 0;
  private readonly rnd: () => number;

  constructor(private readonly seed: number) {
    this.rnd = mulberry32(seed);
  }

  private raise(): Empire {
    const empire = new Empire(SITES, mulberry32(this.seed * 7 + 1), mulberry32(this.seed * 7 + 2));
    let n = 0;
    empire.trade.market = { places: () => `p${(n += 1) % 9}`, carries: (good) => this.inventory.count(good) > 0, lost: () => false, away: () => false };
    empire.war.zoneOf = () => 'Centro';
    empire.missions.equip(this.wallet, this.inventory);
    return empire;
  }

  private pick<T>(list: readonly T[]): T | undefined {
    return list[Math.floor(this.rnd() * list.length)];
  }

  private note(what: string, done: unknown): void {
    if (done) this.did.add(what);
  }

  act(): void {
    const { empire, wallet, inventory, flats, estate, rnd } = this;
    const { trade, war, missions, law } = empire;
    const b = this.pick(empire.businesses);
    const n = Math.floor(rnd() * 20);
    if (n === 0) this.note('local', empire.buy(this.pick(SITES)!, wallet));
    else if (n === 1 && b) { const role = this.pick(ROLES)!; const who = trade.candidates(role, empire.shift)[0]; if (who !== undefined && trade.vacancies(b.site.id, role) > 0) this.note(role, trade.hire(who, role, b.site.id, wallet, role === 'conductor' ? this.pick(empire.businesses)!.site.id : 'Centro')); }
    else if (n === 2 && b) this.note('mejora', empire.improve(b, this.pick(UPGRADE_LIST)!, wallet));
    else if (n === 3 && b) { const euros = Math.floor(rnd() * 900); if (wallet.spend(euros)) b.deposit(euros); }
    else if (n === 4 && b) wallet.earn(b.withdraw());
    else if (n === 5 && b) this.note('material', rnd() < 0.5 ? empire.supply(b, 12, wallet) : empire.supplyFromTill(b, 12));
    else if (n === 6) { const c = this.pick(trade.clients); if (c) this.note('reparto', trade.assign(c, this.pick([null, ...trade.staff.filter((e) => e.role === 'distribuidor')])!)); }
    else if (n === 7) { const o = this.pick(trade.orders); if (o) { if (rnd() < 0.2) trade.refuse(o); else if (rnd() < 0.4 && b) this.note('cita en local', trade.invite(o, b.site.id)); else trade.accept(o); } }
    else if (n === 8 || n === 9) { const o = trade.orders.find((one) => waiting(one)); if (o) this.note('venta', trade.deliver(o, inventory, wallet)); }
    else if (n === 10 && b) { const g = this.pick(GOODS)!; if (rnd() < 0.5) { const got = Math.min(b.stock[g.id], inventory.room(g)); b.take(g.id, got); if (got > 0) inventory.add(g, got); } else { const put = b.put(g.id, inventory.count(g.id)); if (put > 0) inventory.remove(g.id, put); } }
    else if (n === 11) this.note(rnd() < 0.5 ? 'pago' : 'plante', war.threat && (rnd() < 0.5 ? war.paid() : war.defy()));
    else if (n === 12 && war.attack) { this.note('ataque', true); if (rnd() < 0.5) war.repel(); else war.sack(); }
    else if (n === 13) { const e = this.pick(trade.staff); if (e && rnd() < 0.15) trade.dismiss(e); else if (e && rnd() < 0.15) this.note('detenido', (trade.detain(e), true)); }
    else if (n === 14) { const m = this.pick(missions.offers()); if (m) this.note('encargo', missions.accept(m.id)); }
    else if (n === 15 || n === 16) this.mission();
    else if (n === 17) { const l = this.pick(LISTINGS)!; if (flats.has(l.id) && rnd() < 0.3) wallet.earn(flats.sell(l)); else this.note('piso', flats.buy(l, (euros) => wallet.spend(euros))); if (rnd() < 0.3) this.domicile.toFlat(l.id); this.domicile.mend(); }
    else if (n === 18) { const site = this.pick(PLOTS)!; this.note('casa', estate.buy(site, wallet)); if (rnd() < 0.3) estate.settle(site.id); this.domicile.mend(); }
    else if (n === 19) this.reform();
    if (b && rnd() < 0.1) this.note('arreglo', empire.repair(b, wallet));
    if (b && rnd() < 0.03) { b.suspicion = 90; law.tick(); }
    if (rnd() < 0.1) { const c = this.pick(trade.clients); if (c) this.note('venta en casa', trade.sellAtHome(c, inventory, wallet)); }
    if (rnd() < 0.05) trade.request(this.pick([5, 10, 20])!);
    if (rnd() < 0.05) this.note('cliente', trade.welcome(Math.floor(rnd() * 60)));
    // Dinero de otros sitios: sin él no se llega a probar lo caro.
    if (rnd() < 0.05) wallet.earn(6000);
  }

  private mission(): void {
    const { missions } = this.empire;
    const active = this.pick(missions.active);
    const scene = active && this.pick(missions.scenes(active));
    if (!active || !scene || scene.kind === 'foes') return;
    const turn = scene.kind === 'talk' ? this.pick(scene.replies.filter((r) => !r.blocked))?.run() : scene.run();
    if (turn && turn.go !== 'stay') { missions.settle(active, turn); if (turn.go === 'done') this.did.add('encargo hecho'); }
  }

  private reform(): void {
    const { flats, rnd } = this;
    const l = this.pick(flats.owned);
    const draft = l && flats.draft(l);
    if (!draft) return;
    const piece = this.pick(PIECES.filter((p) => p.group !== 'fijo'))!;
    const { w, d } = l.plan;
    for (let k = 0; k < 12; k += 1) if (draft.add(draft.shell.settle({ piece: piece.id, x: rnd() * w, z: rnd() * d, turn: 90 * Math.floor(rnd() * 4), tint: 0 })) === null) break;
    const old = this.pick(draft.items);
    if (old && rnd() < 0.4) draft.remove(old);
    this.note('reforma', flats.commit(draft, (euros) => this.wallet.spend(euros)));
    if (rnd() < 0.3) flats.receive(piece.id, 0);
  }

  file(): SaveGame {
    return { ...REST, version: VERSION, money: this.wallet.balance, empire: this.empire.save(), estate: this.estate.save(), flats: this.flats.save() } as unknown as SaveGame;
  }

  /** Cierra y vuelve a abrir. */
  reopen(): void {
    const text = writeSave(this.file());
    this.largest = Math.max(this.largest, text.length);
    const read = readSave(text);
    if (!read.ok) throw new Error(read.detail);
    const { save } = read;
    this.wallet.balance = save.money;
    this.empire = this.raise();
    this.empire.load(save.empire);
    this.flats = new Flats<unknown>();
    this.estate = new Estate(PLOTS);
    this.domicile = new Domicile(this.estate, this.flats);
    this.estate.load(save.estate);
    this.flats.load(save.flats);
    if (this.flats.main !== null) this.estate.leave();
    // Abrir y volver a guardar no cambia nada: ni se gana ni se pierde.
    expect(differs(JSON.parse(text), JSON.parse(writeSave(this.file())))).toBeNull();
  }

  /** Lo que nunca puede pasar. */
  check(): void {
    const { empire, wallet, inventory, flats } = this;
    const { trade, war } = empire;
    const whole = (n: number, what: string): void => { if (!Number.isInteger(n) || n < 0) throw new Error(`${what}: ${n}`); };
    const once = (list: readonly (string | number)[], what: string): void => { if (new Set(list).size !== list.length) throw new Error(`repetido: ${what}`); };
    whole(wallet.balance, 'dinero');
    const sites = new Set(empire.businesses.map((b) => b.site.id));
    for (const b of empire.businesses) {
      whole(b.cash, `caja de ${b.site.id}`);
      whole(b.feed, 'material');
      for (const g of GOODS) { whole(b.stock[g.id], g.id); whole(inventory.count(g.id), g.id); }
      if (b.stored > b.room || b.feed + b.ordered > b.feedRoom) throw new Error(`${b.site.id} a rebosar: ${b.stored}/${b.room}, ${b.feed}+${b.ordered}/${b.feedRoom}`);
      for (const role of ROLES) if (trade.vacancies(b.site.id, role) < 0) throw new Error(`sobra gente en ${b.site.id}`);
    }
    once(empire.businesses.map((b) => b.site.id), 'local');
    once([...trade.staff.map((e) => e.who), ...trade.held.map((h) => h.employee.who), ...trade.clients.map((c) => c.who)], 'persona');
    once(trade.orders.map((o) => o.id), 'pedido');
    for (const e of trade.staff) if (!sites.has(e.site)) throw new Error('empleado sin local');
    for (const c of trade.clients) if (c.dealer !== null && trade.employee(c.dealer)?.role !== 'distribuidor') throw new Error('cliente sin distribuidor');
    for (const zone of ['Centro', 'El Perú']) { const sum = [...GANG_IDS, 'you' as const].reduce((t, side) => t + war.turf.share(zone, side), 0); if (sum > 100.5) throw new Error(`zona al ${sum}`); }
    if (war.attack && !sites.has(war.attack.site)) throw new Error('ataque a un local que no es suyo');
    if (flats.main !== null && !flats.has(flats.main)) throw new Error('domicilio ajeno');
    if (flats.stored > STORE_MOST) throw new Error('almacén a rebosar');
    if (empire.books.rows.length > 16) throw new Error('libro sin fin');
  }
}

describe('una partida larga con todo a la vez', () => {
  const games = [11, 12, 13].map((seed) => new Chaos(seed));

  it.each(games.map((g, i) => [i + 1, g] as const))('partida %i: sesenta horas sin estados imposibles, cerrando y abriendo', (_, g) => {
    g.inventory.add(goodById('hierba')!, 5);
    g.empire.trade.meetSupplier();
    let next = SHIFT_S * 3;
    for (let t = 0; t < HOURS * 3600; t += TICK_S) {
      g.empire.update(TICK_S);
      if (t % 30 < TICK_S) { g.act(); g.check(); }
      if (t >= next) { g.reopen(); g.check(); next = t + SHIFT_S * 3 + 7; }
    }
    expect(g.empire.businesses.length).toBeGreaterThan(3);
    expect(g.empire.trade.clients.length).toBeGreaterThan(3);
    expect(g.largest).toBeLessThan(150_000);
  }, 60_000);

  it('entre las tres se ha tocado todo', () => {
    const did = new Set(games.flatMap((g) => [...g.did]));
    for (const what of ['local', ...ROLES, 'mejora', 'material', 'cliente', 'reparto', 'cita en local', 'venta', 'pago', 'plante', 'ataque', 'encargo', 'encargo hecho', 'piso', 'casa', 'reforma', 'arreglo', 'venta en casa', 'detenido']) expect(did, what).toContain(what);
  });
});
