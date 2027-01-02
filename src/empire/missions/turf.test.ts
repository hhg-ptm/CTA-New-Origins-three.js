import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng';
import { Wallet } from '../../game/economy';
import { Inventory } from '../../game/inventory';
import { roomFor } from '../../game/loadout';
import { goodById, type Site } from '../catalog';
import { SHIFT_S, TICK_S } from '../clock';
import { Empire } from '../empire';
import { MISSIONS, type Active } from '../missions';
import type { Foes, Talk } from './types';

const SITES: Site[] = [{ id: 'bajo', kind: 'trastero', name: 'BAJO', rate: 1 }, { id: 'huerto', kind: 'cultivo', name: 'HUERTO', rate: 1 }];

function start(seed = 1) {
  const empire = new Empire(SITES, mulberry32(seed), mulberry32(seed + 9));
  const { war, trade, missions } = empire;
  const [wallet, inventory] = [new Wallet(1e6), new Inventory(roomFor)];
  let n = 0;
  trade.market = { places: () => `p${(n += 1) % 9}`, carries: () => true, lost: () => false, away: () => false };
  missions.equip(wallet, inventory);
  war.zoneOf = () => 'Centro';
  for (const s of SITES) empire.buy(s, wallet);
  /** Contesta o echa a los que haya. */
  const say = (a: Active, i: number): string => {
    const turn = (missions.scenes(a)[0] as Talk).replies[i]!.run();
    missions.settle(a, turn);
    return turn.go;
  };
  const win = (a: Active): void => {
    const [scene] = missions.scenes(a) as Foes[];
    expect(scene!.kind).toBe('foes');
    missions.settle(a, scene!.won());
  };
  const threat = (): void => { war.threat = { gang: 'persiana', zone: 'Centro', price: 300, left: SHIFT_S }; };
  return { empire, war, trade, missions, wallet, inventory, say, win, threat };
}

describe('encargos de bandas', () => {
  it('ya hay doce', () => {
    expect(MISSIONS.length).toBeGreaterThanOrEqual(12);
  });

  it('hablar con quien amenaza: pagando menos hay tregua', () => {
    const g = start();
    expect(g.missions.accept('parlamento')).toBeNull();
    g.threat();
    const a = g.missions.accept('parlamento')!;
    const before = g.wallet.balance;
    expect(g.say(a, 1)).toBe('done');
    expect(before - g.wallet.balance).toBe(210);
    expect(g.war.threat).toBeNull();
    expect(g.war.mood('persiana')).toBe('tregua');
  });

  it('plantarse trae el ataque, y si la amenaza acaba por otro lado el encargo se cierra', () => {
    const g = start();
    g.threat();
    expect(g.say(g.missions.accept('parlamento')!, 3)).toBe('fail');
    expect(g.war.attack?.gang).toBe('persiana');
    const h = start(2);
    h.threat();
    h.missions.accept('parlamento');
    h.war.paid();
    h.missions.tick();
    expect(h.missions.active).toHaveLength(0);
  });

  it('a un secuestrado se le trae pagando o echando a quien lo tiene', () => {
    for (const fight of [false, true]) {
      const g = start(3);
      expect(g.missions.accept('secuestro')).toBeNull();
      const e = g.trade.hire(g.trade.candidates('trabajador', 0)[0]!, 'trabajador', 'huerto', g.wallet, null)!;
      g.trade.detain(e, 'tunel');
      expect(g.trade.employee(e.who)).toBeUndefined();
      const a = g.missions.accept('secuestro')!;
      const before = g.wallet.balance;
      if (fight) {
        expect(g.say(a, 1)).toBe('next');
        g.win(a);
      } else g.say(a, 0);
      expect(before - g.wallet.balance).toBe(fight ? 0 : 500);
      expect(g.trade.employee(e.who)).toBeDefined();
      expect(g.missions.active).toHaveLength(0);
    }
  });

  it('abrir zona da influencia con quien se gana', () => {
    const g = start();
    g.trade.meetSupplier();
    g.trade.deliver(g.trade.request(5)!, g.inventory, g.wallet);
    g.inventory.add(goodById('hierba')!, 3);
    const a = g.missions.accept('expansion')!;
    expect(g.say(a, 0)).toBe('next');
    const half = g.war.turf.share('Centro', 'you');
    expect(half).toBeGreaterThan(0);
    expect(g.say(a, 1)).toBe('done');
    expect(g.war.turf.share('Centro', 'you')).toBeGreaterThan(half);
  });

  it('la esquina ganada pasa al jugador', () => {
    const g = start();
    const a = g.missions.accept('reconquista')!;
    const before = g.war.turf.share('Centro', 'ciguenos');
    g.win(a);
    expect(g.war.turf.share('Centro', 'ciguenos')).toBe(before - 20);
    expect(g.war.turf.share('Centro', 'you')).toBe(20);
  });

  it('la escolta: defenderlo y cobrar', () => {
    const g = start();
    expect(g.missions.accept('escolta')).toBeNull();
    g.empire.businesses[1]!.made = 20;
    const a = g.missions.accept('escolta')!;
    const before = g.wallet.balance;
    g.say(a, 0);
    g.win(a);
    expect(g.say(a, 0)).toBe('done');
    expect(g.wallet.balance - before).toBe(260);
  });

  it('el trato para siempre: con tres zonas, una banda deja de atacar', () => {
    const g = start();
    expect(g.missions.accept('alianza')).toBeNull();
    for (const zone of ['Aldea Moret', 'Espíritu Santo', 'Moctezuma']) g.war.turf.push(zone, 'you', 60);
    const a = g.missions.accept('alianza')!;
    const gang = a.data.gang as 'ciguenos';
    g.say(a, 0);
    g.win(a);
    expect(g.say(a, 0)).toBe('done');
    expect(g.war.bands[gang].pact).toBe(true);
    for (let t = 0; t < SHIFT_S * 40; t += TICK_S) {
      g.war.tick(t % SHIFT_S === 0);
      expect(g.war.attack?.gang).not.toBe(gang);
      expect(g.war.threat?.gang).not.toBe(gang);
    }
  });

  it('dejar cualquiera de ellos no deja nada colgado', () => {
    const g = start();
    g.threat();
    g.empire.businesses[1]!.made = 20;
    for (const id of ['parlamento', 'reconquista', 'escolta']) {
      const a = g.missions.accept(id)!;
      g.missions.abandon(a);
      expect(g.missions.active).toHaveLength(0);
    }
  });
});
