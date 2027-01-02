import { describe, expect, it } from 'vitest';
import { Empire } from '../empire/empire';
import { Flats } from '../flats/flats';
import { listingOf, LISTINGS } from '../flats/listings';
import { Wallet } from '../game/economy';
import type { EstateSite } from './catalog';
import { Domicile } from './domicile';
import { Estate } from './estate';
import { holdings } from './registry';

const ROOM: EstateSite = { id: 'estudio-c', class: 'home', kind: 'estudio', name: 'Estudio C', rate: 1 };
const HOUSE: EstateSite = { id: 'casa-d', class: 'home', kind: 'casa', name: 'Casa D', rate: 1 };
const setup = () => {
  const [estate, flats, wallet] = [new Estate([ROOM, HOUSE]), new Flats(), new Wallet(5e6)];
  return { estate, flats, wallet, domicile: new Domicile(estate, flats) };
};
const leal = listingOf('leal')!;

describe('domicilio entre casas y pisos', () => {
  it('es lo primero que se compra, sea lo que sea', () => {
    const a = setup();
    a.flats.buy(leal, () => true);
    a.domicile.mend();
    a.estate.buy(ROOM, a.wallet);
    a.domicile.mend();
    expect([a.domicile.id, a.estate.domicile]).toEqual(['leal', null]);
    const b = setup();
    b.estate.buy(ROOM, b.wallet);
    b.flats.buy(leal, () => true);
    b.domicile.mend();
    expect([b.domicile.id, b.flats.main]).toEqual([ROOM.id, null]);
  });

  it('nunca hay dos a la vez, se mude como se mude', () => {
    const { estate, flats, wallet, domicile } = setup();
    estate.buy(ROOM, wallet);
    estate.buy(HOUSE, wallet);
    flats.buy(leal, () => true);
    expect(domicile.toFlat('virgen')).toBe(false);
    expect(domicile.toFlat('leal')).toBe(true);
    expect([domicile.id, estate.domicile]).toEqual(['leal', null]);
    // Volver a la misma casa de antes también es mudarse.
    expect(estate.settle(ROOM.id)).toBe(true);
    domicile.mend();
    expect([domicile.id, flats.main]).toEqual([ROOM.id, null]);
  });

  it('al vender el piso en el que se vive se vuelve a otra cosa propia', () => {
    const { estate, flats, wallet, domicile } = setup();
    flats.buy(leal, () => true);
    domicile.mend();
    estate.buy(HOUSE, wallet);
    flats.sell(leal);
    domicile.mend();
    expect(domicile.id).toBe(HOUSE.id);
  });

  it('se guarda y vuelve igual en los dos casos', () => {
    for (const inFlat of [true, false]) {
      const { estate, flats, wallet, domicile } = setup();
      estate.buy(HOUSE, wallet);
      flats.buy(leal, () => true);
      if (inFlat) domicile.toFlat('leal');
      const back = setup();
      back.estate.load(estate.save());
      back.flats.load(flats.save());
      if (back.flats.main !== null) back.estate.leave();
      back.domicile.mend();
      expect(back.domicile.id).toBe(domicile.id);
    }
  });

  it('el registro común enseña también los pisos', () => {
    const { estate, flats } = setup();
    flats.buy(leal, () => true);
    const all = holdings(estate, new Empire([]), flats);
    expect(all.filter((o) => o.class === 'flat')).toHaveLength(LISTINGS.length);
    expect(all.find((o) => o.id === 'leal')).toMatchObject({ owner: 'player', state: 'owned', price: leal.price });
    expect(new Set(all.map((o) => o.id)).size).toBe(all.length);
  });
});
