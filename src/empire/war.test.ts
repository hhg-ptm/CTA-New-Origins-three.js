import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { barrioAt, BARRIOS } from './barrios';
import type { Site } from './catalog';
import { SHIFT_S, TICK_S } from './clock';
import { Empire } from './empire';
import { GANG_IDS, GANGS } from './gangs';
import { Turf, SIDES } from './sectors';
import { ANSWER_S, ATTACK_GAP, COMING_S, HOLD_S, type WarNews } from './war';

const SITES: Site[] = [{ id: 'bajo', kind: 'trastero', name: 'BAJO', rate: 1 }, { id: 'huerto', kind: 'cultivo', name: 'HUERTO', rate: 1 }, { id: 'taller', kind: 'procesado', name: 'TALLER', rate: 1 }];
const ZONES: Record<string, string> = { bajo: 'Espíritu Santo', huerto: 'Aldea Moret', taller: 'Capellanías', calle: 'Centro' };

function start(seed = 1, buys = 3) {
  const empire = new Empire(SITES, mulberry32(seed), mulberry32(seed + 50));
  const { war, trade } = empire;
  const wallet = new Wallet(1e7);
  const news: WarNews[] = [];
  war.onNews = (n) => news.push(n);
  war.zoneOf = (id) => ZONES[id] ?? null;
  let n = 0;
  trade.market = { places: () => `p${(n += 1) % 9}`, carries: () => false, lost: () => false, away: () => false };
  const inventory = new Inventory(roomFor);
  empire.missions.equip(wallet, inventory);
  for (const s of SITES.slice(0, buys)) empire.buy(s, wallet);
  const run = (seconds: number): void => { for (let t = 0; t < seconds; t += TICK_S) empire.update(TICK_S); };
  const hire = (role: 'seguridad' | 'trabajador' | 'distribuidor', site: string, to: string | null = null) => trade.hire(trade.candidates(role, trade.staff.length)[0]!, role, site, wallet, to)!;
  return { empire, war, trade, wallet, inventory, news, run, hire };
}
/** Una amenaza de una banda, sin esperar a que se enfade sola. */
function threatened(g: ReturnType<typeof start>, id: (typeof GANG_IDS)[number] = 'tunel') {
  g.war.rest = 0;
  g.war.bands[id].tension = 90;
  g.run(TICK_S);
  return g.war.threat!;
}

describe('zonas', () => {
  it('son catorce, cubren el mapa y no se pisan', () => {
    expect(BARRIOS).toHaveLength(14);
    for (let x = -4100; x < 3690; x += 155) for (let z = -5900; z < 4075; z += 155) expect(barrioAt(x, z), `${x}, ${z}`).not.toBeNull();
    const area = BARRIOS.reduce((sum, { poly }) => sum + Math.abs(poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]!; return s + a.x * b.z - b.x * a.z; }, 0)) / 2, 0);
    expect(area).toBeCloseTo((3690 + 4120) * (4075 + 5930), 0);
  });

  it('cada sitio de venta cae en su zona', () => {
    for (const b of BARRIOS) expect(barrioAt(b.x, b.z)).toBe(b.name);
  });

  it('el reparto nunca pasa de cien ni baja de cero', () => {
    const turf = new Turf();
    const rnd = mulberry32(4);
    for (let i = 0; i < 4000; i += 1) {
      const zone = BARRIOS[Math.floor(rnd() * 14)]!.name;
      const side = SIDES[Math.floor(rnd() * SIDES.length)]!;
      if (rnd() < 0.6) turf.push(zone, side, rnd() * 12);
      else turf.yield(zone, side, rnd() * 12, rnd() < 0.5 ? SIDES[Math.floor(rnd() * SIDES.length)]! : null);
      const s = turf.of(zone)!;
      expect(SIDES.reduce((sum, k) => sum + s[k], 0)).toBeLessThanOrEqual(100.0001);
      for (const k of SIDES) expect(s[k]).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('bandas', () => {
  it('cada una tiene nombre, color, zonas y manera propia', () => {
    for (const key of ['name', 'tint', 'css', 'voice', 'threat'] as const) expect(new Set(GANG_IDS.map((id) => GANGS[id][key])).size).toBe(4);
    for (const id of GANG_IDS) for (const zone of Object.keys(GANGS[id].home)) expect(BARRIOS.some((b) => b.name === zone)).toBe(true);
  });

  it('vender en su zona les quita sitio y les enfada; en una de nadie, no', () => {
    const g = start();
    g.war.sold('Centro', 20, 'you');
    expect(g.war.turf.share('Centro', 'you')).toBeCloseTo(10);
    expect(g.war.turf.share('Centro', 'ciguenos')).toBeLessThan(55);
    expect(g.war.bands.ciguenos.tension).toBeGreaterThan(3);
    g.war.sold('Espíritu Santo', 20, 'you');
    expect(g.war.bands.tunel.tension).toBe(0);
  });

  it('las ventas de verdad llegan a la zona donde se hacen', () => {
    const g = start();
    g.hire('distribuidor', 'huerto', 'Centro');
    g.empire.of('huerto')!.put('hierba', 60);
    g.run(SHIFT_S * 3);
    expect(g.trade.staff[0]!.sold).toBeGreaterThan(5);
    expect(g.war.turf.share('Centro', 'you')).toBeGreaterThan(1);
  });

  it('en zona propia se vende más que en zona ajena', () => {
    const g = start();
    expect(g.war.turf.draw('Centro')).toBeLessThan(0.9);
    g.war.turf.push('Centro', 'you', 90);
    expect(g.war.turf.draw('Centro')).toBeGreaterThan(1.15);
    expect(g.war.turf.draw(null)).toBe(1);
  });

  it('sin calle se quedan sin gente, y se nota en la que se ve', () => {
    const g = start();
    expect(g.war.members('Centro', 'ciguenos')).toBe(3);
    const before = g.war.bands.ciguenos.people;
    for (const b of BARRIOS) g.war.turf.yield(b.name, 'ciguenos', 100, 'you');
    g.run(SHIFT_S * 6);
    expect(g.war.bands.ciguenos.people).toBeLessThan(before - 3);
    expect(g.war.members('Centro', 'ciguenos')).toBe(0);
  });

  it('también se pelean entre ellas', () => {
    const g = start(5, 1);
    g.run(SHIFT_S * 40);
    expect(g.news.some((n) => n.what === 'clash')).toBe(true);
  });
});

describe('guerra', () => {
  it('antes de atacar amenazan, y antes de llegar avisan', () => {
    const g = start();
    const threat = threatened(g);
    expect(threat.gang).toBe('tunel');
    expect(g.war.attack).toBeNull();
    g.run(ANSWER_S);
    expect(g.war.attack?.stage).toBe('coming');
    g.run(COMING_S + TICK_S);
    expect(g.war.attack).toBeNull();
    expect(g.news.map((n) => n.what).filter((w) => ['threat', 'coming', 'won', 'lost', 'truce'].includes(w))).toEqual(['threat', 'coming', expect.stringMatching(/won|lost/), 'truce']);
  });

  it('pagar, retirarse o hablar lo paran', () => {
    for (const way of ['paid', 'withdraw', 'agree'] as const) {
      const g = start();
      g.war.turf.push('Capellanías', 'you', 30);
      const { zone } = threatened(g);
      if (way === 'agree') g.war.agree('tunel');
      else expect(g.war[way]()).toBe(true);
      expect(g.war.threat).toBeNull();
      expect(g.war.mood('tunel')).toBe('tregua');
      if (way === 'withdraw') expect(g.war.turf.share(zone, 'you')).toBe(0);
      g.run(SHIFT_S * 2);
      expect(g.war.attack).toBeNull();
    }
  });

  it('dos ataques nunca van seguidos', () => {
    const g = start(3);
    const at: number[] = [];
    let t = 0;
    const end = { now: -Infinity };
    g.war.onNews = (n) => {
      if (n.what === 'coming') { expect(t - end.now).toBeGreaterThanOrEqual(ATTACK_GAP * SHIFT_S); at.push(t); }
      if (n.what === 'won' || n.what === 'lost') end.now = t;
    };
    for (; t < SHIFT_S * 120; t += TICK_S) {
      for (const id of GANG_IDS) g.war.bands[id].tension = 100;
      g.empire.update(TICK_S);
    }
    expect(at.length).toBeGreaterThan(3);
  });

  it('con vigilantes se aguanta mucho más', () => {
    const g = start();
    const attack = { site: 'taller', count: 4, kind: 'robo' } as const;
    const bare = g.war.odds(attack);
    g.hire('seguridad', 'taller');
    g.hire('seguridad', 'taller');
    expect(g.trade.vacancies('taller', 'seguridad')).toBe(0);
    expect(g.war.odds(attack)).toBeGreaterThan(bare + 0.35);
  });

  it('con el jugador delante espera a que acabe la pelea', () => {
    const g = start();
    g.war.near = () => true;
    threatened(g);
    g.war.defy();
    g.run(COMING_S + 20);
    expect(g.war.attack?.stage).toBe('here');
    const { people } = g.war.bands.tunel;
    while (g.war.attack!.count > 0) g.war.fell();
    expect(g.war.bands.tunel.people).toBeLessThan(people);
    g.war.repel();
    expect(g.news.find((n) => n.what === 'won')).toMatchObject({ near: true });
    expect(g.war.turf.share(ZONES[(g.news.find((n) => n.what === 'won') as { attack: { site: string } }).attack.site]!, 'you')).toBeGreaterThan(5);
  });

  it('si nadie los echa, se salen con la suya sin dejar a deber', () => {
    const g = start();
    const b = g.empire.of('taller')!;
    b.deposit(1000);
    b.put('selecta', 50);
    const man = g.hire('trabajador', 'taller');
    for (const kind of ['robo', 'destrozo', 'secuestro'] as const) {
      g.war.attack = { gang: 'tunel', kind, site: 'taller', who: kind === 'secuestro' ? man.who : null, stage: 'here', left: HOLD_S, count: 3 };
      const { cash } = b;
      const loss = g.war.sack();
      expect(loss.cash).toBe(Math.floor(Math.min(250, cash * 0.25)));
      expect(b.debt).toBe(0);
    }
    expect(b.stock.selecta).toBe(42);
    expect(b.work).toBe('broken');
    expect(g.trade.held[0]).toMatchObject({ by: 'tunel' });
    expect(g.empire.repair(b, g.wallet)).toBe(true);
    expect(b.work).not.toBe('broken');
    expect(g.empire.missions.offers().map((m) => m.id)).toContain('secuestro');
    expect(g.empire.missions.offers().map((m) => m.id)).not.toContain('rescate');
  });

  it('un ataque a medias se decide al volver, y lo demás va y vuelve igual', () => {
    const g = start();
    threatened(g);
    g.war.defy();
    g.war.near = () => true;
    g.run(COMING_S + 10);
    expect(g.war.attack?.stage).toBe('here');
    const saved = g.empire.save();
    const other = start(2, 0);
    other.war.near = () => true;
    other.empire.load(JSON.parse(JSON.stringify(saved)));
    expect(other.empire.save().war.turf).toEqual(saved.war.turf);
    expect(other.war.attack).not.toBeNull();
    other.run(TICK_S);
    expect(other.war.attack).toBeNull();
    expect(other.war.rest).toBe(ATTACK_GAP * SHIFT_S);
  });
});

describe('a la larga', () => {
  it('ni aburre ni ahoga: con tres locales atacan de vez en cuando y nunca se arruina', () => {
    const gaps: number[] = [];
    for (const seed of [1, 2, 3, 4]) {
      const g = start(seed);
      for (const b of g.empire.businesses) b.deposit(3000);
      g.hire('distribuidor', 'huerto', 'Centro');
      g.hire('distribuidor', 'taller', 'Nuevo Cáceres');
      let count = 0;
      g.war.onNews = (n) => { if (n.what === 'coming') count += 1; };
      for (let s = 0; s < 100; s += 1) {
        for (const b of g.empire.businesses) b.deposit(250);
        g.empire.of('huerto')!.put('hierba', 20);
        g.run(SHIFT_S);
        for (const b of g.empire.businesses) expect(b.cash).toBeGreaterThanOrEqual(0);
      }
      gaps.push(100 / count);
      expect(g.empire.businesses.every((b) => b.cash > 500)).toBe(true);
    }
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(6);
    expect(mean).toBeLessThan(20);
  });
});
