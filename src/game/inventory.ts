export type ItemCategory = 'supply' | 'tool' | 'loot' | 'key' | 'weapon' | 'ammo';

export interface ItemDef {
  id: string;
  name: string;
  weightKg: number;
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
  readonly maxWeightKg: number;
  private readonly slots = new Map<string, InventorySlot>();

  constructor(maxWeightKg = 20) {
    this.maxWeightKg = maxWeightKg;
  }

  totalWeight(): number {
    let total = 0;
    for (const slot of this.slots.values()) {
      total += slot.item.weightKg * slot.qty;
    }
    return Math.round(total * 1000) / 1000;
  }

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

  canAdd(item: ItemDef, qty = 1): boolean {
    if (qty <= 0) return false;
    if (!item.stackable && (qty > 1 || this.slots.has(item.id))) return false;
    return this.totalWeight() + item.weightKg * qty <= this.maxWeightKg + 1e-6;
  }

  add(item: ItemDef, qty = 1, meta?: Readonly<Record<string, unknown>>): boolean {
    if (!this.canAdd(item, qty)) return false;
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
    if (existing.qty === 0) this.slots.delete(itemId);
    return true;
  }
}
