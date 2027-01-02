import type { Vec2 } from '../../core/geom';
import type { Empire } from '../../empire/empire';
import { baysIn, typeOf, type EstateSite } from '../../estate/catalog';
import type { Estate } from '../../estate/estate';
import { holdings, type Holding } from '../../estate/registry';
import { listingOf } from '../../flats/listings';
import { h } from '../dom';
import { estateImage } from '../estateArt';
import type { Page, Phone } from '../phone';
import { btn, euros, far, label, metres, para, row } from '../phoneKit';
import { premisesImage } from '../premisesArt';
import { planArt } from '../planArt';
import { flatPages, type FlatsHost } from './flats';

export interface EstateHost {
  estate: Estate;
  empire: Empire;
  /** Puerta de cada propiedad, o nada si no está en este mapa. */
  door(id: string): Vec2 | null;
  /** Coches guardados en un garaje. */
  stored(lockup: string): readonly { name: string; image: string; health: number }[];
  settle(id: string): boolean;
  flats: FlatsHost;
  me(): Vec2;
  street(at: Vec2): string;
  guide(at: Vec2, name: string): void;
}

const TONE = '#3d5f86';

/** Aplicación «Propiedades»: todo lo que es suyo y lo que hay en venta, sea garaje, casa o negocio. Se compra en la puerta, salvo los pisos, que también se compran aquí. */
export function estatePage(phone: Phone, host: EstateHost): Page {
  const { estate, empire } = host;
  const { flats } = host.flats.desk;
  const pages = flatPages(phone, host.flats);
  const all = (): Holding[] => holdings(estate, empire, flats).filter((o) => host.door(o.id));
  const away = (o: Holding): number => far(host.door(o.id)!, host.me());
  const image = (o: Holding): string => (o.class === 'premises' ? premisesImage(empire.sites.find((s) => s.id === o.id)!.kind) : estateImage(siteOf(o.id)));
  const siteOf = (id: string): EstateSite => estate.sites.find((s) => s.id === id)!;
  const thumb = (o: Holding): HTMLElement => (o.class === 'flat' ? h('div.ph-thumb.plan', {}, planArt(listingOf(o.id)!, flats.decorOf(listingOf(o.id)!))) : h('img.ph-thumb', { src: image(o), alt: '' }));
  const live = (o: Holding): boolean => host.flats.domicile() === o.id;
  const sub = (o: Holding): string => `${o.type} · ${live(o) ? 'tu domicilio' : o.class === 'lockup' && o.owner ? `${host.stored(o.id).length} de ${baysIn(siteOf(o.id))} plazas` : metres(away(o))}`;

  const sheet = (id: string): Page => {
    const now = (): Holding => holdings(estate, empire).find((o) => o.id === id)!;
    return {
      title: now().name, tone: TONE, live: 1,
      body: () => {
        const o = now();
        const garage = o.class !== 'premises' && baysIn(siteOf(id)) > 0 && o.owner;
        const cars = garage ? host.stored(id) : [];
        return [
          h('img.ph-shot', { src: image(o), alt: '' }), h('div.ph-name', {}, h('b', {}, o.type), h('em', {}, o.owner ? 'Tuyo' : euros(o.price))),
          para(`${host.street(host.door(id)!)}, a ${metres(away(o))}.`), ...(o.class === 'premises' ? [] : [para(typeOf(siteOf(id)).text)]),
          ...(garage ? [label('Guardados'), ...(cars.length > 0 ? cars.map((c) => h('div.ph-line', {}, h('span', {}, h('b', {}, c.name)), h('em', {}, `${Math.round(c.health)} %`))) : [para('Ninguno todavía.')])] : []),
          ...(o.class === 'premises' && o.owner ? [para('Lo que pasa dentro se ve en la aplicación Negocios.')] : []),
          ...(live(o) ? [para('Aquí vives.')] : []), ...(o.owner ? [] : [para('Se compra allí mismo, en la puerta.')]),
        ];
      },
      foot: () => {
        const o = now();
        return [
          btn('ph-main.soft', () => { host.guide(host.door(id)!, o.name); phone.toast('Marcado en el mapa.'); }, 'Cómo llegar'),
          ...(o.class === 'home' && o.owner && !live(o) ? [btn('ph-main', () => { if (host.settle(id)) phone.toast('Domicilio cambiado.'); }, 'Vivir aquí')] : []),
        ];
      },
    };
  };
  const line = (o: Holding): HTMLElement => row({ lead: thumb(o), title: o.name, sub: sub(o), ...(o.owner ? {} : { end: euros(o.price) }) }, () => phone.go(o.class === 'flat' ? pages.sheet(o.id) : sheet(o.id)));
  return {
    title: 'Propiedades', tone: TONE, live: 1,
    body: () => {
      const list = all();
      const mine = list.filter((o) => o.owner);
      // Los negocios en venta tienen su propia aplicación, con lo que hace falta para cada uno.
      const sale = (kind: Holding['class']): Holding[] => list.filter((o) => !o.owner && o.class === kind).sort((a, b) => a.price - b.price);
      return [
        ...(mine.length > 0 ? [label('Tuyas'), ...mine.map(line)] : [para('Aún no tienes nada a tu nombre. Con una cochera se empieza.')]),
        ...(mine.some((o) => o.class === 'flat') || flats.stored > 0 ? [row({ title: 'Almacén de muebles', sub: 'Lo que has retirado al decorar', end: `${flats.stored}` }, () => phone.go(pages.store()))] : []),
        ...(['home', 'flat', 'lockup'] as const).flatMap((kind) => (sale(kind).length > 0 ? [label(kind === 'home' ? 'Casas en venta' : kind === 'flat' ? 'Pisos en venta' : 'Garajes en venta'), ...sale(kind).map(line)] : [])),
      ];
    },
  };
}
