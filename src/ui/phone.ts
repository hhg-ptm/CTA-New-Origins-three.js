import { h, put } from './dom';

export type Body = (HTMLElement | null)[];

/** Una pantalla del móvil. `body` se vuelve a llamar cada vez que algo cambia. */
export interface Page {
  title: string;
  /** Color de la app. */
  tone?: string;
  body(): Body;
  /** Se repinta sola cada tantos segundos. */
  live?: number;
  /** Barra fija de abajo. */
  foot?(): Body;
  /** Atiende una tecla antes que nadie. */
  key?(code: string): boolean;
  enter?(): void;
  leave?(): void;
  /** Sin cabecera, y con lo que se le ponga de clase. */
  bare?: string;
  /** Botón señalado al entrar; si no se dice, el primero que no sea volver. */
  first?: number;
  /** Las conversaciones se leen desde el final. */
  fromEnd?: boolean;
}

const STEP: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/**
 * Teléfono en la esquina: marco, barra de estado y una pila de pantallas. El
 * juego sigue en marcha; se maneja con las flechas o con el ratón.
 */
export class Phone {
  readonly root: HTMLElement;
  private readonly clock = h('b');
  private readonly head = h('header.ph-head');
  private readonly view = h('div.ph-view');
  private readonly foot = h('div.ph-foot');
  private readonly screen = h('div.ph-screen');
  private readonly toastBox = h('div.ph-toast', { hidden: true });
  private pages: Page[] = [];
  private at = 0;
  private age = 0;
  private holding = false;
  private shown = false;
  private toastLeft = 0;

  constructor(private readonly homePage: Page, private readonly hooks: { opened(): void; closed(): void; tap(): void }) {
    const bar = h('div.ph-bar', {}, this.clock, h('span', {}, 'Encina'), h('i.ph-signal'), h('i.ph-battery'));
    this.screen.append(bar, this.head, this.view, this.foot, this.toastBox, h('button.ph-pill', { type: 'button', tabIndex: -1, ariaLabel: 'Inicio', onclick: () => this.home() }));
    this.root = h('section.phone', { ariaLabel: 'Móvil' }, this.screen);
    // El foco se queda en el juego, salvo al escribir.
    this.root.addEventListener('mousedown', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
    this.root.addEventListener('pointerdown', () => { this.holding = true; });
    window.addEventListener('pointerup', () => window.setTimeout(() => { this.holding = false; }));
    this.root.addEventListener('mousemove', (e) => {
      const i = this.targets().indexOf((e.target as Element).closest('button') as HTMLButtonElement);
      if (i >= 0 && i !== this.at) this.point(i, false);
    });
    this.root.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.back();
    });
  }

  get open(): boolean {
    return this.shown;
  }

  get page(): Page {
    return this.pages.at(-1) ?? this.homePage;
  }

  show(): void {
    if (this.shown) return;
    this.shown = true;
    this.root.classList.add('in');
    this.hooks.opened();
    this.render(true);
  }

  close(): void {
    if (!this.shown) return;
    this.shown = false;
    this.root.classList.remove('in');
    this.toastBox.hidden = true;
    this.toastLeft = 0;
    this.writing()?.blur();
    this.page.leave?.();
    this.pages = [];
    this.hooks.closed();
  }

  go(page: Page): void {
    if (!this.shown) return;
    this.page.leave?.();
    this.pages.push(page);
    page.enter?.();
    this.render(true);
  }

  /** Cambia la pantalla de arriba por otra. */
  swap(page: Page): void {
    if (!this.shown) return;
    this.page.leave?.();
    this.pages.pop();
    this.pages.push(page);
    page.enter?.();
    this.render(true);
  }

  back(): void {
    const last = this.pages.pop();
    if (!last) {
      this.close();
      return;
    }
    last.leave?.();
    this.page.enter?.();
    this.render(true);
  }

  home(): void {
    if (this.pages.length === 0) return;
    this.page.leave?.();
    this.pages = [];
    this.render(true);
  }

  toast(text: string): void {
    put(this.toastBox, text);
    this.toastBox.hidden = false;
    this.toastLeft = 2.8;
  }

  /** `fresh`, al cambiar de pantalla; si no, se conserva lo elegido y por dónde se iba. */
  render(fresh = false): void {
    if (!this.shown) return;
    const { page } = this;
    const top = this.view.scrollTop;
    const typed = this.writing();
    // Mientras se escribe no se toca nada.
    if (typed && !fresh) return;
    this.screen.className = `ph-screen ${page.bare ?? ''}`;
    this.screen.style.setProperty('--tone', page.tone ?? '#c8553a');
    this.head.hidden = page.bare !== undefined;
    this.head.replaceChildren(h('button.ph-back', { type: 'button', tabIndex: -1, ariaLabel: 'Atrás', onclick: () => this.back() }, '‹'), h('h1', {}, page.title));
    this.view.replaceChildren(...page.body().filter((n) => n !== null));
    this.foot.replaceChildren(...(page.foot?.() ?? []).filter((n) => n !== null));
    this.foot.hidden = this.foot.childElementCount === 0;
    this.age = 0;
    if (fresh) {
      this.view.classList.remove('fresh');
      void this.view.offsetWidth;
      this.view.classList.add('fresh');
      this.at = page.first ?? (page.bare === undefined && this.targets().length > 1 ? 1 : 0);
    }
    this.view.scrollTop = fresh ? 0 : top;
    this.point(this.at, false);
    if (page.fromEnd) this.view.scrollTop = this.view.scrollHeight;
  }

  update(dt: number, clock: string): void {
    if (!this.shown) return;
    put(this.clock, clock);
    if (this.toastLeft > 0 && (this.toastLeft -= dt) <= 0) this.toastBox.hidden = true;
    this.age += dt;
    // Repintar con el botón apretado se comería el clic.
    if (this.page.live !== undefined && this.age >= this.page.live && !this.holding) this.render();
  }

  /** Devuelve si la tecla era para el móvil. */
  key(code: string): boolean {
    if (!this.shown) return false;
    if (this.page.key?.(code)) return true;
    const step = STEP[code];
    if (step) this.move(...step);
    else if (code === 'Enter' || code === 'NumpadEnter') this.press();
    else if (code === 'Escape' || code === 'Backspace') this.back();
    else return /^(Digit|Numpad)/.test(code) || code === 'Tab';
    return true;
  }

  private writing(): HTMLInputElement | null {
    const { activeElement } = document;
    return activeElement instanceof HTMLInputElement && this.root.contains(activeElement) ? activeElement : null;
  }

  private targets(): (HTMLButtonElement | HTMLInputElement)[] {
    return [...this.screen.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.ph-back, .ph-view button:not([disabled]), .ph-view input, .ph-foot button:not([disabled])')].filter((n) => n.offsetParent !== null);
  }

  private point(i: number, scroll = true): void {
    const list = this.targets();
    this.at = Math.max(0, Math.min(list.length - 1, i));
    this.screen.querySelectorAll('.on').forEach((n) => n.classList.remove('on'));
    const node = list[this.at];
    node?.classList.add('on');
    if (!scroll || !node || !this.view.contains(node)) return;
    // A mano: `scrollIntoView` movería también el marco del teléfono.
    const [box, own] = [this.view.getBoundingClientRect(), node.getBoundingClientRect()];
    const room = own.height * 0.4;
    if (own.top - room < box.top) this.view.scrollTop -= box.top - own.top + room;
    else if (own.bottom + room > box.bottom) this.view.scrollTop += own.bottom + room - box.bottom;
  }

  private press(): void {
    const node = this.targets()[this.at];
    if (node instanceof HTMLInputElement) node.focus();
    else node?.click();
  }

  /** Va a lo más cercano en esa dirección; si no hay nada, desplaza el texto. */
  private move(dx: number, dy: number): void {
    const list = this.targets();
    const from = list[this.at]?.getBoundingClientRect();
    if (!from) return;
    let best = -1;
    let least = Infinity;
    list.forEach((node, i) => {
      if (i === this.at) return;
      const to = node.getBoundingClientRect();
      const ahead = dy ? (dy > 0 ? to.top - from.bottom : from.top - to.bottom) : dx > 0 ? to.left - from.right : from.left - to.right;
      if (ahead < -3) return;
      const aside = dy ? Math.max(0, to.left - from.right, from.left - to.right) + Math.abs(to.left - from.left) * 0.05 : Math.max(0, to.top - from.bottom, from.top - to.bottom) * 9;
      const cost = Math.max(0, ahead) + aside * 2;
      if (cost < least) [least, best] = [cost, i];
    });
    if (best < 0 || (dx !== 0 && least > 300)) {
      this.view.scrollBy({ top: dy * 90 });
      return;
    }
    this.hooks.tap();
    this.point(best);
  }
}
