import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import type { Site } from '../empire/catalog';
import { SHIFT_S, TICK_S } from '../empire/clock';
import { Empire } from '../empire/empire';
import { GANG_IDS } from '../empire/gangs';
import { Wallet } from '../game/economy';
import { SITES } from '../world/zones/caceres-locales';
import { readSave, sameGame, VERSION, type SaveGame } from './format';

/** Lo que no son negocios, tal como se escribía en la versión 4. */
const REST = {
  at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 180, moves: [],
  look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [],
  deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } },
  people: { clock: 0, gone: [], known: [] }, swag: [], searched: {}, police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [],
};
const opened = (game: unknown): SaveGame => {
  const read = readSave(JSON.stringify(game));
  if (!read.ok) throw new Error(read.detail);
  return read.save;
};
function busy(sites: readonly Site[] = SITES.slice(0, 2)): Empire {
  const empire = new Empire(SITES, mulberry32(4), mulberry32(5));
  let n = 0;
  empire.trade.market = { places: () => `p${(n += 1) % 9}`, carries: () => true, lost: () => false, away: () => false };
  const wallet = new Wallet(1e7);
  // Se compran en orden, que unos piden otros.
  for (let round = 0; round < 3; round += 1) for (const s of sites) if (!empire.businesses.some((b) => b.site.id === s.id)) empire.buy(s, wallet);
  for (const b of empire.businesses) b.deposit(20_000);
  return empire;
}
const file = (empire: Empire): object => ({ ...REST, version: VERSION, empire: empire.save() });

describe('bandas en la partida', () => {
  it('una partida de la versión 4 se abre con las bandas como al principio', () => {
    const empire = busy();
    const old = JSON.parse(JSON.stringify(empire.save())) as Record<string, unknown> & { businesses: Record<string, unknown>[] };
    delete old.war;
    for (const b of old.businesses) delete b.broken;
    const save = opened({ ...REST, version: 4, empire: old });
    expect(save.version).toBe(VERSION);
    const back = new Empire(SITES);
    back.load(save.empire);
    expect(back.businesses).toHaveLength(empire.businesses.length);
    expect(back.war.turf.share('Centro', 'ciguenos')).toBe(55);
    for (const id of GANG_IDS) expect(back.war.bands[id].people).toBeGreaterThan(0);
  });

  it('zonas, treguas, amenaza y ataque van y vuelven', () => {
    const empire = busy();
    const { war } = empire;
    war.turf.push('Centro', 'you', 30);
    war.bands.nocturna.pact = true;
    war.bands.tunel.tension = 44;
    war.threat = { gang: 'persiana', zone: 'El Perú', price: 320, left: 200 };
    war.attack = { gang: 'tunel', kind: 'robo', site: empire.businesses[0]!.site.id, who: null, stage: 'coming', left: 90, count: 4 };
    empire.businesses[1]!.broken = 300;
    const back = new Empire(SITES);
    back.load(opened(file(empire)).empire);
    expect(back.war.save()).toEqual(war.save());
    expect(back.businesses[1]!.broken).toBe(300);
  });

  it('guardar con la pelea en la puerta ni la evita ni la repite', () => {
    const empire = busy();
    empire.war.attack = { gang: 'tunel', kind: 'robo', site: empire.businesses[0]!.site.id, who: null, stage: 'here', left: 60, count: 3 };
    const back = new Empire(SITES, mulberry32(1), mulberry32(2));
    back.load(opened(file(empire)).empire);
    back.war.near = () => true;
    back.update(TICK_S);
    expect(back.war.attack).toBeNull();
    expect(back.war.bands.tunel.truce).toBeGreaterThan(0);
  });

  it('que suba la tensión no es motivo para guardar; que te amenacen, sí', () => {
    const empire = busy();
    const at = (): SaveGame => opened(file(empire));
    const before = at();
    empire.war.bands.tunel.tension += 9;
    expect(sameGame(before, at())).toBe(true);
    empire.war.threat = { gang: 'tunel', zone: 'Centro', price: 100, left: 50 };
    expect(sameGame(before, at())).toBe(false);
  });

  it('con todo comprado, lleno de gente y en guerra, la parte de negocios cabe de sobra', () => {
    const empire = busy(SITES);
    const wallet = new Wallet(1e7);
    const { trade } = empire;
    for (const b of empire.businesses) for (const role of ['trabajador', 'encargado', 'conductor', 'distribuidor', 'seguridad'] as const) for (let i = 0; i < 6; i += 1) {
      const who = trade.candidates(role, i + trade.staff.length)[0];
      if (who !== undefined && trade.vacancies(b.site.id, role) > 0) trade.hire(who, role, b.site.id, wallet, 'Centro');
    }
    for (let t = 0; t < SHIFT_S * 6; t += TICK_S) empire.update(TICK_S);
    const size = JSON.stringify(empire.save()).length;
    expect(size).toBeGreaterThan(3000);
    expect(size).toBeLessThan(60_000);
  });
});
