import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { goodById, type PremisesKind, type Site } from './catalog';
import { Client, clientsMost, TRUST_BY_OTHERS, TRUST_RECOMMEND } from './clients';
import { SHIFT_S } from './clock';
import { Empire } from './empire';
import { ANSWER_S, LATER_S, MEET_S, OPEN_MOST, PICKUP_AFTER_S, PICKUP_WAIT_S, waiting, type Order } from './orders';
import { eligible, fullName } from './people';
import { CARRY, DEALER_CLIENTS, skillOf, wageOf } from './staff';
import { WHOLESALE, type TradeNews } from './trade';

const SITES = (['trastero', 'cultivo', 'procesado'] as const).map((kind: PremisesKind): Site => ({ id: kind, kind, name: kind, rate: 1 }));
const hierba = goodById('hierba')!;

function start(seed = 1, buys = 3) {
  const empire = new Empire(SITES, mulberry32(seed));
  const wallet = new Wallet(1e6);
  const inventory = new Inventory(roomFor);
  const { trade } = empire;
  const news: TradeNews[] = [];
  const lost = new Set<number>();
  const away = new Set<number>();
  trade.onNews = (n) => news.push(n);
  trade.market = { places: () => 'plaza', carries: (g) => inventory.count(g) > 0, lost: (w) => lost.has(w), away: (w) => away.has(w) };
  for (const s of SITES.slice(0, buys)) empire.buy(s, wallet);
  trade.meetSupplier();
  return { empire, trade, wallet, inventory, news, lost, away, pass: (s: number) => { for (let t = 0; t < s; t += 5) empire.update(5); } };
}
type Game = ReturnType<typeof start>;
/** Con clientes ya presentados, y el primero que pide. */
function asked(g: Game): Order {
  g.trade.deliver(g.trade.request(5)!, g.inventory, g.wallet);
  for (let t = 0; t < 600 && !g.trade.orders.some((o) => o.state === 'asked'); t += 5) g.empire.update(5);
  return g.trade.orders.find((o) => o.state === 'asked')!;
}

describe('mayorista', () => {
  it('se paga al recoger, y la primera compra trae clientes', () => {
    const g = start();
    const before = g.wallet.balance;
    const order = g.trade.request(10)!;
    expect(g.wallet.balance).toBe(before);
    expect(g.trade.request(5)).toBeNull();
    expect(g.trade.deliver(order, g.inventory, g.wallet)).toEqual({ qty: 10, euros: -10 * WHOLESALE.price });
    expect(g.inventory.count('hierba')).toBe(10);
    expect(g.trade.clients.length).toBe(3);
    expect(g.trade.clients.every((c) => eligible(c.who))).toBe(true);
    expect(new Set(g.trade.clients.map((c) => fullName(c.who))).size).toBe(3);
  });

  it('sin dinero no da nada, y no fía', () => {
    const g = start();
    g.wallet.balance = WHOLESALE.price - 1;
    expect(g.trade.deliver(g.trade.request(5)!, g.inventory, g.wallet)).toBeNull();
    g.wallet.balance = WHOLESALE.price * 2;
    expect(g.trade.deliver(g.trade.orders[0]!, g.inventory, g.wallet)!.qty).toBe(2);
  });
});

describe('ventas en persona', () => {
  it('se acuerda, se entrega y se cobra; la confianza sube', () => {
    const g = start();
    const order = asked(g);
    const client = g.trade.client(order.who)!;
    const { trust } = client;
    expect(g.trade.deliver(order, g.inventory, g.wallet)).toBeNull();
    g.trade.accept(order);
    g.inventory.add(hierba, 15);
    const before = g.wallet.balance;
    expect(g.trade.deliver(order, g.inventory, g.wallet)).toEqual({ qty: order.qty, euros: order.qty * order.price });
    expect(g.wallet.balance).toBe(before + order.qty * order.price);
    expect(client.trust).toBeGreaterThan(trust);
    expect(g.trade.deliver(order, g.inventory, g.wallet)).toBeNull();
  });

  it('sin mercancía no se cobra; con menos de la pedida, solo lo que hay', () => {
    const g = start();
    const order = asked(g);
    g.trade.accept(order);
    g.inventory.remove('hierba', g.inventory.count('hierba'));
    expect(g.trade.deliver(order, g.inventory, g.wallet)).toBeNull();
    g.inventory.add(hierba, 1);
    expect(g.trade.deliver(order, g.inventory, g.wallet)!.qty).toBe(1);
  });

  it('más tarde, el cliente no está hasta la hora; si no se va, se enfada y se marcha', () => {
    const g = start();
    const order = asked(g);
    const client = g.trade.client(order.who)!;
    g.trade.accept(order, true);
    expect(waiting(order)).toBe(false);
    g.pass(LATER_S);
    expect(waiting(order)).toBe(true);
    expect(g.news.some((n) => n.what === 'here' && n.order === order)).toBe(true);
    const { trust } = client;
    g.pass(MEET_S);
    expect(g.trade.order(order.id)).toBeUndefined();
    expect(client.trust).toBeLessThan(trust);
  });

  it('no contestar enfría, pero nadie se va por eso; los plantones sí', () => {
    const g = start();
    asked(g);
    const all = [...g.trade.clients];
    g.pass(ANSWER_S * 60);
    expect(g.trade.clients).toEqual(all);
    for (let i = 0; i < 400 && g.news.every((n) => n.what !== 'left'); i += 1) {
      for (const o of g.trade.orders) g.trade.accept(o);
      g.pass(60);
    }
    expect(g.news.some((n) => n.what === 'left')).toBe(true);
    // Siempre queda alguien a quien vender.
    expect(g.trade.clients.length).toBeGreaterThan(0);
  });

  it('nunca hay demasiadas peticiones ni demasiados clientes', () => {
    const g = start();
    asked(g);
    g.inventory.add(hierba, 20);
    for (let i = 0; i < 3000; i += 1) {
      g.pass(10);
      for (const o of [...g.trade.orders]) {
        g.trade.accept(o);
        if (g.inventory.count('hierba') < 20) g.inventory.add(hierba, 20 - g.inventory.count('hierba'));
        g.trade.deliver(o, g.inventory, g.wallet);
      }
      expect(g.trade.orders.length).toBeLessThanOrEqual(OPEN_MOST);
    }
    expect(g.trade.clients.length).toBeLessThanOrEqual(clientsMost(3));
    expect(g.trade.clients.length).toBeGreaterThan(8);
    expect(g.news.some((n) => n.what === 'recommended')).toBe(true);
  });
});

describe('recogidas', () => {
  const invited = (g: Game): Order => {
    const order = asked(g);
    g.trade.client(order.who)!.trust = TRUST_RECOMMEND;
    g.empire.of('trastero')!.put('hierba', 30);
    expect(g.trade.invite(order, 'trastero')).toBe(true);
    return order;
  };

  it('lo suyo queda apartado: no se puede sacar, y al cobrar sale', () => {
    const g = start();
    const order = invited(g);
    const shed = g.empire.of('trastero')!;
    expect(shed.stock.hierba).toBe(30 - order.qty);
    expect(shed.stored).toBe(30);
    expect(g.trade.deliver(order, g.inventory, g.wallet)).toBeNull();
    g.pass(PICKUP_AFTER_S);
    const bag = g.inventory.count('hierba');
    expect(g.trade.deliver(order, g.inventory, g.wallet)!.qty).toBe(order.qty);
    expect(g.inventory.count('hierba')).toBe(bag);
    expect(shed.stored).toBe(30 - order.qty);
  });

  it('si nadie lo atiende, se va y la mercancía vuelve a su estante', () => {
    const g = start();
    invited(g);
    g.pass(PICKUP_AFTER_S + PICKUP_WAIT_S);
    expect(g.empire.of('trastero')!.stock.hierba).toBe(30);
    expect(g.empire.of('trastero')!.reserved).toBe(0);
  });

  it('un encargado lo despacha y lo cobrado va a la caja, no al bolsillo', () => {
    const g = start();
    g.trade.hire(g.trade.candidates('encargado', 0)[0]!, 'encargado', 'trastero', g.wallet);
    const order = invited(g);
    const { balance } = g.wallet;
    const { cash } = g.empire.of('trastero')!;
    g.pass(PICKUP_AFTER_S + 40);
    expect(g.news.some((n) => n.what === 'served')).toBe(true);
    expect(g.wallet.balance).toBe(balance);
    expect(g.empire.of('trastero')!.cash + g.empire.of('trastero')!.debt - cash).toBeGreaterThan(0);
    expect(g.empire.of('trastero')!.stored).toBe(30 - order.qty);
  });

  it('a quien apenas se conoce no se le da la dirección', () => {
    const g = start();
    const order = asked(g);
    g.empire.of('trastero')!.put('hierba', 30);
    expect(g.trade.rooms(order)).toEqual([]);
  });
});

describe('personal', () => {
  const hire = (g: Game, role: 'trabajador' | 'encargado' | 'conductor' | 'distribuidor', site: string, to: string | null = null) => g.trade.hire(g.trade.candidates(role, 0)[0]!, role, site, g.wallet, to);

  it('hay sitio para los que caben, y nadie está en dos puestos', () => {
    const g = start();
    expect(hire(g, 'encargado', 'cultivo')).not.toBeNull();
    expect(hire(g, 'encargado', 'cultivo')).toBeNull();
    expect(hire(g, 'trabajador', 'cultivo')).not.toBeNull();
    expect(hire(g, 'trabajador', 'cultivo')).not.toBeNull();
    expect(hire(g, 'trabajador', 'cultivo')).toBeNull();
    expect(hire(g, 'trabajador', 'trastero')).toBeNull();
    expect(new Set(g.trade.staff.map((e) => e.who)).size).toBe(3);
    expect(g.trade.pace('cultivo')).toBeGreaterThan(1.3);
    expect(g.trade.pace('procesado')).toBe(1);
  });

  it('los candidatos son los mismos toda la jornada, y el mejor cobra más', () => {
    const { trade } = start();
    expect(trade.candidates('trabajador', 4)).toEqual(trade.candidates('trabajador', 4));
    const sorted = [1, 2, 3, 4, 5, 6].flatMap((n) => trade.candidates('trabajador', n)).sort((a, b) => skillOf(a) - skillOf(b));
    expect(wageOf(sorted.at(-1)!, 'trabajador')).toBeGreaterThan(wageOf(sorted[0]!, 'trabajador'));
  });

  it('se cobra de la caja; sin dinero, rinden menos y se acaban yendo', () => {
    const g = start();
    const e = hire(g, 'trabajador', 'cultivo')!;
    const b = g.empire.of('cultivo')!;
    b.deposit(b.type.upkeep + e.wage);
    g.pass(SHIFT_S);
    expect(b.cash).toBe(0);
    const good = e.effort;
    g.pass(SHIFT_S * 2);
    expect(e.effort).toBeLessThan(good);
    g.pass(SHIFT_S * 2);
    expect(g.trade.staff).toHaveLength(0);
    expect(g.news.some((n) => n.what === 'quit')).toBe(true);
  });

  it('el encargado pide material con lo de la caja, sin dejar la jornada a deber', () => {
    const g = start();
    hire(g, 'encargado', 'cultivo');
    const b = g.empire.of('cultivo')!;
    b.deposit(40);
    g.pass(20);
    expect(b.ordered).toBe(0);
    b.deposit(1000);
    g.pass(5);
    expect(b.ordered).toBeGreaterThan(0);
  });

  it('el conductor lleva la hierba de un local a otro', () => {
    const g = start();
    hire(g, 'conductor', 'cultivo', 'procesado');
    g.empire.of('cultivo')!.put('hierba', 50);
    g.empire.of('cultivo')!.deposit(500);
    g.pass(SHIFT_S);
    const [from, to] = [g.empire.of('cultivo')!, g.empire.of('procesado')!];
    expect(from.stock.hierba).toBeLessThan(50);
    expect(from.stock.hierba + to.stock.hierba).toBe(50);
  });

  it('el taller no se atasca aunque el conductor lo llene de hierba', () => {
    const g = start();
    const mill = g.empire.of('procesado')!;
    mill.put('hierba', mill.room);
    mill.order(20);
    for (let t = 0; t < SHIFT_S && mill.batch < 0; t += 5) mill.tick(5);
    // Con un lote en las máquinas, su hueco no se da a nadie.
    expect(mill.batch).toBeGreaterThanOrEqual(0);
    expect(mill.put('hierba', 50)).toBe(0);
    for (let t = 0; t < SHIFT_S; t += 5) { mill.tick(5); mill.put('hierba', 50); }
    expect(mill.stock.selecta).toBeGreaterThan(5);
    expect(mill.stored).toBeLessThanOrEqual(mill.room);
  });

  it('un taller que se guardó ya atascado vuelve a arrancar', () => {
    const g = start();
    const mill = g.empire.of('procesado')!;
    mill.load({ ...mill.save(), stock: { hierba: mill.room }, batch: 9999, cash: 500 });
    mill.tick(5);
    expect(mill.stock.selecta).toBeGreaterThan(0);
  });

  it('si se llevan a un distribuidor, sus clientes vuelven al jugador', () => {
    const g = start();
    const dealer = hire(g, 'distribuidor', 'cultivo', 'Centro')!;
    const client = g.trade.welcome(40)!;
    expect(g.trade.assign(client, dealer)).toBe(true);
    g.trade.detain(dealer);
    expect(client.dealer).toBeNull();
  });

  it('el distribuidor vende, se queda su parte y mete el resto en la caja', () => {
    const g = start();
    const e = hire(g, 'distribuidor', 'trastero', 'Centro')!;
    g.inventory.add(hierba, 20);
    expect(g.trade.stock(e, 'hierba', 50, g.inventory)).toBe(CARRY);
    g.empire.of('trastero')!.deposit(200);
    const { balance } = g.wallet;
    g.pass(SHIFT_S);
    expect(e.sold).toBeGreaterThan(2);
    expect(e.load).toBe(CARRY - e.sold);
    expect(e.earned).toBeGreaterThan(0);
    expect(g.wallet.balance).toBe(balance);
  });

  it('atiende a los clientes que se le pasan, sin más confianza de la cuenta, y al irse los devuelve', () => {
    const g = start();
    asked(g);
    const e = hire(g, 'distribuidor', 'trastero', 'Centro')!;
    const shed = g.empire.of('trastero')!;
    while (g.trade.clients.length <= DEALER_CLIENTS) g.trade.clients.push(new Client(g.trade.candidates('trabajador', g.trade.clients.length + 50)[0]!));
    const taken = g.trade.clients.filter((c) => g.trade.assign(c, e));
    expect(taken).toHaveLength(DEALER_CLIENTS);
    for (let i = 0; i < 40; i += 1) {
      shed.put('hierba', 20);
      shed.deposit(200);
      g.pass(SHIFT_S);
    }
    expect(taken.every((c) => c.deals > 3 && c.trust <= TRUST_BY_OTHERS)).toBe(true);
    g.trade.dismiss(e);
    expect(g.trade.clients.every((c) => c.dealer === null)).toBe(true);
  });
});

describe('gente que falta', () => {
  it('quien muere no vuelve y su cita se anula; quien está en el hospital, sí', () => {
    const g = start();
    const order = asked(g);
    g.away.add(order.who);
    g.pass(5);
    expect(g.trade.order(order.id)).toBeUndefined();
    expect(g.trade.client(order.who)).toBeDefined();
    g.lost.add(order.who);
    g.pass(5);
    expect(g.trade.client(order.who)).toBeUndefined();
  });
});

describe('partida', () => {
  it('sale igual que entra, con lo apartado', () => {
    const g = start();
    const order = asked(g);
    g.trade.client(order.who)!.trust = 30;
    g.empire.of('trastero')!.put('hierba', 30);
    g.trade.invite(order, 'trastero');
    g.trade.hire(g.trade.candidates('distribuidor', 0)[0]!, 'distribuidor', 'trastero', g.wallet, 'Centro');
    const saved = JSON.parse(JSON.stringify(g.empire.save()));
    const other = new Empire(SITES);
    other.load(saved);
    expect(JSON.parse(JSON.stringify(other.save()))).toEqual(saved);
    expect(other.of('trastero')!.stored).toBe(30);
  });

  it('lo que no cuadra se descarta', () => {
    const g = start();
    const order = asked(g);
    g.trade.hire(g.trade.candidates('encargado', 0)[0]!, 'encargado', 'cultivo', g.wallet);
    const saved = g.empire.save();
    saved.businesses = saved.businesses.filter((b) => b.site !== 'cultivo');
    saved.trade.clients = [...saved.trade.clients, saved.trade.clients[0]!].filter((c) => c.who !== order.who);
    const other = new Empire(SITES);
    other.load(saved);
    expect(other.trade.staff).toHaveLength(0);
    expect(other.trade.orders).toHaveLength(0);
    expect(other.trade.clients).toHaveLength(2);
  });
});
