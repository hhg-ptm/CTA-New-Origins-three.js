import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import { SITES } from '../world/zones/caceres-locales';
import { mattersOf } from './attention';
import { Books, ROWS } from './books';
import { SHIFT_S } from './clock';
import { Empire } from './empire';

const site = (kind: string) => SITES.find((s) => s.kind === kind)!;

describe('Libro de cuentas', () => {
  it('cada jornada lleva lo suyo y solo se guardan las últimas', () => {
    const books = new Books();
    for (let n = 1; n <= ROWS + 4; n += 1) books.close({ came: n * 100, went: n * 30 });
    expect(books.rows).toHaveLength(ROWS);
    expect(books.rows.every((r) => r.came === 100 && r.went === 30)).toBe(true);
    expect(books.now({ came: (ROWS + 4) * 100 + 7, went: (ROWS + 4) * 30 })).toEqual({ came: 7, went: 0 });
  });

  it('en una partida sin libro no aparece de golpe lo de toda la vida', () => {
    const books = new Books();
    books.load(undefined, { came: 90000, went: 40000 });
    expect(books.now({ came: 90050, went: 40000 })).toEqual({ came: 50, went: 0 });
  });

  it('el negocio cierra una línea por jornada, y la línea sobrevive a guardar y cargar', () => {
    const empire = new Empire(SITES, mulberry32(4));
    const wallet = new Wallet(1e6);
    const b = empire.buy(site('trastero'), wallet)!;
    b.deposit(5000);
    for (let t = 0; t < SHIFT_S * 3 + 5; t += 5) empire.update(5);
    expect(empire.books.rows).toHaveLength(3);
    // Comprarlo no es un gasto de la jornada.
    expect(empire.books.rows[0]!.went).toBe(b.upkeep);
    expect(empire.books.rows[1]!.went).toBe(b.upkeep);
    const again = new Empire(SITES, mulberry32(4));
    again.load(JSON.parse(JSON.stringify(empire.save())));
    expect(again.books.rows).toEqual(empire.books.rows);
    expect(again.books.now(again.total)).toEqual(empire.books.now(empire.total));
  });
});

describe('Lo que pide atención', () => {
  it('avisa de lo que pasa y calla cuando se arregla', () => {
    const empire = new Empire(SITES, mulberry32(4));
    const wallet = new Wallet(1e6);
    expect(mattersOf(empire)).toEqual([]);
    empire.buy(site('trastero'), wallet);
    const b = empire.buy(site('cultivo'), wallet)!;
    const about = (): string[] => mattersOf(empire).filter((m) => m.site === b.site.id).map((m) => m.id.split('-')[0]!);
    expect(about()).toEqual(['material', 'caja']);
    b.deposit(3000);
    expect(about()).toEqual(['material']);
    // Desde casa se paga con lo que haya en su caja, no con el bolsillo.
    const before = wallet.balance;
    expect(empire.supplyFromTill(b, 12)).toBe(12);
    expect(wallet.balance).toBe(before);
    expect(b.cash).toBe(3000 - empire.feedCost(b, 12));
    expect(about()).toEqual([]);
    b.withdraw();
    expect(empire.supplyFromTill(b, 1)).toBe(0);
  });
});
