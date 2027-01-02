import { describe, expect, it } from 'vitest';
import { safeStore } from '../core/storage';
import { goodById, type Site } from '../empire/catalog';
import { Empire } from '../empire/empire';
import type { EstateSite } from '../estate/catalog';
import { Estate } from '../estate/estate';
import { Cargo } from '../game/cargo';
import { CarOrders } from '../game/carOrders';
import { CrimeTracker } from '../game/crime';
import { Wallet } from '../game/economy';
import { GroundWeapons } from '../game/groundWeapons';
import { Inventory } from '../game/inventory';
import { Slots } from '../game/loadout';
import { Rummaged, Swag } from '../game/loot';
import { Manhunt } from '../game/manhunt';
import { Inbox, Ledger } from '../game/phone';
import { Story, type StoryHooks } from '../game/story';
import { CARS_ON_SALE, stock } from '../game/tuning';
import { Vehicle } from '../game/vehicle';
import { ammoById, Arsenal, weaponById, WeaponRegistry } from '../game/weapons';
import { Weather } from '../game/weather';
import type { Asker, HomeScreen } from '../ui/home';
import { readSave, sameGame, VERSION, writeSave, type SaveGame } from './format';
import { chooseGame } from './greet';
import { Keeper, SHELF_S } from './keeper';
import type { Marks } from './moments';
import { resume, retagged } from './resume';
import { LocalSlot } from './slot';
import { capture, tuningOf, type Now, type Parts } from './snapshot';

const cued: string[][] = [];
const hooks = new Proxy({}, { get: (_, key) => (key === 'cast' ? (ids: string[]) => void cued.push(ids) : () => {}) }) as StoryHooks;

const SHED: Site = { id: 'trastero', kind: 'trastero', name: 'TRASTEROS', rate: 1 };
const GROW: Site = { id: 'cultivo', kind: 'cultivo', name: 'VIVEROS', rate: 1 };
const COCHERA: EstateSite = { id: 'cochera', class: 'lockup', kind: 'cochera', name: 'Cochera', rate: 1 };
const CASA: EstateSite = { id: 'casa', class: 'home', kind: 'casa', name: 'Casa', rate: 1 };

/** Las piezas de verdad; de la gente, solo lo que la partida usa. */
function fresh(): Parts {
  const registry = new WeaponRegistry();
  const people = { clock: 0, gone: [] as number[], known: [] as SaveGame['people']['known'] };
  const corners = { known: [] as string[], memory: null as unknown };
  return {
    inventory: new Inventory(() => 999), slots: new Slots(), arsenal: new Arsenal(registry), registry, wallet: new Wallet(180), ledger: new Ledger(), inbox: new Inbox(),
    crime: new CrimeTracker(), hunt: new Manhunt(), story: new Story(hooks), swag: new Swag(), rummaged: new Rummaged(), orders: new CarOrders([CARS_ON_SALE]), weather: new Weather(),
    clock: { hour: 10 }, closet: { outfit: { face: 1 } as never, owned: new Set(['a']), show() {} },
    crowd: {
      corners: { sites: [{ known: true, def: { id: 'plaza' } }], save: () => ({ day: 2, bag: ['llave'], corners: {} }), load: (known: string[], memory: unknown) => Object.assign(corners, { known, memory }), seen: corners } as never,
      save: () => people, load: (p) => Object.assign(people, p),
    },
    cargo: new Cargo(), taken: new Map(), ground: new GroundWeapons(), played: () => 1000, empire: new Empire([SHED, GROW]), estate: new Estate([COCHERA, CASA]),
  };
}
const nowOf = (car: Vehicle, more: Partial<Now> = {}): Now => ({
  place: { x: 12.345, z: -4, state: 'up' }, health: 63, driven: null, own: [{ car, name: 'Tu utilitario', price: 0, home: { x: 0, z: 0, heading: 0 } }], others: [],
  tagOf: (c) => `t${c.root.id}`, coming: [], towing: [], doctor: false, plates: 2, owed: 0, ...more,
});
const carAt = (x: number): Vehicle => {
  const car = new Vehicle({ x, z: 5, heading: 1 }, 'compact-car');
  car.tuning = stock(0x112233);
  return car;
};
const plainSave = (): SaveGame => capture(fresh(), nowOf(carAt(3)), 1000);
const follow = (save: SaveGame, parts: Parts, bay: { x: number; z: number; heading: number } | null = null) => resume(save, {
  parts, home: carAt(0), bayNear: () => bay, bays: () => [{ x: 100, z: 0, heading: 2 }, { x: 103, z: 0, heading: 2 }], tagOf: (c) => `n${c.root.id}`, make: (s) => Object.assign(new Vehicle({ x: s.x, z: s.z, heading: s.heading }, 'compact-car'), { tuning: tuningOf(s) }),
});
const through = (save: SaveGame): SaveGame => {
  const read = readSave(writeSave(save));
  if (!read.ok) throw new Error(read.detail);
  return read.save;
};

describe('partida', () => {
  it('lo que se guarda vuelve igual', () => {
    const g = fresh();
    const mine = carAt(3);
    const stolen = carAt(40);
    mine.tuning = { ...stock(0xff0000), engine: 2, rim: 5 };
    mine.health = 71.5;
    mine.flat[2] = true;
    g.inventory.add(weaponById('pistol')!, 1, { serial: 'X-1' });
    g.inventory.add(ammoById('ammo_9mm')!, 33);
    g.arsenal.refill({ pistol: 7 });
    g.arsenal.equippedId = 'pistol';
    g.slots.sync(g.inventory);
    g.wallet.balance = 4321;
    g.ledger.note('Pago', -20, '10:00', 0);
    g.inbox.add('Lola', 'Hola', '10:01');
    g.taken.set('alijo-1', 'knife');
    g.swag.items = [{ name: 'Reloj', value: 90 }];
    g.orders.reserve(CARS_ON_SALE[2]!);
    g.rummaged.load({ 'casa-1:cama': 30 }, 1000);
    g.cargo.refit(stolen, { cash: 50, goods: [{ name: 'Cuadro', value: 300 }], slots: [{ item: weaponById('shotgun')!, qty: 1 }] });
    g.crime.report('theft', 1, 1, 1, 990);
    g.inventory.add(goodById('ambar')!, 4);
    g.empire.load({ seconds: 900, businesses: [{ site: 'cultivo', stock: { hierba: 7 }, feed: 9, ordered: 6, due: 20, batch: 100, cash: 340, debt: 0, shift: 30, paused: false, made: 7, spent: 9000 }] });
    const save = through(capture(g, nowOf(mine, { others: [stolen], driven: stolen, plates: 3 }), 5));

    const h = fresh();
    const back = follow(save, h, { x: 44, z: 6, heading: 2 });
    expect(back.own).toHaveLength(1);
    expect(back.own[0]!.car).toMatchObject({ x: 3, z: 5, health: 71.5, tuning: { paint: 0xff0000, engine: 2, rim: 5 } });
    expect(back.own[0]!.car.flat).toEqual([false, false, true, false]);
    // El que llevaba queda aparcado, con su carga.
    expect(back.driven).toBe(back.others[0]);
    expect(back.driven).toMatchObject({ x: 44, z: 6, heading: 2 });
    expect(h.cargo.of(back.driven!)).toMatchObject({ cash: 50, goods: [{ name: 'Cuadro' }], slots: [{ qty: 1 }] });
    expect(h.inventory.count('ambar')).toBe(4);
    expect(h.empire.of('cultivo')).toMatchObject({ feed: 9, cash: 340, made: 7 });
    // Y guardada otra vez sale la misma.
    const again = capture(h, nowOf(back.own[0]!.car, { others: back.others, driven: back.driven, plates: 3 }), 5);
    const bare = (s: SaveGame): unknown => ({ ...s, cars: s.cars.map(({ tag: _t, x: _x, z: _z, heading: _h, home: _o, ...c }) => c) });
    expect(bare(again)).toEqual(bare(save));
  });

  it('lo que ya no existe en el juego se pierde, y el resto no', () => {
    const save = plainSave();
    save.arms.items = [{ id: 'laser', qty: 1, meta: null }, { id: 'pistol', qty: 1, meta: null }];
    const g = fresh();
    follow(through(save), g);
    expect(g.inventory.items().map((s) => s.item.id)).toEqual(['pistol']);
  });

  it('un encargo a medias vuelve a pedirse y no cuenta como fallo', () => {
    const g = fresh();
    follow(through({ ...plainSave(), story: { ending: null, tries: 1, busy: true, first: null } }), g);
    expect(cued.at(-1)).toEqual(['casimiro']);
    expect(g.story.save().tries).toBe(1);
  });

  it('la policía reconoce el coche de entonces, y no otro', () => {
    const save = plainSave();
    const known = { clothes: 'a', clothesText: 'b', rideText: 'c' };
    save.police.known = { ...known, ride: save.cars[0]!.tag };
    expect(retagged(save, new Map([[save.cars[0]!.tag, 'nuevo']])).police.known!.ride).toBe('nuevo');
    expect(retagged(save, new Map()).police.known!.ride).toMatch(/^antes-/);
  });

  it('la búsqueda y los cargos siguen al recargar', () => {
    const g = fresh();
    g.crime.report('robbery', 2, 0, 0, 999);
    const level = g.crime.wantedLevel;
    const h = fresh();
    follow(through(capture(g, nowOf(carAt(1)), 1)), h);
    expect(h.crime.wantedLevel).toBe(level);
    expect(h.crime.charges).toEqual(['robbery']);
  });
});

describe('versiones', () => {
  it('una rota o más nueva no se abre, y dice cuál de las dos', () => {
    expect(readSave('{"version":1,')).toMatchObject({ ok: false, why: 'broken' });
    expect(readSave('null')).toMatchObject({ ok: false, why: 'broken' });
    expect(readSave(JSON.stringify({ ...plainSave(), money: 'mucho' }))).toMatchObject({ ok: false, why: 'broken' });
    expect(readSave(JSON.stringify({ ...plainSave(), version: VERSION + 1 }))).toMatchObject({ ok: false, why: 'newer' });
  });

  it('una vieja pasa por todos los pasos hasta la de ahora', () => {
    const { money, ...old } = plainSave();
    const text = JSON.stringify({ ...old, version: 1, cash: money });
    const read = readSave(text, 3, { 1: ({ cash, ...o }) => ({ ...o, euros: cash }), 2: ({ euros, ...o }) => ({ ...o, money: euros }) });
    expect(read).toMatchObject({ ok: true, save: { money, version: 3 } });
  });

  it('que corra el reloj no es un cambio; gastar, sí', () => {
    const a = plainSave();
    expect(sameGame(a, { ...a, at: 9, hour: 22 })).toBe(true);
    expect(sameGame(a, { ...a, money: a.money - 1 })).toBe(false);
  });
});

describe('cuándo se guarda', () => {
  const base = plainSave();
  const setup = () => {
    const marks: Marks = { money: 1, guns: 0, cargo: 0, cars: 1, estate: '', clothes: null, story: '', corners: 0, stars: 0, out: false };
    const state = { ready: true, mine: true, puts: 0, notes: 0, lost: 0, x: 0 };
    const keeper = new Keeper({
      capture: () => (state.ready ? { ...base, place: { x: state.x, z: 0, state: 'up', car: -1 } } : null), marks: () => ({ ...marks }),
      shelf: { put: () => { state.puts += 1; return state.mine; } }, tell: { saved: () => void (state.notes += 1), warn() {}, lost: () => void (state.lost += 1) },
    });
    const run = (s: number): void => { for (let t = 0; t < s - 1e-6; t += 0.25) { state.x += 1; keeper.update(0.25); } };
    run(0.25);
    return { marks, state, keeper, run };
  };

  it('solo cada cierto tiempo si no pasa nada', () => {
    const { state, run } = setup();
    run(SHELF_S * 4);
    expect(state.puts).toBeGreaterThanOrEqual(3);
    expect(state.puts).toBeLessThanOrEqual(4);
    expect(state.notes).toBe(0);
  });

  it('en el acto al comprar o al subir de estrellas', () => {
    const { marks, state, run } = setup();
    marks.money = 0;
    run(0.25);
    expect(state).toMatchObject({ puts: 1, notes: 1 });
    marks.stars = 2;
    run(0.25);
    expect(state.puts).toBe(2);
  });

  it('lo que pasa a medio viaje se guarda al llegar', () => {
    const { marks, state, run } = setup();
    state.ready = false;
    marks.stars = 1;
    run(3);
    expect(state.puts).toBe(0);
    state.ready = true;
    run(0.25);
    expect(state.puts).toBe(1);
  });

  it('parado no escribe nada', () => {
    const { state, keeper } = setup();
    for (let i = 0; i < 400; i += 1) keeper.update(0.25);
    expect(state.puts).toBeLessThanOrEqual(1);
  });

  it('si se abre en otra pestaña, avisa una vez y deja de guardar', () => {
    const { state, run } = setup();
    state.mine = false;
    run(SHELF_S * 3);
    expect(state).toMatchObject({ puts: 1, lost: 1 });
  });

  it('en modo creativo, ni al cerrar', () => {
    const { state, keeper, run } = setup();
    keeper.stopped = true;
    keeper.flush();
    run(60);
    expect(state.puts).toBe(0);
  });
});

describe('elegir partida', () => {
  const scripted = (...answers: string[]): Asker & { seen: HomeScreen[] } => {
    const seen: HomeScreen[] = [];
    return { seen, ask: async (screen) => { seen.push(screen); return answers.shift()!; }, wait() {}, close() {} };
  };
  const box = (text?: string): { slot: LocalSlot; kept: Map<string, string> } => {
    const kept = new Map<string, string>();
    const slot = new LocalSlot(safeStore(() => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) })), 'yo');
    if (text !== undefined) slot.put(text);
    return { slot, kept };
  };

  it('al continuar queda copia de la que había', async () => {
    const { slot } = box(writeSave(plainSave()));
    expect(await chooseGame(scripted('continue'), slot)).toMatchObject({ go: 'play', save: { money: 180 } });
    expect(slot.previousText).toBe(slot.text);
  });

  it('partida nueva pide confirmación y deja la otra como copia', async () => {
    const { slot } = box(writeSave(plainSave()));
    const home = scripted('new', 'no', 'new', 'yes');
    expect(await chooseGame(home, slot)).toEqual({ go: 'play', save: null });
    expect(home.seen).toHaveLength(4);
    expect(slot.text).toBeNull();
    expect(slot.previous()?.ok).toBe(true);
  });

  it('una rota no se pisa nunca: se aparta y se ofrece la copia', async () => {
    const good = writeSave(plainSave());
    const { slot, kept } = box(good);
    slot.backUp();
    slot.put('{rota');
    slot.backUp();
    expect(slot.previousText).toBe(good);
    expect(await chooseGame(scripted('before'), slot)).toMatchObject({ go: 'play', save: { money: 180 } });
    slot.put(good);
    expect([...kept.values()]).toContain('{rota');
  });

  it('con una más nueva que el juego no deja empezar otra encima', async () => {
    const { slot } = box(JSON.stringify({ ...plainSave(), version: 99 }));
    const home = scripted('guest');
    expect(await chooseGame(home, slot, [{ id: 'guest', label: '' }])).toEqual({ go: 'guest' });
    expect(home.seen[0]!.options.map((o) => o.id)).toEqual(['reload', 'guest']);
  });
});
