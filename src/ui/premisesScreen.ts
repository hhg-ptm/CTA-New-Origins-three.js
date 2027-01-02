import type { Business, Work } from '../empire/business';
import { GOODS, placeName, PREMISES, priceOf, type Site } from '../empire/catalog';
import type { Empire, Refusal } from '../empire/empire';
import { deskImage, goodImage, premisesImage } from './premisesArt';
import type { Offer, ShopSign, ShopSpec, ShopTab, Stat } from './shop';
import { storeOffers, takeOffers, type TrunkDesk } from './trunkScreen';

const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
export const minutes = (seconds: number): string => (seconds < 60 ? `${Math.max(1, Math.round(seconds))} s` : `${Math.ceil(seconds / 60)} min`);

/** Lo que dice el ordenador de cómo va el trabajo. */
export function workText(b: Business): string {
  const { recipe, feed } = b.type;
  const said: Record<Work, string> = {
    idle: 'Solo almacén', working: recipe ? `En marcha · lote en ${minutes(recipe.seconds - Math.max(0, b.batch))}` : '', paused: 'Parado por ti', full: 'Parado: no cabe más',
    feed: `Parado: falta ${feed?.name.toLowerCase() ?? 'material'}`, input: `Parado: falta ${GOODS.find((g) => g.id === recipe?.from)?.name.toLowerCase() ?? 'mercancía'}`, debt: `Parado: debes ${euros(b.debt)}`, sealed: `Precintado por la policía: ${minutes(b.sealed)}`, broken: `Puerta rota: ${minutes(b.broken)} para que la arreglen`,
  };
  return said[b.work];
}

export const stockText = (b: Business): string => GOODS.filter((g) => b.stock[g.id] > 0).map((g) => `${b.stock[g.id]} de ${g.name.toLowerCase()}`).join(', ') || 'Vacío';

const gauge = (label: string, have: number, most: number): Stat => ({ label, value: most > 0 ? have / most : 0, text: `${have} / ${most}` });
export const statsOf = (b: Business): Stat[] => [
  ...(b.type.recipe ? [{ label: 'Lote', value: b.progress, text: `${Math.round(b.progress * 100)} %` }, gauge('Material', b.feed, b.feedRoom)] : []),
  gauge('Almacén', b.stored, b.room),
];

/** El cartel de «se vende». */
export function saleScreen(site: Site, refusal: Refusal | null, hooks: { money(): number; buy(): string; close(): void }): ShopSpec {
  const type = PREMISES[site.kind];
  const why = !refusal ? undefined : refusal.why === 'owned' ? 'Ya es tuyo' : refusal.why === 'money' ? `Te faltan ${euros(refusal.missing)}` : `Antes necesitas: ${PREMISES[refusal.kind].name.toLowerCase()}`;
  return {
    name: placeName(site), line: 'Local en venta.', money: hooks.money, onClose: hooks.close,
    tabs: [{
      title: 'En venta', empty: '',
      offers: () => [{
        id: site.id, name: type.name, image: premisesImage(site.kind), price: priceOf(site), verb: 'Comprar el local', text: `${type.text} Gasto fijo: ${euros(type.upkeep)} por jornada.`,
        stats: [{ label: 'Almacén', value: type.room / 600, text: `${type.room} uds.` }, ...(type.recipe ? [{ label: 'Produce', value: (type.recipe.batch * 720) / type.recipe.seconds / 20, text: `${(type.recipe.batch * 720) / type.recipe.seconds} por jornada` }] : [])],
        ...(why ? { blocked: why } : {}), run: hooks.buy,
      }],
    }],
  };
}

export interface DeskHooks {
  money(): number;
  supply(qty: number): string;
  deposit(euros: number): string;
  withdraw(): string;
  close(): void;
}

const SCREEN: ShopSign = { board: 0x16262e, trim: 0x8fe0c0, ink: '#d8f4ea', font: 'narrow' };

/** El ordenador del local: trabajo, material y caja, y detrás las pestañas que se le pasen. */
export function deskScreen(b: Business, hooks: DeskHooks, empire: Pick<Empire, 'feedCost'>, more: readonly ShopTab[] = []): ShopSpec {
  const { recipe, feed } = b.type;
  const lot = (qty: number): Offer => {
    const price = empire.feedCost(b, qty);
    const blocked = b.ordered > 0 && b.feedSpace <= 0 ? 'Ya viene de camino' : b.feedSpace < qty ? 'No cabe más material' : hooks.money() < price ? 'No te llega' : undefined;
    return { id: `material-${qty}`, name: `${feed?.name} × ${qty}`, image: deskImage('feed'), price, verb: 'Pedir', text: `Llega en un minuto al palé de la entrada. ${b.feed} en el local${b.ordered > 0 ? ` y ${b.ordered} de camino` : ''}; caben ${b.feedRoom}.`, ...(blocked ? { blocked } : {}), run: () => hooks.supply(qty) };
  };
  const work: ShopTab = {
    title: 'Trabajo', empty: '', brief: () => workText(b),
    offers: () => [{
      id: 'trabajo', name: b.type.name, image: deskImage('work'), price: 0, tag: b.paused ? 'Parado' : '', verb: b.paused ? 'Reanudar' : 'Parar el trabajo', stats: statsOf(b),
      text: `${workText(b)}. Almacén: ${stockText(b).toLowerCase()}. Fabricado hasta hoy: ${b.made}.`,
      run() {
        b.paused = !b.paused;
        return b.paused ? 'Máquinas paradas. El lote se queda como está.' : 'En marcha.';
      },
    }],
  };
  const lots = recipe && feed ? [recipe.batch, recipe.batch * 4] : [];
  const till: ShopTab = {
    title: 'Caja', empty: '', brief: () => (b.debt > 0 ? `Debes ${euros(b.debt)}` : euros(b.cash)),
    offers: () => [
      ...(b.debt > 0 ? [{ id: 'deuda', name: 'Pagar lo que se debe', image: deskImage('cash'), price: b.debt, verb: 'Pagar', text: 'Luz, agua y alquiler del suelo. Con recibos pendientes no se trabaja.', ...(hooks.money() < b.debt ? { blocked: 'No te llega' } : {}), run: () => hooks.deposit(b.debt) }] : []),
      ...[100, 500, 2000].map((n): Offer => ({
        id: `meter-${n}`, name: `Meter ${euros(n)}`, image: deskImage('cash'), price: 0, tag: '', verb: 'Dejar en la caja', text: `De aquí salen los ${euros(b.upkeep)} de cada jornada. Hay para ${Math.floor(b.cash / b.upkeep)}.`, ...(hooks.money() < n ? { blocked: 'No te llega' } : {}), run: () => hooks.deposit(n),
      })),
      ...(b.cash > 0 ? [{ id: 'sacar', name: 'Recoger la caja', image: deskImage('cash'), price: 0, tag: euros(b.cash), verb: 'Llevártelo todo', text: 'Si la dejas a cero, la próxima jornada se quedará a deber.', run: hooks.withdraw }] : []),
    ],
  };
  return {
    name: placeName(b.site), line: b.type.name, sign: SCREEN, money: hooks.money, onClose: hooks.close,
    tabs: [...(recipe ? [work] : []), ...(lots.length > 0 ? [{ title: 'Material', empty: '', brief: () => `${b.feed} / ${b.feedRoom}`, offers: () => lots.map(lot) }] : []), till, ...more],
  };
}

/** La estantería: lo que hay y lo que se trae. */
export function shelfScreen(b: Business, desk: TrunkDesk, hooks: { money(): number; close(): void }): ShopSpec {
  return {
    name: 'Estantería', line: placeName(b.site), money: hooks.money, onClose: hooks.close,
    tabs: [
      { title: 'Coger', empty: 'No hay nada guardado.', brief: () => `${b.stored} / ${b.room}`, offers: () => takeOffers(desk) },
      { title: 'Dejar', empty: 'No llevas mercancía encima.', brief: () => '', offers: () => storeOffers(desk) },
    ],
  };
}

export const goodPicture = (id: string): string => {
  const good = GOODS.find((g) => g.id === id);
  return good ? goodImage(good.id, good.tint) : '';
};
