import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { claimTab } from '../ui/counters';
import { World } from '../world/world';
import { Materials } from '../render/materials';
import { PROTOTIPO } from '../world/zones/prototipo';
import { createVehicle } from './bike';
import { Wallet } from './economy';
import { claimFee, plateOf, refusal, registrable, worth, type Claimed } from './papers';
import { repairPrice, resale, stock } from './tuning';
import { Traffic } from './traffic';

describe('Papeles para un robado', () => {
  it('cuesta según lo que vale y su estado, y revenderlo no da dinero', () => {
    expect(claimFee('novanta', 100)).toBe(Math.round(worth('novanta') * 0.03) * 10);
    expect(claimFee('novanta', 20)).toBeLessThan(claimFee('novanta', 100));
    expect(claimFee('hurdes', 100)).toBeGreaterThanOrEqual(350);
    // Los que no se venden también tienen precio.
    expect(claimFee('estate', 100)).toBeLessThan(20000);
  });

  it('estrellarlo antes de ir al taller no ahorra nada', () => {
    for (const kind of ['novanta', 'hypercar', 'hurdes', 'scooter', 'sedan'] as const) for (const health of [1, 30, 70]) for (const flats of [0, 4]) {
      expect(claimFee(kind, health, flats) + repairPrice(health, flats), `${kind} ${health} ${flats}`).toBeGreaterThanOrEqual(claimFee(kind, 100));
      // Y revenderlo después de pagarlo siempre pierde dinero.
      expect(resale(claimFee(kind, health, flats), stock(0), 100)).toBeLessThan(claimFee(kind, health, flats));
    }
  });

  it('dice por qué no: suyo, ocupado, destrozado, buscado o sin sitio', () => {
    const fine: Claimed = { mine: false, occupied: false, ruined: false, wanted: false, full: null };
    expect(refusal(fine)).toBeNull();
    expect(refusal({ ...fine, mine: true })).toBe('Ya es tuyo');
    expect(refusal({ ...fine, occupied: true })).toBe('Hay alguien dentro');
    expect(refusal({ ...fine, ruined: true })).toBe('Está destrozado');
    expect(refusal({ ...fine, wanted: true })).toBe('Con la policía detrás, no');
    expect(refusal({ ...fine, full: 'No te caben más vehículos' })).toBe('No te caben más vehículos');
  });

  it('si al ir a cobrar ya no se puede, no cambia ni el dinero ni el vehículo', () => {
    const wallet = new Wallet(5000);
    let owned = 0;
    const claim = { name: 'Berlina', bike: false, colour: 0, health: 80, fee: 900, plate: '0001 BBB', get barred() { return owned > 0 ? 'Ya es tuyo' : null; }, take: () => { owned += 1; } };
    const offer = claimTab(claim, wallet).offers()[0]!;
    const late = claimTab(claim, wallet).offers()[0]!;
    offer.run();
    // Dos veces seguidas sobre la misma lista: la segunda no cobra.
    expect([offer.run(), late.run()]).toEqual(['Ya es tuyo', 'Ya es tuyo']);
    expect([wallet.balance, owned]).toEqual([4100, 1]);
    owned = 0;
    wallet.spend(4000);
    expect(late.run()).toBe('No te llega');
    expect([wallet.balance, owned]).toEqual([100, 0]);
  });

  it('ni patrullas, ni ambulancias, ni taxis, ni autobuses', () => {
    expect((['patrol', 'zeta', 'furgon', 'ambulancia', 'taxi', 'bus'] as const).map(registrable)).toEqual([false, false, false, false, false, false]);
    expect(registrable('sedan') && registrable('scooter')).toBe(true);
  });

  it('las matrículas no se repiten', () => {
    const plates = Array.from({ length: 500 }, (_, i) => plateOf(i));
    expect(new Set(plates).size).toBe(500);
    expect(plates.every((p) => /^\d{4} [BCDFGHJKLMNPRSTVWXYZ]{3}$/.test(p))).toBe(true);
  });

  it('se paga una vez, y con la policía detrás no se hace', () => {
    const wallet = new Wallet(1000);
    let taken = 0;
    const claim = { name: 'Berlina', bike: false, colour: 0, health: 80, fee: 900, plate: '0001 BBB', barred: null as string | null, take: () => { taken += 1; } };
    expect(claimTab({ ...claim, barred: 'Con la policía detrás, no' }, wallet).offers()[0]!.blocked).toBe('Con la policía detrás, no');
    claimTab(claim, wallet).offers()[0]!.run();
    expect([wallet.balance, taken]).toEqual([100, 1]);
    expect(claimTab(claim, wallet).offers()[0]!.blocked).toBe('No te llega');
  });

  it('el tráfico deja de contar con él y sigue con otro igual', () => {
    const world = new World(new Materials(), PROTOTIPO);
    world.updateChunks(0, -2);
    const traffic = new Traffic(3, PROTOTIPO.roads, world, () => traffic.cars.filter((t) => t.out).map((t) => t.car), {
      honk() {}, bail() {}, struck() {}, crashed() {}, hidden: () => true, renew: (car, at) => { car.renew(at); car.settle(world); },
    });
    const run = (seconds: number): void => { for (let t = 0; t < seconds; t += 1 / 30) traffic.update(1 / 30, 12, [], { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 }); };
    run(2);
    const { car } = traffic.cars[0]!;
    const fresh = createVehicle({ x: 0, z: 0, heading: 0 }, car.kind);
    traffic.surrender(car, fresh);
    const spot = { x: car.x, z: car.z };
    expect(traffic.of(car)).toBeUndefined();
    run(20);
    expect({ x: car.x, z: car.z }).toEqual(spot);
    expect(traffic.of(fresh)!.out).toBe(true);
    expect(traffic.cars).toHaveLength(3);
  });
});
