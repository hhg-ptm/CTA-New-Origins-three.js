import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import type { PremisesKind, Site } from './catalog';
import { SHIFT_S } from './clock';
import { Empire } from './empire';
import { CALM, LAWYER_EASES, RAID_GAP, SEAL_SHIFTS, WARRANT, WATCH, type LawNews } from './law';

const SITES = (['trastero', 'cultivo', 'procesado'] as const).map((kind: PremisesKind): Site => ({ id: kind, kind, name: kind, rate: 1 }));
function start() {
  const empire = new Empire(SITES, mulberry32(2));
  const wallet = new Wallet(1e6);
  for (const s of SITES) empire.buy(s, wallet);
  for (const b of empire.businesses) b.cash = 3000;
  const news: LawNews[] = [];
  empire.law.onNews = (n) => news.push(n);
  const pass = (s: number): void => { for (let t = 0; t < s; t += 5) empire.update(5); };
  return { empire, law: empire.law, wallet, news, grow: empire.of('cultivo')!, pass };
}
const said = (news: LawNews[]): string[] => news.map((n) => n.what);

describe('sospecha', () => {
  it('sube trabajando y baja con el local vacío', () => {
    const { law, grow } = start();
    expect(law.drift(grow)).toBeLessThan(0);
    grow.put('hierba', 40);
    grow.feed = 40;
    grow.batch = 10;
    expect(law.drift(grow)).toBeGreaterThan(0);
    grow.levels.seguridad = 2;
    expect(law.drift(grow)).toBeLessThan(0.1);
  });

  it('lo vigilan al pasar de un punto, y lo dejan por debajo de otro', () => {
    const { law, grow, news } = start();
    while (grow.suspicion < WATCH) law.sign(grow, 'deal');
    expect(grow.watched).toBe(true);
    while (grow.suspicion >= CALM) law.advise(grow);
    expect(grow.watched).toBe(false);
    expect(said(news)).toEqual(['watched', 'dropped']);
  });

  it('la abogada baja lo que se sabe, pero no con la orden firmada', () => {
    const { law, grow, pass } = start();
    grow.put('hierba', 40);
    grow.suspicion = 60;
    expect(law.advise(grow)).toBe(true);
    expect(grow.suspicion).toBe(60 - LAWYER_EASES);
    grow.suspicion = 95;
    grow.watched = true;
    pass(5);
    expect(law.raid?.site).toBe('cultivo');
    expect(law.advise(grow)).toBe(false);
  });
});

describe('registros', () => {
  const raided = (qty: number, prepare?: (g: ReturnType<typeof start>) => void) => {
    const g = start();
    g.grow.put('hierba', qty);
    g.grow.suspicion = 99;
    g.grow.watched = true;
    prepare?.(g);
    g.pass(5);
    return g;
  };

  it('avisan, llegan, se lo llevan, multan y precintan', () => {
    const g = raided(40);
    expect(said(g.news)).toEqual(['warrant']);
    g.pass(120);
    expect(said(g.news)).toEqual(['warrant', 'entering', 'searched']);
    expect(g.grow.stored).toBe(0);
    expect(g.grow.cash).toBeLessThan(3000);
    expect(g.grow.debt).toBe(0);
    expect(g.grow.work).toBe('sealed');
    g.pass(SEAL_SHIFTS * SHIFT_S + 10);
    expect(g.grow.sealed).toBe(0);
  });

  it('si se vacía a tiempo no encuentran nada', () => {
    const g = raided(40);
    g.grow.take('hierba', 40);
    g.pass(120);
    expect(g.news.at(-1)).toMatchObject({ what: 'searched', found: 0, fine: 0 });
    expect(g.grow.sealed).toBe(0);
    expect(g.grow.cash).toBeGreaterThan(2900);
  });

  it('las cámaras avisan antes', () => {
    const left = (g: ReturnType<typeof start>): number => g.law.raid!.left;
    expect(left(raided(40, (g) => { g.grow.levels.camaras = 1; }))).toBeGreaterThan(left(raided(40)) * 3);
  });

  it('no hay dos seguidos', () => {
    const g = raided(40);
    g.pass(120);
    const other = g.empire.of('procesado')!;
    other.put('selecta', 30);
    other.suspicion = 99;
    other.watched = true;
    g.pass(SHIFT_S);
    expect(said(g.news).filter((w) => w === 'warrant')).toHaveLength(1);
    other.suspicion = 99;
    g.pass((RAID_GAP - 1) * SHIFT_S);
    expect(other.suspicion).toBeGreaterThan(WARRANT);
    expect(said(g.news).filter((w) => w === 'warrant')).toHaveLength(2);
  });

  it('detienen a alguien, que deja su puesto hasta que lo sacan', () => {
    const g = raided(40, ({ empire, wallet }) => { empire.trade.hire(empire.trade.candidates('trabajador', 0)[0]!, 'trabajador', 'cultivo', wallet); });
    g.pass(120);
    const { trade } = g.empire;
    expect(trade.at('cultivo')).toHaveLength(0);
    const { who } = trade.held[0]!.employee;
    expect(trade.candidates('trabajador', 0)).not.toContain(who);
    expect(trade.free(who)?.who).toBe(who);
    expect(trade.at('cultivo')).toHaveLength(1);
  });

  it('recargar no evita el registro ni lo repite', () => {
    const g = raided(40);
    g.pass(20);
    const again = new Empire(SITES, mulberry32(9));
    again.load(JSON.parse(JSON.stringify(g.empire.save())));
    expect(again.law.raid).toEqual(g.law.raid);
    for (let t = 0; t < 120; t += 5) again.update(5);
    expect(again.of('cultivo')!.sealed).toBeGreaterThan(0);
    const third = new Empire(SITES, mulberry32(9));
    third.load(JSON.parse(JSON.stringify(again.save())));
    expect(third.law.raid).toBeNull();
    expect(third.of('cultivo')!.sealed).toBeGreaterThan(0);
  });
});
