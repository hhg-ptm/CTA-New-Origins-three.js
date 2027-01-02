import { describe, expect, it } from 'vitest';
import { Wallet } from '../game/economy';
import { stock } from '../game/tuning';
import { Vehicle } from '../game/vehicle';
import type { OwnCar } from '../ui/counters';
import type { ShopSpec } from '../ui/shop';
import { toHall } from '../world/halls';
import { cabinetAt, slotsOf, vadoOf } from '../world/lockups';
import { CACERES } from '../world/zones/caceres';
import { ESTATE, HOUSES } from '../world/zones/caceres-propiedades';
import { rotate } from '../core/geom';
import { Keys, type KeysGame } from './keys';

const SHED = ESTATE.find((s) => s.id === 'cochera-marquino')!;
const hall = CACERES.halls!.find((h) => h.lockup?.id === SHED.id)!;
/** Punto del garaje en el mapa. */
const at = (u: number, v: number): { x: number; z: number } => { const p = rotate(u, v, hall.angle); return { x: hall.x + p.x, z: hall.z + p.z }; };
const inside = at(0, -4);
const box = cabinetAt(hall);
const cabinet = at(box.x, box.z - 0.4);

function street(money = 100000, more: Partial<KeysGame> = {}) {
  const own: OwnCar[] = [];
  const said: string[] = [];
  const screens: ShopSpec[] = [];
  const open: ReadonlySet<string | number>[] = [];
  const wallet = new Wallet(money);
  const game: KeysGame = {
    world: { zone: CACERES, unlock: (k) => { open.push(k); } }, wallet, cars: () => own, barred: () => null,
    room: (p) => !own.some((o) => Math.hypot(o.car.x - p.x, o.car.z - p.z) < 4),
    park: (car, bay) => { Object.assign(car, bay, { speed: 0 }); }, alight: () => { for (const o of own) o.car.occupied = false; },
    image: () => '', show: (s) => { screens.push(s); }, closed() {}, note: (t) => { said.push(t); }, tell: (_, t) => { said.push(t); }, sound() {}, changed() {}, ...more,
  };
  const keys = new Keys(ESTATE, HOUSES, game);
  const car = (name: string, p = inside): OwnCar => {
    const one: OwnCar = { car: new Vehicle({ ...p, heading: 0 }, 'sedan'), name, price: 9000, home: { ...p, heading: 0 } };
    one.car.tuning = { ...stock(0x224466), engine: 2 };
    one.car.occupied = true;
    own.push(one);
    return one;
  };
  const buy = (id: string): void => { keys.estate.buy(ESTATE.find((s) => s.id === id)!, wallet); keys.dress(); };
  return { keys, own, said, screens, open, wallet, car, buy };
}

describe('garajes', () => {
  it('se compran en el cartel: se cobra, se abre la puerta y el cartel desaparece', () => {
    const t = street();
    const sign = at(0, 1.5);
    expect(t.keys.prompt(sign)).toContain('3000');
    expect(t.keys.interact(sign)).toBe(true);
    t.screens[0]!.tabs[0]!.offers()[0]!.run();
    expect(t.wallet.balance).toBe(97000);
    expect(t.open.at(-1)!.has(SHED.id)).toBe(true);
    expect(t.keys.prompt(sign)).toBeNull();
  });

  it('sin dinero, el cartel dice cuánto falta', () => {
    const t = street(1000);
    t.keys.interact(at(0, 1.5));
    expect(t.screens[0]!.tabs[0]!.offers()[0]!.blocked).toContain('2000');
  });

  it('se guardan hasta llenarlo, cada uno en su plaza, y el que no cabe se queda como está', () => {
    const t = street();
    expect(t.keys.stow(t.car('sin garaje').car)).toBe(false);
    t.own.length = 0;
    t.buy(SHED.id);
    const [a, b, c] = [t.car('uno'), t.car('dos'), t.car('tres')];
    expect(t.keys.seated(a.car)).toBe('Guardar y bajar');
    expect([t.keys.stow(a.car), t.keys.stow(b.car), t.keys.stow(c.car)]).toEqual([true, true, false]);
    expect(t.keys.stored(SHED.id).map((o) => o.name)).toEqual(['uno', 'dos']);
    expect(Math.hypot(a.car.x - b.car.x, a.car.z - b.car.z)).toBeGreaterThan(2.8);
    expect(t.said.at(-1)).toContain('plaza');
    const slots = slotsOf('cochera', hall);
    for (const o of [a, b]) { const p = toHall(hall, o.car.x, o.car.z); expect(slots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 0.01)).toBe(true); }
  });

  it('no guarda uno ajeno, ni en marcha, ni si el juego dice que no', () => {
    const t = street(1e5, { barred: (car) => (car.health < 50 ? 'roto' : null) });
    t.buy(SHED.id);
    expect(t.keys.stow(new Vehicle({ ...inside, heading: 0 }, 'sedan'))).toBe(false);
    const a = t.car('uno');
    a.car.speed = 3;
    expect(t.keys.stow(a.car)).toBe(false);
    Object.assign(a.car, { speed: 0, health: 20 });
    expect(t.keys.stow(a.car)).toBe(false);
    expect(a.lockup).toBeUndefined();
  });

  it('se saca al vado el mismo coche, con lo suyo, y no dos a la vez', () => {
    const t = street();
    t.buy(SHED.id);
    const [a, b] = [t.car('uno'), t.car('dos')];
    a.car.health = 63;
    for (const o of [a, b]) t.keys.stow(o.car);
    expect(t.keys.prompt(cabinet)).toBe('Ver las llaves de los coches');
    t.keys.interact(cabinet);
    const offers = () => t.screens.at(-1)!.tabs[0]!.offers();
    expect(offers().map((o) => o.name)).toEqual(['uno', 'dos']);
    offers()[0]!.run();
    expect([a.car.x, a.car.z]).toEqual([vadoOf(hall).x, vadoOf(hall).z]);
    expect(a.lockup).toBeUndefined();
    expect(a).toMatchObject({ car: { health: 63, tuning: { engine: 2 } } });
    expect(offers().map((o) => [o.name, o.blocked])).toEqual([['dos', 'Hay algo en el vado']]);
    expect(t.own).toHaveLength(2);
  });

  it('el que se lleva conduciendo o se lo lleva la grúa deja de contar', () => {
    const t = street();
    t.buy(SHED.id);
    const [a, b] = [t.car('uno'), t.car('dos')];
    for (const o of [a, b]) t.keys.stow(o.car);
    t.keys.update(1);
    expect(t.keys.stored(SHED.id)).toHaveLength(2);
    a.car.occupied = true;
    Object.assign(b.car, { x: 0, z: 0 });
    t.keys.update(1);
    expect(t.keys.stored(SHED.id)).toHaveLength(0);
  });
});

describe('casas', () => {
  it('se compran ante la puerta cerrada, y también se puede forzar', () => {
    const t = street();
    const house = HOUSES.get('estudio-gomez-becerra')!;
    let forced = 0;
    expect(t.keys.prompt({ x: 0, z: 0 }, house)).toContain('13.200');
    expect(t.keys.interact({ x: 0, z: 0 }, house, () => { forced += 1; })).toBe(true);
    const offer = t.screens[0]!.tabs[0]!.offers()[0]!;
    offer.also!.run();
    expect(forced).toBe(1);
    offer.run();
    expect(t.open.at(-1)!.has(house)).toBe(true);
    expect(t.keys.interact({ x: 0, z: 0 }, house)).toBe(false);
    expect(t.keys.marks()).toMatchObject([{ name: 'Tu casa', kind: 'home' }]);
  });

  it('una casa cualquiera no está en venta', () => {
    const t = street();
    expect(t.keys.prompt({ x: 0, z: 0 }, 301)).toBeNull();
    expect(t.keys.interact({ x: 0, z: 0 }, 301)).toBe(false);
  });

  it('en la puerta de otra casa suya ofrece mudarse, y el mapa lo nota', () => {
    const t = street(1e6);
    t.buy('estudio-gomez-becerra');
    t.buy('casa-mira-al-rio');
    const door = t.keys.door('casa-mira-al-rio')!;
    expect(t.keys.prompt(t.keys.door('estudio-gomez-becerra')!)).toBeNull();
    expect(t.keys.prompt(door)).toBe('Mudarte a esta casa');
    t.keys.interact(door);
    expect(t.keys.estate.domicile?.id).toBe('casa-mira-al-rio');
    expect(t.keys.marks().map((m) => m.name)).toEqual(['Estudio en Gómez Becerra', 'Tu casa']);
  });
});
