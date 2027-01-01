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
import { claimFee, plateOf, registrable, worth } from './papers';
import { Traffic } from './traffic';

describe('Papeles para un robado', () => {
  it('cuesta según lo que vale y su estado, y revenderlo no da dinero', () => {
    expect(claimFee('novanta', 100)).toBe(Math.round(worth('novanta') * 0.03) * 10);
    expect(claimFee('novanta', 20)).toBeLessThan(claimFee('novanta', 100));
    expect(claimFee('hurdes', 100)).toBeGreaterThanOrEqual(350);
    // Los que no se venden también tienen precio.
    expect(claimFee('estate', 100)).toBeLessThan(20000);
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
