import type { Vec2 } from '../core/geom';
import { CONTACTS, dial, FIX_FEE, forecast, lawyerFee, TOW_FEE, type Contact, type Inbox, type Ledger, type Story } from '../game/phone';
import type { Place } from './cityMap';
import { h, put } from './dom';
import type { Body, Page, Phone } from './phone';
import { appIcon, type AppIcon } from './phoneIcons';
import { findSites, SITES, type Site } from './phoneSites';
import { adFor, SEARCHES } from '../game/covers';
import { OWL } from './webArt';
import { emblem, hero, Web, type WebHost } from './phoneWeb';
import type { Offer, ShopTab } from './shop';
import { dealsPage, type DealsHost } from './apps/deals';
import { zonesPage, type ZonesHost } from './apps/zones';
import { estatePage, type EstateHost } from './apps/estate';
import { premisesPage, type PremisesHost } from './apps/premises';
import { btn, euros, far, label, metres, para, row } from './phoneKit';

/** Vecino que se ha presentado, visto desde el móvil. */
export interface Friend {
  who: number;
  name: string;
  about: string;
  /** Enfadado con el jugador: no coge el teléfono. */
  sour: boolean;
  /** Qué hace y dónde, si anda por la calle. */
  doing: string | null;
  at: Vec2 | null;
}

export interface MyCar extends Vec2 {
  name: string;
  image: string;
  street: string;
  broken: boolean;
}

/** Todo lo que el móvil pide al juego. Los encargos devuelven lo que hay que contar. */
export interface PhoneHost {
  hour(): number;
  clock(): string;
  money(): number;
  stars(): number;
  health(): number;
  me(): Vec2;
  street(at: Vec2): string;
  friends(): Friend[];
  gift(friend: Friend, euros: number): boolean;
  cars(): MyCar[];
  bring(index: number): string;
  /** Lo que cobra el mecánico ahora por traer uno. */
  towFee(broken: boolean): number;
  /** Lo reservado que espera en un concesionario. */
  reserved(): readonly { name: string; image: string; dealer: string; left: number; at: Vec2 }[];
  /** Desde el móvil solo se compran y se venden vehículos: lo demás, en su tienda. */
  shops: Record<'cars' | 'used', readonly ShopTab[]>;
  pay: WebHost['pay'];
  travel: WebHost['travel'];
  /** El dinero que se mueva hasta la próxima vez va con este concepto. */
  concept(text: string): void;
  find(text: string): Place[];
  places(): readonly Place[];
  target(): string | null;
  guide(at: Vec2, name: string): void;
  unguide(): void;
  openMap(): void;
  taxi(to: Vec2, name: string): string;
  taxiPrice(to: Vec2): number;
  lawyer(): string;
  doctor(): string;
  /** Objetos que se pueden vender y lo que dan por todos. */
  /** ¿Tiene Casimiro algún encargo? Al pedírselo, contesta y lo marca en el mapa. */
  job(): boolean;
  takeJob(): string;
  swag(): { names: readonly string[]; offer: number };
  sellSwag(): string;
  surrender(): void;
  hoax(): string;
  stops(): { name: string; at: Vec2; metres: number; lines: readonly string[]; next: string }[];
  news(): Story[];
  licences(): { name: string; serial: string }[];
  posts(): { who: string; text: string }[];
  pose(use: 'phone' | 'call' | 'film'): void;
  sound(name: 'ring' | 'ping' | 'tap' | 'shutter'): void;
  after(seconds: number, run: () => void): void;
  /** Mensaje que llega con el móvil guardado. */
  peek(from: string, text: string): void;
  premises: PremisesHost;
  estate: EstateHost;
  deals: DealsHost;
  zones: ZonesHost;
  inbox: Inbox;
  ledger: Ledger;
}

interface Photo {
  src: string;
  where: string;
  at: string;
  likes: number;
  posted: boolean;
}

const PHOTOS_MAX = 24;
const WALLS = {
  Atardecer: 'linear-gradient(170deg, #35264a 0%, #a5495a 45%, #e89a52 75%, #f4cd84 100%)',
  Granito: 'radial-gradient(circle at 30% 20%, #8d8579, #4a453f 70%)',
  Dehesa: 'linear-gradient(175deg, #9fc3cf 0%, #d9d6a4 45%, #7d8b4a 60%, #3f4d2c 100%)',
  Noche: 'radial-gradient(circle at 75% 18%, #f4e9c6 0 5%, transparent 6%), linear-gradient(180deg, #0f1730, #2d3558 70%, #4d4a63)',
  Teja: 'repeating-linear-gradient(90deg, #a8482f 0 1.6em, #8d3a26 1.6em 1.9em, #bd5f3f 1.9em 3.2em)',
} as const;
type Wall = keyof typeof WALLS;

const HUES = ['#a8553f', '#4f7f8c', '#6b5b95', '#4c7a4a', '#b0822e', '#8a4a68', '#50688f'];
const hue = (name: string): string => HUES[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % HUES.length]!;

const face = (name: string, color = hue(name)): HTMLElement => h('i.ph-face', { style: `background:${color}` }, name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase());

/** Aplicaciones del móvil, con la pantalla de inicio en `home`. */
export class PhoneApps {
  phone!: Phone;
  /** Lienzo en el que la cámara quiere ver el juego. */
  finder: HTMLCanvasElement | null = null;
  zoom = 1.5;
  silent: boolean;
  private wall: Wall;
  private photos: Photo[] = [];
  private recent: { name: string; at: string }[] = [];
  private call: { name: string; color: string; said: string; replies: { say: string; act: () => void }[]; live: boolean } | null = null;
  private liked = new Set<string>();
  private readonly web: Web;
  /** Veces que se ha visto la portada del navegador: hace rodar el anuncio. */
  private browsed = Math.floor(Math.random() * 8);

  constructor(private readonly host: PhoneHost, private readonly store: Pick<Storage, 'getItem' | 'setItem'>) {
    const saved = store.getItem('cta-fondo') as Wall | null;
    this.wall = saved && saved in WALLS ? saved : 'Atardecer';
    this.web = new Web({
      pay: (n, concept) => host.pay(n, concept), travel: (trip, nights, n) => host.travel(trip, nights, n),
      message: (seconds, from, text) => host.after(seconds, () => this.receive(from, text)), sound: (name) => host.sound(name),
      hour: () => host.hour(), news: () => host.news(),
    }, () => this.phone);
    this.silent = store.getItem('cta-silencio') === '1';
  }

  // ------------------------------------------------------------------ inicio

  readonly home: Page = {
    title: 'Inicio', bare: 'ph-home', live: 0.6,
    body: () => {
      const { host } = this;
      const app = (icon: AppIcon, name: string, color: string, open: () => Page, count = 0): HTMLElement => btn('ph-app', () => { host.sound('tap'); this.phone.go(open()); }, appIcon(icon, color), h('span', {}, name), count > 0 ? h('i.ph-count', {}, String(count)) : null);
      const dock = h('div.ph-dock', {},
        app('call', 'Teléfono', '#4c8a4e', () => this.calls()),
        app('chat', 'Mensajes', '#3f7fa8', () => this.messages(), host.inbox.unread),
        app('web', 'Navegador', '#7a5ba6', () => this.browser()),
        app('camera', 'Cámara', '#55606b', () => this.camera()));
      const face = h('div.ph-clock', {}, h('b', {}, host.clock()), h('span', {}, host.street(host.me())));
      this.phone.root.style.setProperty('--wall', WALLS[this.wall]);
      return [face, h('div.ph-grid', {},
        app('car', 'Al Volante', '#b5432f', () => this.motor()),
        app('map', 'Mapa', '#c78a2c', () => this.maps()),
        app('bank', 'Banco', '#2f6f73', () => this.bank()),
        app('key', 'Propiedades', '#3d5f86', () => estatePage(this.phone, host.estate)),
        app('shed', 'Negocios', '#7a5a2c', () => premisesPage(this.phone, host.premises)),
        app('deal', 'Tratos', '#3f6b4e', () => dealsPage(this.phone, host.deals), host.deals.empire.trade.orders.filter((o) => o.state === 'asked').length),
        app('zones', 'Zonas', '#8a4a3c', () => zonesPage(this.phone, host.zones), Number(host.zones.empire.war.threat !== null) + Number(host.zones.empire.war.attack !== null)),
        app('bus', 'Buses', '#4c7a4a', () => this.buses()),
        app('social', 'Corrillo', '#4a62a8', () => this.social()),
        app('gallery', 'Fotos', '#3f8a7a', () => this.gallery()),
        app('settings', 'Ajustes', '#6d6a68', () => this.settings())), dock];
    },
  };

  /** Abre el móvil por «Negocios»: el escritorio de casa. */
  openBusiness(): void {
    this.phone.go(premisesPage(this.phone, this.host.premises));
  }

  // ---------------------------------------------------------------- llamadas

  private calls(): Page {
    return {
      title: 'Teléfono', tone: '#4c8a4e',
      body: () => [
        row({ lead: appIcon('call', '#4c8a4e'), title: 'Marcar un número' }, () => this.phone.go(this.keypad())),
        label('Servicios'), ...CONTACTS.map((c) => row({ lead: face(c.name, c.color), title: c.name, sub: c.note }, () => this.ring(c))),
        label('Gente'), ...this.host.friends().map((f) => row({ lead: face(f.name), title: f.name, sub: f.about }, () => this.phone.go(this.friend(f)))),
        this.host.friends().length === 0 ? para('Todavía nadie. Saluda a un vecino un par de veces: cuando se presente, tendrás su número.') : null,
        this.recent.length > 0 ? label('Recientes') : null, ...this.recent.map((r) => h('div.ph-line', {}, h('span', {}, r.name), h('em', {}, r.at))),
      ],
    };
  }

  private keypad(): Page {
    let number = '';
    const shown = h('div.ph-number', {}, ' ');
    const type = (d: string): void => {
      number = (number + d).slice(0, 9);
      this.host.sound('tap');
      put(shown, number);
    };
    const erase = (): void => { number = number.slice(0, -1); put(shown, number || ' '); };
    const start = (): void => {
      const contact = dial(number);
      if (contact) this.ring(contact);
      else if (number) this.talk(number, '#55606b', () => this.say('«El número que ha marcado no existe. Y si existe, no quiere cogerlo.»'));
    };
    return {
      title: 'Marcar', tone: '#4c8a4e',
      key: (code) => {
        const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
        if (digit) type(digit);
        else if (code === 'Backspace' && number) erase();
        else return false;
        return true;
      },
      body: () => [shown, h('div.ph-keys', {}, ...'123456789'.split('').map((d) => btn('ph-key', () => type(d), d)), btn('ph-key', erase, '⌫'), btn('ph-key', () => type('0'), '0'), btn('ph-key.go', start, appIcon('call', '#4c8a4e')))],
    };
  }

  /** Marca, espera el tono y descuelgan. */
  private talk(name: string, color: string, answer: () => void): void {
    const { host } = this;
    const call = { name, color, said: '', replies: [], live: false };
    this.call = call;
    this.recent = [{ name, at: host.clock() }, ...this.recent].slice(0, 6);
    host.sound('ring');
    this.phone.go({
      title: name, bare: 'ph-calling',
      enter: () => host.pose('call'),
      leave: () => { if (this.call === call) this.call = null; host.pose('phone'); },
      body: () => {
        const c = this.call;
        return [h('div.ph-caller', {}, face(name, color), h('b', {}, name), h('span', {}, c?.live ? 'En llamada' : 'Llamando…')), c?.said ? h('p.ph-said', {}, c.said) : null,
          h('div.ph-replies', {}, ...(c?.replies ?? []).map((r) => btn('ph-reply', r.act, r.say)), btn('ph-reply.hang', () => this.phone.back(), 'Colgar'))];
      },
    });
    host.after(1.7, () => {
      if (this.call !== call) return;
      call.live = true;
      answer();
    });
  }

  private say(said: string, replies: { say: string; act: () => void }[] = []): void {
    if (!this.call) return;
    Object.assign(this.call, { said, replies });
    this.phone.render(true);
  }

  private ring(c: Contact): void {
    this.talk(c.name, c.color, () => this.service(c));
  }

  private service({ id }: Contact): void {
    const { host } = this;
    switch (id) {
      case 'time': return this.say(`«Son las ${host.clock()}. Al oír la señal seguirán siendo casi las mismas.»`);
      case 'fence': {
        const { names, offer } = host.swag();
        const job = host.job() ? [{ say: '¿Tienes trabajo?', act: () => this.say(host.takeJob()) }] : [];
        if (names.length === 0) return this.say('«¿Tienes algo para mí? Pues cuando lo tengas, me llamas.»', job);
        return this.say(`«A ver… ${names.join(', ')}. Te doy ${euros(offer)} por todo y no quiero saber más.»`, [{ say: `Vender por ${euros(offer)}`, act: () => this.say(host.sellSwag()) }, ...job]);
      }
      case 'bus': {
        const [stop] = host.stops();
        return this.say(stop ? `«La parada más cercana es ${stop.name}, a ${metres(stop.metres)}. ${stop.next}»` : '«Por ahí no pasa ninguna línea.»', stop ? [{ say: 'Llévame a la parada', act: () => { host.guide(stop.at, stop.name); this.say('«Marcada. No corra, que siempre pasa otro.»'); } }] : []);
      }
      case 'taxi': return this.say('«Taxi La Cigüeña. ¿A dónde vamos?»', [{ say: 'Elegir destino', act: () => this.phone.swap(this.taxi()) }]);
      case 'tow': return this.say(`«Dime cuál te llevo. Son ${euros(TOW_FEE)}, y ${euros(FIX_FEE)} más si hay que resucitarlo.»`, [{ say: 'Elegir vehículo', act: () => this.phone.swap(this.garage()) }]);
      case 'law': {
        const stars = host.stars();
        if (stars === 0) return this.say('«No te busca nadie. Disfrútalo y no me llames para esto.»');
        return this.say(`«Menudo lío. Por ${euros(lawyerFee(stars))} hago un par de llamadas y se olvidan de ti.»`, [{ say: `Pagar ${euros(lawyerFee(stars))}`, act: () => this.say(host.lawyer()) }]);
      }
      case 'help': return this.say('«Emergencias, ¿qué necesita?»', [
        { say: 'Un médico', act: () => this.say(host.doctor()) },
        host.stars() > 0 ? { say: 'Quiero entregarme', act: () => { this.phone.close(); host.surrender(); } } : { say: 'A la policía', act: () => this.say(host.hoax()) },
      ]);
    }
  }

  private friend(f: Friend): Page {
    const { host } = this;
    const now = (): Friend => host.friends().find((o) => o.who === f.who) ?? f;
    const thread = (text: string, answer: string): void => {
      host.inbox.add(f.name, text, host.clock(), true);
      this.phone.swap(this.chat(f.name));
      host.after(1.5 + Math.random() * 2, () => this.receive(f.name, answer));
    };
    return {
      title: f.name.split(' ')[0]!, tone: hue(f.name), live: 1,
      body: () => {
        const { doing, at, sour } = now();
        return [
          h('div.ph-card', {}, face(f.name), h('b', {}, f.name), para(f.about), h('small', {}, sour ? 'No quiere saber nada de ti.' : at ? `${doing ?? 'Por la calle'} · ${host.street(at)}` : 'No anda por la calle ahora.')),
          btn('ph-main', () => this.talk(f.name, hue(f.name), () => this.chatter(now())), 'Llamar'),
          btn('ph-main.soft', () => thread('¿Qué haces?', now().sour ? 'Déjame en paz.' : now().doing ? `Pues mira, ${now().doing}.` : 'En casa, con los pies en alto.'), 'Preguntar qué hace'),
          btn('ph-main.soft', () => {
            const who = now();
            if (host.gift(who, 20)) thread('Te he mandado 20 €. Tómate algo.', who.sour ? 'Bueno… Con esto empezamos de cero.' : '¡Pero bueno! Muchas gracias.');
            else this.phone.toast('No te llega.');
          }, 'Enviarle 20 €'),
        ];
      },
    };
  }

  private chatter(f: Friend): void {
    if (f.sour) return this.say('«…» Ha colgado.');
    const { host } = this;
    this.say(host.hour() < 8 || host.hour() >= 23.5 ? '«¿Tú sabes qué hora es?»' : '«¡Hombre! Dime, dime.»', [
      { say: '¿Qué haces?', act: () => this.say(f.doing ? `«Pues ${f.doing}. ¿Y tú?»` : '«En casa, viendo pasar la tarde.»') },
      { say: '¿Dónde andas?', act: () => {
        if (!f.at) return this.say('«En casa. Hoy no me mueve nadie.»');
        if (far(f.at, host.me()) < 8) return this.say('«¡Pero si me tienes delante! Cuelga, anda.»');
        host.guide(f.at, f.name.split(' ')[0]!);
        return this.say(`«Por ${host.street(f.at)}. Acércate y hablamos.» Lo tienes marcado en el mapa.`);
      } },
    ]);
  }

  // ---------------------------------------------------------------- mensajes

  receive(from: string, text: string): void {
    const { host } = this;
    host.inbox.add(from, text, host.clock());
    if (!this.silent) host.sound('ping');
    if (this.phone.open && this.phone.page.title === from) host.inbox.read(from);
    else if (this.phone.open) this.phone.toast(`${from}: ${text}`);
    else host.peek(from, text);
    this.phone.render();
  }

  private messages(): Page {
    return {
      title: 'Mensajes', tone: '#3f7fa8', live: 1,
      body: () => (this.host.inbox.threads.length === 0 ? [para('Sin mensajes por ahora.')]
        : this.host.inbox.threads.map((t) => row({ lead: face(t.from), title: t.from, sub: t.texts.at(-1)!.text, end: t.texts.at(-1)!.at, count: t.unread }, () => this.phone.go(this.chat(t.from))))),
    };
  }

  private chat(from: string): Page {
    const friend = this.host.friends().find((f) => f.name === from);
    return {
      title: from, tone: hue(from), live: 1, fromEnd: true,
      enter: () => this.host.inbox.read(from),
      body: () => (this.host.inbox.of(from)?.texts ?? []).map((t) => h(t.mine ? 'div.ph-bubble.mine' : 'div.ph-bubble', {}, t.text, h('small', {}, t.at))),
      ...(friend ? { foot: () => [btn('ph-main', () => this.phone.go(this.friend(friend)), 'Responder')] } : {}),
    };
  }

  // ------------------------------------------------------------------ tiendas

  /** Escaparate en lista; cada artículo tiene su ficha. */
  private shop(title: string, tone: string, tabs: readonly ShopTab[], concept: string): Page {
    let at = 0;
    return {
      title, tone,
      // Mientras falte alguna foto se repasa cada poco, y aparecen según se hacen.
      get live() { return tabs[at]!.offers().some((o) => o.image === '') ? 1.5 : Infinity; },
      body: () => {
        const offers = tabs[at]!.offers();
        return [
          tabs.length > 1 ? h('div.ph-tabs', {}, ...tabs.map((t, i) => btn(i === at ? 'ph-tab.now' : 'ph-tab', () => { at = i; this.phone.render(); }, t.title))) : null,
          ...offers.map((o, i) => row({ lead: h('img.ph-thumb', { src: o.image, alt: '' }), title: o.name, sub: o.owned ?? o.tag ?? '', end: o.tag ? '' : euros(o.price) }, () => this.phone.go(this.item(title, tone, tabs[at]!, i, o, concept)))),
          offers.length === 0 ? para(tabs[at]!.empty) : null,
        ];
      },
    };
  }

  private item(shop: string, tone: string, tab: ShopTab, index: number, first: Offer, concept: string): Page {
    let gone = false;
    const now = (): Offer => tab.offers().find((o) => o.id === first.id) ?? tab.offers()[index] ?? first;
    return {
      title: shop, tone, live: 1,
      body: () => {
        const o = gone ? first : now();
        return [
          h('img.ph-shot', { src: o.image, alt: o.name }), h('div.ph-name', {}, h('b', {}, o.name), h('em', {}, o.tag ?? euros(o.price))), para(o.text),
          ...(o.stats ?? []).map((s) => h('div.ph-stat', {}, h('span', {}, s.label), h('i', {}, h('u', { style: `width:${Math.round(Math.min(1, Math.max(0.03, s.value)) * 100)}%` })), h('em', {}, s.text))),
        ];
      },
      foot: () => {
        const o = now();
        if (gone) return [btn('ph-main.soft', () => this.phone.back(), 'Volver')];
        if (o.blocked) return [h('div.ph-blocked', {}, o.blocked)];
        return [btn('ph-main', () => {
          this.host.concept(`${concept} · ${o.name}`);
          const said = o.run();
          this.host.concept('');
          this.host.sound('ping');
          this.phone.toast(said);
          // Lo vendido ya no está en la lista.
          gone = o.id.startsWith('venta-') || o.id.startsWith('sell-');
          this.phone.render();
        }, `${o.verb}${o.tag || o.price === 0 ? '' : ` · ${euros(o.price)}`}`), ...(o.also ? [btn('ph-main.soft', () => {
          this.host.concept(`${concept} · Señal ${o.name}`);
          const said = o.also!.run();
          this.host.concept('');
          this.phone.toast(said);
          this.phone.render();
        }, o.also.verb)] : [])];
      },
    };
  }

  private motor(): Page {
    const { host } = this;
    const list = this.shop('Al Volante', '#b5432f', host.shops.cars, 'Al Volante');
    return { ...list, get live() { return list.live ?? Infinity; }, body: () => [row({ lead: appIcon('car', '#b5432f'), title: 'Mis vehículos', sub: `${host.cars().length} en total` }, () => this.phone.go(this.garage())), ...list.body()] };
  }

  private garage(): Page {
    const { host } = this;
    return {
      title: 'Mis vehículos', tone: '#b5432f', live: 2,
      body: () => [...host.reserved().flatMap((r) => [
        h('div.ph-line', {}, h('img.ph-thumb', { src: r.image, alt: '' }), h('span', {}, h('b', {}, r.name), h('small', {}, `Reservado en ${r.dealer} · faltan ${euros(r.left)}`))),
        h('div.ph-pair', {}, btn('ph-chip', () => { host.guide(r.at, r.dealer); this.phone.toast('Marcado en el mapa.'); }, 'Ir a recogerlo')),
      ]), ...host.cars().flatMap((c, i) => [
        h('div.ph-line', {}, h('img.ph-thumb', { src: c.image, alt: '' }), h('span', {}, h('b', {}, c.name), h('small', {}, c.broken ? 'Destrozado' : `${c.street} · ${metres(far(c, host.me()))}`))),
        h('div.ph-pair', {}, btn('ph-chip', () => { host.guide(c, c.name); this.phone.toast('Marcado en el mapa.'); }, 'Marcar'),
          btn('ph-chip', () => this.phone.toast(host.bring(i)), `Que me lo traigan · ${host.towFee(c.broken) === 0 ? 'gratis' : euros(host.towFee(c.broken))}`)),
      ])],
    };
  }

  // -------------------------------------------------------------------- mapa

  /** Buscador de sitios; `pick` dice qué hacer con el elegido y `end`, qué poner a la derecha. */
  private seeker(title: string, tone: string, top: () => Body, pick: (p: Place) => void, end: (p: Place) => string): Page {
    let text = '';
    let kind = '';
    const kinds: readonly (readonly [string, readonly string[]])[] = [['Armas', ['gunshop']], ['Ropa', ['clothes']], ['Pelo', ['barber']], ['Comer', ['store', 'bar']], ['Taller', ['garage']], ['Gente', ['people']], ['Ver', ['church', 'museum', 'palace', 'sight']]];
    const input = h('input.ph-input', { type: 'text', placeholder: 'Calle, tienda, plaza…', ariaLabel: 'Buscar', tabIndex: -1 });
    const list = h('div');
    const fill = (): void => {
      const me = this.host.me();
      const found = text ? this.host.find(text) : [...this.host.places()].filter((p) => !p.away && (!kind || kinds.find(([k]) => k === kind)![1].includes(p.kind))).sort((a, b) => far(a, me) - far(b, me));
      list.replaceChildren(...found.slice(0, 14).map((p) => row({ title: p.name, sub: this.host.street(p), end: end(p) }, () => pick(p))), ...(found.length === 0 ? [para('Nada con ese nombre.')] : []));
    };
    input.addEventListener('input', () => { text = input.value; fill(); });
    input.addEventListener('keydown', (e) => { if (e.code === 'Enter') { input.blur(); this.phone.render(); } });
    return {
      title, tone,
      body: () => {
        fill();
        return [...top(), input, h('div.ph-tabs', {}, ...kinds.map(([k]) => btn(k === kind ? 'ph-tab.now' : 'ph-tab', () => { kind = k === kind ? '' : k; text = input.value = ''; this.phone.render(); }, k))), list];
      },
    };
  }

  private maps(): Page {
    const { host } = this;
    return this.seeker('Mapa', '#c78a2c', () => {
      const goal = host.target();
      return [btn('ph-main.soft', () => host.openMap(), 'Abrir el mapa grande'), goal ? btn('ph-main.soft', () => { host.unguide(); this.phone.render(); }, `Quitar la ruta a ${goal}`) : null];
    }, (p) => {
      host.guide(p, p.name);
      this.phone.toast(`Ruta a ${p.name}.`);
      this.phone.render();
    }, (p) => metres(far(p, host.me())));
  }

  private taxi(): Page {
    const { host } = this;
    return this.seeker('Taxi', '#d9a02c', () => [], (p) => {
      const said = host.taxi(p, p.name);
      this.phone.toast(said);
    }, (p) => euros(host.taxiPrice(p)));
  }

  private buses(): Page {
    const { host } = this;
    return {
      title: 'Buses', tone: '#4c7a4a', live: 2,
      body: () => [label('Paradas cercanas'), ...host.stops().map((s) => row({ title: s.name, sub: `${s.next} Líneas: ${s.lines.join(', ')}`, end: metres(s.metres) }, () => { host.guide(s.at, s.name); this.phone.toast('Parada marcada en el mapa.'); }))],
    };
  }

  // ------------------------------------------------------------------- banco

  private bank(): Page {
    const { host } = this;
    return {
      title: 'Banco', tone: '#2f6f73', live: 1,
      body: () => {
        const { came, went } = host.ledger.sums;
        return [
          h('div.ph-balance', {}, h('span', {}, 'Caja Encina'), h('b', {}, euros(host.money())), h('small', {}, `Ha entrado ${euros(came)} · ha salido ${euros(went)}`)), label('Movimientos'),
          ...host.ledger.moves.map((m) => h('div.ph-line', {}, h('span', {}, h('b', {}, m.concept), h('small', {}, m.at)), h(m.amount > 0 ? 'em.plus' : 'em', {}, `${m.amount > 0 ? '+' : '−'}${euros(Math.abs(m.amount))}`))),
          host.ledger.moves.length === 0 ? para('Aún no has gastado nada. Se nota.') : null,
        ];
      },
    };
  }

  // --------------------------------------------------------------- navegador

  private browser(): Page {
    let text = '';
    const input = h('input.ph-input', { type: 'text', placeholder: 'Viajes, citas, chistes…', ariaLabel: 'Dirección', tabIndex: -1 });
    const list = h('div');
    const owl = h('i');
    owl.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${OWL}</svg>`;
    const logo = h('div.ph-logo', {}, owl, 'búho');
    const site = (s: Site): HTMLElement => row({ lead: emblem(s), title: s.name, sub: `${s.url} · ${s.about}` }, () => this.phone.go(this.site(s)));
    const fill = (): void => {
      if (!text) {
        list.replaceChildren(...this.portal((word) => { input.value = text = word; fill(); }));
        return;
      }
      const sites = findSites(text);
      const places = this.host.find(text).slice(0, 6);
      list.replaceChildren(...sites.map(site), ...places.map((p) => row({ lead: appIcon('map', '#c78a2c'), title: p.name, sub: 'Cómo llegar', end: metres(far(p, this.host.me())) }, () => { this.host.guide(p, p.name); this.phone.toast(`Ruta a ${p.name}.`); })),
        ...(sites.length + places.length === 0 ? [para(`Sin resultados para «${text}». Prueba con menos palabras.`)] : []));
    };
    input.addEventListener('input', () => { text = input.value; fill(); });
    input.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter') return;
      input.blur();
      const [only] = findSites(text);
      if (only && only.url === text.trim().toLowerCase()) this.phone.go(this.site(only));
      else this.phone.render();
    });
    return { title: 'Navegador', tone: '#7a5ba6', body: () => { fill(); return [logo, input, list]; } };
  }

  /** Portada del navegador: lo de hoy, todas las webs y un anuncio. */
  private portal(search: (word: string) => void): HTMLElement[] {
    const { host } = this;
    const open = (id: string): void => { host.sound('tap'); this.phone.go(this.site(SITES.find((s) => s.id === id)!)); };
    const now = forecast(host.hour());
    const [story] = host.news();
    this.browsed += 1;
    const ad = adFor('', this.browsed);
    return [
      h('div.pt-chips', {}, ...SEARCHES.map((w) => h('button', { type: 'button', tabIndex: -1, onclick: () => search(w) }, w))),
      h('div.pt-top', {},
        h('button.pt-story', { type: 'button', tabIndex: -1, onclick: () => open('news') }, hero('news'), h('span', {}, h('small', {}, 'El Adarve Digital'), h('b', {}, story?.title ?? 'Las cigüeñas adelantan la mudanza'))),
        h('button.pt-sky', { type: 'button', tabIndex: -1, onclick: () => open('weather') }, hero('weather'), h('span', {}, h('b', {}, `${now.degrees}°`), h('small', {}, 'Cáceres')))),
      label('Todas las webs'),
      h('div.pt-grid', {}, ...SITES.map((s) => h('button', { type: 'button', tabIndex: -1, onclick: () => open(s.id) }, emblem(s), h('small', {}, s.name)))),
      h('button.cv-ad', { type: 'button', tabIndex: -1, onclick: () => open(ad.to) }, h('u', {}, 'Publicidad'), h('span', { style: `--hue:${ad.hue}` }, h('b', {}, ad.big), h('small', {}, ad.small))),
    ];
  }

  private site(s: Site): Page {
    const { host } = this;
    if (s.id === 'used') {
      const shop = this.shop(s.name, s.color, host.shops.used, s.name);
      return this.web.open(s, () => ({ ...shop, body: () => [h('div.ph-url', {}, `${s.url}/vender`), para('Tasación al momento. Recogemos el vehículo donde lo hayas dejado.'), ...shop.body()] }));
    }
    if (s.id !== 'council') return this.web.open(s);
    return this.web.open(s, () => this.web.frame(s, () => {
      const licences = host.licences();
      return [h('h2', {}, 'Tus licencias de armas'), ...licences.map((l) => h('div.web-post', {}, h('b', {}, l.serial), para(l.name))), licences.length === 0 ? para('No consta ninguna a tu nombre.') : null,
        h('h2', {}, 'Situación con la policía'), para(host.stars() > 0 ? 'Consta una orden de busca. Acuda a comisaría o llame al 112.' : 'Sin asuntos pendientes. Enhorabuena, es más raro de lo que parece.'),
        h('h2', {}, 'Cita previa'), para('No quedan citas hasta el año que viene. Vuelva a intentarlo a las 9:00, como todo el mundo.')];
    }));
  }

  // ------------------------------------------------------- cámara, fotos y red

  private camera(): Page {
    const { host } = this;
    const canvas = h('canvas.ph-finder', { width: 540, height: 720 });
    const shoot = (): void => {
      if (this.photos.length >= PHOTOS_MAX) this.photos.pop();
      this.photos = [{ src: canvas.toDataURL('image/jpeg', 0.88), where: host.street(host.me()), at: host.clock(), likes: 0, posted: false }, ...this.photos];
      host.sound('shutter');
      canvas.classList.remove('flash');
      void canvas.offsetWidth;
      canvas.classList.add('flash');
      this.phone.toast('Guardada en Fotos.');
    };
    const zoom = (by: number): void => { this.zoom = Math.min(4, Math.max(1, this.zoom * by)); };
    return {
      title: 'Cámara', bare: 'ph-camera', first: 1,
      enter: () => { this.finder = canvas; host.pose('film'); },
      leave: () => { this.finder = null; host.pose('phone'); },
      key: (code) => {
        if (code === 'ArrowUp') zoom(1.2);
        else if (code === 'ArrowDown') zoom(1 / 1.2);
        else return false;
        return true;
      },
      body: () => [canvas, h('div.ph-shutters', {}, btn('ph-chip', () => this.phone.go(this.gallery()), 'Fotos'), btn('ph-shutter', shoot, ''), h('div.ph-zoom', {}, btn('ph-chip', () => zoom(1 / 1.3), '−'), btn('ph-chip', () => zoom(1.3), '+')))],
    };
  }

  private gallery(): Page {
    return {
      title: 'Fotos', tone: '#3f8a7a',
      body: () => (this.photos.length === 0 ? [para('Aún no has hecho ninguna foto.')] : [h('div.ph-photos', {}, ...this.photos.map((p) => btn('ph-photo', () => this.phone.go(this.photo(p)), h('img', { src: p.src, alt: p.where }))))]),
    };
  }

  private photo(p: Photo): Page {
    return {
      title: p.where, tone: '#3f8a7a',
      body: () => [h('img.ph-full', { src: p.src, alt: p.where }), para(`${p.where}, ${p.at}`),
        p.posted ? null : btn('ph-main', () => { p.posted = true; this.phone.toast('Publicada en Corrillo.'); this.admire(p); this.phone.render(); }, 'Publicar en Corrillo'),
        btn('ph-main.soft', () => { this.photos = this.photos.filter((o) => o !== p); this.phone.back(); }, 'Borrar')],
    };
  }

  /** Los me gusta van cayendo poco a poco. */
  private admire(p: Photo): void {
    let left = 5 + Math.floor(Math.random() * 6);
    const drop = (): void => {
      p.likes += 1 + Math.floor(Math.random() * 9);
      this.phone.render();
      if ((left -= 1) > 0) this.host.after(2 + Math.random() * 9, drop);
    };
    this.host.after(3, drop);
  }

  private social(): Page {
    const heart = (key: string, n: number): HTMLElement => btn(this.liked.has(key) ? 'ph-like.now' : 'ph-like', () => {
      if (!this.liked.delete(key)) this.liked.add(key);
      this.phone.render();
    }, `♥ ${n + Number(this.liked.has(key))}`);
    const posts = this.host.posts();
    return {
      title: 'Corrillo', tone: '#4a62a8', live: 3,
      body: () => [
        ...this.photos.filter((p) => p.posted).map((p) => h('article.ph-post', {}, h('header', {}, face('Yo', '#c8553a'), h('b', {}, 'Tú')), h('img.ph-full', { src: p.src, alt: p.where }), para(p.where), h('small', {}, `♥ ${p.likes}`))),
        ...posts.map(({ who, text }) => h('article.ph-post', {}, h('header', {}, face(who), h('b', {}, who)), para(text), heart(text, 3 + ((text.length * 7) % 60)))),
      ],
    };
  }

  // ------------------------------------------------------------------ ajustes

  private settings(): Page {
    return {
      title: 'Ajustes', tone: '#6d6a68',
      body: () => [
        row({ title: 'Silencio', sub: 'Los mensajes llegan sin sonar.', end: this.silent ? 'Sí' : 'No' }, () => { this.silent = !this.silent; this.save(); }),
        label('Fondo de pantalla'),
        h('div.ph-walls', {}, ...(Object.keys(WALLS) as Wall[]).map((w) => btn(w === this.wall ? 'ph-wall.now' : 'ph-wall', () => { this.wall = w; this.save(); }, h('i', { style: `background:${WALLS[w]}` }), w))),
      ],
    };
  }

  private save(): void {
    this.store.setItem('cta-fondo', this.wall);
    this.store.setItem('cta-silencio', this.silent ? '1' : '0');
    this.phone.root.style.setProperty('--wall', WALLS[this.wall]);
    this.phone.render();
  }
}
