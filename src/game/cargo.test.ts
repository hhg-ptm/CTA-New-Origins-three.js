import { describe, expect, it } from 'vitest';
import { ALONE_S, berthAt, Cargo, CLIMB_S, roomFor, seatsOf } from './cargo';
import { CAR_KINDS, CAR_MODELS } from './carModels';
import { Inventory, type ItemDef } from './inventory';
import type { NpcAgent } from './npc';
import { Vehicle } from './vehicle';

const VANS = CAR_KINDS.filter((kind) => CAR_MODELS[kind].hold);
const bullets: ItemDef = { id: 'ammo', name: 'Balas', baseValue: 1, stackable: true, category: 'ammo' };
const pistol: ItemDef = { id: 'pistol', name: 'Pistola', baseValue: 100, stackable: false, category: 'weapon' };
const someone = (id = 1): NpcAgent => ({ id, active: true, alive: true, x: 0, z: 0, y: 0, floor: 0 }) as NpcAgent;
const van = (): Vehicle => new Vehicle({ x: 10, z: 20, heading: 0 }, 'van');

describe('la parte de atrás de las furgonetas', () => {
  it('sienta a todos dentro de la caja, sin pisarse', () => {
    expect(VANS.length).toBeGreaterThanOrEqual(3);
    for (const kind of VANS) {
      const hold = CAR_MODELS[kind].hold!;
      const seats = seatsOf(hold);
      expect(roomFor(hold), kind).toBeGreaterThanOrEqual(2);
      for (const s of seats) {
        expect(s.z).toBeLessThan(-0.8);
        expect(s.z).toBeGreaterThan(hold.back + 0.2);
      }
      for (const a of seats) for (const b of seats) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.55);
    }
  });

  it('se sube sin saltos y acaba sentado', () => {
    const hold = CAR_MODELS.tajo.hold!;
    let last = berthAt(hold, 0, 0);
    expect(last.y).toBe(0);
    for (let p = 0.01; p < 0.86; p += 0.01) {
      const at = berthAt(hold, 0, p);
      expect(Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z)).toBeLessThan(0.12);
      last = at;
    }
    expect(berthAt(hold, 0, 1)).toMatchObject({ sit: true, y: hold.floor });
  });

  it('guarda armas, munición y dinero y los devuelve igual', () => {
    const cargo = new Cargo();
    const car = van();
    const bag = new Inventory();
    bag.add(pistol, 1, { serial: 'A-1' });
    bag.add(bullets, 40);
    expect(cargo.put(car, bag, 'pistol')).toBe(true);
    expect(cargo.put(car, bag, 'ammo')).toBe(true);
    bag.add(bullets, 10);
    cargo.put(car, bag, 'ammo');
    cargo.bank(car, 300);
    expect(bag.items()).toHaveLength(0);
    expect(cargo.of(car)!.slots.map((s) => s.qty)).toEqual([1, 50]);
    expect(cargo.crates(car)).toBe(3);
    expect(cargo.take(car, bag, 0)).toBe(true);
    expect(bag.slot('pistol')!.meta).toEqual({ serial: 'A-1' });
    expect(cargo.take(car, bag, 0)).toBe(true);
    expect(cargo.cashOut(car)).toBe(300);
    expect(cargo.of(car)).toBeNull();
  });

  it('no deja sacar un arma que ya se lleva encima', () => {
    const cargo = new Cargo();
    const car = van();
    const bag = new Inventory();
    bag.add(pistol);
    cargo.put(car, bag, 'pistol');
    bag.add(pistol);
    expect(cargo.take(car, bag, 0)).toBe(false);
    expect(cargo.of(car)!.slots).toHaveLength(1);
  });

  it('un maletero admite hasta su tope, a medias si hace falta, y lo que no cabe se queda encima', () => {
    const cargo = new Cargo();
    const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'compact-car');
    const bag = new Inventory();
    const nine: ItemDef = { ...bullets, id: 'ammo_9mm' };
    bag.add(nine, 200);
    expect(cargo.put(car, bag, 'ammo_9mm', 100)).toBe(true);
    expect(cargo.put(car, bag, 'ammo_9mm')).toBe(true);
    expect([bag.count('ammo_9mm'), cargo.room(car, nine)]).toEqual([56, 0]);
    expect(cargo.put(car, bag, 'ammo_9mm')).toBe(false);
    expect(cargo.take(car, bag, 0, 44)).toBe(true);
    expect([bag.count('ammo_9mm'), cargo.of(car)!.slots[0]!.qty]).toEqual([100, 100]);
    for (const serial of ['A-1', 'A-2']) expect(cargo.stow(car, { item: pistol, qty: 1, meta: { serial } })).toBe(true);
    expect(cargo.stow(car, { item: pistol, qty: 1 })).toBe(false);
    // Ni dinero ni botín: eso es de las furgonetas.
    cargo.bank(car, 50);
    expect(cargo.of(car)!.cash).toBe(0);
  });

  it('en un registro se llevan lo que no tiene licencia y lo robado, y dejan lo demás', () => {
    const cargo = new Cargo();
    const car = van();
    cargo.stow(car, { item: pistol, qty: 1, meta: { legal: true } });
    cargo.stow(car, { item: pistol, qty: 1 });
    cargo.stow(car, { item: bullets, qty: 20 });
    cargo.bank(car, 80);
    cargo.pile(car, [{ name: 'Reloj', value: 90 } as never]);
    const found = cargo.search(car, (s) => s.meta?.legal === true);
    expect([found.guns.length, found.goods.length]).toEqual([1, 1]);
    expect([cargo.of(car)!.slots.length, cargo.of(car)!.goods.length, cargo.of(car)!.cash]).toEqual([2, 0, 80]);
  });

  it('sabe cuál hace más que no se abre', () => {
    const cargo = new Cargo();
    const [a, b] = [van(), van()];
    cargo.stow(a, { item: bullets, qty: 5 });
    cargo.stow(b, { item: bullets, qty: 5 });
    expect(cargo.holding()).toEqual([a, b]);
    cargo.take(a, new Inventory(), 0, 1);
    expect(cargo.holding()).toEqual([b, a]);
  });

  it('el maletero se abre desde detrás, no desde los lados ni de lejos', () => {
    const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'sedan');
    const back = car.behind(0.6);
    expect(car.atTrunk(back.x, back.z)).toBe(true);
    expect(car.atTrunk(1.4, 0)).toBe(false);
    expect(car.atTrunk(-back.x, -back.z)).toBe(false);
    const far = car.behind(3);
    expect(car.atTrunk(far.x, far.z)).toBe(false);
    expect(van().atTrunk(10, 17)).toBe(false);
  });

  it('no mete a nadie en un coche sin caja ni más gente de la que cabe', () => {
    const cargo = new Cargo();
    expect(cargo.shut(new Vehicle({ x: 0, z: 0, heading: 0 }, 'sedan'), someone())).toBe(false);
    const car = van();
    const room = roomFor(car.model.hold!);
    for (let i = 0; i < room; i += 1) expect(cargo.shut(car, someone(i))).toBe(true);
    expect(cargo.shut(car, someone(99))).toBe(false);
  });

  it('quien va dentro viaja con ella y sale por detrás', () => {
    const cargo = new Cargo(() => 0.5);
    const car = van();
    const who = someone();
    cargo.shut(car, who);
    car.x = 50;
    for (let t = 0; t < CLIMB_S + 0.2; t += 0.1) cargo.update(0.1, car);
    expect(who.x).toBe(50);
    expect(who.aboard!.sit).toBe(true);
    expect(cargo.free(car, who)).toBe(true);
    expect(who.seat).toBeUndefined();
    expect(who.z).toBeLessThan(car.z - 2);
    expect(cargo.of(car)).toBeNull();
  });

  it('si se la deja sola, se escapan', () => {
    const cargo = new Cargo();
    const car = van();
    cargo.shut(car, someone());
    let open: Vehicle[] = [];
    for (let t = 0; t < ALONE_S - 2; t += 1) open = cargo.update(1, { x: 400, z: 0 });
    expect(open).toHaveLength(0);
    for (let t = 0; t < 4; t += 1) open = cargo.update(1, { x: 400, z: 0 });
    expect(open).toEqual([car]);
    expect(cargo.wreck(car)).toHaveLength(1);
  });
});
