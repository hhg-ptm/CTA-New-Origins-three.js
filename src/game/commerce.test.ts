import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import type { CollisionWorld } from '../player/player';
import { barberTabs, clothesTabs, dealerTabs, garageTabs, type Closet, type OwnCar } from '../ui/counters';
import type { Offer, ShopTab } from '../ui/shop';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { START_MONEY } from '../config';
import { Wallet } from './economy';
import { GARMENTS, HAIRCUTS, STARTING_GARMENTS } from './style';
import { CAR_MODELS } from './carModels';
import { CARS_ON_SALE, fits, resale, stock, UPGRADES } from './tuning';
import { Vehicle } from './vehicle';
import { SHOP_PLAN } from '../world/shops';

const offer = (tabs: ShopTab[], id: string): Offer => tabs.flatMap((t) => t.offers()).find((o) => o.id === id)!;
const closetOf = (): Closet => ({ outfit: { shirt: 0xb3a284, pants: 0x4b5160, hair: 0x5a3d2a, skin: 0xffffff, beard: true, boots: 0xffffff }, owned: new Set(STARTING_GARMENTS), show() {} });
const FLAT: CollisionWorld = { collide: () => false, stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 0, groundAt: () => 0 } as unknown as CollisionWorld;

describe('tiendas', () => {
  it('no hay artículos repetidos y el dinero de pruebas da para todo', () => {
    const everything = [...GARMENTS, ...HAIRCUTS, ...UPGRADES.flatMap((s) => s.items), ...CARS_ON_SALE];
    expect(new Set(everything.map((e) => e.id)).size).toBe(everything.length);
    expect(everything.reduce((n, e) => n + e.price, 0)).toBeLessThan(START_MONEY);
  });

  it('la ropa se paga una vez, se cambia gratis y los complementos se quitan', () => {
    const wallet = new Wallet(100);
    const closet = closetOf();
    const tabs = clothesTabs(closet, wallet);
    offer(tabs, 'marinera').run();
    expect(wallet.balance).toBe(81);
    expect(closet.outfit).toMatchObject({ shortSleeves: true, pattern: { kind: 'stripes' } });
    offer(tabs, 'camisa-lino').run();
    expect(closet.outfit.pattern).toBeUndefined();
    offer(tabs, 'marinera').run();
    expect(wallet.balance).toBe(81);
    expect(offer(tabs, 'marinera').blocked).toBeDefined();
    offer(tabs, 'gorra').run();
    offer(tabs, 'gorro').run();
    expect(closet.outfit.cap).toBeUndefined();
    offer(tabs, 'gorro').run();
    expect(closet.outfit.beanie).toBeUndefined();
    expect(offer(tabs, 'cazadora-cuero').blocked).toBe('No te llega');
  });

  it('la peluquería cambia peinado, color y barba', () => {
    const wallet = new Wallet(200);
    const closet = closetOf();
    const tabs = barberTabs(closet, wallet);
    offer(tabs, 'melena').run();
    offer(tabs, 'tinte-azul').run();
    offer(tabs, 'apurado').run();
    expect(closet.outfit).toMatchObject({ hairStyle: 'long', hair: 0x2f5a9a, beard: false });
    expect(wallet.balance).toBe(200 - 45 - 55 - 8);
    expect(offer(tabs, 'apurado').blocked).toBeDefined();
  });

  it('las mejoras se notan al conducir y aguantando tiros', () => {
    const run = (car: Vehicle, seconds: number, throttle: number, brake = false): void => {
      for (let t = 0; t < seconds; t += 1 / 60) car.update(1 / 60, { throttle, steer: 0, brake }, FLAT);
    };
    const plain = new Vehicle({ x: 0, z: 0, heading: 0 });
    const tuned = new Vehicle({ x: 0, z: 0, heading: 0 });
    const wallet = new Wallet(50_000);
    const shop = { car: tuned, tuning: stock(0), keep: (t: ReturnType<typeof stock>) => tuned.tune(t), marked: () => false, repair() { tuned.health = 100; } };
    const tabs = garageTabs(shop, wallet);
    for (const id of ['motor-3', 'frenos-2', 'ruedas-2', 'blindaje-3']) offer(tabs, id).run();
    expect(wallet.balance).toBe(50_000 - 6800 - 1300 - 1700 - 8200);
    run(plain, 6, 1);
    run(tuned, 6, 1);
    expect(tuned.speed / plain.speed).toBeGreaterThan(1.35);
    for (const car of [plain, tuned]) {
      car.shot('tyre', 0, 30, 1);
      car.shot('body', 1.4, 60);
    }
    expect(plain.flat[1]).toBe(true);
    expect(tuned.flat[1]).toBe(false);
    expect(100 - tuned.health).toBeLessThan((100 - plain.health) / 3);
    offer(tabs, 'reparar').run();
    expect(offer(tabs, 'reparar')).toBeUndefined();
  });

  it('a cada vehículo se le ofrece solo lo que le cabe, y todo lo que está a la venta tiene su pasillo', () => {
    const all = UPGRADES.flatMap((s) => s.items);
    const offered = (kind: Parameters<typeof fits>[0], key: string): boolean => all.some((up) => key in up.set && fits(kind, up));
    expect(offered('scooter', 'exhaust')).toBe(false);
    expect(offered('scooter', 'smoke')).toBe(true);
    expect(offered('vendaval', 'spoiler')).toBe(false);
    expect(offered('vendaval', 'caliper')).toBe(true);
    expect(offered('sedan', 'caliper')).toBe(CAR_MODELS.sedan.calipers === true);
    const tabs = dealerTabs({ own: () => [], full: () => null, preview() {}, image: () => '', deliver() {}, takeBack() {} }, new Wallet(0));
    expect(tabs.flatMap((t) => t.offers()).map((o) => o.id).sort()).toEqual(CARS_ON_SALE.map((s) => s.id).sort());
    expect(CARS_ON_SALE.filter((s) => s.fresh).length).toBe(9);
  });

  it('con el freno echado y a fondo se quema rueda sin moverse', () => {
    const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'novanta');
    for (let t = 0; t < 1; t += 1 / 60) car.update(1 / 60, { throttle: 1, steer: 0, brake: true }, FLAT);
    expect(Math.abs(car.speed)).toBeLessThan(0.5);
    expect(car.slip).toBe(1);
  });

  it('se compran coches hasta llenar las plazas y se venden por menos', () => {
    const wallet = new Wallet(100_000);
    let own: OwnCar[] = [];
    const room = {
      own: () => own, full: () => (own.length >= 1 ? 'No te caben más coches' : null), preview() {}, image: () => '',
      deliver(sale: (typeof CARS_ON_SALE)[number]) {
        const car = new Vehicle({ x: 0, z: 0, heading: 0 }, sale.kind);
        car.tune(sale.tuning);
        own = [{ car, name: sale.name, price: sale.price, home: { x: 0, z: 0, heading: 0 } }];
      },
      takeBack() { own = []; },
    };
    const tabs = dealerTabs(room, wallet);
    offer(tabs, 'berlina').run();
    expect(wallet.balance).toBe(85_500);
    expect(offer(tabs, 'utilitario').blocked).toBe('No te caben más coches');
    offer(tabs, 'venta-0').run();
    expect(own.length).toBe(0);
    expect(wallet.balance).toBeGreaterThan(85_500 + 14_500 * 0.4);
    expect(wallet.balance).toBeLessThan(100_000);
    expect(resale(10_000, stock(0), 0)).toBe(2000);
  });

  it('no se vende un coche con cosas en el maletero', () => {
    const own: OwnCar = { car: new Vehicle({ x: 0, z: 0, heading: 0 }, 'sedan'), name: 'Berlina', price: 14_500, home: { x: 0, z: 0, heading: 0 } };
    own.car.tune(stock(0));
    const room = { own: () => [own], full: () => null, preview() {}, image: () => '', deliver() {}, takeBack() {} };
    const sell = (loaded: string | null) => offer(dealerTabs({ ...room, loaded: () => loaded }, new Wallet(0)), 'venta-0');
    expect(sell('Vacía antes el maletero').blocked).toBe('Vacía antes el maletero');
    expect(sell(null).blocked).toBeUndefined();
  });
});

describe('calle comercial', () => {
  const world = new World(new Materials(), PROTOTIPO);
  world.updateChunks(0, 50);

  it('se puede llegar a cada mostrador, y el coche entra en la plaza del taller', () => {
    for (const id of [8, 9]) {
      const shop = world.buildings.find((b) => b.def.id === id)!;
      const { client } = SHOP_PLAN[id === 8 ? 'clothes' : 'barber'];
      const front = { x: shop.def.x0 + client.x, z: shop.def.z0 + client.z };
      expect(world.shopAt(front.x, front.z, 0)).toBe(shop);
      expect(world.collide(front.x, front.z, 0.24, 0)).toBe(false);
    }
    for (const npc of PROTOTIPO.npcs.filter((n) => n.id >= 8)) expect(world.collide(npc.waypoints[0]!.x, npc.waypoints[0]!.z, 0.24, 0), `dependiente ${npc.id}`).toBe(false);
    const { bay } = PROTOTIPO.garages[0]!;
    const car = new Vehicle({ x: bay.x, z: 58, heading: bay.heading });
    for (let t = 0; t < 8 && car.z > bay.z + 0.4; t += 1 / 60) car.update(1 / 60, { throttle: 0.4, steer: 0, brake: false }, world);
    expect(Math.abs(car.z - bay.z)).toBeLessThan(0.6);
    for (const spot of PROTOTIPO.dealers[0]!.deliveries) for (const o of [-1.1, 0, 1.1]) expect(world.collide(spot.x + o, spot.z, 0.95, 0)).toBe(false);
  });
});
