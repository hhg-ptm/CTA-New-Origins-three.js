import type { Inventory, ItemDef } from './inventory';

export class Wallet {
  balance: number;
  /** En qué se está gastando o de dónde viene, para el extracto del móvil. */
  concept = '';
  onMove: ((amount: number) => void) | null = null;

  constructor(initial = 0) {
    this.balance = Math.max(0, Math.round(initial));
  }

  canAfford(amount: number): boolean {
    return amount >= 0 && this.balance >= amount;
  }

  spend(amount: number): boolean {
    if (!this.canAfford(amount)) return false;
    this.balance -= Math.round(amount);
    this.onMove?.(-Math.round(amount));
    return true;
  }

  earn(amount: number): void {
    if (amount <= 0) return;
    this.balance += Math.round(amount);
    this.onMove?.(Math.round(amount));
  }
}

export class Market {
  private readonly scarcity = new Map<string, number>();

  setScarcity(itemId: string, factor: number): void {
    this.scarcity.set(itemId, Math.max(0.25, Math.min(4, factor)));
  }

  buyPrice(item: ItemDef): number {
    const factor = this.scarcity.get(item.id) ?? 1;
    return Math.max(1, Math.round(item.baseValue * factor));
  }

  sellPrice(item: ItemDef): number {
    return Math.max(1, Math.round(this.buyPrice(item) * 0.65));
  }

  buy(wallet: Wallet, inv: Inventory, item: ItemDef, qty = 1): boolean {
    const cost = this.buyPrice(item) * qty;
    if (!wallet.canAfford(cost) || !inv.canAdd(item, qty)) return false;
    if (!inv.add(item, qty)) return false;
    wallet.spend(cost);
    return true;
  }

  sell(wallet: Wallet, inv: Inventory, item: ItemDef, qty = 1): boolean {
    if (!inv.remove(item.id, qty)) return false;
    wallet.earn(this.sellPrice(item) * qty);
    return true;
  }
}
