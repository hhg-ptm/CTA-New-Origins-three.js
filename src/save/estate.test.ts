import { describe, expect, it } from 'vitest';
import { FLOORS, PAINTS, PIECES } from '../estate/catalog';
import { MOST, type Placed } from '../estate/decor';
import { Estate, MOST_OUTFITS, STORE_MOST, stockDecor } from '../estate/estate';
import { listingOf, LISTINGS } from '../estate/listings';
import { wakingIn } from '../street/home';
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
const withHomes = (estate: Estate): SaveGame => opened({ ...FIFTH, version: VERSION, estate: estate.save() });
const all = (): Estate => {
  const estate = new Estate();
  for (const l of LISTINGS) estate.buy(l, () => true);
  return estate;
};

describe('viviendas en la partida', () => {
  it('una partida de la versión 5 se abre sin ninguna casa', () => {
    const save = opened(FIFTH);
    expect(save.version).toBe(VERSION);
    const estate = new Estate();
    estate.load(save.estate);
    expect(estate.owned).toHaveLength(0);
    expect(wakingIn(save.estate)).toBeNull();
  });

  it('casas, reforma, almacén, domicilio y conjuntos van y vuelven', () => {
    const estate = all();
    const home = listingOf('sorapan')!;
    const draft = estate.draft(home)!;
    draft.remove(draft.items.find((o) => o.piece === 'sofa-tres')!);
    draft.finish('salon', { paint: 'terracota', floor: 'nogal' });
    draft.light('neutra');
    expect(estate.commit(draft, () => true)).toBe(true);
    estate.main = 'canovas';
    estate.wake = true;
    estate.outfits.push({ name: 'Conjunto 1', outfit: { pants: 0x112233, shirt: 5 } });
    const back = new Estate();
    back.load(withHomes(estate).estate);
    expect(back.save()).toEqual(estate.save());
    expect(back.decorOf(home)).toEqual(estate.decorOf(home));
    for (const l of LISTINGS.filter((o) => o !== home)) expect(back.decorOf(l)).toEqual(stockDecor(l));
  });

  it('se aparece en el domicilio si se pidió y, si no, donde se estaba', () => {
    const estate = all();
    estate.main = 'leal';
    estate.inside = 'virgen';
    expect(wakingIn(withHomes(estate).estate)?.id).toBe('virgen');
    estate.wake = true;
    expect(wakingIn(withHomes(estate).estate)?.id).toBe('leal');
    estate.wake = false;
    estate.inside = null;
    expect(wakingIn(withHomes(estate).estate)).toBeNull();
    // Una partida tocada a mano no mete a nadie en una casa que no es suya.
    expect(wakingIn({ ...estate.save(), inside: 'virgen', homes: [] })).toBeNull();
  });

  it('comprar o reformar cuenta como algo que guardar', () => {
    const estate = new Estate();
    const before = withHomes(estate);
    estate.buy(listingOf('leal')!, () => true);
    expect(sameGame(before, withHomes(estate))).toBe(false);
  });

  it('las ocho casas llenas, el almacén a tope y todos los conjuntos ocupan poco', () => {
    const estate = all();
    const full = estate.save();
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
    expect(writeSave(opened({ ...FIFTH, version: VERSION, estate: full })).length - bare).toBeLessThan(40_000);
  });
});
