import type { Vec2 } from '../../core/geom';
import { placeName as named, PREMISES, priceOf, type Site } from '../../empire/catalog';
import type { Empire } from '../../empire/empire';
import { h } from '../dom';
import type { Page, Phone } from '../phone';
import { btn, euros, far, label, metres, para, row } from '../phoneKit';
import { tillsOf, type Wealth } from '../studyScreen';
import { matterRows, moneyPage } from './money';
import { premisesImage } from '../premisesArt';
import { suspicionStat } from '../upgradesScreen';
import { statsOf, stockText, workText } from '../premisesScreen';

export interface PremisesHost {
  empire: Empire;
  /** Puerta de cada local, o nada si no está en este mapa. */
  door(site: string): Vec2 | null;
  me(): Vec2;
  street(at: Vec2): string;
  guide(at: Vec2, name: string): void;
  wealth(): Wealth;
}

const TONE = '#7a5a2c';
const thumb = (site: Site): HTMLElement => h('img.ph-thumb', { src: premisesImage(site.kind), alt: '' });

/** Aplicación «Negocios»: mira y guía. Comprar, pedir material y tocar la caja se hace en el local. */
export function premisesPage(phone: Phone, host: PremisesHost): Page {
  const { empire } = host;
  const away = (site: Site): number => { const at = host.door(site.id); return at ? far(at, host.me()) : Infinity; };
  const go = (site: Site): HTMLElement => btn('ph-main.soft', () => {
    const at = host.door(site.id);
    if (!at) return;
    host.guide(at, named(site));
    phone.toast('Marcado en el mapa.');
  }, 'Cómo llegar');

  const own = (site: Site): Page => ({
    title: named(site), tone: TONE, live: 1,
    body: () => {
      const b = empire.of(site.id);
      if (!b) return [para('Ya no es tuyo.')];
      return [
        h('img.ph-shot', { src: premisesImage(site.kind), alt: '' }), h('div.ph-name', {}, h('b', {}, b.type.name), h('em', {}, metres(away(site)))), para(`${workText(b)}.`),
        ...[...statsOf(b), suspicionStat(b)].map((s) => h('div.ph-stat', {}, h('span', {}, s.label), h('i', {}, h('u', { style: `width:${Math.round(Math.min(1, Math.max(0.03, s.value)) * 100)}%` })), h('em', {}, s.text))),
        ...([['Dentro hay', stockText(b)], ['En la caja', euros(b.cash)], ['Gasto por jornada', euros(b.upkeep)], ...(b.debt > 0 ? [['Se debe', euros(b.debt)]] : []), ...(b.ordered > 0 ? [['Material de camino', String(b.ordered)]] : []), ['Gastado en total', euros(b.spent)]] as [string, string][])
          .map(([name, value]) => h('div.ph-line', {}, h('span', {}, h('b', {}, name)), h('em', {}, value))),
      ];
    },
    foot: () => [go(site)],
  });
  const sale = (site: Site): Page => ({
    title: named(site), tone: TONE, live: 2,
    body: () => {
      const type = PREMISES[site.kind];
      return [
        h('img.ph-shot', { src: premisesImage(site.kind), alt: '' }), h('div.ph-name', {}, h('b', {}, type.name), h('em', {}, euros(priceOf(site)))), para(type.text),
        para(`${type.room} unidades de almacén. ${euros(type.upkeep)} de gasto por jornada.`), ...(type.after && !empire.has(type.after) ? [para(`Antes hace falta tener: ${PREMISES[type.after].name.toLowerCase()}.`)] : []), para('Se compra allí mismo, en la puerta.'),
      ];
    },
    foot: () => [go(site)],
  });
  return {
    title: 'Negocios', tone: TONE, live: 1,
    body: () => {
      const mine = empire.businesses;
      const free = empire.sites.filter((s) => !empire.of(s.id) && host.door(s.id)).sort((a, b) => priceOf(a) - priceOf(b));
      return [
        ...(mine.length > 0 ? [row({ title: 'Finanzas', sub: 'Ventas, gastos y lo que tienes', end: euros(tillsOf(empire)) }, () => phone.go(moneyPage(empire, host.wealth)))] : []),
        ...matterRows(phone, empire, (id) => own(empire.of(id)!.site)),
        ...(mine.length > 0 ? [label('Tuyos'), ...mine.map((b) => row({ lead: thumb(b.site), title: named(b.site), sub: b.watched && b.sealed === 0 ? `${workText(b)} · vigilado` : workText(b), end: `${b.stored}/${b.room}` }, () => phone.go(own(b.site))))] : [para('Aún no tienes ningún local. Se empieza por un trastero.')]),
        ...(free.length > 0 ? [label('En venta')] : []),
        ...free.map((s) => row({ lead: thumb(s), title: named(s), sub: `${PREMISES[s.kind].name} · ${metres(away(s))}`, end: euros(priceOf(s)) }, () => phone.go(sale(s)))),
      ];
    },
  };
}
