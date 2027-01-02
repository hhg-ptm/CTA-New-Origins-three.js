import { describe, expect, it } from 'vitest';
import { Wallet } from '../game/economy';
import { Business, DEBT_MOST, DELIVERY_S } from './business';
import { PREMISES, priceOf, type PremisesKind, type Site } from './catalog';
import { SHIFT_S } from './clock';
import { Empire, type EmpireNews } from './empire';

const site = (kind: PremisesKind, id: string = kind): Site => ({ id, kind, name: id, rate: 1 });
const SITES = [site('trastero'), site('cultivo'), site('procesado'), site('laboratorio'), site('centro'), site('trastero', 'otro')];
const run = (b: Business, seconds: number): void => { for (let t = 0; t < seconds; t += 5) b.tick(5); };
const fed = (kind: PremisesKind): Business => {
  const b = new Business(site(kind));
  b.feed = b.type.feedRoom;
  b.cash = 1e6;
  return b;
};

describe('compra', () => {
  it('se empieza por un trastero: lo demás pide tener lo anterior', () => {
    const empire = new Empire(SITES);
    const rich = new Wallet(1e6);
    expect(empire.refusal(SITES[1]!, rich)).toEqual({ why: 'after', kind: 'trastero' });
    expect(empire.buy(SITES[3]!, rich)).toBeNull();
    for (const s of SITES.slice(0, 5)) expect(empire.buy(s, rich)).not.toBeNull();
    expect(rich.balance).toBe(1e6 - SITES.slice(0, 5).reduce((sum, s) => sum + priceOf(s), 0));
    expect(empire.buy(SITES[0]!, rich)).toBeNull();
  });

  it('sin dinero no se compra ni se cobra', () => {
    const empire = new Empire(SITES);
    const wallet = new Wallet(180);
    expect(empire.refusal(SITES[0]!, wallet)).toEqual({ why: 'money', missing: 4320 });
    expect(empire.buy(SITES[0]!, wallet)).toBeNull();
    expect(wallet.balance).toBe(180);
  });
});

describe('producción', () => {
  it('un cultivo da su lote en su tiempo y gasta su material', () => {
    const b = fed('cultivo');
    run(b, 355);
    expect(b.stored).toBe(0);
    run(b, 5);
    expect(b.stock.hierba).toBe(6);
    expect(b.feed).toBe(42);
  });

  it('se para sin material, y el pedido llega al rato', () => {
    const b = new Business(site('cultivo'));
    b.cash = 1000;
    expect(b.work).toBe('feed');
    expect(b.order(999)).toBe(48);
    expect(b.order(1)).toBe(0);
    run(b, DELIVERY_S - 5);
    expect(b.feed).toBe(0);
    run(b, 5);
    expect(b.feed + (b.batch >= 0 ? 6 : 0)).toBe(48);
    expect(b.work).toBe('working');
  });

  it('nunca pasa del almacén: el lote espera dentro', () => {
    const b = fed('cultivo');
    b.put('hierba', 77);
    b.batch = 0;
    run(b, 2000);
    expect(b.stored).toBe(77);
    expect(b.work).toBe('full');
    b.take('hierba', 10);
    run(b, 5);
    expect(b.stored).toBe(73);
  });

  it('el procesado no saca nada de la nada: una de hierba por cada selecta', () => {
    const b = fed('procesado');
    expect(b.work).toBe('input');
    b.put('hierba', 12);
    run(b, 2000);
    expect([b.stock.hierba, b.stock.selecta]).toEqual([2, 10]);
  });

  it('el procesado trabaja con el almacén lleno de hierba', () => {
    const b = fed('procesado');
    b.put('hierba', 999);
    run(b, 240);
    expect([b.stock.hierba, b.stock.selecta]).toEqual([145, 5]);
  });

  it('parado no avanza, y al reanudar sigue donde iba', () => {
    const b = fed('laboratorio');
    run(b, 100);
    b.paused = true;
    run(b, 500);
    expect(b.batch).toBe(100);
    b.paused = false;
    run(b, 260);
    expect(b.stock.ambar).toBe(8);
  });
});

describe('gastos', () => {
  it('cada jornada sale de la caja; sin dinero se debe, y deber para el trabajo', () => {
    const b = fed('cultivo');
    b.cash = 70;
    run(b, SHIFT_S);
    expect([b.cash, b.debt]).toEqual([10, 0]);
    run(b, SHIFT_S);
    expect([b.cash, b.debt]).toEqual([0, 50]);
    expect(b.work).toBe('debt');
    b.deposit(80);
    expect([b.cash, b.debt]).toEqual([30, 0]);
    expect(b.work).toBe('working');
  });

  it('la deuda tiene tope', () => {
    const b = new Business(site('centro'));
    run(b, SHIFT_S * 20);
    expect(b.debt).toBe(PREMISES.centro.upkeep * DEBT_MOST);
  });
});

describe('avisos y guardado', () => {
  it('avisa una vez al pararse, no en cada cuenta', () => {
    const empire = new Empire(SITES);
    const wallet = new Wallet(1e6);
    const news: EmpireNews[] = [];
    empire.buy(SITES[0]!, wallet);
    const b = empire.buy(SITES[1]!, wallet)!;
    b.deposit(1000);
    empire.onNews = (n) => news.push(n);
    empire.supply(b, 6, wallet);
    for (let t = 0; t < 1200; t += 1) empire.update(1);
    expect(news.map((n) => (n.what === 'stopped' ? n.why : n.what))).toEqual(['arrived', 'feed']);
    expect(b.stock.hierba).toBe(6);
  });

  it('vuelve igual, con el lote a medias', () => {
    const empire = new Empire(SITES);
    const wallet = new Wallet(1e6);
    empire.buy(SITES[0]!, wallet);
    const b = empire.buy(SITES[1]!, wallet)!;
    b.feed = 20;
    b.deposit(333);
    for (let t = 0; t < 400; t += 1) empire.update(1);
    const saved = JSON.parse(JSON.stringify(empire.save())) as ReturnType<Empire['save']>;
    const back = new Empire(SITES);
    back.load(saved);
    expect(back.save()).toEqual(saved);
    expect(back.of('cultivo')!.batch).toBeGreaterThan(0);
  });

  it('una partida retocada se recorta a lo posible', () => {
    const back = new Empire(SITES);
    const bad = { ...new Business(site('cultivo')).save(), stock: { hierba: 9999, ambar: 50, otra: 3 }, feed: 1e6, debt: 1e9, batch: 1e9 };
    back.load({ seconds: 0, businesses: [bad, bad, { ...bad, site: 'no-existe' }] });
    expect(back.businesses).toHaveLength(1);
    const b = back.businesses[0]!;
    expect(b.stored).toBe(80);
    expect([b.feed, b.debt, b.batch]).toEqual([48, 300, 360]);
  });
});
