import { h, put } from './dom';

export interface WheelItem {
  id: string | null;
  name: string;
  image: string;
  note: string;
  illegal: boolean;
}

/** Rueda de armas: se mantiene la tecla, se señala con el ratón y al soltar se empuña. */
export class WeaponWheel {
  readonly root: HTMLElement;
  private items: readonly WheelItem[] = [];
  private pick = 0;
  private readonly ring = h('div.wheel-ring');
  private readonly name = h('b');
  private readonly note = h('small');

  constructor() {
    this.root = h('section.wheel', { hidden: true }, this.ring, h('div.wheel-core', {}, this.name, this.note));
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show(items: readonly WheelItem[], current: string | null): void {
    this.items = items;
    this.ring.replaceChildren(...items.map((item, i) => {
      const a = (i / items.length) * Math.PI * 2 - Math.PI / 2;
      return h(item.illegal ? 'button.wheel-slot.bad' : 'button.wheel-slot', { type: 'button', style: `left:${50 + Math.cos(a) * 39}%;top:${50 + Math.sin(a) * 39}%`, onmouseenter: () => this.choose(i) },
        item.image ? h('img', { src: item.image, alt: item.name }) : h('span', {}, item.name));
    }));
    this.root.hidden = false;
    this.choose(Math.max(0, items.findIndex((i) => i.id === current)));
  }

  /** Dirección del ratón desde el centro de la pantalla. */
  point(dx: number, dy: number): void {
    if (!this.open || Math.hypot(dx, dy) < 40 || this.items.length === 0) return;
    const turn = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) / (Math.PI * 2);
    this.choose(Math.round(turn * this.items.length) % this.items.length);
  }

  next(step: number): void {
    if (this.items.length > 0) this.choose((this.pick + step + this.items.length) % this.items.length);
  }

  private choose(index: number): void {
    this.pick = index;
    [...this.ring.children].forEach((node, i) => node.classList.toggle('picked', i === index));
    const item = this.items[index];
    put(this.name, item?.name ?? '');
    put(this.note, item?.note ?? '');
  }

  /** Cierra y devuelve lo elegido. */
  close(): WheelItem | null {
    if (!this.open) return null;
    this.root.hidden = true;
    return this.items[this.pick] ?? null;
  }
}
