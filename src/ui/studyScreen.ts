import { mattersOf } from '../empire/attention';
import type { Business } from '../empire/business';
import { placeName, priceOf } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import { booksImage } from './booksArt';
import { deskImage, premisesImage } from './premisesArt';
import { minutes, statsOf, stockText, workText } from './premisesScreen';
import type { Offer, ShopSpec, Stat } from './shop';
import { suspicionStat } from './upgradesScreen';

const euros = (n: number): string => `${Math.round(n).toLocaleString('es-ES')}\u00a0€`;

/** Lo que vale cada parte de lo que tiene el jugador. */
export interface Wealth {
  pocket: number;
  /** Viviendas y garajes, a lo que costaron. */
  homes: number;
}

/** Cuánto cuesta una jornada de todo el negocio: gasto fijo y sueldos. */
export const shiftCost = (empire: Empire): number => empire.businesses.reduce((n, b) => n + b.upkeep, 0) + empire.trade.staff.reduce((n, e) => n + e.wage, 0);
export const tillsOf = (empire: Empire): number => empire.businesses.reduce((n, b) => n + b.cash - b.debt, 0);
/** Media de ventas menos gastos de las últimas jornadas, o nada si aún no ha pasado ninguna. */
export function pace(empire: Empire): number | null {
  const rows = empire.books.rows.slice(-6);
  return rows.length === 0 ? null : rows.reduce((n, r) => n + r.came - r.went, 0) / rows.length;
}

/** En qué está repartido lo que se tiene. */
export function wealthStats(empire: Empire, { pocket, homes }: Wealth): { total: number; stats: Stat[] } {
  const parts: [string, number][] = [['Encima', pocket], ['En las cajas', tillsOf(empire)], ['Locales', empire.businesses.reduce((n, b) => n + priceOf(b.site), 0)], ['Viviendas', homes]];
  const total = parts.reduce((n, [, v]) => n + v, 0);
  return { total, stats: parts.map(([label, v]) => ({ label, value: total > 0 ? Math.max(0, v) / total : 0, text: euros(v) })) };
}

export interface StudyHooks {
  wealth(): Wealth;
  /** Marca un local en el mapa; no lo hace si no está en él. */
  guide(site: string): boolean;
  /** Cierra la pantalla. */
  off(): void;
  paid(): void;
}

/** El ordenador de casa: las cuentas y cada local a distancia. El dinero de las cajas hay que ir a buscarlo. */
export function studyScreen(empire: Empire, hooks: StudyHooks): ShopSpec {
  const mark = (site: string): string => (hooks.guide(site) ? 'Marcado en el mapa.' : 'No aparece en el mapa.');
  const sum = (): Offer => {
    const { total, stats } = wealthStats(empire, hooks.wealth());
    const now = empire.books.now(empire.total);
    const each = pace(empire);
    return {
      id: 'cuentas', name: 'Todo lo que tienes', image: booksImage(empire.books.rows, now), price: 0, tag: euros(total), stats, verb: 'Apagar el ordenador',
      text: `Esta jornada: ${euros(now.came)} vendidos y ${euros(now.went)} gastados. Mantenerlo todo cuesta ${euros(shiftCost(empire))} por jornada.${each === null ? '' : ` Últimamente ${each >= 0 ? 'ganas' : 'pierdes'} ${euros(Math.abs(each))} en cada una.`}`,
      run() { hooks.off(); return ''; },
    };
  };
  const local = (b: Business): Offer => ({
    id: b.site.id, name: placeName(b.site), image: premisesImage(b.site.kind), price: 0, tag: b.paused ? 'Parado' : euros(b.cash), stats: [...statsOf(b), suspicionStat(b)],
    text: `${b.type.name}. ${workText(b)}. Dentro: ${stockText(b).toLowerCase()}. En la caja, ${euros(b.cash)}: se recoge allí.`,
    verb: b.type.recipe ? (b.paused ? 'Reanudar el trabajo' : 'Parar el trabajo') : 'Marcarlo en el mapa', ...(b.type.recipe ? { also: { verb: 'Marcar en el mapa', run: () => mark(b.site.id) } } : {}),
    run() {
      if (!b.type.recipe) return mark(b.site.id);
      b.paused = !b.paused;
      return b.paused ? 'Máquinas paradas. El lote se queda como está.' : 'En marcha.';
    },
  });
  const feed = (b: Business): Offer => {
    const { recipe, feed: stuff } = b.type;
    const least = recipe!.batch;
    const qty = Math.max(least, Math.min(least * 4, b.feedSpace, Math.floor(b.cash / Math.max(1, empire.feedCost(b, 1)) / least) * least));
    const price = empire.feedCost(b, qty);
    const blocked = b.sealed > 0 ? 'Está precintado' : b.ordered > 0 ? `Llega en ${minutes(b.due)}` : b.feedSpace < least ? 'No cabe más' : b.cash < price ? 'La caja no llega' : undefined;
    return {
      id: `material-${b.site.id}`, name: placeName(b.site), image: deskImage('feed'), price, verb: `Pedir ${qty}`, stats: statsOf(b).slice(1, 2), ...(blocked ? { blocked } : {}),
      text: `${qty} de ${stuff!.name.toLowerCase()}. Lo paga la caja del local, donde hay ${euros(b.cash)}; tu bolsillo no se toca. Llega en un minuto.`,
      run() {
        if (empire.supplyFromTill(b, qty) === 0) return 'No ha podido ser.';
        hooks.paid();
        return 'Pedido. Lo dejan en la entrada del local.';
      },
    };
  };
  const matters = (): Offer[] => mattersOf(empire).map((m): Offer => {
    const b = m.site === null ? undefined : empire.of(m.site);
    return {
      id: m.id, name: b ? placeName(b.site) : 'Las bandas', image: b ? premisesImage(b.site.kind) : deskImage('work'), price: 0, tag: m.urgent ? 'Urgente' : '', text: `${m.text}.`,
      ...(b ? { verb: 'Marcar en el mapa', run: () => mark(b.site.id) } : { verb: 'Entendido', run: () => 'Se arregla desde «Zonas», en el móvil.' }),
    };
  });
  const none = 'Aún no tienes ningún local. Se empieza por un trastero: míralos en «Negocios», en el móvil.';
  return {
    name: 'Ordenador de casa', line: 'Tus negocios, sin salir del cuarto.', sign: { board: 0x16262e, trim: 0x8fe0c0, ink: '#d8f4ea', font: 'narrow' }, money: () => hooks.wealth().pocket,
    tabs: [
      { title: 'Cuentas', empty: '', brief: () => { const each = pace(empire); return each === null ? '' : `${each >= 0 ? '+' : '−'}${euros(Math.abs(each))}`; }, offers: () => [sum()] },
      { title: 'Avisos', empty: 'Todo marcha. Nada que mirar.', brief: () => String(mattersOf(empire).length || ''), offers: matters },
      { title: 'Locales', empty: none, brief: () => String(empire.businesses.length || ''), offers: () => empire.businesses.map(local) },
      { title: 'Material', empty: empire.businesses.length > 0 ? 'Ninguno de tus locales gasta material.' : none, brief: () => '', offers: () => empire.businesses.filter((b) => b.type.recipe && b.type.feed).map(feed) },
    ],
  };
}
