import { describe, expect, it } from 'vitest';
import { FLOORS, PAINTS, PIECES } from '../flats/catalog';
import { MOST, type Placed } from '../flats/decor';
import { Flats, MOST_OUTFITS, STORE_MOST, stockDecor } from '../flats/flats';
import { listingOf, LISTINGS } from '../flats/listings';
import { wakingIn } from '../street/flat';
import { bedsOf } from './wake';
import { readSave, sameGame, VERSION, writeSave, type SaveGame } from './format';

/** Una partida tal como se escribía en la versión 5, sin viviendas. */
const FIFTH = {
  version: 5, at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 180, moves: [],
  look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [],
  deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } },
  people: { clock: 0, gone: [], known: [] }, swag: [], searched: {}, police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [], empire: { seconds: 0, businesses: [] },
};
const opened = (game: unknown): SaveGame => {
  const read = readSave(JSON.stringify(game));
  if (!read.ok) throw new Error(read.detail);
  return read.save;
};
const withHomes = (flats: Flats): SaveGame => opened({ ...FIFTH, version: VERSION, flats: flats.save() });
const all = (): Flats => {
  const flats = new Flats();
  for (const l of LISTINGS) flats.buy(l, () => true);
  return flats;
};

describe('pisos en la partida', () => {
  it('que pase el rato hasta la próxima visita no es motivo para guardar', () => {
    const flats = all();
    const at = (lull: number): SaveGame => withHomes(Object.assign(flats, { lull }));
    expect(sameGame(at(900), at(840))).toBe(true);
    const before = at(900);
    flats.receive('ficus', 0);
    expect(sameGame(before, at(900))).toBe(false);
  });

  it('una partida de la rama de los negocios, con los pisos guardados como `estate`, también se abre', () => {
    const flats = all();
    const save = opened({ ...FIFTH, version: 6, estate: { ...flats.save(), wake: true } });
    expect(save.estate).toEqual({ domicile: null, owned: [] });
    expect(save.armoury).toEqual([]);
    const back = new Flats();
    back.load(save.flats);
    expect(back.owned).toHaveLength(LISTINGS.length);
  });

  it('una partida publicada de la versión 5 conserva sus casas y su armero', () => {
    const estate = { domicile: 'villa-mejostilla', owned: [{ site: 'villa-mejostilla', paid: 160000, decor: null }] };
    const save = opened({ ...FIFTH, estate, armoury: [{ site: 'villa-mejostilla', slots: [] }] });
    expect(save.estate).toEqual(estate);
    expect(save.armoury).toHaveLength(1);
    expect(save.flats).toBeUndefined();
  });

  it('una partida de la versión 5 se abre sin ninguna casa', () => {
    const save = opened(FIFTH);
    expect(save.version).toBe(VERSION);
    const flats = new Flats();
    flats.load(save.flats);
    expect(flats.owned).toHaveLength(0);
    expect(wakingIn(save.flats)).toBeNull();
  });

  it('casas, reforma, almacén, domicilio y conjuntos van y vuelven', () => {
    const flats = all();
    const home = listingOf('sorapan')!;
    const draft = flats.draft(home)!;
    draft.remove(draft.items.find((o) => o.piece === 'sofa-tres')!);
    draft.finish('salon', { paint: 'terracota', floor: 'nogal' });
    draft.light('neutra');
    expect(flats.commit(draft, () => true)).toBe(true);
    flats.main = 'canovas';
    flats.outfits.push({ name: 'Conjunto 1', outfit: { pants: 0x112233, shirt: 5 } });
    const back = new Flats();
    back.load(withHomes(flats).flats);
    expect(back.save()).toEqual(flats.save());
    expect(back.decorOf(home)).toEqual(flats.decorOf(home));
    for (const l of LISTINGS.filter((o) => o !== home)) expect(back.decorOf(l)).toEqual(stockDecor(l));
  });

  it('quien guardó dentro de su piso sigue dentro, y en los demás se ofrece aparecer', () => {
    const flats = all();
    flats.inside = 'virgen';
    expect(wakingIn(withHomes(flats).flats)?.id).toBe('virgen');
    expect(bedsOf(withHomes(flats)).map((b) => b.id)).toEqual(LISTINGS.map((l) => l.id));
    flats.inside = null;
    expect(wakingIn(withHomes(flats).flats)).toBeNull();
    // Una partida tocada a mano no mete a nadie en una casa que no es suya.
    expect(wakingIn({ ...flats.save(), inside: 'virgen', homes: [] })).toBeNull();
  });

  it('comprar o reformar cuenta como algo que guardar', () => {
    const flats = new Flats();
    const before = withHomes(flats);
    flats.buy(listingOf('leal')!, () => true);
    expect(sameGame(before, withHomes(flats))).toBe(false);
  });

  it('las ocho casas llenas, el almacén a tope y todos los conjuntos ocupan poco', () => {
    const flats = all();
    const full = flats.save();
    const longest = [...PIECES].sort((a, b) => b.id.length - a.id.length)[0]!;
    const item = (i: number): Placed => ({ piece: longest.id, x: 17.05 + i / 100, z: 12.35, turn: 345, tint: 0 });
    const line = (o: Placed): string => [o.piece, o.x, o.z, o.turn, o.tint].join('|');
    for (const h of full.homes) {
      h.items = Array.from({ length: MOST }, (_, i) => line(item(i)));
      for (const room of Object.keys(h.looks)) h.looks[room] = `${PAINTS.at(-1)!.id}|${FLOORS.at(-1)!.id}`;
    }
    full.store = Object.fromEntries(PIECES.flatMap((p) => p.tints.map((_, t) => [`${p.id}:${t}`, 1])).slice(0, STORE_MOST));
    const outfit = JSON.stringify({ female: false, shirt: 16777215, pants: 16777215, hair: 16777215, skin: 16777215, boots: 16777215, jacket: 16777215, cap: 16777215, backpack: 16777215, face: { nose: 1.234, jaw: 1.234, brow: 1.234 }, hairStyle: 'short', beardStyle: 'full' });
    full.outfits = Array.from({ length: MOST_OUTFITS }, (_, i) => ({ name: `Conjunto ${i + 1}`, outfit }));
    const bare = writeSave(opened({ ...FIFTH, version: VERSION })).length;
    expect(writeSave(opened({ ...FIFTH, version: VERSION, flats: full })).length - bare).toBeLessThan(40_000);
  });
});
