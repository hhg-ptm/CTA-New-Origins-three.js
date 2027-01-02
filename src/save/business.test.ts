import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Empire } from '../empire/empire';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import { SITES } from '../world/zones/caceres-locales';
import { readSave, VERSION, writeSave, type SaveGame } from './format';

/** Una partida de la versión 3, con un local y sin nada de mejoras, sospecha ni encargos. */
const THIRD = {
  version: 3, at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 180, moves: [],
  look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [],
  deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } },
  people: { clock: 0, gone: [], known: [] }, swag: [], searched: {}, police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [],
  empire: { seconds: 900, businesses: [{ site: 'cultivo-aldea', stock: { hierba: 7 }, feed: 9, ordered: 0, due: 0, batch: 100, cash: 340, debt: 0, shift: 30, paused: false, made: 7, spent: 9500 }] },
};
const opened = (game: unknown): SaveGame => {
  const read = readSave(JSON.stringify(game));
  if (!read.ok) throw new Error(read.detail);
  return read.save;
};

describe('mejoras, sospecha y encargos en la partida', () => {
  it('una partida de la fase anterior se abre con el local de serie y sin nadie detrás', () => {
    const save = opened(THIRD);
    expect(save.version).toBe(VERSION);
    const empire = new Empire(SITES);
    empire.load(save.empire);
    const b = empire.of('cultivo-aldea')!;
    expect(b).toMatchObject({ levels: {}, suspicion: 0, watched: false, sealed: 0, cash: 340, feed: 9 });
    expect(empire.law.raid).toBeNull();
    expect(empire.missions.active).toHaveLength(0);
  });

  it('lo nuevo va y vuelve entero: niveles, registro, detenidos y encargos', () => {
    const empire = new Empire(SITES, mulberry32(3));
    empire.load(opened(THIRD).empire);
    const wallet = new Wallet(1e6);
    empire.missions.equip(wallet, new Inventory(roomFor));
    let n = 0;
    empire.trade.market = { places: () => `p${(n += 1) % 9}`, carries: () => true, lost: () => false, away: () => false };
    const b = empire.of('cultivo-aldea')!;
    empire.trade.hire(empire.trade.candidates('trabajador', 0)[0]!, 'trabajador', b.site.id, wallet);
    empire.trade.detain(empire.trade.staff[0]!);
    empire.improve(b, 'ampliacion', wallet);
    b.put('hierba', 50);
    Object.assign(b, { suspicion: 90, watched: true });
    empire.update(5);
    expect(empire.missions.accept('perdida')).not.toBeNull();
    const saved = empire.save();
    const back = opened({ ...opened(THIRD), empire: saved }).empire;
    expect(back).toEqual(saved);
    const other = new Empire(SITES);
    other.load(back);
    expect(other.save()).toEqual(saved);
    expect(other.law.raid?.site).toBe(b.site.id);
    expect(other.trade.held).toHaveLength(1);
    // Cabe más que de serie: recargar no recorta lo que hay.
    expect(other.of(b.site.id)!.stored).toBe(57);
  });

  it('todos los locales mejorados ocupan poco', () => {
    const empire = new Empire(SITES, mulberry32(1));
    const wallet = new Wallet(1e9);
    for (const s of [...SITES, ...SITES, ...SITES]) if (!empire.of(s.id)) empire.buy(s, wallet);
    for (const b of empire.businesses) for (const id of ['almacen', 'ampliacion', 'seguridad', 'camaras', 'gestion', 'aspecto'] as const) empire.improve(b, id, wallet);
    expect(empire.businesses).toHaveLength(SITES.length);
    expect(writeSave({ ...opened(THIRD), empire: empire.save() }).length).toBeLessThan(9000);
  });
});
