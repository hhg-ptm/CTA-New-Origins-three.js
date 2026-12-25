import { h, keycap, put } from './dom';

export interface Stat {
  label: string;
  /** De 0 a 1. */
  value: number;
  text: string;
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
  /** Se prueba al elegirlo, sin comprar. */
  preview?(): void;
  /** Hace la operación y cuenta cómo ha ido. */
  run(): string;
}

export interface ShopTab {
  title: string;
  empty: string;
  offers(): Offer[];
}

export interface ShopSpec {
  name: string;
  line: string;
  tabs: readonly ShopTab[];
  money(): number;
  /** Deja ver la escena a la izquierda para probarse las cosas. */
  live?: boolean;
  /** Deshace lo probado sin comprar. */
  revert?(): void;
  onClose?(): void;
}

const priceOf = (offer: Offer): string => offer.tag ?? (offer.price === 0 ? 'Gratis' : `${offer.price.toLocaleString('es-ES')} €`);

/** Mostrador: escaparate de tarjetas a la izquierda y ficha del artículo a la derecha. */
export class ShopUi {
  readonly root: HTMLElement;
  private spec: ShopSpec | null = null;
  private tab = 0;
  private pick = 0;
  private offers: Offer[] = [];
  private readonly title = h('h1');
  private readonly line = h('p.shop-line');
  private readonly money = h('span.shop-money');
  private readonly tabs = h('div.shop-tabs', { role: 'tablist' });
  private readonly grid = h('div.shop-grid', { role: 'listbox' });
  private readonly card = h('aside.shop-card');
  private readonly turn = h('span', {}, 'Arrastra a la izquierda para girar la vista');
  private readonly more = h('span', {}, keycap('Tab'), ' cambiar de sección');

  constructor(private readonly onClose: () => void) {
    const close = h('button.shop-close', { type: 'button', ariaLabel: 'Salir de la tienda', onclick: () => this.close() }, keycap('Esc'), 'Salir');
    this.root = h('section.shop', { hidden: true, role: 'dialog', ariaModal: 'true' },
      h('header', {}, h('div', {}, this.title, this.line), this.money, close),
      this.tabs, h('div.shop-body', {}, this.grid, this.card),
      h('footer', {}, keycap('←'), keycap('→'), keycap('↑'), keycap('↓'), ' elegir', keycap('Intro'), ' aceptar', this.more, this.turn));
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

  show(spec: ShopSpec, pick = 0): void {
    this.spec = spec;
    this.tab = 0;
    this.pick = pick;
    this.title.textContent = spec.name;
    this.line.textContent = spec.line;
    this.line.classList.remove('bad');
    this.root.hidden = false;
    this.turn.hidden = !spec.live;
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
    const columns = Math.max(1, getComputedStyle(this.grid).gridTemplateColumns.split(' ').length);
    const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -columns, KeyW: -columns, ArrowDown: columns, KeyS: columns }[code];
    if (step !== undefined) {
      const next = this.pick + step;
      if (next >= 0 && next < this.offers.length) this.choose(next);
    } else if (code === 'Tab' || code === 'KeyE') this.goTab((this.tab + 1) % this.spec.tabs.length);
    else if (code === 'KeyQ') this.goTab((this.tab + this.spec.tabs.length - 1) % this.spec.tabs.length);
    else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.accept();
    else if (code === 'Escape') this.close();
    else return false;
    return true;
  }

  private goTab(index: number): void {
    this.spec?.revert?.();
    this.tab = index;
    this.pick = 0;
    this.render();
  }

  private choose(index: number): void {
    this.pick = index;
    [...this.grid.children].forEach((node, i) => {
      node.classList.toggle('picked', i === index);
      node.setAttribute('aria-selected', `${i === index}`);
    });
    this.grid.children[index]?.scrollIntoView({ block: 'nearest' });
    this.offers[index]?.preview?.();
    this.detail();
  }

  private accept(): void {
    const offer = this.offers[this.pick];
    if (!offer) return;
    put(this.line, offer.blocked ?? offer.run());
    this.line.classList.toggle('bad', offer.blocked !== undefined);
    this.render();
  }

  private render(): void {
    const { spec } = this;
    if (!spec) return;
    this.money.textContent = `${spec.money().toLocaleString('es-ES')} €`;
    this.tabs.hidden = spec.tabs.length < 2;
    this.more.hidden = spec.tabs.length < 2;
    this.tabs.replaceChildren(...spec.tabs.map((tab, i) => h(i === this.tab ? 'button.on' : 'button', { type: 'button', onclick: () => this.goTab(i) }, tab.title)));
    this.offers = spec.tabs[this.tab]!.offers();
    this.pick = Math.max(0, Math.min(this.pick, this.offers.length - 1));
    if (this.offers.length === 0) this.grid.replaceChildren(h('p.shop-empty', {}, spec.tabs[this.tab]!.empty));
    else {
      this.grid.replaceChildren(...this.offers.map((offer, i) => {
        const node = h(offer.blocked ? 'button.shop-item.off' : 'button.shop-item', { type: 'button', onclick: () => this.choose(i), ondblclick: () => this.accept() },
          h('img', { src: offer.image, alt: '' }), h('span', {}, offer.name), h('b', {}, priceOf(offer)), offer.owned ? h('em', {}, offer.owned) : null);
        node.dataset.offer = offer.id;
        return node;
      }));
    }
    this.choose(this.pick);
  }

  private detail(): void {
    const offer = this.offers[this.pick];
    if (!offer) {
      this.card.replaceChildren();
      return;
    }
    const stats = (offer.stats ?? []).map((s) => h('div.stat', {}, h('span', {}, s.label), h('div.stat-bar', {}, h('i', { style: `width:${Math.round(Math.max(0.03, Math.min(1, s.value)) * 100)}%` })), h('b', {}, s.text)));
    this.card.replaceChildren(
      h('img', { src: offer.image, alt: '' }), h('h2', {}, offer.name), h('p', {}, offer.text), ...stats,
      h('button.shop-buy', { type: 'button', disabled: offer.blocked !== undefined, onclick: () => this.accept() }, h('span', {}, offer.blocked ?? offer.verb), h('b', {}, priceOf(offer))),
    );
  }
}
