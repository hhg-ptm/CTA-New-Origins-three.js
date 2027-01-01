/** Se llevan armas, munición y mercancía de los negocios: el juego no tiene peso. */
export type ItemCategory = 'weapon' | 'ammo' | 'goods';

export interface ItemDef {
  id: string;
  name: string;
  baseValue: number;
  stackable: boolean;
  category: ItemCategory;
}

export interface InventorySlot {
  item: ItemDef;
  qty: number;
  /** Datos de la instancia (p. ej. serie y legalidad de un arma). */
  meta?: Readonly<Record<string, unknown>>;
}

export class Inventory {
  private readonly slots = new Map<string, InventorySlot>();
  /** Cambia cada vez que entra o sale algo. */
  revision = 0;

  /** `cap` dice cuántas unidades más caben de cada cosa; sin él, no hay tope. */
  constructor(private readonly cap: ((inv: Inventory, item: ItemDef) => number) | null = null) {}

  count(itemId: string): number {
    return this.slots.get(itemId)?.qty ?? 0;
  }

  slot(itemId: string): InventorySlot | undefined {
    const slot = this.slots.get(itemId);
    if (!slot) return undefined;
    return { item: slot.item, qty: slot.qty, ...(slot.meta ? { meta: { ...slot.meta } } : {}) };
  }

  items(): InventorySlot[] {
    return [...this.slots.values()].map((s) => ({
      item: s.item,
      qty: s.qty,
      ...(s.meta ? { meta: { ...s.meta } } : {}),
    }));
  }

  /** Cuántas unidades más caben. */
  room(item: ItemDef): number {
    if (!item.stackable && this.slots.has(item.id)) return 0;
    return Math.min(item.stackable ? Infinity : 1, this.cap?.(this, item) ?? Infinity);
  }

  /** Anota algo en un artículo que ya se lleva. */
  mark(itemId: string, note: Readonly<Record<string, unknown>>): void {
    const slot = this.slots.get(itemId);
    if (slot) slot.meta = { ...slot.meta, ...note };
  }

  canAdd(item: ItemDef, qty = 1): boolean {
    if (qty <= 0 || qty > this.room(item)) return false;
    return item.stackable || (qty === 1 && !this.slots.has(item.id));
  }

  add(item: ItemDef, qty = 1, meta?: Readonly<Record<string, unknown>>): boolean {
    if (!this.canAdd(item, qty)) return false;
    this.revision += 1;
    const existing = this.slots.get(item.id);
    if (existing) {
      existing.qty += qty;
    } else {
      this.slots.set(item.id, meta ? { item, qty, meta: { ...meta } } : { item, qty });
    }
    return true;
  }

  remove(itemId: string, qty = 1): boolean {
    if (qty <= 0) return false;
    const existing = this.slots.get(itemId);
    if (!existing || existing.qty < qty) return false;
    existing.qty -= qty;
    this.revision += 1;
    if (existing.qty === 0) this.slots.delete(itemId);
    return true;
  }
}
