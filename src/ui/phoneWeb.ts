import {
  clicks, DATE_COST, FEES, FLIRT, FLIRT_COST, horoscope, JOKES, matches, MONOLOGUES, QUIZ, quote, RETORTS, SEATS, SIGNS, SINGLES, SPAM, TEASES, THREADS, TRIPS, verdict, VIDEOS,
  type Scenery, type Single, type Trip,
} from '../game/web';
import { adFor, COVERS } from '../game/covers';
import { forecast, type Story } from '../game/phone';
import { h } from './dom';
import type { Body, Page, Phone } from './phone';
import { SITES, siteText, type Site } from './phoneSites';
import { EMBLEM, HERO } from './webArt';

/** Lo que las webs piden al juego. */
export interface WebHost {
  /** Cobra; `false` si no llega. */
  pay(euros: number, concept: string): boolean;
  /** Se va de viaje. Devuelve por qué no puede, o `null` si se va. */
  travel(trip: Trip, nights: number, euros: number): string | null;
  /** Manda un mensaje al móvil al cabo de unos segundos. */
  message(seconds: number, from: string, text: string): void;
  sound(name: 'ping' | 'tap'): void;
  hour(): number;
  news(): Story[];
}

const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
const btn = (cls: string, act: () => void, ...children: (Node | string | null)[]): HTMLButtonElement => h(`button.${cls}`, { type: 'button', tabIndex: -1, onclick: act }, ...children);
const para = (text: string, cls = ''): HTMLElement => h('p', { className: cls }, text);

function svg(cls: string, box: string, inner: string): HTMLElement {
  const node = h('i', { className: cls });
  node.innerHTML = `<svg viewBox="${box}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
  return node;
}

const SCENES: Record<Scenery, string> = {
  sea: '<path fill="#8fd0e8" d="M0 0h160v90H0z"/><circle cx="122" cy="22" r="11" fill="#ffe9a3"/><path fill="#2a86ab" d="M0 48h160v42H0z"/><path fill="#4aa6c4" d="M0 56q20-5 40 0t40 0 40 0 40 0v6q-20 5-40 0t-40 0-40 0-40 0z"/><path fill="#ecd29a" d="M0 90V76q50-14 160 2v12z"/><path fill="#d9503f" d="M38 62q14-14 28 0z"/><path stroke="#6b4a30" stroke-width="2" d="M52 56v24"/>',
  city: '<path fill="#f2b887" d="M0 0h160v90H0z"/><circle cx="34" cy="30" r="12" fill="#fff0c4"/><path fill="#b9715a" d="M0 90V50h16V38h14v14h18V30l8-10 8 10v26h16V42h20v12h14V34h14v18h16v-8h16v46z"/><path fill="#7c4238" d="M0 90V66h22v-8h20v12h24V60h16v10h26V62h20v8h32v20z"/><path fill="#ffdf95" d="M8 72h4v5H8zM28 64h4v5h-4zM50 76h4v5h-4zM72 66h4v5h-4zM96 76h4v5h-4zM114 68h4v5h-4zM138 76h4v5h-4z"/>',
  peaks: '<path fill="#a9cfe4" d="M0 0h160v90H0z"/><path fill="#6f8aa0" d="m0 70 34-42 26 26 30-40 40 48 30-20v48H0z"/><path fill="#f3f7fa" d="m34 28 10 11-7 4-5-3-7 2zm56-14 12 15-8 3-5-5-9 5z"/><path fill="#5b7f4a" d="M0 90V74q40-14 80-4t80-4v24z"/>',
  field: '<path fill="#cfe3e6" d="M0 0h160v90H0z"/><circle cx="126" cy="20" r="9" fill="#ffe7a6"/><path fill="#b9b46a" d="M0 90V52q40-12 84-4t76-6v48z"/><path fill="#8f9450" d="M0 90V70q50-10 160 2v18z"/><path stroke="#5a4630" stroke-width="3" d="M40 62V48M100 66V50"/><circle cx="40" cy="42" r="10" fill="#56703a"/><circle cx="100" cy="43" r="12" fill="#4b6634"/>',
};
const scene = (kind: Scenery): HTMLElement => svg('web-scene', '0 0 160 90', SCENES[kind]);

/** Emblema de una web, en blanco sobre su color. */
export const emblem = (s: Site, cls = 'web-emblem'): HTMLElement => {
  const node = svg(cls, '0 0 48 48', EMBLEM[s.id]!);
  node.style.background = s.color;
  return node;
};
export const hero = (id: string): HTMLElement => svg('web-scene', '0 0 320 180', HERO[id]!);
const slug = (text: string): string => `/${text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-')}`;

const SKIN = ['#f0c9a4', '#d9a27a', '#b87b55', '#f5d6b8'];
const HAIR = ['#2d211c', '#6b4226', '#a56a34', '#8d8a86', '#c9a25a'];
const CLOTH = ['#7a3b4a', '#2f5d6e', '#5b6e3a', '#8a5a2a', '#4a4a72'];
/** Retrato sencillo; el mismo número da siempre la misma cara. */
function portrait(n: number, age: number): HTMLElement {
  const [skin, hair, cloth] = [SKIN[n % SKIN.length]!, age > 55 ? HAIR[3]! : HAIR[(n * 3) % 5 === 3 ? 0 : (n * 3) % 5]!, CLOTH[(n * 2) % CLOTH.length]!];
  const long = n % 2 === 0;
  return svg('web-face', '0 0 100 100', `<path fill="hsl(${(n * 67) % 360} 32% 72%)" d="M0 0h100v100H0z"/>${long ? `<path fill="${hair}" d="M24 46c0-40 52-40 52 0v34H24z"/>` : ''}<path fill="${cloth}" d="M10 100c0-24 18-30 40-30s40 6 40 30z"/><path fill="${skin}" d="M42 60h16v14q-8 7-16 0z"/><ellipse cx="50" cy="45" rx="20" ry="24" fill="${skin}"/><path fill="${hair}" d="M28 44c-3-34 47-34 44 0-4-14-14-18-22-18s-18 4-22 18z"/><circle cx="42" cy="45" r="2.4" fill="#2a2220"/><circle cx="58" cy="45" r="2.4" fill="#2a2220"/><path d="M37 39q5-3 9 0M54 39q5-3 9 0" stroke="${hair}" stroke-width="2" fill="none"/><path d="M42 56q8 7 16 0" stroke="#8a3a34" stroke-width="2.4" fill="none" stroke-linecap="round"/>${n % 3 === 1 ? '<path d="M35 45a7 7 0 1 0 14 0 7 7 0 1 0-14 0M51 45a7 7 0 1 0 14 0 7 7 0 1 0-14 0" fill="none" stroke="#332c2a" stroke-width="1.6"/>' : ''}`);
}

/** Webs con botones del navegador: viajes, citas, humor… Cada una guarda por dónde se iba hasta que se cierra el juego. */
export class Web {
  private readonly passed = new Set<string>();
  private readonly liked: Single[] = [];
  private readonly rated = { good: 0, bad: 0 };
  private readonly day = Math.floor(Math.random() * 365);
  private adult = false;
  private popped = false;
  /** Visitas a portadas: hace rodar los anuncios. */
  private visits = Math.floor(Math.random() * 8);

  constructor(private readonly host: WebHost, private readonly phone: () => Phone) {}

  /** Portada de una web. `inner` es la página de dentro de las que se montan fuera de aquí. */
  open(s: Site, inner?: () => Page): Page {
    const enter = inner ?? this.inside(s);
    return this.cover(s, enter);
  }

  private inside(s: Site): () => Page {
    switch (s.id) {
      case 'travel': return () => this.travel(s);
      case 'dates': return () => this.dates(s);
      case 'cheeky': return () => this.cheeky(s);
      case 'jokes': return () => this.jokes(s);
      case 'stars': return () => this.stars(s);
      case 'quiz': return () => this.quiz(s);
      case 'forum': return () => this.forum(s);
      case 'videos': return () => this.videos(s);
      default: return () => this.text(s, slug(COVERS[s.id]!.main), siteText(s.id, { hour: this.host.hour(), news: this.host.news() }));
    }
  }

  /** Página de solo texto: `# ` es un titular. */
  text(s: Site, path: string, lines: readonly string[]): Page {
    return this.frame(s, () => lines.map((t) => (t.startsWith('# ') ? h('h2', {}, t.slice(2)) : para(t))), {}, path);
  }

  frame(s: Site, body: () => Body, more: Partial<Page> = {}, path = slug(COVERS[s.id]!.main)): Page {
    const [one, two] = COVERS[s.id]!.brand;
    return { title: s.name, tone: s.color, ...more, body: () => [h('div', { className: `web web-${s.id}` }, h('div.ph-url', {}, `${s.url}${path}`), h('div.cv-mini', {}, emblem(s), h('b', {}, one, h('i', {}, two))), ...body())] };
  }

  // --------------------------------------------------------------- portadas

  private cover(s: Site, enter: () => Page): Page {
    const c = COVERS[s.id]!;
    const visit = this.visits;
    this.visits += 1;
    const go = (): void => this.from(s, enter());
    const ad = adFor(s.id, visit);
    const to = SITES.find((o) => o.id === ad.to)!;
    const [one, two] = c.brand;
    return {
      title: s.name, tone: s.color,
      body: () => [h('div', { className: `web web-${s.id} cv` },
        h('div.ph-url', {}, s.url),
        h('header.cv-top', {}, emblem(s), h('div', {}, h('b.cv-brand', {}, one, h('i', {}, two)), h('small', {}, c.claim))),
        h('nav.cv-nav', {}, btn('cv-tab.now', go, c.main), ...c.tabs.map((t) => btn('cv-tab', () => this.from(s, this.text(s, slug(t.name), [`# ${t.title}`, ...t.lines])), t.name))),
        c.headline ? h('div.cv-hero', {}, hero(s.id), h('div', {}, h('b', {}, c.headline), h('small', {}, c.lead), btn('cv-cta', go, c.cta))) : null,
        ...this.featured(s, go),
        btn('cv-ad', () => { this.host.sound('tap'); this.phone().go(this.open(to)); }, h('u', {}, 'Publicidad'), emblem(to), h('span', { style: `--hue:${ad.hue}` }, h('b', {}, ad.big), h('small', {}, ad.small))),
        h('div.cv-boasts', {}, ...c.boasts.map(([n, what]) => h('div', {}, h('b', {}, n), h('small', {}, what)))),
        h('h2', {}, 'Lo que dicen'),
        ...c.reviews.map((r) => h('div.cv-review', {}, h('em', {}, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), para(`«${r.text}»`), h('small', {}, `— ${r.who}`))),
        h('footer.cv-foot', {}, c.small, h('span', {}, `Visitas: ${String(48213 + SITES.indexOf(s) * 7919 + visit).padStart(7, '0')}`)),
      )],
    };
  }

  /** Lo que cada web saca en su portada. */
  private featured(s: Site, go: () => void): Body {
    const { host } = this;
    switch (s.id) {
      case 'travel': return [h('h2', {}, 'Ofertas que caducan mientras lees'), h('div.cv-shelf', {}, ...TRIPS.slice(0, 4).map((t) => btn('cv-offer', () => this.from(s, this.trip(s, t)), scene(t.scenery), h('b', {}, t.name), h('small', {}, h('s', {}, euros(Math.round(t.fare * 2.7))), ` ${euros(t.fare)}`))))];
      case 'dates': return [h('h2', {}, 'Cerca de ti, y sin planes'), h('div.cv-faces', {}, ...SINGLES.slice(0, 6).map((o, i) => btn('web-mini', go, portrait(i, o.age), `${o.name}, ${o.age}`)))];
      case 'cheeky': return [h('h2', {}, 'Lo más visto con la luz apagada'), ...TEASES.slice(0, 3).map((t, i) => btn('web-tease', go, h('i', { style: `--hue:${(i * 47 + 320) % 360}` }, '+18'), h('b', {}, t.bait)))];
      case 'jokes': return [h('h2', {}, 'El chiste del día'), btn('web-joke', go, h('b', {}, JOKES[this.day % JOKES.length]!.ask), h('small', {}, 'Entra para saber cómo acaba')), h('h2', {}, 'En cartel'), h('div.cv-shelf', {}, ...MONOLOGUES.slice(0, 2).map((m) => btn('cv-offer.poster', () => this.from(s, this.show(s, m.title, m.by, m.lines, 'city', '/monologos')), h('b', {}, m.title), h('small', {}, m.by))))];
      case 'videos': return [h('h2', {}, 'Para ti'), h('div.cv-shelf', {}, ...VIDEOS.slice(0, 4).map((v, i) => btn('cv-offer', () => this.from(s, this.show(s, v.title, `${v.by} · ${v.views} visitas`, v.lines, v.scenery, `/ver/${i + 1}`)), scene(v.scenery), h('b', {}, v.title), h('small', {}, `${v.views} visitas`))))];
      case 'news': return this.frontPage(s, go);
      case 'used': return [h('h2', {}, 'Compramos de todo'), h('div.cv-grid', {}, ...['Utilitarios', 'Deportivos', 'Furgonetas', 'Motos'].map((t, i) => btn('cv-tile', go, h('b', {}, t), h('small', {}, ['Con o sin puertas', 'Cuanto antes, mejor', 'Con o sin mudanza dentro', 'Casco no incluido'][i]!))))];
      case 'council': return [h('h2', {}, '¿Qué necesita?'), h('div.cv-grid', {}, ...[['Licencias', 'Consulte las suyas'], ['Situación policial', 'Mejor saberlo'], ['Cita previa', 'Ja'], ['Padrón', 'Demuestre que existe']].map(([t, n]) => btn('cv-tile', go, h('b', {}, t!), h('small', {}, n!))))];
      case 'history': return [h('h2', {}, 'Paradas del paseo'), h('div.cv-grid', {}, ...[['Norba Caesarina', 'Siglo I a. C.'], ['La muralla', 'Siglo XII'], ['Arco de la Estrella', 'Siglo XVIII'], ['Patrimonio', '1986']].map(([t, n]) => btn('cv-tile', go, h('b', {}, t!), h('small', {}, n!))))];
      case 'recipes': return [h('h2', {}, 'En el fuego ahora mismo'), h('div.cv-grid', {}, ...[['Migas', 'Media hora removiendo'], ['Patatas revolconas', 'Con sus torreznos']].map(([t, n]) => btn('cv-tile', go, h('b', {}, t!), h('small', {}, n!)))), h('div.cv-note', {}, 'Truco de hoy: si se pega, di que es el tostado.')];
      case 'weather': {
        const hour = host.hour();
        const now = forecast(hour);
        return [h('div.cv-hero.cv-now', {}, hero('weather'), h('div', {}, h('b', {}, `${now.degrees}°`), h('small', {}, now.text), btn('cv-cta', go, COVERS.weather!.cta))),
          h('div.cv-hours', {}, ...[2, 4, 6, 8, 10].map((n) => { const at = Math.floor(hour + n) % 24; return h('div', {}, h('small', {}, `${at}:00`), h('b', {}, `${forecast(at).degrees}°`)); }))];
      }
      case 'storks': return [h('h2', {}, 'Chat del directo'), ...['¿Eso es un ala o una bolsa?', 'Llevo aquí desde el desayuno.', 'Shhh.'].map((t, i) => h('div.web-post', {}, h('b', {}, ['nuevo_en_el_nido', 'paciencia_infinita', 'tejados_y_mas'][i]!), para(t)))];
      case 'stars': return [h('h2', {}, 'Elige tu signo'), h('div.web-signs', {}, ...SIGNS.map((n, i) => btn('web-chip', () => this.from(s, this.stars(s, i)), n)))];
      case 'quiz': return [h('h2', {}, 'La pregunta de hoy'), btn('web-joke', go, h('b', {}, QUIZ[this.day % QUIZ.length]!.ask), h('small', {}, 'Contesta en el concurso'))];
      case 'forum': return [h('h2', {}, 'Ardiendo ahora'), ...THREADS.slice(0, 3).map((t, i) => btn('web-pick', () => this.from(s, this.thread(s, i)), h('b', {}, t.title), h('small', {}, `${t.posts.length} respuestas · ${t.posts[0]![0]}`)))];
      default: return [];
    }
  }

  /** Primera página del periódico, con lo que ha pasado en la partida. */
  private frontPage(s: Site, go: () => void): Body {
    const lines = siteText('news', { hour: this.host.hour(), news: this.host.news() });
    const stories = lines.flatMap((t, i) => (t.startsWith('# ') ? [[t.slice(2), lines[i + 1] ?? ''] as const] : []));
    const [first, ...rest] = stories;
    return [
      h('div.cv-date', {}, h('span', {}, 'Edición de la tarde, por la mañana'), h('span', {}, '1,20 €')),
      btn('cv-lead', go, h('b', {}, first![0]), hero('news'), h('small', {}, 'Imagen de archivo. El archivo es de ayer.'), para(first![1])),
      h('div.cv-columns', {}, ...rest.slice(0, 4).map(([t, text]) => h('div', {}, h('b', {}, t), para(text)))),
      btn('web-go', () => this.from(s, this.inside(s)()), COVERS.news!.cta),
    ];
  }

  private again(): void {
    this.phone().render();
  }

  private from(s: Site, page: Page): void {
    this.host.sound('tap');
    this.phone().go({ ...page, tone: s.color });
  }

  // ---------------------------------------------------------------- viajes

  private travel(s: Site): Page {
    return this.frame(s, () => [
      h('div.web-hero', {}, scene('sea'), h('b', {}, 'Lejos, barato y con sorpresas')),
      ...TRIPS.map((t) => btn('web-card', () => this.from(s, this.trip(s, t)), scene(t.scenery), h('span', {}, h('b', {}, t.name), h('small', {}, t.pitch)), h('em', {}, `desde ${t.fare}\u00a0€`))),
      para('Vuelamos, rodamos o empujamos, según el día.', 'web-small'),
    ]);
  }

  private trip(s: Site, t: Trip): Page {
    let nights = 2;
    let seat = 1;
    return this.frame(s, () => [
      h('div.web-hero', {}, scene(t.scenery), h('b', {}, t.name)), para(t.pitch), h('h2', {}, 'Noches'),
      h('div.web-chips', {}, ...[1, 2, 4, 7].map((n) => btn(n === nights ? 'web-chip.now' : 'web-chip', () => { nights = n; this.again(); }, String(n)))), h('h2', {}, 'Asiento'),
      ...SEATS.map((o, i) => btn(i === seat ? 'web-pick.now' : 'web-pick', () => { seat = i; this.again(); }, h('b', {}, o.name), h('small', {}, o.note))), para(FEES, 'web-small'),
    ], {
      foot: () => {
        const price = quote(t, nights, SEATS[seat]!);
        return [btn('ph-main', () => {
          const no = this.host.travel(t, nights, price);
          if (no) this.phone().toast(no);
        }, `Reservar y salir ya · ${euros(price)}`)];
      },
    }, `/${t.id}`);
  }

  // ----------------------------------------------------------------- citas

  private dates(s: Site): Page {
    let flash = '';
    return this.frame(s, () => {
      const next = SINGLES.find((o) => !this.passed.has(o.id));
      const mine = this.liked.length > 0 ? [h('h2', {}, 'Te corresponden'), h('div.web-row', {}, ...this.liked.map((o) => btn('web-mini', () => this.from(s, this.flirt(s, o)), portrait(SINGLES.indexOf(o), o.age), o.name)))] : [];
      if (!next) return [...mine, para('No queda nadie más a menos de 50 km. Has agotado la provincia.'), btn('web-go', () => { for (const o of SINGLES) if (!this.liked.includes(o)) this.passed.delete(o.id); this.again(); }, 'Volver a mirar con mejores ojos')];
      const choose = (yes: boolean): void => {
        this.passed.add(next.id);
        flash = '';
        if (yes && matches(next, Math.random())) {
          this.liked.push(next);
          this.host.sound('ping');
          flash = `¡${next.name} también te ha dicho que sí!`;
        } else if (yes) flash = `${next.name} ha preferido lavarse el pelo.`;
        this.again();
      };
      return [
        flash ? h('div.web-flash', {}, flash) : null,
        h('div.web-profile', {}, portrait(SINGLES.indexOf(next), next.age), h('b', {}, `${next.name}, ${next.age}`), h('small', {}, next.job), para(next.bio)),
        h('div.web-pair', {}, btn('web-no', () => choose(false), '✕ Paso'), btn('web-yes', () => choose(true), '♥ Me gusta')), ...mine,
      ];
    });
  }

  private flirt(s: Site, o: Single): Page {
    const said: { text: string; mine: boolean }[] = [{ text: o.hello, mine: false }];
    let left = [...o.replies];
    let score = 0;
    let over = false;
    return this.frame(s, () => [
      h('div.web-who', {}, portrait(SINGLES.indexOf(o), o.age), h('b', {}, `${o.name}, ${o.age}`)),
      ...said.map(({ text, mine }) => h(mine ? 'div.ph-bubble.mine' : 'div.ph-bubble', {}, text)),
      ...(over ? [] : left.map((r) => btn('web-pick', () => {
        said.push({ text: r[0], mine: true }, { text: r[1], mine: false });
        score += r[2];
        left = left.filter((k) => k !== r);
        if (r[2] <= -2) over = true;
        this.phone().render(true);
      }, r[0]))),
      over ? para(`${o.name} ha salido de la conversación.`, 'web-small') : null,
      !over && left.length < 3 ? btn('web-go', () => {
        if (!this.host.pay(DATE_COST, `Cita con ${o.name}`)) {
          this.phone().toast('Sin dinero no hay cañas.');
          return;
        }
        over = true;
        const well = clicks(score, Math.random());
        said.push({ text: '¿Tomamos algo?', mine: true }, { text: 'Venga, va. Ahora te escribo.', mine: false });
        this.host.message(9, o.name, well ? o.date : o.bad);
        this.host.message(15, o.name, well ? 'Me lo he pasado muy bien. ¿Repetimos?' : 'Creo que es mejor que quedemos como contactos bloqueados.');
        this.phone().render(true);
      }, `Quedar a tomar algo · ${euros(DATE_COST)}`) : null,
    ], { fromEnd: true }, `/${o.id}`);
  }

  // ------------------------------------------------------------- picardías

  private cheeky(s: Site): Page {
    const seen = new Set<number>();
    const gate = (): Body => [
      h('div.web-gate', {}, h('b', {}, '+18'), h('h2', {}, '¿Eres mayor de edad?'), para('Esta página contiene titulares muy subidos de tono. Lo de dentro, ya tal.'),
        btn('web-go', () => { this.adult = true; this.again(); }, 'Sí, y tengo una edad'), btn('web-pick', () => { this.phone().back(); this.phone().toast('Vuelve cuando te afeites.'); }, 'No')),
    ];
    return this.frame(s, () => (!this.adult ? gate() : [
      !this.popped ? h('div.web-popup', {}, h('b', {}, '¡Eres el visitante 1.000.000!'), para('Has ganado un premio irrepetible, como los otros 999.999.'), h('div.web-pair', {},
        btn('web-no', () => { this.popped = true; this.again(); }, 'Cerrar'),
        btn('web-yes', () => {
          this.popped = true;
          SPAM.forEach(([from, text], i) => this.host.message(6 + i * 11, from, text));
          this.phone().toast('Gracias por tus datos. Todos.');
          this.again();
        }, 'Reclamar'))) : null,
      btn('web-card.live', () => this.from(s, this.hotline(s)), portrait(4, 38), h('span', {}, h('b', {}, 'Candela, 38 · EN DIRECTO'), h('small', {}, `Te cuenta lo que quieras. ${euros(FLIRT_COST)} la pregunta.`))),
      ...TEASES.map((t, i) => (seen.has(i)
        ? h('div.web-truth', {}, h('b', {}, t.bait), para(t.truth))
        : btn('web-tease', () => { seen.add(i); this.host.sound('tap'); this.again(); }, h('i', { style: `--hue:${(i * 47) % 360}` }, '+18'), h('b', {}, t.bait)))),
      para('Todas las personas de esta web son adultas y están muy abrigadas.', 'web-small'),
    ]));
  }

  private hotline(s: Site): Page {
    const said: { text: string; mine: boolean }[] = [{ text: 'Hola, cielo. Qué calor hace, ¿no? Es la vitro, que la he dejado puesta.', mine: false }];
    let left = [...FLIRT];
    return this.frame(s, () => [
      h('div.web-who', {}, portrait(4, 38), h('b', {}, 'Candela, 38')),
      ...said.map(({ text, mine }) => h(mine ? 'div.ph-bubble.mine' : 'div.ph-bubble', {}, text)),
      ...left.map((r) => btn('web-pick', () => {
        if (!this.host.pay(FLIRT_COST, 'Servicios de compañía telefónica')) {
          this.phone().toast('Sin saldo no hay pasión.');
          return;
        }
        said.push({ text: r[0], mine: true }, { text: r[1], mine: false });
        left = left.filter((k) => k !== r);
        this.phone().render(true);
      }, `${r[0]} · ${euros(FLIRT_COST)}`)),
      left.length === 0 ? para('Candela te ha colgado. Se le quemaban las lentejas.', 'web-small') : null,
    ], { fromEnd: true }, '/candela');
  }

  // ----------------------------------------------------------------- humor

  private jokes(s: Site): Page {
    let at = Math.floor(Math.random() * JOKES.length);
    let told = false;
    const next = (): void => { at = (at + 1) % JOKES.length; told = false; this.again(); };
    return this.frame(s, () => {
      const joke = JOKES[at]!;
      return [
        h('div.web-joke', {}, h('b', {}, joke.ask), told ? para(joke.answer) : null),
        ...(told ? [h('div.web-pair', {}, btn('web-no', () => { this.rated.bad += 1; next(); }, 'Ni gracia'), btn('web-yes', () => { this.rated.good += 1; next(); }, 'Me he reído'))] : [btn('web-go', () => { told = true; this.again(); }, '¿Y qué más?')]),
        para(`Llevas ${this.rated.good} risas y ${this.rated.bad} suspiros.`, 'web-small'), h('h2', {}, 'Monólogos'),
        ...MONOLOGUES.map((m) => btn('web-pick', () => this.from(s, this.show(s, m.title, m.by, m.lines, 'city', '/monologos')), h('b', {}, m.title), h('small', {}, m.by))),
      ];
    });
  }

  /** Vídeo o monólogo: los subtítulos van pasando solos. */
  private show(s: Site, title: string, by: string, lines: readonly string[], kind: Scenery, path: string): Page {
    let at = -1;
    return this.frame(s, () => {
      // Se repinta cada vez que toca la frase siguiente.
      at = Math.min(lines.length, at + 1);
      const over = at >= lines.length;
      const bar = h('u');
      bar.style.width = `${Math.round((Math.min(at + 1, lines.length) / lines.length) * 100)}%`;
      return [
        h('div.web-player', {}, scene(kind), h('span', {}, over ? '(Fin. Aplausos.)' : lines[at]!), h('i', {}, bar)), h('h2', {}, title), h('small', {}, by),
        over ? btn('web-go', () => { at = -1; this.again(); }, 'Verlo otra vez') : null,
      ];
    }, { live: 3 }, path);
  }

  private videos(s: Site): Page {
    return this.frame(s, () => VIDEOS.map((v, i) => btn('web-video', () => this.from(s, this.show(s, v.title, `${v.by} · ${v.views} visitas`, v.lines, v.scenery, `/ver/${i + 1}`)), scene(v.scenery), h('b', {}, v.title), h('small', {}, `${v.by} · ${v.views} visitas`))));
  }

  // ------------------------------------------------- horóscopo, test y foro

  private stars(s: Site, picked = -1): Page {
    let sign = picked;
    return this.frame(s, () => {
      const said = sign < 0 ? null : horoscope(sign, this.day);
      return [
        para('Predicciones hechas a ojo desde un balcón de Aldea Moret.'), h('div.web-signs', {}, ...SIGNS.map((n, i) => btn(i === sign ? 'web-chip.now' : 'web-chip', () => { sign = i; this.again(); }, n))),
        ...(said ? [h('h2', {}, `${SIGNS[sign]} ${'★'.repeat(said.stars)}${'☆'.repeat(5 - said.stars)}`), para(`Amor: ${said.love}`), para(`Dinero: ${said.cash}`), para(said.fate)] : []),
      ];
    });
  }

  private quiz(s: Site): Page {
    let at = 0;
    let right = 0;
    let chosen = -1;
    return this.frame(s, () => {
      const q = QUIZ[at];
      if (!q) return [h('div.web-gate', {}, h('b', {}, `${right}/${QUIZ.length}`), para(verdict(right)), btn('web-go', () => { at = right = 0; chosen = -1; this.again(); }, 'Repetir'))];
      return [
        h('small', {}, `Pregunta ${at + 1} de ${QUIZ.length}`), h('h2', {}, q.ask),
        ...q.options.map((o, i) => {
          const b = btn(chosen < 0 ? 'web-pick' : i === q.right ? 'web-pick.good' : i === chosen ? 'web-pick.bad' : 'web-pick', () => {
            chosen = i;
            if (i === q.right) right += 1;
            this.again();
          }, o);
          b.disabled = chosen >= 0;
          return b;
        }),
        ...(chosen < 0 ? [] : [para(q.note), btn('web-go', () => { at += 1; chosen = -1; this.phone().render(true); }, 'Siguiente')]),
      ];
    });
  }

  private forum(s: Site): Page {
    return this.frame(s, () => THREADS.map((t, i) => btn('web-pick', () => this.from(s, this.thread(s, i)), h('b', {}, t.title), h('small', {}, `${t.posts.length} respuestas · ${t.posts[t.posts.length - 1]![0]}`))));
  }

  private thread(s: Site, i: number): Page {
    const { title, posts } = THREADS[i]!;
    const mine: string[] = [];
    return this.frame(s, () => [
      h('h2', {}, title), ...[...posts, ...mine.map((text) => ['tú', text] as const)].map(([who, text]) => h('div.web-post', {}, h('b', {}, who), para(text))),
      ...RETORTS.filter((r) => !mine.includes(r)).map((r) => btn('web-chip', () => {
        mine.push(r);
        this.phone().toast(mine.length > 2 ? 'El moderador te está mirando.' : 'Publicado.');
        this.again();
      }, r)),
    ], {}, `/hilo/${i + 1}`);
  }
}
