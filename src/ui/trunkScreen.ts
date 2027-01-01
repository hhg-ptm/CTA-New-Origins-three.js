import type { InventorySlot, ItemDef } from '../game/inventory';
import type { Offer, ShopSpec } from './shop';

/** Un maletero, o la caja de una furgoneta, visto desde la pantalla de pasar cosas. */
export interface TrunkDesk {
  /** Lo que hay guardado y lo que se lleva encima. */
  stored(): readonly InventorySlot[];
  carried(): readonly InventorySlot[];
  /** Cuántas unidades más caben dentro y encima. */
  space(item: ItemDef): number;
  pocket(item: ItemDef): number;
  has(id: string): boolean;
  image(id: string): string;
  /** Mueve hasta `most` unidades y cuenta cómo ha ido. */
  store(id: string, most: number): string;
  take(slot: InventorySlot, most: number, focus: string): string;
  /** Lo que se lee de lo guardado y de lo que se va a guardar. */
  lies(item: ItemDef): string;
  note(): string;
}

const nameOf = ({ item }: InventorySlot): string => item.name.replace(' (sin registrar)', '');
const amount = (qty: number): string => (qty > 1 ? `× ${qty}` : '');
/** La munición se puede partir por la mitad. */
const halved = (slot: InventorySlot, verb: string, move: (most: number) => string): Pick<Offer, 'also'> =>
  (slot.item.stackable && slot.qty > 1 ? { also: { verb, run: () => move(Math.ceil(slot.qty / 2)) } } : {});

/** Lo guardado, para sacarlo. */
export function takeOffers(desk: TrunkDesk): Offer[] {
  return desk.stored().map((slot, i): Offer => {
    const id = `dentro-${slot.item.id}-${i}`;
    const blocked = slot.item.stackable ? (desk.pocket(slot.item) > 0 ? undefined : 'No te cabe más') : desk.has(slot.item.id) ? 'Ya llevas una' : undefined;
    return {
      id, name: nameOf(slot), image: desk.image(slot.item.id), price: 0, tag: amount(slot.qty), verb: 'Coger', text: desk.lies(slot.item),
      ...(blocked ? { blocked } : halved(slot, 'Coger la mitad', (most) => desk.take(slot, most, id))),
      run: () => desk.take(slot, Infinity, id),
    };
  });
}

/** Lo que se lleva encima, para dejarlo. */
export function storeOffers(desk: TrunkDesk): Offer[] {
  return desk.carried().map((slot): Offer => {
    const full = desk.space(slot.item) <= 0;
    return {
      id: `guarda-${slot.item.id}`, name: nameOf(slot), image: desk.image(slot.item.id), price: 0, tag: amount(slot.qty), verb: 'Guardar', text: desk.note(),
      ...(full ? { blocked: slot.item.category === 'goods' ? 'No cabe más mercancía' : slot.item.stackable ? 'No cabe más munición de esta' : 'No caben más armas' } : halved(slot, 'Guardar la mitad', (most) => desk.store(slot.item.id, most))),
      run: () => desk.store(slot.item.id, Infinity),
    };
  });
}

/** El maletero de un turismo: dos secciones, lo de dentro y lo de encima, con lo que queda libre a la vista. */
export function trunkScreen(name: string, desk: TrunkDesk, gauge: () => string, money: () => number, onClose: () => void): ShopSpec {
  return {
    name, line: 'El maletero.', money, onClose,
    tabs: [
      { title: 'Dentro', empty: 'Está vacío. Cambia de sección para guardar algo.', brief: gauge, offers: () => takeOffers(desk) },
      { title: 'Guardar', empty: 'No llevas nada que guardar.', brief: () => '', offers: () => storeOffers(desk) },
    ],
  };
}
