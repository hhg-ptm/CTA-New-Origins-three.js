import type { Vec2 } from '../../core/geom';
import { pieceOf, USED } from '../../estate/catalog';
import { Estate, STORE_MOST } from '../../estate/estate';
import { LISTINGS, TIERS, type Listing, type Tier } from '../../estate/listings';
import { areaOf } from '../../estate/plan';
import type { HomeDesk } from '../../street/home';
import type { Page, Phone } from '../phone';
import { h } from '../dom';
import { btn, euros, far, label, metres, para, row } from '../phoneKit';
import { planArt } from '../planArt';

export interface HomesHost {
  desk: HomeDesk;
  me(): Vec2;
  wallet: { readonly balance: number };
  guide(at: Vec2, name: string): void;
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

/** Aplicación «Casas»: pisos en venta con su plano, y lo que se hace con los propios. */
export function homesPage(phone: Phone, host: HomesHost): Page {
  const { desk } = host;
  const { estate } = desk;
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
      const own = estate.has(l.id);
      const decor = estate.decorOf(l);
      return [
        planArt(l, decor), h('div.ph-name', {}, h('b', {}, l.street), h('em', {}, own ? 'Tuyo' : euros(l.price))), para(l.text), ...facts(l),
        ...(own ? [
          line('Muebles', String(decor.items.length)),
          ...(l.garage ? [label('Garaje'), ...(host.cars().length > 0 ? host.cars().map((c, i) => row({ title: c.name, sub: 'Que me lo dejen en la puerta', end: desk.parks ? 'Gratis' : 'Ve a casa' }, () => phone.toast(desk.parks ? host.bring(i) : 'Tienes que estar en casa o en la puerta.')))
            : [para('No tienes ningún coche.')])] : []),
          label('Domicilio'),
          estate.main === l.id ? row({ title: 'Es tu domicilio', sub: estate.wake ? 'Al abrir la partida apareces aquí' : 'Al abrir la partida sigues donde la dejaste', end: 'Cambiar' }, () => { estate.wake = !estate.wake; phone.render(true); })
            : row({ title: 'Ponerlo como domicilio', sub: 'Será donde puedas aparecer al abrir la partida' }, () => { estate.main = l.id; phone.render(true); }),
          row({ title: 'Venderlo', sub: 'Los muebles van al almacén', end: euros(Estate.resale(l)) }, () => {
            if (desk.here === l) { phone.toast('Sal antes de casa.'); return; }
            phone.go(confirm('Vender', `Te dan ${euros(Estate.resale(l))} por ${l.name}, menos de lo que costó. Los muebles van al almacén, donde caben ${STORE_MOST}: lo que no quepa, la pintura y los suelos se quedan con el piso.`, `Vender por ${euros(Estate.resale(l))}`, () => {
              const got = estate.sell(l);
              if (got > 0) host.earn(got, `Venta de ${l.name}`);
              return got > 0 ? 'Vendido.' : null;
            }));
          }),
        ] : [para(`Se entrega amueblado. En el portal puedes subir a verlo sin compromiso. Está a ${away(l)}.`)]),
      ];
    },
    foot: () => [
      ...(estate.has(l.id) ? [] : [btn('ph-main', () => {
        if (host.wallet.balance < l.price) { phone.toast(`Te faltan ${euros(l.price - host.wallet.balance)}.`); return; }
        phone.go(confirm('Comprar', `${l.name}, ${l.street}. Pagas ${euros(l.price)} ahora y es tuyo.`, `Pagar ${euros(l.price)}`, () => desk.buy(l) ?? 'No te llega.'));
      }, `Comprar por ${euros(l.price)}`)]),
      go(l, estate.has(l.id) ? 'ph-main' : 'ph-main.soft'),
    ],
  });

  const store = (): Page => ({
    title: 'Almacén', tone: TONE,
    body: () => {
      const all = [...estate.store].map(([key, count]) => { const [piece, tint] = key.split(':'); return { piece: pieceOf(piece!)!, tint: Number(tint), count }; }).sort((a, b) => a.piece.name.localeCompare(b.piece.name, 'es'));
      return [para(all.length > 0 ? `Guardas ${estate.stored} de ${STORE_MOST}. Se ponen gratis en cualquiera de tus casas. Toca una cosa para venderla.` : 'No guardas nada.'),
        ...all.map(({ piece, tint, count }) => row({ title: piece.name, sub: count > 1 ? `${count} guardados` : 'Uno guardado', end: euros(Math.round(piece.price * USED)) }, () => {
          const got = estate.sellPiece({ piece: piece.id, tint });
          if (got > 0) host.earn(got, piece.name);
          phone.render(true);
        }))];
    },
  });

  return {
    title: 'Casas', tone: TONE, live: 2,
    body: () => {
      const mine = estate.owned;
      const tier = (t: Tier): HTMLElement[] => {
        const list = LISTINGS.filter((l) => l.tier === t && !estate.has(l.id));
        return list.length === 0 ? [] : [label(TIERS[t]), ...list.map((l) => row({ title: l.name, sub: `${size(l)} · ${l.street} · ${away(l)}`, end: euros(l.price) }, () => phone.go(home(l))))];
      };
      return [
        ...(mine.length > 0 ? [label('Tuyas'), ...mine.map((l) => row({ title: l.name, sub: `${size(l)} · ${away(l)}`, end: estate.main === l.id ? 'Domicilio' : '' }, () => phone.go(home(l))))] : [para('Aún no tienes casa. Se compra aquí o en el propio portal.')]),
        ...(mine.length > 0 || estate.stored > 0 ? [row({ title: 'Almacén de muebles', sub: 'Lo que has retirado', end: `${estate.stored}` }, () => phone.go(store()))] : []),
        ...(Object.keys(TIERS) as Tier[]).flatMap(tier),
      ];
    },
  };
}
