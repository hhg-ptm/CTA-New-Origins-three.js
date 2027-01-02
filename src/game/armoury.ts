import type { Inventory, InventorySlot, ItemDef } from './inventory';
import { gunsIn, roundsIn } from './trunk';

/** Lo que cabe en el armero de una casa. La mercancía de los negocios no se guarda en él. */
const SIZE = { guns: 10, rounds: { ammo_9mm: 600, ammo_shells: 200 } as Readonly<Record<string, number>> };

/** Los armeros del jugador, uno por casa. Nadie más los abre: ni al detenerlo ni al registrarle el coche se pierde nada. */
export class Armoury {
  private readonly sites = new Map<string, InventorySlot[]>();
  /** Cambia cada vez que entra o sale algo. */
  turns = 0;

  in(site: string): readonly InventorySlot[] {
    return this.sites.get(site) ?? [];
  }

  /** Cuántas unidades más de eso caben. */
  room(site: string, item: ItemDef): number {
    if (item.category === 'goods') return 0;
    const slots = this.in(site);
    return Math.max(0, item.category === 'weapon' ? SIZE.guns - gunsIn(slots) : (SIZE.rounds[item.id] ?? Infinity) - roundsIn(slots, item.id));
  }

  /** Deja algo de lo que se lleva encima, lo que quepa y como mucho `most`; devuelve cuánto. */
  put(site: string, from: Inventory, id: string, most = Infinity): number {
    const slot = from.slot(id);
    const qty = slot ? Math.min(slot.qty, most, this.room(site, slot.item)) : 0;
    if (!slot || qty <= 0 || !from.remove(id, qty)) return 0;
    this.stow(site, { ...slot, qty });
    return qty;
  }

  private stow(site: string, slot: InventorySlot): void {
    const slots = this.sites.get(site) ?? [];
    this.sites.set(site, slots);
    const same = slot.item.stackable ? slots.find((s) => s.item.id === slot.item.id) : undefined;
    if (same) same.qty += slot.qty;
    else slots.push(slot);
    this.turns += 1;
  }

  /** Coge lo que quepa encima; devuelve cuánto. */
  take(site: string, to: Inventory, slot: InventorySlot, most = Infinity): number {
    const slots = this.sites.get(site);
    const qty = Math.min(slot.qty, most, to.room(slot.item));
    if (!slots?.includes(slot) || qty <= 0 || !to.add(slot.item, qty, slot.meta)) return 0;
    slot.qty -= qty;
    if (slot.qty === 0) slots.splice(slots.indexOf(slot), 1);
    this.turns += 1;
    return qty;
  }

  gauge(site: string): string {
    const slots = this.in(site);
    return [`Armas ${gunsIn(slots)}/${SIZE.guns}`, `${slots.reduce((n, s) => n + (s.item.category === 'ammo' ? s.qty : 0), 0)} balas`].join(' · ');
  }

  all(): { site: string; slots: readonly InventorySlot[] }[] {
    return [...this.sites].filter(([, slots]) => slots.length > 0).map(([site, slots]) => ({ site, slots }));
  }

  load(site: string, slots: readonly InventorySlot[]): void {
    for (const slot of slots) this.stow(site, { ...slot });
  }
}
