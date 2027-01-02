import { CAR_MODELS, isBike, type CarKind } from './carModels';
import type { InventorySlot, ItemDef } from './inventory';

/** Lo que cabe en un maletero: armas de cualquier tamaño, munición de cada clase y unidades de mercancía. */
export interface Trunk {
  guns: number;
  rounds: Readonly<Record<string, number>>;
  goods: number;
}

const trunk = (guns: number, nine: number, shells: number, goods: number): Trunk => ({ guns, rounds: { ammo_9mm: nine, ammo_shells: shells }, goods });
const SMALL = trunk(2, 144, 48, 40);
const MEDIUM = trunk(4, 288, 96, 80);
const LARGE = trunk(6, 432, 144, 120);
/** La caja de una furgoneta. */
const HOLD = trunk(12, 864, 288, 300);

const MEDIUMS: ReadonlySet<CarKind> = new Set<CarKind>(['sedan', 'taxi', 'hatch', 'plasencia', 'nami', 'classic', 'limousine', 'muscle', 'albor-gran', 'zeta']);
const LARGES: ReadonlySet<CarKind> = new Set<CarKind>(['estate', 'offroad', 'suv', 'patrol', 'nacional', 'yama', 'encina', 'grandtour', 'umbra', 'pimienta', 'bastion', 'pickup', 'halcon']);

/** Motos y autobús no tienen; los demás, según su tamaño: deportivos y urbanos, los que menos. */
export function trunkOf(kind: CarKind): Trunk | null {
  if (isBike(kind) || kind === 'bus') return null;
  if (CAR_MODELS[kind].hold) return HOLD;
  return LARGES.has(kind) ? LARGE : MEDIUMS.has(kind) ? MEDIUM : SMALL;
}

export const gunsIn = (slots: readonly InventorySlot[]): number => slots.reduce((sum, s) => sum + (s.item.category === 'weapon' ? s.qty : 0), 0);
export const roundsIn = (slots: readonly InventorySlot[], id: string): number => slots.reduce((sum, s) => sum + (s.item.id === id ? s.qty : 0), 0);

export const goodsIn = (slots: readonly InventorySlot[]): number => slots.reduce((sum, s) => sum + (s.item.category === 'goods' ? s.qty : 0), 0);

/** Cuántas unidades más de eso caben con lo que ya hay. */
export function spaceFor(kind: CarKind, slots: readonly InventorySlot[], item: ItemDef): number {
  const size = trunkOf(kind);
  if (!size) return 0;
  const left = item.category === 'weapon' ? size.guns - gunsIn(slots) : item.category === 'goods' ? size.goods - goodsIn(slots) : (size.rounds[item.id] ?? Infinity) - roundsIn(slots, item.id);
  return Math.max(0, left);
}

const AMMO = [['ammo_9mm', '9 mm'], ['ammo_shells', 'cartuchos']] as const;

/** Las armas que hay de las que caben. */
export const gunGauge = (kind: CarKind, slots: readonly InventorySlot[]): string => `armas ${gunsIn(slots)}/${trunkOf(kind)?.guns ?? 0}`;

/** Lo ocupado de lo que cabe, en una línea. */
export function gauge(kind: CarKind, slots: readonly InventorySlot[]): string {
  const size = trunkOf(kind);
  if (!size) return '';
  return [`Armas ${gunsIn(slots)}/${size.guns}`, ...AMMO.map(([id, name]) => `${name} ${roundsIn(slots, id)}/${size.rounds[id]}`), ...(goodsIn(slots) > 0 ? [`Mercancía ${goodsIn(slots)}/${size.goods}`] : [])].join(' · ');
}

/** «2 armas y 40 balas», para contar lo que se pierde o lo que queda; vacío si no hay nada. */
export function inventoryText(slots: readonly InventorySlot[], more: readonly string[] = []): string {
  const guns = gunsIn(slots);
  const rounds = slots.reduce((sum, s) => sum + (s.item.category === 'ammo' ? s.qty : 0), 0);
  const goods = goodsIn(slots);
  const parts = [...(guns > 0 ? [guns === 1 ? '1 arma' : `${guns} armas`] : []), ...(rounds > 0 ? [rounds === 1 ? '1 bala' : `${rounds} balas`] : []), ...(goods > 0 ? [`${goods} de mercancía`] : []), ...more];
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)!}` : parts[0] ?? '';
}

/** Coches ajenos con algo dentro que se conservan a la vez. */
export const KEPT_MAX = 6;
/** Desde que se avisa hasta que la grúa se lleva el que lleva más tiempo sin abrirse. */
export const TOW_S = 240;

/**
 * Vigila los coches que no son del jugador y guardan algo. Con más de la cuenta avisa del más antiguo y, pasado
 * un rato, lo entrega para vaciarlo; si el jugador lo vacía antes, o se queda con él, se olvida.
 */
export class Impound<Car> {
  private marked: Car | null = null;
  private left = 0;

  /** `held`, del que lleva más tiempo sin abrirse al último. `free` dice si ahora se puede llevar sin que se vea. */
  update(dt: number, held: readonly Car[], free: (car: Car) => boolean): { warn?: Car; tow?: Car } {
    if (this.marked !== null && (!held.includes(this.marked) || held.length <= KEPT_MAX)) this.marked = null;
    if (held.length <= KEPT_MAX) return {};
    if (this.marked === null) {
      this.marked = held[0]!;
      this.left = TOW_S;
      return { warn: this.marked };
    }
    this.left -= dt;
    if (this.left > 0 || !free(this.marked)) return {};
    const tow = this.marked;
    this.marked = null;
    return { tow };
  }
}
