import { describe, expect, it } from 'vitest';
import { FLOORS, PAINTS, PIECES } from '../flats/catalog';
import { MOST, type Placed } from '../flats/decor';
import { Flats, MOST_OUTFITS, STORE_MOST, stockDecor } from '../flats/flats';
import { listingOf, LISTINGS } from '../flats/listings';
import { wakingIn } from '../street/flat';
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

describe('viviendas en la partida', () => {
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
    flats.wake = true;
    flats.outfits.push({ name: 'Conjunto 1', outfit: { pants: 0x112233, shirt: 5 } });
    const back = new Flats();
    back.load(withHomes(flats).flats);
    expect(back.save()).toEqual(flats.save());
    expect(back.decorOf(home)).toEqual(flats.decorOf(home));
    for (const l of LISTINGS.filter((o) => o !== home)) expect(back.decorOf(l)).toEqual(stockDecor(l));
  });

  it('se aparece en el domicilio si se pidió y, si no, donde se estaba', () => {
    const flats = all();
    flats.main = 'leal';
    flats.inside = 'virgen';
    expect(wakingIn(withHomes(flats).flats)?.id).toBe('virgen');
    flats.wake = true;
    expect(wakingIn(withHomes(flats).flats)?.id).toBe('leal');
    flats.wake = false;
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
