import { describe, expect, it } from 'vitest';
import type { EstateSite } from '../estate/catalog';
import { Estate } from '../estate/estate';
import { Cargo } from '../game/cargo';
import { Wallet } from '../game/economy';
import { stock } from '../game/tuning';
import { Vehicle } from '../game/vehicle';
import { readSave, sameGame, VERSION, writeSave, type SavedCar, type SaveGame } from './format';
import { resume, type Street } from './resume';
import { tuningOf } from './snapshot';

const COCHERA: EstateSite = { id: 'cochera', class: 'lockup', kind: 'cochera', name: 'Cochera', rate: 1 };
const CASA: EstateSite = { id: 'casa', class: 'home', kind: 'casa', name: 'Casa', rate: 1 };
const BAYS = [{ x: 100, z: 0, heading: 2 }, { x: 103, z: 0, heading: 2 }];
/** Una partida de la versión 3, tal como se escribía antes de haber propiedades. */
const THIRD = {
  version: 3, at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 180, moves: [],
  look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [],
  cars: [{ own: true, kind: 'sedan', name: 'Berlina', price: 9000, plate: null, tuning: null, paint: 5, x: 1, z: 2, heading: 0, home: { x: 1, z: 2, heading: 0 }, health: 80, flat: [false, false, false, false], wrecked: false, tag: 'a', load: null }],
  deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } },
  people: { clock: 0, gone: [], known: [] }, swag: [], searched: {}, police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [], empire: { seconds: 0, businesses: [] },
};
const opened = (game: unknown): SaveGame => {
  const read = readSave(JSON.stringify(game));
  if (!read.ok) throw new Error(read.detail);
  return read.save;
};
const car = (x: number, lockup: string | null, more: Partial<SavedCar> = {}): SavedCar => ({ ...opened(THIRD).cars[0]!, x, z: 0, lockup, tag: `t${x}`, ...more });

/** Abre la partida sobre una calle de mentira: solo importa dónde acaban los coches. */
function follow(save: SaveGame): { estate: Estate; own: ReturnType<typeof resume>['own'] } {
  const estate = new Estate([COCHERA, CASA]);
  // Lo que no es de coches ni propiedades se repone en otra prueba (`game.test.ts`).
  const inert: unknown = new Proxy(() => inert, { get: (_, key) => (key === Symbol.iterator ? [][Symbol.iterator] : key === 'forEach' ? () => {} : inert), set: () => true, apply: () => inert });
  const parts = new Proxy({ estate, cargo: new Cargo(), played: () => 0 } as Record<string, unknown>, { get: (o, key) => o[key as string] ?? inert });
  let bays = 0;
  const street = {
    parts, home: new Vehicle({ x: 0, z: 0, heading: 0 }, 'sedan'), make: (s: SavedCar) => Object.assign(new Vehicle({ x: s.x, z: s.z, heading: 0 }, 'sedan'), { tuning: tuningOf(s) }),
    bayNear: () => ({ x: 500 + 10 * bays++, z: 0, heading: 0 }), bays: () => BAYS, tagOf: () => 'n',
  } as unknown as Street;
  return { estate, own: resume(save, street).own };
}

describe('propiedades en la partida', () => {
  it('una partida de antes se abre sin propiedades, y sus coches siguen en la calle', () => {
    const save = opened(THIRD);
    expect(save.version).toBe(VERSION);
    expect(save.estate).toEqual({ domicile: null, owned: [] });
    expect(save.cars[0]).toMatchObject({ lockup: null, health: 80, x: 1 });
    expect(follow(save).own[0]!.car.x).toBe(1);
  });

  it('un coche guardado vuelve a su plaza con sus golpes, su preparación y su matrícula', () => {
    const tuned = { ...stock(0x112233), engine: 2, spoiler: 3 };
    const save = opened({ ...opened(THIRD), cars: [car(1, null), car(103, 'cochera', { health: 41, tuning: tuned, plate: '1234 BCD', flat: [true, false, false, false] })], estate: { domicile: null, owned: [{ site: 'cochera', paid: 3000, decor: null }] } });
    const { own, estate } = follow(save);
    expect(estate.owns('cochera')).toBe(true);
    expect(own.map((o) => o.lockup)).toEqual([undefined, 'cochera']);
    expect(own[1]).toMatchObject({ plate: '1234 BCD', car: { x: 103, heading: 2, health: 41, flat: [true, false, false, false], tuning: { engine: 2, spoiler: 3, paint: 0x112233 } } });
  });

  it('si ya no tiene el garaje, o no caben, salen a la calle y no se pierde ninguno', () => {
    const three = [car(100, 'cochera'), car(100, 'cochera'), car(100, 'cochera')];
    const full = follow(opened({ ...opened(THIRD), cars: three, estate: { domicile: null, owned: [{ site: 'cochera', paid: 3000, decor: null }] } })).own;
    expect(full.map((o) => [o.car.x, o.lockup])).toEqual([[100, 'cochera'], [103, 'cochera'], [500, undefined]]);
    const gone = follow(opened({ ...opened(THIRD), cars: three })).own;
    expect(gone.map((o) => [o.car.x, o.lockup])).toEqual([[500, undefined], [510, undefined], [520, undefined]]);
  });

  it('comprar, mudarse y guardar un coche son motivo para guardar la partida', () => {
    const estate = new Estate([COCHERA, CASA]);
    const at = (lockup: string | null = null): SaveGame => ({ ...opened(THIRD), cars: [car(100, lockup)], estate: estate.save() });
    const before = at();
    expect(sameGame(before, at('cochera'))).toBe(false);
    estate.buy(COCHERA, new Wallet(1e6));
    expect(sameGame(before, at())).toBe(false);
  });

  it('veinte propiedades y una casa con cien muebles ocupan poco', () => {
    const pieces = Array.from({ length: 100 }, (_, i) => ({ kind: 'estantería', x: i / 10, z: 3.25, turn: 1.57 }));
    const owned = Array.from({ length: 20 }, (_, i) => ({ site: `propiedad-${i}`, paid: 65000, decor: i === 0 ? { version: 1, pieces } : { version: 1, pieces: [] } }));
    const save = { ...opened(THIRD), estate: { domicile: 'propiedad-1', owned } };
    expect(opened(save).estate).toEqual(save.estate);
    expect(writeSave(save).length - writeSave(opened(THIRD)).length).toBeLessThan(10_000);
  });
});
