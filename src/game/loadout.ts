import type { Inventory, InventorySlot, ItemDef } from './inventory';
import { goodsIn } from './trunk';
import { weaponById, type Arsenal, type OwnedWeapon, type WeaponDef } from './weapons';

/** Tamaño de un arma: las cortas van en la cadera y las largas, colgadas. */
export type Reach = 'short' | 'long';

export const reachOf = (weapon: Pick<WeaponDef, 'twoHanded'>): Reach => (weapon.twoHanded ? 'long' : 'short');

/** Cuántas de cada tamaño se llevan encima. */
export const CARRY: Record<Reach, number> = { short: 2, long: 2 };
/** Munición que cabe en los bolsillos, sin contar la que va dentro de las armas. */
export const POCKETS: Readonly<Record<string, number>> = { ammo_9mm: 144, ammo_shells: 48 };

/** Unidades de mercancía que caben encima, sumando todas: lo que entra en una mochila. */
export const BAG = 20;

/** Qué arma va en cada hueco: `null`, libre. */
export type Places = Record<Reach, (string | null)[]>;

/**
 * Huecos del jugador. Cada arma se queda en el suyo mientras la lleve: soltar la primera no cambia la segunda de hombro.
 */
export class Slots {
  readonly at: Places = { short: Array.from({ length: CARRY.short }, () => null), long: Array.from({ length: CARRY.long }, () => null) };

  /** Pone al día los huecos; devuelve si ha cambiado algo. */
  sync(inv: Inventory): boolean {
    let changed = false;
    for (const reach of ['short', 'long'] as const) {
      const row = this.at[reach];
      for (let i = 0; i < row.length; i += 1) {
        if (row[i] === null || inv.count(row[i]!) > 0) continue;
        row[i] = null;
        changed = true;
      }
      for (const { id } of carried(inv, reach)) {
        const free = row.includes(id) ? -1 : row.indexOf(null);
        if (free < 0) continue;
        row[free] = id;
        changed = true;
      }
    }
    return changed;
  }
}

const carried = (inv: Inventory, reach: Reach): WeaponDef[] =>
  inv.items().flatMap(({ item }) => {
    const weapon = weaponById(item.id);
    return weapon && reachOf(weapon) === reach ? [weapon] : [];
  });

/** Cuántas unidades más de eso caben encima. Es el tope que se le pone al inventario del jugador. */
export function roomFor(inv: Inventory, item: ItemDef): number {
  if (item.category === 'ammo') return Math.max(0, (POCKETS[item.id] ?? Infinity) - inv.count(item.id));
  if (item.category === 'goods') return Math.max(0, BAG - goodsIn(inv.items()));
  const weapon = weaponById(item.id);
  if (!weapon) return Infinity;
  const reach = reachOf(weapon);
  return Math.max(0, CARRY[reach] - carried(inv, reach).length);
}

/** Las que habría que soltar para coger esa: vacío si cabe, o si ya se lleva una igual y no hay nada que cambiar. */
export function rivals(inv: Inventory, arsenal: Arsenal, weapon: WeaponDef): OwnedWeapon[] {
  if (inv.count(weapon.id) > 0 || inv.canAdd(weapon)) return [];
  return arsenal.owned(inv).filter((o) => reachOf(o.weapon) === reachOf(weapon));
}

/** Saca un arma con su licencia y las balas que tenga dentro, lista para dejarla en otro sitio. */
export function release(inv: Inventory, arsenal: Arsenal, weaponId: string): InventorySlot | null {
  arsenal.pack(inv, weaponId);
  const slot = inv.slot(weaponId);
  if (!slot || !inv.remove(weaponId)) return null;
  arsenal.prune(inv);
  return slot;
}

/** Y la vuelve a coger tal como se dejó; devuelve si cabía. */
export function regain(inv: Inventory, arsenal: Arsenal, slot: InventorySlot): boolean {
  if (!inv.add(slot.item, slot.qty, slot.meta)) return false;
  arsenal.unpack(inv, slot.item.id);
  return true;
}
