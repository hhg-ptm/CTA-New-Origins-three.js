import { describe, expect, it } from 'vitest';
import { Market, Wallet } from './economy';
import { Inventory } from './inventory';
import { CARRY, POCKETS, reachOf, regain, release, rivals, roomFor } from './loadout';
import { AMMO_CATALOG, Arsenal, buyAmmoPack, buyShopWeapon, weaponById, WEAPON_CATALOG, WeaponRegistry } from './weapons';

const NINE = AMMO_CATALOG.find((a) => a.id === 'ammo_9mm')!;
const get = (id: string) => weaponById(id)!;

function player() {
  const registry = new WeaponRegistry();
  return { inv: new Inventory(roomFor), arsenal: new Arsenal(registry), registry, market: new Market(), wallet: new Wallet(5000) };
}

describe('lo que se lleva encima', () => {
  it('separa las cortas de las largas', () => {
    expect(WEAPON_CATALOG.filter((w) => reachOf(w) === 'long').map((w) => w.id)).toEqual(['bat', 'shotgun', 'smg']);
  });

  it('no deja pasar de dos de cada tamaño', () => {
    const { inv } = player();
    for (const w of WEAPON_CATALOG) inv.add(w);
    const long = inv.items().filter((s) => reachOf(get(s.item.id)) === 'long');
    expect(long).toHaveLength(CARRY.long);
    expect(inv.items()).toHaveLength(CARRY.long + CARRY.short);
  });

  it('dice por cuáles se puede cambiar, solo del mismo tamaño', () => {
    const { inv, arsenal } = player();
    for (const id of ['knife', 'bat', 'smg']) inv.add(get(id));
    expect(rivals(inv, arsenal, get('pistol'))).toEqual([]);
    expect(rivals(inv, arsenal, get('smg'))).toEqual([]);
    expect(rivals(inv, arsenal, get('shotgun')).map((o) => o.weapon.id)).toEqual(['bat', 'smg']);
  });

  it('sin hueco no cobra el arma', () => {
    const { inv, wallet, market, registry } = player();
    inv.add(get('bat'));
    inv.add(get('smg'));
    expect(buyShopWeapon(wallet, inv, market, registry, get('shotgun'))).toMatchObject({ ok: false, reason: 'full' });
    expect(wallet.balance).toBe(5000);
    expect(registry.count).toBe(0);
  });

  it('al soltar un arma y recogerla conserva la licencia y las balas', () => {
    const { inv, arsenal, wallet, market, registry } = player();
    buyShopWeapon(wallet, inv, market, registry, get('pistol'));
    inv.add(NINE, 20);
    arsenal.load(inv, get('pistol'), 7);
    arsenal.equip(inv, 'pistol');
    const slot = release(inv, arsenal, 'pistol')!;
    expect(arsenal.equippedId).toBeNull();
    expect(arsenal.loaded('pistol')).toBe(0);
    expect(inv.count(NINE.id)).toBe(13);
    expect(regain(inv, arsenal, slot)).toBe(true);
    expect(arsenal.loaded('pistol')).toBe(7);
    expect(arsenal.owned(inv)[0]!.legal).toBe(true);
  });

  it('la munición tiene tope y no se vende una caja que no cabe entera', () => {
    const { inv, wallet, market } = player();
    while (buyAmmoPack(wallet, inv, market, NINE));
    expect(inv.count(NINE.id)).toBe(POCKETS[NINE.id]);
    inv.remove(NINE.id, 4);
    const before = wallet.balance;
    expect(buyAmmoPack(wallet, inv, market, NINE)).toBe(false);
    expect(wallet.balance).toBe(before);
  });

  it('al descargar con los bolsillos llenos dice cuántas balas no caben', () => {
    const { inv, arsenal } = player();
    inv.add(get('pistol'));
    inv.add(NINE, 144);
    arsenal.load(inv, get('pistol'));
    inv.add(NINE, 9);
    expect(arsenal.unload(inv, get('pistol'))).toBe(9);
    expect(inv.count(NINE.id)).toBe(144);
  });

  it('todas las cajas llenan justo el tope', () => {
    for (const ammo of AMMO_CATALOG) expect(POCKETS[ammo.id]! % ammo.packSize).toBe(0);
  });
});
