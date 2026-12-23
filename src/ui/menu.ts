import { ACTIONS, keyName, type Action, type ActionGroup, type Bindings } from './bindings';
import { h, keycap } from './dom';

export interface Toggle {
  label: string;
  note: string;
  value(): boolean;
  flip(): void;
}

export interface MenuActions {
  close(): void;
  toggles: readonly Toggle[];
  /** De dónde salen los datos del mapa. */
  credits?: string;
  buttons: readonly { label: string; note: string; run(): void }[];
}

type Page = 'controles' | 'opciones' | 'ayuda';
const GROUPS: readonly ActionGroup[] = ['Moverse', 'Calle', 'Armas', 'Juego'];
const MOUSE = [
  ['Clic izquierdo', 'Pegar o disparar'], ['Clic derecho', 'Apuntar, con menos dispersión'],
  ['Botón central', 'Arrastrar para girar la cámara'], ['Rueda', 'Acercar o alejar'],
] as const;
const HELP = [
  ['Mapa', 'Ábrelo y haz clic en cualquier sitio, o elígelo en la lista, para marcar el destino. Escoge entre las rutas en coche y a pie: la verás en el minimapa y se rehace sola si te desvías.'],
  ['Tiendas', 'Entra y usa el mostrador. En la armería hay armas con licencia; en el ultramarinos y el bar, algo para recuperarte.'],
  ['Robar', 'Por la espalda y sin arma, un bolsillo casi nunca se entera. Con un arma en la mano puedes atracar a alguien o vaciar la caja de un comercio, pero saltará la alarma.'],
  ['Ladrones', 'A veces dan un tirón a un vecino, o a ti. Si alcanzas al ladrón suelta el botín: devuélvelo saludando a su dueño y te lo agradecerá, o quédatelo.'],
  ['Policía', 'Un testigo tarda en llamar. Si pierdes de vista a los agentes, las estrellas parpadean y acaban por apagarse.'],
  ['Coches', 'Los aparcados tienen dueño. Si ve que se lo rozas, se lo tiroteas o te lo llevas, no se quedará quieto.'],
] as const;

/** Menú de pausa: controles que se pueden cambiar, opciones y ayuda. */
export class PauseMenu {
  readonly root: HTMLElement;
  private page: Page = 'controles';
  private waiting: Action | null = null;
  private readonly nav = h('nav');
  private readonly pane = h('div.menu-pane');
  private message = '';

  constructor(private readonly keys: Bindings, private readonly actions: MenuActions) {
    this.root = h('section.menu', { hidden: true, role: 'dialog', ariaModal: 'true' }, h('div.menu-side', {}, h('h1', {}, 'CTA', h('small', {}, 'New Origins')), this.nav), this.pane);
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show(page: Page = 'controles'): void {
    this.page = page;
    this.root.hidden = false;
    this.render();
  }

  close(): void {
    if (!this.open) return;
    this.waiting = null;
    this.message = '';
    this.root.hidden = true;
    this.actions.close();
  }

  /** Se queda con todas las teclas mientras está abierto. */
  key(code: string): void {
    if (this.waiting) {
      if (code !== 'Escape') {
        const other = this.keys.set(this.waiting, code);
        this.message = other === false ? 'Esa tecla está reservada.'
          : other ? `${keyName(code)} ya se usaba: «${ACTIONS.find((a) => a.id === other)!.label}» pasa a ${this.keys.name(other)}.` : '';
      }
      this.waiting = null;
      this.render();
    } else if (code === 'Escape') this.close();
  }

  private render(): void {
    const link = (label: string, on: boolean, run: () => void): HTMLElement => h(on ? 'button.on' : 'button', { type: 'button', onclick: run }, label);
    const go = (page: Page) => (): void => {
      this.page = page;
      this.waiting = null;
      this.message = '';
      this.render();
    };
    this.nav.replaceChildren(link('Continuar', false, () => this.close()), link('Controles', this.page === 'controles', go('controles')),
      link('Opciones', this.page === 'opciones', go('opciones')), link('Cómo se juega', this.page === 'ayuda', go('ayuda')));
    const scroll = this.pane.scrollTop;
    this.pane.replaceChildren(...(this.page === 'controles' ? this.controls() : this.page === 'opciones' ? this.options() : this.help()));
    this.pane.scrollTop = scroll;
  }

  private controls(): HTMLElement[] {
    const row = (id: Action, label: string): HTMLElement => {
      const wait = this.waiting === id;
      const button = h(wait ? 'button.key.wait' : 'button.key', { type: 'button', onclick: () => { this.waiting = id; this.message = ''; this.render(); } }, wait ? 'Pulsa una tecla…' : this.keys.name(id));
      button.dataset.action = id;
      return h('div.menu-row', {}, h('span', {}, label), button);
    };
    return [
      h('header', {}, h('h2', {}, 'Controles'), h('p', {}, this.message || 'Pulsa sobre una tecla para cambiarla.'), h('button.plain', { type: 'button', onclick: () => { this.keys.reset(); this.message = 'Teclas de fábrica.'; this.render(); } }, 'Restablecer')),
      h('div.menu-columns', {}, ...GROUPS.map((group) => h('section', {}, h('h3', {}, group), ...ACTIONS.filter((a) => a.group === group).map((a) => row(a.id, a.label)))),
        h('section', {}, h('h3', {}, 'Ratón'), ...MOUSE.map(([button, label]) => h('div.menu-row', {}, h('span', {}, label), h('i', {}, button))))),
    ];
  }

  private options(): HTMLElement[] {
    return [
      h('header', {}, h('h2', {}, 'Opciones')),
      ...this.actions.toggles.map((t) => h('div.menu-row.wide', {}, h('span', {}, t.label, h('small', {}, t.note)),
        h(t.value() ? 'button.switch.on' : 'button.switch', { type: 'button', role: 'switch', ariaChecked: `${t.value()}`, ariaLabel: t.label, onclick: () => { t.flip(); this.render(); } }, h('i')))),
      ...this.actions.buttons.map((b) => h('div.menu-row.wide', {}, h('span', {}, b.label, h('small', {}, b.note)), h('button.plain', { type: 'button', onclick: b.run }, 'Hacerlo'))),
    ];
  }

  private help(): HTMLElement[] {
    return [h('header', {}, h('h2', {}, 'Cómo se juega')), ...HELP.map(([title, text]) => h('article', {}, h('h3', {}, title), h('p', {}, text))),
      ...(this.actions.credits ? [h('article', {}, h('h3', {}, 'El mapa'), h('p', {}, this.actions.credits))] : []),
      h('p.menu-tip', {}, keycap(this.keys.name('use')), ' usar', keycap(this.keys.name('rob')), ' robar', keycap(this.keys.name('greet')), ' saludar', keycap(this.keys.name('wheel')), ' armas')];
  }
}
