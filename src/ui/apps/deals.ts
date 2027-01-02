import type { Vec2 } from '../../core/geom';
import { BARRIOS } from '../../empire/barrios';
import { goodById, placeName, type GoodId } from '../../empire/catalog';
import { clientsMost, trustText, type Client } from '../../empire/clients';
import type { Empire } from '../../empire/empire';
import { GANGS } from '../../empire/gangs';
import { LATER_S, waiting, type Order } from '../../empire/orders';
import { fullName } from '../../empire/people';
import { CARRY, COMMISSION, DEALER_CLIENTS, moraleText, ROLES, skillText, type Employee } from '../../empire/staff';
import { ACTIVE_MOST, Missions, type Active } from '../../empire/missions';
import { WHOLESALE } from '../../empire/trade';
import { h } from '../dom';
import type { Page, Phone } from '../phone';
import { btn, euros, far, label, metres, para, row } from '../phoneKit';
import { goodImage } from '../premisesArt';
import { minutes } from '../premisesScreen';

export interface DealsHost {
  empire: Empire;
  /** Dónde es una cita, y dónde para un distribuidor. */
  where(order: Order): (Vec2 & { name: string }) | null;
  beat(employee: Employee): (Vec2 & { name: string }) | null;
  /** Adónde hay que ir ahora en un encargo. */
  errand(active: Active): (Vec2 & { name: string })[];
  /** Lo que lleva encima el jugador. */
  carried(good: GoodId): number;
  me(): Vec2;
  guide(at: Vec2, name: string): void;
}

const TONE = '#3f6b4e';
const thumb = (id: GoodId): HTMLElement => h('img.ph-thumb', { src: goodImage(id, goodById(id)!.tint), alt: '' });
const line = (name: string, value: string): HTMLElement => h('div.ph-line', {}, h('span', {}, h('b', {}, name)), h('em', {}, value));
const bar = (name: string, value: number, text: string): HTMLElement => h('div.ph-stat', {}, h('span', {}, name), h('i', {}, h('u', { style: `width:${Math.round(Math.min(1, Math.max(0.03, value)) * 100)}%` })), h('em', {}, text));
export const roleName = (e: Pick<Employee, 'role'>): string => ROLES[e.role].name[0];

/** Aplicación «Tratos»: pedidos, citas, mayorista, clientes y gente a sueldo. */
export function dealsPage(phone: Phone, host: DealsHost): Page {
  const { empire } = host;
  const { trade } = empire;
  const unit = (o: Order): string => `${o.qty} de ${goodById(o.good)!.name.toLowerCase()}`;
  const guide = (at: (Vec2 & { name: string }) | null): void => {
    if (!at) return;
    host.guide(at, at.name);
    phone.toast('Marcado en el mapa.');
  };

  const request = (id: number): Page => ({
    title: 'Pedido', tone: TONE, live: 1,
    body: () => {
      const o = trade.order(id);
      if (!o || o.state !== 'asked') return [para('Este pedido ya no está abierto.')];
      const at = host.where(o);
      const have = empire.businesses.reduce((n, b) => n + b.stock[o.good], 0);
      return [
        h('div.ph-name', {}, h('b', {}, fullName(o.who)), h('em', {}, euros(o.qty * o.price))), line('Quiere', unit(o)), line('Paga', `${euros(o.price)} la unidad`), line('Dónde', at ? `${at.name} · ${metres(far(at, host.me()))}` : '—'),
        line('Llevas encima', String(host.carried(o.good))), line('En tus locales', String(have)), line('Espera respuesta', minutes(o.left)),
      ];
    },
    foot: () => {
      const o = trade.order(id);
      if (!o || o.state !== 'asked') return [];
      const agree = (later: boolean) => (): void => {
        if (!trade.accept(o, later)) return;
        guide(host.where(o));
        phone.back();
      };
      return [
        btn('ph-main', agree(false), 'Voy para allá'),
        btn('ph-main.soft', agree(true), `En ${LATER_S / 60} minutos`),
        ...trade.rooms(o).slice(0, 2).map((b) => btn('ph-main.soft', () => {
          if (!trade.invite(o, b.site.id)) return;
          phone.toast('Apartado. Va de camino al local.');
          phone.back();
        }, `Que lo recoja en ${placeName(b.site)}`)),
        btn('ph-main.soft', () => { trade.refuse(o); phone.back(); }, 'Ahora no'),
      ];
    },
  });

  const date = (id: number): Page => ({
    title: 'Cita', tone: TONE, live: 1,
    body: () => {
      const o = trade.order(id);
      if (!o) return [para('Esta cita ya ha pasado.')];
      const at = host.where(o);
      return [
        h('div.ph-name', {}, h('b', {}, fullName(o.who)), h('em', {}, euros(o.qty * o.price))),
        para(o.kind === 'supply' ? 'Te vende él. Lleva el dinero encima.' : o.kind === 'pickup' ? 'Viene al local a recoger lo suyo. Ya está apartado: solo tienes que cobrarle.' : `Lleva encima ${unit(o)}.`),
        line(o.kind === 'supply' ? 'Compras' : 'Vendes', unit(o)), line('Dónde', at ? `${at.name} · ${metres(far(at, host.me()))}` : '—'), line(waiting(o) ? 'Espera' : 'Llega en', minutes(waiting(o) ? o.left : o.due)),
        ...(o.kind === 'street' ? [line('Llevas encima', String(host.carried(o.good)))] : []),
      ];
    },
    foot: () => {
      const o = trade.order(id);
      return o ? [btn('ph-main', () => guide(host.where(o)), 'Cómo llegar'), btn('ph-main.soft', () => { trade.refuse(o); phone.back(); }, 'Anular')] : [];
    },
  });

  const supply = (): Page => ({
    title: 'Mayorista', tone: TONE, live: 1,
    body: () => {
      const who = trade.supplier;
      return [
        ...(who === null ? [] : [h('div.ph-name', {}, h('b', {}, fullName(who)), h('em', {}, `${euros(WHOLESALE.price)} / ud.`))]),
        para('Hierba en bolsas. Se paga al recogerla, en mano y sin fiar. Cultivarla sale más barato, pero hace falta un local.'),
        ...(trade.orders.some((o) => o.kind === 'supply') ? [para('Ya te está esperando: lo tienes en «Citas».')] : []),
      ];
    },
    foot: () => (trade.orders.some((o) => o.kind === 'supply') ? [] : WHOLESALE.packs.map((n) => btn('ph-main.soft', () => {
      const o = trade.request(n);
      if (!o) { phone.toast('Ahora no puede.'); return; }
      guide(host.where(o));
      phone.back();
    }, `Pedir ${n} · ${euros(n * WHOLESALE.price)}`))),
  });

  const person = (who: number): Page => ({
    title: 'Cliente', tone: TONE, live: 2,
    body: () => {
      const c = trade.client(who);
      if (!c) return [para('Ya no es cliente tuyo.')];
      const dealer = c.dealer === null ? null : trade.employee(c.dealer);
      return [
        h('div.ph-name', {}, h('b', {}, fullName(who)), h('em', {}, trustText(c.trust))), bar('Confianza', c.trust / 100, `${Math.round(c.trust)} %`), line('Prefiere', goodById(c.taste)!.name), line('Ventas', String(c.deals)), line('Se ha gastado', euros(c.spent)),
        line('Lo atiende', dealer ? fullName(dealer.who) : 'Tú'), para(dealer ? 'Mientras lo lleve otro, pide menos y su confianza no pasa de la mitad.' : 'Solo quien tratas en persona llega a fiarse del todo, paga más y te recomienda.'),
      ];
    },
    foot: () => {
      const c = trade.client(who);
      if (!c) return [];
      const free = trade.staff.filter((e) => e.role === 'distribuidor' && e.who !== c.dealer && trade.served(e).length < DEALER_CLIENTS);
      return [
        ...(c.dealer === null ? [] : [btn('ph-main', () => { trade.assign(c, null); phone.render(); }, 'Atenderlo yo')]),
        ...free.slice(0, 3).map((e) => btn('ph-main.soft', () => { trade.assign(c, e); phone.render(); }, `Pasárselo a ${fullName(e.who)}`)),
      ];
    },
  });

  const worker = (who: number): Page => ({
    title: roleName(trade.employee(who) ?? { role: 'trabajador' }), tone: TONE, live: 2,
    body: () => {
      const e = trade.employee(who);
      if (!e) return [para('Ya no trabaja para ti.')];
      const site = empire.of(e.site);
      const to = e.to === null ? undefined : empire.of(e.to);
      return [
        h('div.ph-name', {}, h('b', {}, fullName(who)), h('em', {}, e.wage > 0 ? `${euros(e.wage)} / jornada` : `${COMMISSION * 100} % de lo que vende`)), para(ROLES[e.role].text), bar('Ánimo', e.morale / 100, moraleText(e.morale)),
        line('Maña', skillText(who)), line('Local', site ? placeName(site.site) : '—'),
        ...(e.role === 'conductor' ? [line('Lleva a', to ? placeName(to.site) : 'Ningún sitio')] : []),
        ...(e.role === 'distribuidor' ? [line('Barrio', e.to ?? '—'), line('Lleva encima', `${e.load} / ${CARRY}`), line('Clientes', `${trade.served(e).length} / ${DEALER_CLIENTS}`), line('Vendido', String(e.sold)), line('A la caja', euros(e.earned))] : []),
      ];
    },
    foot: () => {
      const e = trade.employee(who);
      if (!e) return [];
      const spots = e.role === 'conductor' ? empire.businesses.filter((b) => b.site.id !== e.site && b.site.id !== e.to).map((b) => ({ id: b.site.id, name: placeName(b.site) })) : [];
      return [
        ...(e.role === 'distribuidor' ? [btn('ph-main', () => guide(host.beat(e)), 'Cómo llegar'), btn('ph-main.soft', () => phone.go(move(e)), 'Cambiar de barrio')] : []),
        ...spots.slice(0, 4).map((s) => btn('ph-main.soft', () => { e.to = s.id; phone.render(); }, `Que lleve a ${s.name}`)),
        btn('ph-main.soft', () => { trade.dismiss(e); phone.back(); }, 'Despedir'),
      ];
    },
  });
  const move = (e: Employee): Page => ({
    title: 'Barrio', tone: TONE,
    body: () => [para('Dos en el mismo barrio se reparten la gente. Vender donde manda una banda la enfada.'), ...BARRIOS.map((b) => {
      const there = trade.staff.filter((o) => o.role === 'distribuidor' && o.to === b.name && o !== e).length;
      const ruler = empire.war.turf.ruler(b.name);
      return row({ title: b.name, sub: `${ruler ? (ruler === 'you' ? 'Mandas tú' : `Mandan ${GANGS[ruler].name}`) : 'Sin dueño'} · ${there > 0 ? `ya tienes ${there} ahí` : metres(far(b, host.me()))}`, end: e.to === b.name ? 'Ahora' : '' }, () => { e.to = b.name; phone.back(); });
    })],
  });

  const offer = (id: string): Page => ({
    title: 'Encargo', tone: TONE, live: 2,
    body: () => {
      const m = empire.missions.offers().find((o) => o.id === id);
      return m ? [h('div.ph-name', {}, h('b', {}, m.title), h('em', {}, m.from)), para(empire.missions.pitch(m)), para(`A cambio: ${m.reward}.`), line('Se repite', m.special ? 'No, solo una vez' : 'Sí')] : [para('Ya no está disponible.')];
    },
    foot: () => (empire.missions.offers().some((o) => o.id === id) ? [btn('ph-main', () => {
      if (empire.missions.active.length >= ACTIVE_MOST) { phone.toast('Termina antes alguno de los que tienes.'); return; }
      const a = empire.missions.accept(id);
      if (!a) { phone.toast('Ahora mismo no puede ser.'); return; }
      guide(host.errand(a)[0] ?? null);
      phone.back();
    }, 'Aceptar')] : []),
  });
  const errand = (a: Active): Page => ({
    title: 'Encargo', tone: TONE, live: 1,
    body: () => {
      if (!empire.missions.active.includes(a)) return [para('Este encargo ya ha terminado.')];
      return [h('div.ph-name', {}, h('b', {}, Missions.of(a.id)!.title), h('em', {}, minutes(a.left))), para(`${empire.missions.goal(a)}.`), para(`A cambio: ${Missions.of(a.id)!.reward}.`), ...host.errand(a).map((at) => line('Dónde', `${at.name} · ${metres(far(at, host.me()))}`))];
    },
    foot: () => (empire.missions.active.includes(a) ? [...host.errand(a).map((at, i, all) => btn(i === 0 ? 'ph-main' : 'ph-main.soft', () => guide(at), all.length > 1 ? `Ir a ${at.name}` : 'Cómo llegar')), btn('ph-main.soft', () => { empire.missions.abandon(a); phone.back(); }, 'Dejarlo')] : []),
  });

  const people = (title: string, rows: () => HTMLElement[], empty: string): Page => ({ title, tone: TONE, live: 2, body: () => { const all = rows(); return all.length > 0 ? all : [para(empty)]; } });
  const clientRow = (c: Client): HTMLElement => row({ title: fullName(c.who), sub: `${trustText(c.trust)} · ${c.dealer === null ? 'lo llevas tú' : 'lo lleva otro'}`, end: `${Math.round(c.trust)} %` }, () => phone.go(person(c.who)));
  const staffRow = (e: Employee): HTMLElement => {
    const site = empire.of(e.site);
    return row({ title: fullName(e.who), sub: `${roleName(e)} · ${e.role === 'distribuidor' ? e.to ?? '' : site ? placeName(site.site) : ''}`, end: moraleText(e.morale) }, () => phone.go(worker(e.who)));
  };

  return {
    title: 'Tratos', tone: TONE, live: 1,
    body: () => {
      const asked = trade.orders.filter((o) => o.state === 'asked');
      const set = trade.orders.filter((o) => o.state === 'set');
      const title = (o: Order): string => (o.kind === 'supply' ? 'Mayorista' : fullName(o.who));
      return [
        ...(asked.length > 0 ? [label('Te piden'), ...asked.map((o) => row({ lead: thumb(o.good), title: title(o), sub: `${unit(o)} · ${minutes(o.left)}`, end: euros(o.qty * o.price) }, () => phone.go(request(o.id))))] : []),
        ...(set.length > 0 ? [label('Citas'), ...set.map((o) => row({ lead: thumb(o.good), title: title(o), sub: `${host.where(o)?.name ?? ''} · ${waiting(o) ? `espera ${minutes(o.left)}` : `en ${minutes(o.due)}`}`, end: euros(o.qty * o.price) }, () => phone.go(date(o.id))))] : []),
        ...(asked.length + set.length === 0 ? [para(trade.clients.length > 0 ? 'Nada pendiente. Ya escribirá alguien.' : 'Aún no tienes a quién vender. Compra algo al mayorista y te presentará a alguien.')] : []),
        ...(empire.missions.active.length + empire.missions.offers().length > 0 ? [label('Encargos')] : []),
        ...empire.missions.active.map((a) => row({ title: Missions.of(a.id)!.title, sub: empire.missions.goal(a), end: minutes(a.left) }, () => phone.go(errand(a)))),
        ...empire.missions.offers().map((m) => row({ title: m.title, sub: m.from, end: 'Nuevo' }, () => phone.go(offer(m.id)))),
        label('Contactos'),
        row({ title: 'Mayorista', sub: `${goodById(WHOLESALE.good)!.name} a ${euros(WHOLESALE.price)}` }, () => { trade.meetSupplier(); phone.go(supply()); }),
        row({ title: 'Clientes', sub: `${trade.clients.length} de ${clientsMost(empire.businesses.length)}` }, () => phone.go(people('Clientes', () => [...trade.clients].sort((a, b) => b.trust - a.trust).map(clientRow), 'Todavía no conoces a nadie.'))),
        row({ title: 'Tu gente', sub: trade.staff.length > 0 ? `${trade.staff.length} a sueldo` : 'Se contrata en el ordenador de un local' }, () => phone.go(people('Tu gente', () => trade.staff.map(staffRow), 'No tienes a nadie. Se contrata en el ordenador de cada local.'))),
      ];
    },
  };
}
