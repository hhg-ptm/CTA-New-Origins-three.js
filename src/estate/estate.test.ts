import { describe, expect, it } from 'vitest';
import { Empire } from '../empire/empire';
import { Wallet } from '../game/economy';
import { priceOf, type EstateSite } from './catalog';
import { Estate } from './estate';
import { holdings } from './registry';
import { freeBay, reseat, type Bay } from './stalls';

const SHED: EstateSite = { id: 'cochera-a', class: 'lockup', kind: 'cochera', name: 'Cochera A', rate: 1 };
const HALL: EstateSite = { id: 'nave-b', class: 'lockup', kind: 'nave', name: 'Nave B', rate: 1.1 };
const ROOM: EstateSite = { id: 'estudio-c', class: 'home', kind: 'estudio', name: 'Estudio C', rate: 1 };
const HOUSE: EstateSite = { id: 'casa-d', class: 'home', kind: 'casa', name: 'Casa D', rate: 0.9 };
const ALL = [SHED, HALL, ROOM, HOUSE];

describe('comprar', () => {
  it('descuenta el precio y apunta la propiedad', () => {
    const [estate, wallet] = [new Estate(ALL), new Wallet(5000)];
    expect(estate.buy(SHED, wallet)?.paid).toBe(3000);
    expect(wallet.balance).toBe(2000);
    expect(estate.owns(SHED.id)).toBe(true);
  });

  it('sin dinero no se compra ni se cobra, y se dice cuánto falta', () => {
    const [estate, wallet] = [new Estate(ALL), new Wallet(2999)];
    expect(estate.refusal(SHED, wallet)).toEqual({ why: 'money', missing: 1 });
    expect(estate.buy(SHED, wallet)).toBeNull();
    expect([wallet.balance, estate.deeds.length]).toEqual([2999, 0]);
  });

  it('lo que ya es suyo no se paga dos veces', () => {
    const [estate, wallet] = [new Estate(ALL), new Wallet(50000)];
    estate.buy(SHED, wallet);
    expect(estate.refusal(SHED, wallet)).toEqual({ why: 'owned' });
    expect(estate.buy(SHED, wallet)).toBeNull();
    expect([wallet.balance, estate.deeds.length]).toEqual([47000, 1]);
  });

  it('se pueden tener varias, cada una con su precio', () => {
    const [estate, wallet] = [new Estate(ALL), new Wallet(200000)];
    for (const site of ALL) estate.buy(site, wallet);
    expect(estate.deeds.map((d) => d.site.id)).toEqual(ALL.map((s) => s.id));
    expect(wallet.balance).toBe(200000 - ALL.reduce((sum, s) => sum + priceOf(s), 0));
    expect(priceOf(HALL)).toBe(30800);
  });

  it('no se vende lo que no está en el mapa', () => {
    const wallet = new Wallet(50000);
    expect(new Estate([ROOM]).buy(SHED, wallet)).toBeNull();
    expect(wallet.balance).toBe(50000);
  });
});

describe('domicilio', () => {
  it('es la primera casa, y se cambia a otra que sea suya', () => {
    const [estate, wallet] = [new Estate(ALL), new Wallet(200000)];
    estate.buy(SHED, wallet);
    expect(estate.domicile).toBeNull();
    estate.buy(ROOM, wallet);
    expect(estate.settle(HOUSE.id)).toBe(false);
    estate.buy(HOUSE, wallet);
    expect(estate.domicile).toBe(ROOM);
    expect(estate.settle(SHED.id)).toBe(false);
    expect(estate.settle(HOUSE.id)).toBe(true);
    expect(estate.domicile).toBe(HOUSE);
  });
});

describe('guardar', () => {
  it('vuelve todo igual', () => {
    const [estate, wallet] = [new Estate(ALL), new Wallet(200000)];
    for (const site of ALL) estate.buy(site, wallet);
    estate.settle(HOUSE.id);
    estate.of(HOUSE.id)!.decor!.pieces.push({ kind: 'lámpara', x: 1, z: 2 });
    const again = new Estate(ALL);
    again.load(JSON.parse(JSON.stringify(estate.save())));
    expect(again.save()).toEqual(estate.save());
    expect(again.domicile).toBe(HOUSE);
  });

  it('descarta lo repetido y lo que ya no existe, y arregla el domicilio', () => {
    const estate = new Estate(ALL);
    estate.load({ domicile: 'derribada', owned: [{ site: 'derribada', paid: 1, decor: null }, { site: SHED.id, paid: 3000, decor: null }, { site: SHED.id, paid: 3000, decor: null }, { site: HOUSE.id, paid: 1, decor: null }] });
    expect(estate.deeds.map((d) => d.site.id)).toEqual([SHED.id, HOUSE.id]);
    expect(estate.domicile).toBe(HOUSE);
    expect(estate.of(HOUSE.id)!.decor).toEqual({ version: 1, pieces: [] });
  });
});

describe('plazas', () => {
  const bays: Bay[] = [{ x: 0, z: 0, heading: 1 }, { x: 3, z: 0, heading: 1 }];
  const car = (x: number, lockup: string | null = 'a') => ({ x, z: 0, heading: 0, lockup });

  it('da la libre más cercana, o ninguna', () => {
    expect(freeBay(bays, [], { x: 2, z: 0 })).toBe(bays[1]);
    expect(freeBay(bays, [{ x: 3.2, z: 0.1 }], { x: 2, z: 0 })).toBe(bays[0]);
    expect(freeBay(bays, bays, { x: 0, z: 0 })).toBeNull();
  });

  it('al cargar, cada coche vuelve a su plaza y ninguno se pierde ni se monta en otro', () => {
    const out = reseat([car(3), car(3), car(0), car(50, null), car(0, 'vendido')], (id) => (id === 'a' ? bays : null));
    expect(out).toHaveLength(5);
    expect(out.map((c) => [c.x, c.lockup])).toEqual([[3, 'a'], [0, 'a'], [0, null], [50, null], [0, null]]);
  });
});

describe('registro común', () => {
  it('junta las tres clases con un número distinto cada una', () => {
    const estate = new Estate(ALL);
    const empire = new Empire([{ id: 'trastero-x', kind: 'trastero', name: 'TRASTEROS EL SOL', rate: 1 }]);
    const wallet = new Wallet(10000);
    estate.buy(SHED, wallet);
    empire.buy(empire.sites[0]!, wallet);
    const list = holdings(estate, empire);
    expect(new Set(list.map((h) => h.id)).size).toBe(5);
    expect(list.filter((h) => h.owner === 'player').map((h) => [h.class, h.type, h.state])).toEqual([['lockup', 'Cochera', 'owned'], ['premises', 'Trastero', 'owned']]);
    expect(list.at(-1)).toMatchObject({ name: 'Trasteros El Sol', price: 4500, kind: 'trastero' });
  });
});
