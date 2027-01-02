import { describe, expect, it } from 'vitest';
import { goodById, type Site } from '../empire/catalog';
import { Empire } from '../empire/empire';
import { Cargo } from '../game/cargo';
import { Inventory } from '../game/inventory';
import { BAG, roomFor } from '../game/loadout';
import { Vehicle } from '../game/vehicle';
import { SITES } from '../world/zones/caceres-locales';
import { readSave, sameGame, VERSION, writeSave, type SaveGame } from './format';

const hierba = goodById('hierba')!;
/** Una partida de la versión 1, tal como se escribía antes de haber negocios. */
const FIRST = {
  version: 1, at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 180, moves: [],
  look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [],
  deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } },
  people: { clock: 0, gone: [], known: [] }, swag: [], searched: {}, police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [],
};
const opened = (game: unknown): SaveGame => {
  const read = readSave(JSON.stringify(game));
  if (!read.ok) throw new Error(read.detail);
  return read.save;
};

describe('negocios en la partida', () => {
  it('una partida de antes se abre, sin negocios y con lo demás igual', () => {
    const save = opened(FIRST);
    expect(save.version).toBe(VERSION);
    expect(save.empire).toEqual({ seconds: 0, businesses: [] });
    expect(save.money).toBe(180);
  });

  it('que avance un lote no es motivo para guardar; que salga, sí', () => {
    const empire = new Empire([{ id: 'c', kind: 'cultivo', name: 'C', rate: 1 } satisfies Site]);
    const business = { ...opened(FIRST), empire: { seconds: 0, businesses: [] as SaveGame['empire']['businesses'] } };
    empire.load({ seconds: 0, businesses: [{ site: 'c', stock: {}, feed: 12, ordered: 0, due: 0, batch: -1, cash: 500, debt: 0, shift: 0, paused: false, made: 0, spent: 0 }] });
    const at = (): SaveGame => ({ ...business, empire: empire.save() });
    for (let t = 0; t < 10; t += 1) empire.update(1);
    const before = at();
    for (let t = 0; t < 200; t += 1) empire.update(1);
    expect(sameGame(before, at())).toBe(true);
    for (let t = 0; t < 200; t += 1) empire.update(1);
    expect(sameGame(before, at())).toBe(false);
  });

  it('todos los locales llenos ocupan poco', () => {
    const empire = new Empire(SITES);
    empire.load({ seconds: 1e6, businesses: SITES.map((s) => ({ site: s.id, stock: { hierba: 50, selecta: 50, ambar: 50 }, feed: 40, ordered: 8, due: 30, batch: 100, cash: 123456, debt: 100, shift: 500, paused: true, made: 99999, spent: 999999 })) });
    const save = { ...opened(FIRST), empire: empire.save() };
    expect(opened(save).empire).toEqual(empire.save());
    expect(writeSave(save).length - writeSave(opened(FIRST)).length).toBeLessThan(4000);
  });
});

describe('mercancía encima y en el coche', () => {
  it('encima cabe una mochila; en el maletero, según el coche', () => {
    const bag = new Inventory(roomFor);
    const cargo = new Cargo();
    const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'compact-car');
    expect(bag.room(hierba)).toBe(BAG);
    for (const held of [20, 40, 40]) {
      bag.add(hierba, bag.room(hierba));
      cargo.put(car, bag, 'hierba');
      expect(cargo.of(car)!.slots[0]!.qty).toBe(held);
    }
    expect(cargo.room(car, hierba)).toBe(0);
    // No quita sitio a las armas ni a las balas.
    expect(bag.count('hierba')).toBe(20);
  });

  it('un registro se queda la mercancía y deja lo legal', () => {
    const cargo = new Cargo();
    const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'compact-car');
    cargo.stow(car, { item: hierba, qty: 12 });
    const { guns, stash } = cargo.search(car, () => true);
    expect([guns.length, stash[0]!.qty]).toEqual([0, 12]);
    expect(cargo.of(car)?.slots ?? []).toHaveLength(0);
  });
});
