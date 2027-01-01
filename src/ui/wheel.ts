import { h, put } from './dom';

/** Un hueco de la rueda: con un arma, con las manos vacías o libre. */
export interface WheelItem {
  id: string | null;
  name: string;
  image: string;
  /** Balas dentro y encima, o que no gasta. */
  ammo: string;
  /** Con papeles, sin ellos o, si no es un arma, nada. */
  legal: boolean | null;
  /** Hueco sin nada: se ve, pero no se elige. */
  free?: boolean;
}

/** Los cinco huecos, siempre en el mismo sitio: abajo las manos, a la izquierda las cortas y a la derecha las largas. */
export interface WheelSlots {
  hands: WheelItem;
  short: readonly WheelItem[];
  long: readonly WheelItem[];
}

const TURN = Math.PI * 2;

/** Hueco al que se apunta; `null` si está libre o el ratón sigue en el centro. */
export function aimed(dx: number, dy: number, free: readonly boolean[]): number | null {
  if (Math.hypot(dx, dy) < 40 || free.length === 0) return null;
  // El primero queda abajo y los demás siguen en el sentido de las agujas.
  const turn = (Math.atan2(dy, dx) - Math.PI / 2 + TURN * 2) % TURN;
  const at = Math.round((turn / TURN) * free.length) % free.length;
  return free[at] ? null : at;
}

/** El siguiente que no esté libre. */
export function following(from: number, step: number, free: readonly boolean[]): number {
  for (let i = 1; i <= free.length; i += 1) {
    const at = (((from + step * i) % free.length) + free.length) % free.length;
    if (!free[at]) return at;
  }
  return from;
}

/** Rueda de armas: se mantiene la tecla, se señala con el ratón y al soltar se empuña. */
export class WeaponWheel {
  readonly root: HTMLElement;
  private items: readonly WheelItem[] = [];
  private free: readonly boolean[] = [];
  private pick = 0;
  private readonly ring = h('div.wheel-ring');
  private readonly name = h('b');
  private readonly ammo = h('small');
  private readonly papers = h('small');

  constructor() {
    this.root = h('section.wheel', { hidden: true }, this.ring, h('div.wheel-core', {}, this.name, this.ammo, this.papers));
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show({ hands, short, long }: WheelSlots, current: string | null): void {
    this.items = [hands, ...short, ...long];
    this.free = this.items.map((i) => i.free === true);
    this.ring.replaceChildren(...this.items.map((item, i) => this.slot(item, i)), h('span.wheel-side', { style: 'left:13%' }, 'Cortas'), h('span.wheel-side', { style: 'left:87%' }, 'Largas'));
    this.root.hidden = false;
    this.choose(Math.max(0, this.items.findIndex((item) => !item.free && item.id === current)));
  }

  private slot(item: WheelItem, i: number): HTMLElement {
    const a = (i / this.items.length) * TURN + Math.PI / 2;
    const style = `left:${50 + Math.cos(a) * 39}%;top:${50 + Math.sin(a) * 39}%`;
    if (item.free) return h('div.wheel-slot.free', { style }, h('span', {}, 'Libre'));
    return h(item.legal === false ? 'button.wheel-slot.bad' : 'button.wheel-slot', { type: 'button', style, onmouseenter: () => this.choose(i) },
      item.image ? h('img', { src: item.image, alt: item.name }) : h('span', {}, item.name),
      item.ammo ? h('i', {}, item.ammo) : null,
      item.legal === null ? null : h('em', {}, item.legal ? 'Con licencia' : 'Sin licencia'));
  }

  /** Dirección del ratón desde el centro de la pantalla. */
  point(dx: number, dy: number): void {
    const at = this.open ? aimed(dx, dy, this.free) : null;
    if (at !== null && at !== this.pick) this.choose(at);
  }

  next(step: number): void {
    if (this.items.length > 0) this.choose(following(this.pick, step, this.free));
  }

  private choose(index: number): void {
    this.pick = index;
    [...this.ring.children].forEach((node, i) => node.classList.toggle('picked', i === index));
    const item = this.items[index];
    put(this.name, item?.name ?? '');
    put(this.ammo, item?.ammo ?? '');
    put(this.papers, item?.legal === false ? 'Sin licencia' : item?.legal ? 'Con licencia' : '');
  }

  /** Cierra y devuelve lo elegido. */
  close(): WheelItem | null {
    if (!this.open) return null;
    this.root.hidden = true;
    return this.items[this.pick] ?? null;
  }
}
