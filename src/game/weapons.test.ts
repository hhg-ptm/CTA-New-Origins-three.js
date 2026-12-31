import { describe, expect, it } from 'vitest';
import { CrimeTracker } from './crime';
import { Market, Wallet } from './economy';
import { Inventory } from './inventory';
import { NpcManager } from './npc';
import {
  AMMO_CATALOG,
  Arsenal,
  SHOP_WEAPONS,
  UNREGISTERED_PISTOL,
  WeaponRegistry,
  addIllegalWeapon,
  ammoById,
  ammoPackPrice,
  buyAmmoPack,
  buyShopWeapon,
  confiscateIllegalWeapons,
  findMeleeTarget,
  CHEST_M,
  firstWallDistance,
  GUN_M,
  hitChance,
  jolt,
  steadied,
  shotLine,
  rayCircleT,
  resolveShot,
  sellRegisteredWeapon,
  weaponById,
  pierces,
} from './weapons';

const PISTOL = weaponById('pistol')!;
const SHOTGUN = weaponById('shotgun')!;
const KNIFE = weaponById('knife')!;
const AMMO_9MM = ammoById('ammo_9mm')!;

function openShop(money = 500) {
  const wallet = new Wallet(money);
  const inv = new Inventory();
  const market = new Market();
  const registry = new WeaponRegistry();
  return { wallet, inv, market, registry };
}

describe('catálogo de armas', () => {
  it('vende solo armas legales en la armería y deja fuera la pistola sin registrar', () => {
    expect(SHOP_WEAPONS.map((w) => w.id)).toEqual(['knife', 'bat', 'pistol', 'shotgun', 'smg']);
    expect(SHOP_WEAPONS.every((w) => w.shop)).toBe(true);
    expect(UNREGISTERED_PISTOL.shop).toBe(false);
    expect(weaponById('no-existe')).toBeNull();
    expect(ammoById('ammo_9mm')?.packSize).toBe(12);
    expect(ammoById(undefined)).toBeNull();
  });
});

describe('registro y arsenal', () => {
  it('emite series correlativas, consulta licencias y revoca', () => {
    const registry = new WeaponRegistry();
    const first = registry.register(PISTOL, 12);
    const second = registry.register(SHOTGUN, 30);
    expect(first.serial).toBe('L-0001');
    expect(second.serial).toBe('L-0002');
    expect(registry.count).toBe(2);
    expect(registry.isLegal(first.serial)).toBe(true);
    expect(registry.isLegal('L-9999')).toBe(false);
    expect(registry.isLegal(undefined)).toBe(false);
    expect(registry.list().map((r) => r.weaponId)).toEqual(['pistol', 'shotgun']);
    expect(registry.revoke(first.serial)).toBe(true);
    expect(registry.revoke(first.serial)).toBe(false);
    expect(registry.isLegal(first.serial)).toBe(false);
  });

  it('equipa, alterna por ranura, guarda y poda armas que ya no están en el inventario', () => {
    const { wallet, inv, market, registry } = openShop();
    const arsenal = new Arsenal(registry);
    buyShopWeapon(wallet, inv, market, registry, KNIFE);
    buyShopWeapon(wallet, inv, market, registry, PISTOL);

    expect(arsenal.selectSlot(inv, 0)?.weapon.id).toBe('knife');
    expect(arsenal.equipped(inv)?.weapon.id).toBe('knife');
    expect(arsenal.selectSlot(inv, 1)?.weapon.id).toBe('pistol');
    expect(arsenal.equipped(inv)?.legal).toBe(true);
    expect(arsenal.selectSlot(inv, 5)).toBeNull();
    expect(arsenal.equippedId).toBeNull();
    expect(arsenal.equip(inv, 'knife')).toBe(true);
    expect(arsenal.equip(inv, 'shotgun')).toBe(false);

    inv.remove('knife', 1);
    arsenal.prune(inv);
    expect(arsenal.equippedId).toBeNull();
    expect(arsenal.equip(inv, 'knife')).toBe(false);
  });
});

describe('transacciones de la armería', () => {
  it('comprar registra licencia, cobra y guarda la serie en el inventario', () => {
    const { wallet, inv, market, registry } = openShop(200);
    const result = buyShopWeapon(wallet, inv, market, registry, PISTOL, 50);
    expect(result.ok).toBe(true);
    expect(result.serial).toBe('L-0001');
    expect(result.price).toBe(140);
    expect(wallet.balance).toBe(60);
    expect(registry.isLegal('L-0001')).toBe(true);
    expect(inv.slot('pistol')?.meta).toEqual({ serial: 'L-0001', legal: true });

    const arsenal = new Arsenal(registry);
    expect(arsenal.owned(inv)).toEqual([
      { weapon: PISTOL, serial: 'L-0001', legal: true, equipped: false },
    ]);

    // No se puede comprar dos veces la misma arma ni sin dinero.
    expect(buyShopWeapon(wallet, inv, market, registry, PISTOL).reason).toBe('owned');
    expect(buyShopWeapon(wallet, inv, market, registry, SHOTGUN).reason).toBe('money');
    // La pistola sin registrar no está a la venta.
    expect(buyShopWeapon(wallet, inv, market, registry, UNREGISTERED_PISTOL).reason).toBe('not-for-sale');
  });

  it('vender solo acepta armas con licencia activa y revoca la serie', () => {
    const { wallet, inv, market, registry } = openShop(200);
    buyShopWeapon(wallet, inv, market, registry, PISTOL);
    const sale = sellRegisteredWeapon(wallet, inv, market, registry, 'pistol');
    expect(sale).toEqual({ ok: true, price: 91, serial: 'L-0001' });
    expect(inv.slot('pistol')).toBeUndefined();
    expect(registry.isLegal('L-0001')).toBe(false);
    expect(wallet.balance).toBe(60 + 91);

    // Un arma sin registrar no se puede vender.
    addIllegalWeapon(inv, UNREGISTERED_PISTOL);
    expect(sellRegisteredWeapon(wallet, inv, market, registry, 'pistol_unregistered')).toEqual({
      ok: false,
      reason: 'unregistered',
    });
    expect(inv.slot('pistol_unregistered')).toBeDefined();
    expect(sellRegisteredWeapon(wallet, inv, market, registry, 'pistol')).toEqual({ ok: false, reason: 'missing' });
  });

  it('vende cajas de munición completas y cobra su precio', () => {
    const { wallet, inv, market } = openShop(50);
    expect(ammoPackPrice(AMMO_9MM, market)).toBe(12);
    expect(buyAmmoPack(wallet, inv, market, AMMO_9MM)).toBe(true);
    expect(inv.count('ammo_9mm')).toBe(12);
    expect(wallet.balance).toBe(38);
    expect(buyAmmoPack(new Wallet(5), new Inventory(), market, AMMO_9MM)).toBe(false);
    expect(AMMO_CATALOG.some((a) => a.id === 'ammo_shells' && a.packSize === 6)).toBe(true);
  });
});

describe('armas ilegales', () => {
  it('marca como ilegal el arma encontrada y la confisca sin tocar las legales', () => {
    const { wallet, inv, market, registry } = openShop(200);
    buyShopWeapon(wallet, inv, market, registry, PISTOL);
    addIllegalWeapon(inv, UNREGISTERED_PISTOL);
    const arsenal = new Arsenal(registry);
    const owned = arsenal.owned(inv);
    expect(owned.find((o) => o.weapon.id === 'pistol')?.legal).toBe(true);
    const illegal = owned.find((o) => o.weapon.id === 'pistol_unregistered');
    expect(illegal).toMatchObject({ legal: false, serial: '' });

    const taken = confiscateIllegalWeapons(inv, registry);
    expect(taken.map((w) => w.id)).toEqual(['pistol_unregistered']);
    expect(inv.slot('pistol_unregistered')).toBeUndefined();
    expect(inv.slot('pistol')).toBeDefined();
  });

  it('el inventario devuelve copias del meta para que no se altere la licencia desde fuera', () => {
    const { wallet, inv, market, registry } = openShop(200);
    buyShopWeapon(wallet, inv, market, registry, PISTOL);
    const slot = inv.slot('pistol')!;
    (slot.meta as Record<string, unknown>).legal = false;
    expect(inv.slot('pistol')?.meta?.legal).toBe(true);
  });
});

describe('resolución de disparos y golpes', () => {
  it('rayCircleT detecta impactos frontales y descarta los que quedan detrás', () => {
    expect(rayCircleT(0, 0, 1, 0, 5, 0, 0.3)).toBeCloseTo(4.7, 5);
    expect(rayCircleT(0, 0, 1, 0, 5, 0.5, 0.3)).toBeNull();
    expect(rayCircleT(0, 0, 1, 0, -5, 0, 0.3)).toBeNull();
  });

  it('la bala pasa por encima de lo que no llega a su altura', () => {
    // Murete de 0,85 a tres metros y muro de 2,5 a seis.
    const low = { collide: (x: number, _z: number, r: number, _f: number, y = 0) => (x + r > 3.05 && x - r < 3.25 && y < 0.85) || (x + r > 6.05 && x - r < 6.25 && y < 2.5) };
    expect(firstWallDistance(low, 0, 0, 1, 0, 10, 0)).toBeCloseTo(3, 1);
    expect(firstWallDistance(low, 0, 0, 1, 0, 10, 0, shotLine(GUN_M, CHEST_M, 5))).toBeCloseTo(6, 1);
    // De arriba abajo, el murete sí corta la línea.
    expect(firstWallDistance(low, 0, 0, 1, 0, 10, 0, shotLine(GUN_M, 0.2, 4))).toBeCloseTo(3, 1);
  });

  it('las armas de fuego llegan lejos, y apuntando dan a una persona a cincuenta metros', () => {
    for (const id of ['pistol', 'smg']) {
      const gun = weaponById(id)!;
      expect(gun.range).toBeGreaterThanOrEqual(70);
      expect(hitChance(gun.aimSpreadRad, 50)).toBe(1);
      // Una ráfaga abre la mira, pero no la echa a perder.
      let steady = 1;
      for (let i = 0; i < 12; i += 1) {
        steady = jolt(steady, 0.6);
        for (let k = 0; k < 7; k += 1) steady = steadied(steady, 1 / 60, true, 0);
      }
      expect(steady).toBeGreaterThan(0.85);
    }
  });

  it('en una cuesta la bala acaba en el suelo, y con mucho campo abierto no se salta una tapia', () => {
    const slope = { collide: () => false, groundAt: (x: number) => x * 0.1 };
    expect(firstWallDistance(slope, 0, 0, 1, 0, 80, 0, () => GUN_M, true)).toBeCloseTo(GUN_M * 10, 0);
    const thin = { collide: (x: number, _z: number, r: number) => x + r > 60 && x - r < 60.1 };
    expect(firstWallDistance(thin, 0, 0, 1, 0, 80, 0)).toBeCloseTo(60, 0);
  });

  it('firstWallDistance se detiene en el primer muro del mundo', () => {
    const world = { collide: (x: number, _z: number, r: number) => x + r >= 3.05 };
    // Avanza a pasos de 0,15 m y afina el choque a menos de 1 cm.
    expect(firstWallDistance(world, 0, 0, 1, 0, 10, 0)).toBeCloseTo(3, 2);
    expect(firstWallDistance({ collide: () => false }, 0, 0, 1, 0, 10, 0)).toBe(10);
  });

  it('una bala atraviesa el cristal; la vista de quien mira, no', () => {
    const shop = { collide: (x: number, _z: number, r: number) => x + r >= 3.05 && x - r < 3.25, paneAt: (x: number, _z: number, _floor: number, y: number) => x > 2.8 && x < 3.4 && y > 0.5 && y < 2 };
    const straight = shotLine(GUN_M, CHEST_M, 5);
    expect(firstWallDistance(shop, 0, 0, 1, 0, 10, 0, straight, true)).toBe(10);
    expect(firstWallDistance(shop, 0, 0, 1, 0, 10, 0, straight)).toBeCloseTo(3, 1);
    // Por debajo de la luna hay pared.
    expect(firstWallDistance(shop, 0, 0, 1, 0, 10, 0, shotLine(GUN_M, 0.1, 3.2), true)).toBeCloseTo(3, 1);
  });

  it('un disparo acierta al primer NPC de su planta y los muros lo bloquean', () => {
    const npcs = new NpcManager();
    const front = npcs.spawn(1, [{ x: 2, z: 0 }]);
    const behind = npcs.spawn(2, [{ x: 6, z: 0 }]);
    const upstairs = npcs.spawn(3, [{ x: 2.5, z: 0.05 }], 1);
    const world = { collide: (x: number, _z: number, r: number) => x + r >= 4.05 };

    const outcome = resolveShot({
      ox: 0, oz: 0, dirX: 1, dirZ: 0, spreadRad: 0, pellets: 1, range: 18, damage: 34,
      floor: 0, world, agents: npcs.agents, rng: () => 0.5,
    });
    expect(outcome.hitCount).toBe(1);
    expect(outcome.pellets[0]?.hitAgent).toBe(front);
    expect(outcome.pellets[0]?.hitWall).toBe(false);
    expect(outcome.pellets[0]?.distance).toBeCloseTo(1.7, 5);
    expect(outcome.damageByAgent.get(front)).toBe(34);
    expect(outcome.damageByAgent.has(behind)).toBe(false);
    expect(outcome.damageByAgent.has(upstairs)).toBe(false);

    // Sin el NPC delantero, el muro de x=4 protege al que está detrás.
    npcs.damageAgent(front, 100);
    const blocked = resolveShot({
      ox: 0, oz: 0, dirX: 1, dirZ: 0, spreadRad: 0, pellets: 1, range: 18, damage: 34,
      floor: 0, world, agents: npcs.agents, rng: () => 0.5,
    });
    expect(blocked.hitCount).toBe(0);
    expect(blocked.pellets[0]?.hitWall).toBe(true);
    expect(blocked.pellets[0]?.distance).toBeCloseTo(4, 2);
  });

  it('el daño depende de la parte señalada, y un tiro desviado a la cabeza da en el hombro', () => {
    const npcs = new NpcManager();
    const who = npcs.spawn(1, [{ x: 5, z: 0 }]);
    const shoot = (part: 'head' | 'torso' | 'legs', rng = 0.5): ReturnType<typeof resolveShot> => resolveShot({
      ox: 0, oz: 0, dirX: 1, dirZ: 0, spreadRad: 0.05, pellets: 1, range: 18, damage: 20,
      floor: 0, world: { collide: () => false }, agents: npcs.agents, rng: () => rng, aimed: { agent: who, part },
    });
    // En la cabeza, de un tiro.
    expect(shoot('head').damageByAgent.get(who)).toBeGreaterThan(who.health);
    expect(shoot('legs').damageByAgent.get(who)).toBeCloseTo(11);
    expect(shoot('head', 0).partByAgent.get(who)).toBe('torso');
    expect(shoot('head', 0).damageByAgent.get(who)).toBe(20);
  });

  it('un tiro en la pierna tira al suelo y deja cojo', () => {
    const world = { collide: () => false, stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 0, groundAt: () => 0 };
    const walked = (part?: 'legs'): number => {
      const npcs = new NpcManager();
      const a = npcs.spawn(1, [{ x: 0, z: 0 }]);
      npcs.damageAgent(a, 10, 1, 0, part);
      if (part) expect(a.down).toBeGreaterThan(2);
      for (let i = 0; i < 80; i += 1) npcs.update(0.05, world);
      const from = a.x;
      a.goal = { x: 100, z: 0, speed: 2 };
      for (let i = 0; i < 40; i += 1) npcs.update(0.05, world);
      return a.x - from;
    };
    expect(walked('legs')).toBeLessThan(walked() * 0.5);
  });

  it('la escopeta reparte perdigones y acumula el daño por NPC', () => {
    const npcs = new NpcManager();
    const close = npcs.spawn(1, [{ x: 1.2, z: 0 }]);
    const open = { collide: () => false };
    const outcome = resolveShot({
      ox: 0, oz: 0, dirX: 1, dirZ: 0, spreadRad: SHOTGUN.spreadRad, pellets: SHOTGUN.pellets,
      range: SHOTGUN.range, damage: SHOTGUN.damage, floor: 0, world: open, agents: npcs.agents, rng: () => 0.5,
    });
    expect(outcome.pellets).toHaveLength(7);
    expect(outcome.hitCount).toBe(7);
    expect(outcome.damageByAgent.get(close)).toBe(105);
  });

  it('una dispersión mayor desvía los perdigones con el generador dado', () => {
    const npcs = new NpcManager();
    const outcome = resolveShot({
      ox: 0, oz: 0, dirX: 1, dirZ: 0, spreadRad: 0.5, pellets: 1, range: 10, damage: 10,
      floor: 0, world: { collide: () => false }, agents: npcs.agents, rng: () => 0,
    });
    const pellet = outcome.pellets[0]!;
    expect(pellet.angle).toBeCloseTo(-0.5, 6);
    expect(Math.atan2(pellet.dz, pellet.dx)).toBeCloseTo(-0.5, 6);
  });

  it('el cuerpo a cuerpo elige al NPC vivo más cercano dentro del cono y la planta', () => {
    const npcs = new NpcManager();
    const near = npcs.spawn(1, [{ x: 1, z: 0 }]);
    const far = npcs.spawn(2, [{ x: 2, z: 0 }]);
    const behind = npcs.spawn(3, [{ x: -1, z: 0 }]);
    const upstairs = npcs.spawn(4, [{ x: 0.8, z: 0 }], 1);
    const dead = npcs.spawn(5, [{ x: 0.6, z: 0 }]);
    npcs.damageAgent(dead, 100);

    expect(findMeleeTarget(npcs.agents, 0, 0, 1, 0, 2.2, 0)).toBe(near);
    expect(findMeleeTarget(npcs.agents, 0, 0, -1, 0, 2.2, 0)).toBe(behind);
    expect(findMeleeTarget(npcs.agents, 0, 0, 0, 1, 2.2, 0)).toBeNull();
    npcs.damageAgent(near, 100);
    expect(findMeleeTarget(npcs.agents, 0, 0, 1, 0, 2.2, 0)).toBe(far);
    expect(findMeleeTarget(npcs.agents, 0, 0, 1, 0, 2.2, 1)).toBe(upstairs);
  });
});

describe('daño a NPCs y delitos de armas', () => {
  it('damageAgent baja la salud, marca muerte a 0 y el armero no huye', () => {
    const npcs = new NpcManager();
    const civ = npcs.spawn(1, [{ x: 0, z: 0 }]);
    const clerk = npcs.spawn(2, [{ x: 3, z: 0 }], 0, 0, 'clerk');

    expect(npcs.damageNearest(0.1, 0, 2, 30)).toBe(civ);
    expect(civ.health).toBe(70);
    expect(civ.behavior).toBe('flee');
    expect(npcs.damageAgent(civ, 80)).toBe(true);
    expect(civ.health).toBe(0);
    expect(civ.alive).toBe(false);
    expect(npcs.damageAgent(civ, 10)).toBe(false);

    expect(npcs.alertNear(3, 0, 5, 'flee')).toBe(0);
    expect(clerk.behavior).toBe('patrol');
  });

  it('disparar y portar armas sin licencia suben la búsqueda', () => {
    const crime = new CrimeTracker();
    const gunfire = crime.report('gunfire', 1, 0, 0, 1);
    expect(gunfire).toBe(34);
    expect(crime.wantedLevel).toBe(2);
    const illegal = crime.report('illegal_weapon', 1, 0, 0, 2);
    // El arma sola no pasa del nivel 2, aunque se sume a los disparos.
    expect(illegal).toBe(45);
    expect(crime.wantedLevel).toBe(2);
    expect(crime.heat).toBeLessThan(50);
    // Con decaimiento real sigue siendo nivel 2+ el tiempo de sobra para que
    // la policía persiga (30/0.8 = 37,5 s de margen desde 45).
    crime.decay(10, 0.8);
    expect(crime.wantedLevel).toBeGreaterThanOrEqual(2);
    expect(crime.records.map((r) => r.kind)).toEqual(['gunfire', 'illegal_weapon']);
  });
});

describe('Quien está agachado', () => {
  it('no recibe la bala que pasa por donde tendría la cabeza de pie', () => {
    const agent = { id: 1, active: true, alive: true, floor: 0, x: 0, y: 0, z: 8, down: 0 } as unknown as ReturnType<NpcManager['spawn']>;
    const shoot = (y: number, tall: number) => resolveShot({
      ox: 0, oz: 0, dirX: 0, dirZ: 1, spreadRad: 0, pellets: 1, range: 20, damage: 10, floor: 0, exact: true, height: () => y, tall: () => tall,
      world: { collide: () => false, paneAt: () => false }, agents: [agent],
    }).pellets[0]!;
    expect(shoot(1.6, 1.78).part).toBe('head');
    expect(shoot(1.6, 1.1).hitAgent).toBeNull();
    expect(shoot(1.0, 1.1).part).toBe('head');
  });
});

describe('balas y coches', () => {
  it('la chapa y los asientos no paran una bala; el motor y las ruedas, sí', () => {
    expect(pierces(-1, { y: 0.8, z: -2 })).toBe(true);
    expect(pierces(-1, { y: 0.8, z: 0 })).toBe(true);
    expect(pierces(-1, { y: 0.7, z: 1.8 })).toBe(false);
    expect(pierces(2, { y: 0.3, z: -1.3 })).toBe(false);
  });
});
