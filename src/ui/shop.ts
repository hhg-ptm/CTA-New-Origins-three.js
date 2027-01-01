import { h, keycap, put } from './dom';

export interface Stat {
  label: string;
  /** De 0 a 1. */
  value: number;
  text: string;
  /** Lo que hay ahora, para enseñar lo que se gana o se pierde. */
  was?: number;
}

export interface Offer {
  id: string;
  name: string;
  image: string;
  price: number;
  text: string;
  stats?: readonly Stat[];
  /** Cuántas se llevan ya, o su número de serie. */
  owned?: string;
  verb: string;
  /** Por qué no se puede; si falta, se puede. */
  blocked?: string;
  /** Texto en lugar del precio («Tuyo»). */
  tag?: string;
  /** Muestra de color junto al nombre: uno, o dos si es perlado. */
  swatch?: readonly number[];
  /** Otra cosa que se puede hacer con él, además de comprarlo. */
  also?: { verb: string; run(): string };
  /** Se prueba al elegirlo, sin comprar. */
  preview?(): void;
  /** Hace la operación y cuenta cómo ha ido. */
  run(): string;
}

export interface ShopTab {
  title: string;
  empty: string;
  /** Lo que se lee a la derecha de la sección: lo que se lleva puesto o desde cuánto cuesta. */
  brief?(): string;
  offers(): Offer[];
  /** Coloca la cámara al entrar en la sección. */
  enter?(): void;
}

/** Rótulo de la casa: el mismo tablero que hay sobre la puerta. */
export interface ShopSign {
  board: number;
  trim: number;
  ink: string;
  font: 'heavy' | 'narrow' | 'serif' | 'hand';
}

export interface ShopSpec {
  name: string;
  line: string;
  sign?: ShopSign;
  tabs: readonly ShopTab[];
  money(): number;
  /** Deja ver la escena al lado para probarse las cosas. */
  live?: boolean;
  /** Coloca la cámara al volver a la lista de secciones. */
  home?(): void;
  /** Deshace lo probado sin comprar. */
  revert?(): void;
  onClose?(): void;
  /** Con una sola sección, a dónde se vuelve con Esc en vez de salir. */
  back?(): void;
}

const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
const priceOf = (offer: Offer): string => offer.tag ?? (offer.price === 0 ? 'Gratis' : euros(offer.price));
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const PLAIN: ShopSign = { board: 0x26241f, trim: 0xc8553a, ink: '#f3ecdd', font: 'narrow' };

/** Una línea de la tarifa: nombre, puntos y precio. */
function line(name: string, value: string, swatch: readonly number[] | undefined, pick: () => void, press: () => void): HTMLButtonElement {
  const chip = swatch ? h('i.shop-chip', { style: `background:${swatch.length > 1 ? `linear-gradient(135deg, ${css(swatch[0]!)} 50%, ${css(swatch[1]!)} 50%)` : css(swatch[0]!)}` }) : null;
  const row: HTMLButtonElement = h('button.shop-row', { type: 'button', role: 'option', onclick: () => (row.classList.contains('picked') ? press() : pick()) }, chip, h('span', {}, name), h('s'), h('b', {}, value));
  return row;
}

/**
 * Mostrador: el rótulo de la casa y, debajo, su tarifa. Con varias secciones se empieza por la lista de ellas.
 * Lo que se prueba se ve en la escena; lo demás, en una etiqueta de cartón con su foto.
 */
export class ShopUi {
  readonly root: HTMLElement;
  private spec: ShopSpec | null = null;
  /** Sección abierta; `null`, la lista de secciones. */
  private tab: number | null = null;
  private pick = 0;
  private offers: Offer[] = [];
  private readonly title = h('h1');
  private readonly greet = h('p');
  private readonly sign = h('header.shop-sign', {}, this.title, this.greet);
  private readonly path = h('span');
  private readonly count = h('span');
  private readonly money = h('b.shop-money');
  private readonly list = h('div.shop-list', { role: 'listbox' });
  private readonly note = h('p.shop-note');
  private readonly buy = h('button.shop-buy', { type: 'button', onclick: () => this.accept() });
  private readonly more = h('button.shop-buy.also', { type: 'button', onclick: () => this.second() });
  private readonly keys = h('footer.shop-keys');
  private readonly panel = h('div.shop-panel', {}, this.sign, h('div.shop-path', {}, this.path, this.count), this.list, this.note, this.buy, this.more, this.keys);
  private readonly side = h('aside.shop-side');

  constructor(private readonly onClose: () => void) {
    this.root = h('section.shop', { hidden: true, role: 'dialog', ariaModal: 'true' }, this.panel, this.side, this.money);
  }

  /** Nombre de la tienda abierta, o nada. */
  get name(): string {
    return this.spec?.name ?? '';
  }

  get open(): boolean {
    return this.spec !== null;
  }

  /** ¿Se ve la escena mientras se elige? */
  get live(): boolean {
    return this.spec?.live === true;
  }

  /** Parte de la pantalla que tapa la tarifa, desde la izquierda. */
  get covered(): number {
    return this.panel.getBoundingClientRect().right / Math.max(1, window.innerWidth);
  }

  /** `focus` abre directamente donde esté ese artículo. */
  show(spec: ShopSpec, focus?: string): void {
    this.spec = spec;
    this.tab = spec.tabs.length === 1 ? 0 : null;
    this.pick = 0;
    if (focus !== undefined) {
      const at = spec.tabs.findIndex((tab) => tab.offers().some((o) => o.id === focus));
      if (at >= 0) {
        this.tab = at;
        spec.tabs[at]!.enter?.();
        this.pick = spec.tabs[at]!.offers().findIndex((o) => o.id === focus);
      }
    }
    const { board, trim, ink, font } = spec.sign ?? PLAIN;
    this.root.setAttribute('style', `--board:${css(board)};--trim:${css(trim)};--ink:${ink}`);
    this.sign.className = `shop-sign ${font}`;
    this.title.textContent = spec.name;
    this.greet.textContent = spec.line;
    this.root.classList.toggle('live', spec.live === true);
    this.root.hidden = false;
    this.say(null);
    this.render();
  }

  close(): void {
    const { spec } = this;
    if (!spec) return;
    this.spec = null;
    this.root.hidden = true;
    spec.revert?.();
    spec.onClose?.();
    this.onClose();
  }

  /** Teclado; devuelve si la tecla era suya. */
  key(code: string): boolean {
    if (!this.spec) return false;
    const { tabs } = this.spec;
    const total = this.list.querySelectorAll('.shop-row').length;
    const step = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[code];
    if (step !== undefined) {
      if (total > 0) this.choose((this.pick + step + total) % total);
    } else if (code === 'Tab' || code === 'KeyE') this.goTab(((this.tab ?? -1) + 1) % tabs.length);
    else if (code === 'KeyQ') this.goTab(((this.tab ?? 0) + tabs.length - 1) % tabs.length);
    else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.accept();
    else if (code === 'KeyR') this.second();
    else if (code === 'ArrowRight' || code === 'KeyD') {
      if (this.tab === null) this.accept();
    } else if (code === 'Escape' || code === 'Backspace') this.back();
    else if (code === 'ArrowLeft' || code === 'KeyA') {
      if (this.tab !== null && tabs.length > 1) this.back();
    } else return false;
    return true;
  }

  private back(): void {
    if (this.tab === null || !this.spec || this.spec.tabs.length === 1) {
      if (this.spec?.back) this.spec.back();
      else this.close();
      return;
    }
    const from = this.tab;
    this.spec.revert?.();
    this.spec.home?.();
    this.tab = null;
    this.pick = from;
    this.say(null);
    this.render();
  }

  private goTab(index: number): void {
    this.spec?.revert?.();
    this.tab = index;
    this.spec!.tabs[index]!.enter?.();
    // Se empieza por lo que ya se lleva: así, al entrar, nada cambia.
    this.pick = Math.max(0, this.spec!.tabs[index]!.offers().findIndex((o) => o.tag !== undefined && o.blocked !== undefined));
    this.say(null);
    this.render();
  }

  private choose(index: number): void {
    this.pick = index;
    this.say(null);
    this.mark();
  }

  private mark(): void {
    const rows = [...this.list.querySelectorAll('.shop-row')];
    rows.forEach((row, i) => {
      row.classList.toggle('picked', i === this.pick);
      row.setAttribute('aria-selected', `${i === this.pick}`);
    });
    rows[this.pick]?.scrollIntoView({ block: 'nearest' });
    put(this.count, rows.length > 0 ? `${this.pick + 1} / ${rows.length}` : '');
    if (this.tab !== null) this.offers[this.pick]?.preview?.();
    this.detail();
  }

  private accept(): void {
    if (this.tab === null) {
      this.goTab(this.pick);
      return;
    }
    const offer = this.offers[this.pick];
    if (!offer) return;
    const bad = offer.blocked !== undefined;
    const said = offer.blocked ?? offer.run();
    if (!this.spec) return;
    this.render();
    this.say(said || null, bad);
  }

  /** La otra opción del artículo elegido. */
  private second(): void {
    const also = this.tab === null ? undefined : this.offers[this.pick]?.also;
    if (!also) return;
    const said = also.run();
    if (!this.spec) return;
    this.render();
    this.say(said || null);
  }

  /** Lo que contestan; sin nada, se lee la descripción. */
  private said: { text: string; bad: boolean } | null = null;
  private say(text: string | null, bad = false): void {
    this.said = text === null ? null : { text, bad };
    this.tell();
  }

  private tell(): void {
    const offer = this.tab === null ? undefined : this.offers[this.pick];
    put(this.note, this.said?.text ?? offer?.text ?? '');
    this.note.classList.toggle('bad', this.said?.bad === true);
    this.note.classList.toggle('good', this.said?.bad === false);
  }

  private render(): void {
    const { spec } = this;
    if (!spec) return;
    const { tabs } = spec;
    this.money.textContent = euros(spec.money());
    const press = (): void => this.accept();
    if (this.tab === null) {
      this.offers = [];
      put(this.path, '¿Qué miramos?');
      this.list.replaceChildren(...tabs.map((tab, i) => line(tab.title, tab.brief?.() ?? `${tab.offers().length}`, undefined, () => {
        this.choose(i);
        this.accept();
      }, press)));
    } else {
      const tab = tabs[this.tab]!;
      this.offers = tab.offers();
      put(this.path, tab.title);
      this.list.replaceChildren(...(this.offers.length === 0 ? [h('p.shop-empty', {}, tab.empty)] : this.offers.map((offer, i) => {
        const row = line(offer.name, priceOf(offer), offer.swatch, () => this.choose(i), press);
        row.dataset.offer = offer.id;
        row.classList.toggle('mine', offer.tag !== undefined);
        row.classList.toggle('off', offer.blocked !== undefined && offer.tag === undefined);
        return row;
      })));
    }
    this.pick = Math.max(0, Math.min(this.pick, this.list.children.length - 1));
    const nested = this.tab !== null && tabs.length > 1;
    this.keys.replaceChildren(keycap('↑'), keycap('↓'), ' elegir', ...(tabs.length > 1 ? [keycap('Q'), keycap('E'), ' sección'] : []), h('button', { type: 'button', onclick: () => this.back() }, keycap('Esc'), nested ? ' volver' : ' salir'));
    this.mark();
  }

  private detail(): void {
    const offer = this.offers[this.pick];
    this.tell();
    this.buy.hidden = !offer;
    this.more.hidden = !offer?.also;
    if (offer?.also) this.more.replaceChildren(h('span', {}, offer.also.verb), keycap('R'));
    this.side.hidden = !offer || (this.live && !offer.stats?.length);
    if (!offer) return;
    this.buy.disabled = offer.blocked !== undefined;
    this.buy.replaceChildren(h('span', {}, offer.blocked ?? offer.verb), ...(offer.blocked ? [] : [keycap('Intro')]));
    const stats = (offer.stats ?? []).map(({ label, value, text, was }) => {
      const at = (v: number): number => Math.round(Math.max(0.03, Math.min(1, v)) * 100);
      const [now, before] = [at(value), at(was ?? value)];
      return h('div.stat', {}, h('span', {}, label), h('div.stat-bar', {},
        h('i', { style: `width:${Math.min(now, before)}%` }),
        now === before ? null : h(now > before ? 'i.more' : 'i.less', { style: `left:${Math.min(now, before)}%;width:${Math.abs(now - before)}%` })), h('b', {}, text));
    });
    this.side.replaceChildren(
      ...(this.live ? [] : offer.image ? [h('img', { src: offer.image, alt: '' })] : []), h('h2', {}, offer.name), ...stats,
      ...(this.live ? [] : [h('div.shop-cost', {}, h('span', {}, offer.owned ?? ''), h('b', {}, priceOf(offer)))]),
    );
  }
}
