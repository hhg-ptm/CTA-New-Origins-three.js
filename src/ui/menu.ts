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
  /** `keeps`: hay una partida con cuenta, que en modo creativo deja de guardarse. */
  creative: { on(): boolean; keeps(): boolean; enter(word: string): boolean; leave(): void; toggles: readonly Toggle[]; buttons: readonly { label: string; note: string; run(): void }[] };
}

type Page = 'controles' | 'opciones' | 'ayuda' | 'creativo';
const GROUPS: readonly ActionGroup[] = ['Moverse', 'Cámara', 'Calle', 'Armas', 'Juego'];
const MOUSE = [
  ['Clic izquierdo', 'Pegar o disparar'], ['Clic derecho', 'Apuntar, con menos dispersión'],
] as const;
/** Lo que mueve la cámara sin teclas; va junto a la suya. */
const LOOK = [
  ['Botón central', 'Desde arriba, arrastrar para girarla'], ['Rueda', 'Acercar o alejar'], ['Mover el ratón', 'En tercera y primera persona, mirar'],
] as const;
const HELP = [
  ['Mapa', 'Ábrelo y haz clic en cualquier sitio, o elígelo en la lista, para marcar el destino. Escoge entre las rutas en coche y a pie: la verás en el minimapa y se rehace sola si te desvías.'],
  ['Móvil', 'Muévete con las flechas, Intro para entrar y Retroceso para volver, o usa el ratón. Puedes pedir un taxi, comprar coches y que te los dejen cerca, vestirte, comer, hacer fotos y llamar a quien se te haya presentado. Mientras lo miras no corres ni disparas.'],
  ['Cámara', 'Hay tres: desde arriba, detrás del personaje y en sus ojos. La tecla está en Controles y sirve también conduciendo.'],
  ['Tiendas', 'Entra y usa el mostrador. En la armería hay armas con licencia; en el ultramarinos y el bar, algo para recuperarte.'],
  ['Agacharse', 'Vas más despacio, pero sin ruido: tras un murete o un coche no te ven ni te alcanzan las balas, y a un agente de espaldas te puedes acercar mucho más. Correr o saltar te pone de pie.'],
  ['Puntería', 'Con un arma de fuego, la bala va a la parte del cuerpo que señalas. En la cabeza hace mucho más daño, pero es más difícil; en las piernas, tira al suelo y deja cojo.'],
  ['Encargos', 'Casimiro te escribirá al móvil. La marca del maletín, en el mapa, dice adónde ir. Si se tuerce, llámalo y pídele trabajo.'],
  ['Furgonetas', 'Por los portones de atrás se sube a la caja, también si la conduce otro y va despacio. Ahí se guardan armas, dinero y botín, que se quedan en ella. A quien se rinda ante un arma te lo puedes llevar dentro, pero si dejas la furgoneta sola se escapa y llama a la policía.'],
  ['Maletero', 'Parado detrás de un coche tuyo, o que ya hayas robado, lo abres para dejar o sacar armas y munición; para subir, ve a la puerta. Lo guardado se queda en ese coche: si arde, se pierde, y si te detienen dentro se llevan lo que no tenga licencia. Si guardas cosas en más de seis coches que no son tuyos, la grúa te avisa y retira el que lleve más tiempo cerrado.'],
  ['Robar', 'Por la espalda y sin arma, un bolsillo casi nunca se entera. Con un arma en la mano puedes atracar a alguien o vaciar la caja de un comercio, pero saltará la alarma.'],
  ['Ladrones', 'A veces dan un tirón a un vecino, o a ti. Si alcanzas al ladrón suelta el botín: devuélvelo saludando a su dueño y te lo agradecerá, o quédatelo.'],
  ['Policía', 'Un testigo tarda en llamar. Con una estrella te paran y te multan: quédate quieto. Con más, vienen a detenerte: puedes levantar las manos. Si los pierdes de vista, sal del círculo del minimapa o cámbiate de ropa o de coche sin que te vean. Tras algo grave queda una orden de busca unos minutos.'],
  ['Coches', 'Los aparcados tienen dueño. Si ve que se lo rozas, se lo tiroteas o te lo llevas, no se quedará quieto.'],
] as const;

/** Flechas: columna y fila. */
const STEPS: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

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
    else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.focused()?.click();
    else if (code in STEPS) this.move(STEPS[code]!);
  }

  private focused(): HTMLElement | null {
    const at = document.activeElement;
    return at instanceof HTMLElement && this.root.contains(at) ? at : null;
  }

  /** Flechas: arriba y abajo recorren la columna; los lados pasan de la lista de páginas a su contenido. */
  private move([dx, dy]: readonly [number, number]): void {
    const at = this.focused();
    const inPane = at !== null && this.pane.contains(at);
    const list = (inPane ? dx >= 0 : dx > 0) ? this.pane : this.nav;
    const stops = [...list.querySelectorAll<HTMLElement>('button, input')];
    const i = at ? stops.indexOf(at) : -1;
    const next = i < 0 ? stops.find((b) => b.classList.contains('on') && list === this.nav) ?? stops[0] : stops[Math.max(0, Math.min(stops.length - 1, i + dy))];
    next?.focus();
    next?.scrollIntoView({ block: 'nearest' });
  }

  private render(): void {
    const link = (label: string, on: boolean, run: () => void): HTMLElement => h(on ? 'button.on' : 'button', { type: 'button', onclick: run }, label);
    const go = (page: Page) => (): void => {
      this.page = page;
      this.waiting = null;
      this.message = '';
      this.render();
    };
    const spots = (): HTMLElement[] => [...this.root.querySelectorAll<HTMLElement>('button, input')];
    const held = this.focused();
    const spot = held ? spots().indexOf(held) : -1;
    this.nav.replaceChildren(link('Continuar', false, () => this.close()), link('Controles', this.page === 'controles', go('controles')),
      link('Opciones', this.page === 'opciones', go('opciones')), link('Cómo se juega', this.page === 'ayuda', go('ayuda')),
      link('Modo creativo', this.page === 'creativo', go('creativo')));
    // Al redibujar, el foco sigue en el mismo sitio de la lista.
    const scroll = this.pane.scrollTop;
    this.pane.replaceChildren(...(this.page === 'controles' ? this.controls() : this.page === 'opciones' ? this.options() : this.page === 'creativo' ? this.creative() : this.help()));
    this.pane.scrollTop = scroll;
    if (spot >= 0) spots()[spot]?.focus({ preventScroll: true });
  }

  private controls(): HTMLElement[] {
    const row = (id: Action, label: string): HTMLElement => {
      const wait = this.waiting === id;
      const button = h(wait ? 'button.key.wait' : 'button.key', { type: 'button', onclick: () => { this.waiting = id; this.message = ''; this.render(); } }, wait ? 'Pulsa una tecla…' : this.keys.name(id));
      button.dataset.action = id;
      return h('div.menu-row', {}, h('span', {}, label), button);
    };
    const mouse = (rows: readonly (readonly [string, string])[]): HTMLElement[] => rows.map(([button, label]) => h('div.menu-row', {}, h('span', {}, label), h('i', {}, button)));
    return [
      h('header', {}, h('h2', {}, 'Controles'), h('p', {}, this.message || 'Pulsa sobre una tecla para cambiarla.'), h('button.plain', { type: 'button', onclick: () => { this.keys.reset(); this.message = 'Teclas de fábrica.'; this.render(); } }, 'Restablecer')),
      h('div.menu-columns', {}, ...GROUPS.map((group) => h('section', {}, h('h3', {}, group), ...ACTIONS.filter((a) => a.group === group).map((a) => row(a.id, a.label)), ...(group === 'Cámara' ? mouse(LOOK) : []))),
        h('section', {}, h('h3', {}, 'Ratón'), ...mouse(MOUSE))),
    ];
  }

  private options(): HTMLElement[] {
    return [
      h('header', {}, h('h2', {}, 'Opciones')),
      ...this.rows(this.actions.toggles, this.actions.buttons),
    ];
  }

  private rows(toggles: readonly Toggle[], buttons: MenuActions['buttons']): HTMLElement[] {
    return [
      ...toggles.map((t) => h('div.menu-row.wide', {}, h('span', {}, t.label, h('small', {}, t.note)),
        h(t.value() ? 'button.switch.on' : 'button.switch', { type: 'button', role: 'switch', ariaChecked: `${t.value()}`, ariaLabel: t.label, onclick: () => { t.flip(); this.render(); } }, h('i')))),
      ...buttons.map((b) => h('div.menu-row.wide', {}, h('span', {}, b.label, h('small', {}, b.note)), h('button.plain', { type: 'button', onclick: b.run }, 'Hacerlo'))),
    ];
  }

  private creative(): HTMLElement[] {
    const { creative } = this.actions;
    if (!creative.on()) {
      const word = h('input', { type: 'password', ariaLabel: 'Contraseña', placeholder: 'Contraseña', autocomplete: 'off' });
      const form = h('form.menu-word', {}, word, h('button.plain', { type: 'submit' }, 'Entrar'));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.message = creative.enter(word.value) ? '' : 'Esa no es la contraseña.';
        this.render();
      });
      queueMicrotask(() => word.focus());
      return [h('header', {}, h('h2', {}, 'Modo creativo'), h('p', {}, this.message || 'Escribe la contraseña para activarlo.')),
        ...(creative.keeps() ? [h('article', {}, h('p', {}, 'Mientras esté activo no se guarda nada. Tu partida se queda como está ahora y vuelves a ella al desactivarlo.'))] : []), form];
    }
    return [
      h('header', {}, h('h2', {}, 'Modo creativo'), h('button.plain', { type: 'button', onclick: () => { creative.leave(); this.render(); } }, 'Desactivar')),
      ...(creative.keeps() ? [h('article', {}, h('p', {}, h('strong', {}, 'No se está guardando nada. '), 'Al desactivarlo vuelves a tu partida, tal como estaba al activarlo: lo que hayas ganado o comprado aquí se pierde.'))] : []),
      h('article', {}, h('p', {}, 'Tienes todas las armas y munición sin fin.')),
      h('article', {}, h('p', {}, keycap(this.keys.name('fly')), ' volar o dejar de volar. En el aire, ', keycap(this.keys.name('jump')), ' sube, ', keycap(this.keys.name('crouch')), ' baja y ', keycap(this.keys.name('run')), ' acelera.')),
      h('article', {}, h('p', {}, keycap(this.keys.name('map')), ' abre el mapa: elige o busca un sitio y pulsa ', keycap('T'), ' para aparecer allí.')),
      ...this.rows(creative.toggles, creative.buttons),
    ];
  }

  private help(): HTMLElement[] {
    return [h('header', {}, h('h2', {}, 'Cómo se juega')), ...HELP.map(([title, text]) => h('article', {}, h('h3', {}, title), h('p', {}, text))),
      ...(this.actions.credits ? [h('article', {}, h('h3', {}, 'El mapa'), h('p', {}, this.actions.credits, ' ', h('a', { href: 'creditos.html', target: '_blank', rel: 'noopener' }, 'Créditos y licencias')))] : []),
      h('p.menu-tip', {}, keycap(this.keys.name('use')), ' usar', keycap(this.keys.name('rob')), ' robar', keycap(this.keys.name('greet')), ' saludar', keycap(this.keys.name('wheel')), ' armas')];
  }
}
