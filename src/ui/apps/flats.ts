import type { Vec2 } from '../../core/geom';
import { pieceOf, USED } from '../../flats/catalog';
import { Flats, STORE_MOST } from '../../flats/flats';
import { listingOf, TIERS, type Listing } from '../../flats/listings';
import { areaOf } from '../../flats/plan';
import type { HomeDesk } from '../../street/flat';
import type { Page, Phone } from '../phone';
import { h } from '../dom';
import { btn, euros, far, label, metres, para, row } from '../phoneKit';
import { planArt } from '../planArt';

export interface FlatsHost {
  desk: HomeDesk;
  me(): Vec2;
  wallet: { readonly balance: number };
  guide(at: Vec2, name: string): void;
  /** Dónde vive ahora, sea casa o piso, y mudarse a uno. */
  domicile(): string | null;
  settle(id: string): boolean;
  /** Cobra algo vendido. */
  earn(amount: number, concept: string): void;
  cars(): readonly { name: string }[];
  /** Pide que dejen un coche propio a la puerta; devuelve lo que contestan. */
  bring(index: number): string;
}

const TONE = '#2f5d50';
const line = (name: string, value: string): HTMLElement => h('div.ph-line', {}, h('span', {}, h('b', {}, name)), h('em', {}, value));
const size = (l: Listing): string => `${Math.round(areaOf(l.plan))} m²`;
const height = (l: Listing): string => (l.floor === 1 ? 'Primero' : `Planta ${l.floor}`);

/** Pisos dentro de «Propiedades»: la ficha con su plano, lo que se hace con los propios y el almacén de muebles. */
export function flatPages(phone: Phone, host: FlatsHost): { sheet(id: string): Page; store(): Page } {
  const { desk } = host;
  const { flats } = desk;
  const away = (l: Listing): string => metres(far(l.door, host.me()));
  const go = (l: Listing, cls = 'ph-main.soft'): HTMLElement => btn(cls, () => { host.guide(l.door, l.name); phone.toast('Marcado en el mapa.'); }, 'Cómo llegar');

  const facts = (l: Listing): HTMLElement[] => {
    const rooms = (kind: string): number => l.plan.rooms.filter((r) => r.kind === kind).length;
    const extras = [['despacho', 'despacho'], ['vestidor', 'vestidor'], ['gimnasio', 'gimnasio'], ['terraza', 'terraza']].filter(([kind]) => rooms(kind!) > 0).map(([, name]) => name!);
    return [
      line(TIERS[l.tier], `${size(l)} · ${height(l)}`), line('Dormitorios y baños', `${rooms('dormitorio') || 'Estudio'} · ${rooms('bano')}`), ...(extras.length > 0 ? [line('Además', extras.join(', '))] : []),
      line('Acceso', l.plan.entry.lift ? 'Ascensor hasta casa' : 'Por la escalera'), ...(l.garage ? [line('Garaje', 'Te dejan el coche gratis')] : []),
    ];
  };

  const confirm = (title: string, text: string, yes: string, act: () => string | null): Page => ({
    title, tone: TONE, body: () => [para(text)],
    foot: () => [btn('ph-main', () => {
      const said = act();
      phone.back();
      if (said) phone.toast(said);
    }, yes), btn('ph-main.soft', () => phone.back(), 'Mejor no')],
  });

  const home = (l: Listing): Page => ({
    title: l.name, tone: TONE, live: 1,
    body: () => {
      const own = flats.has(l.id);
      const decor = flats.decorOf(l);
      return [
        planArt(l, decor), h('div.ph-name', {}, h('b', {}, l.street), h('em', {}, own ? 'Tuyo' : euros(l.price))), para(l.text), ...facts(l),
        ...(own ? [
          line('Muebles', String(decor.items.length)),
          ...(l.garage ? [label('Garaje'), ...(host.cars().length > 0 ? host.cars().map((c, i) => row({ title: c.name, sub: 'Que me lo dejen en la puerta', end: desk.parks ? 'Gratis' : 'Ve a casa' }, () => phone.toast(desk.parks ? host.bring(i) : 'Tienes que estar en casa o en la puerta.')))
            : [para('No tienes ningún coche.')])] : []),
          label('Domicilio'),
          host.domicile() === l.id ? para('Aquí vives.') : row({ title: 'Vivir aquí', sub: 'Pasa a ser tu domicilio' }, () => { host.settle(l.id); phone.render(true); }),
          row({ title: 'Venderlo', sub: 'Los muebles van al almacén', end: euros(Flats.resale(l)) }, () => {
            if (desk.here === l) { phone.toast('Sal antes de casa.'); return; }
            phone.go(confirm('Vender', `Te dan ${euros(Flats.resale(l))} por ${l.name}, menos de lo que costó. Los muebles van al almacén, donde caben ${STORE_MOST}: lo que no quepa, la pintura y los suelos se quedan con el piso.`, `Vender por ${euros(Flats.resale(l))}`, () => {
              const got = flats.sell(l);
              if (got > 0) host.earn(got, `Venta de ${l.name}`);
              return got > 0 ? 'Vendido.' : null;
            }));
          }),
        ] : [para(`Se entrega amueblado. En el portal puedes subir a verlo sin compromiso. Está a ${away(l)}.`)]),
      ];
    },
    foot: () => [
      ...(flats.has(l.id) ? [] : [btn('ph-main', () => {
        if (host.wallet.balance < l.price) { phone.toast(`Te faltan ${euros(l.price - host.wallet.balance)}.`); return; }
        phone.go(confirm('Comprar', `${l.name}, ${l.street}. Pagas ${euros(l.price)} ahora y es tuyo.`, `Pagar ${euros(l.price)}`, () => desk.buy(l) ?? 'No te llega.'));
      }, `Comprar por ${euros(l.price)}`)]),
      go(l, flats.has(l.id) ? 'ph-main' : 'ph-main.soft'),
    ],
  });

  const store = (): Page => ({
    title: 'Almacén', tone: TONE,
    body: () => {
      const all = [...flats.store].map(([key, count]) => { const [piece, tint] = key.split(':'); return { piece: pieceOf(piece!)!, tint: Number(tint), count }; }).sort((a, b) => a.piece.name.localeCompare(b.piece.name, 'es'));
      return [para(all.length > 0 ? `Guardas ${flats.stored} de ${STORE_MOST}. Se ponen gratis en cualquiera de tus casas. Toca una cosa para venderla.` : 'No guardas nada.'),
        ...all.map(({ piece, tint, count }) => row({ title: piece.name, sub: count > 1 ? `${count} guardados` : 'Uno guardado', end: euros(Math.round(piece.price * USED)) }, () => {
          const got = flats.sellPiece({ piece: piece.id, tint });
          if (got > 0) host.earn(got, piece.name);
          phone.render(true);
        }))];
    },
  });

  return { sheet: (id) => home(listingOf(id)!), store };
}
