import type { LockPick } from '../game/lock';
import { h } from './dom';

/** Panel de la ganzúa: pernos fijados, recorrido y muesca que hay que acertar. */
export class LockUi {
  private readonly pins = h('div.pick-pins');
  private readonly notch = h('i.pick-notch');
  private readonly needle = h('i.pick-needle');
  readonly root = h('div.pick', { hidden: true }, h('span', {}, 'Forzando la cerradura'), this.pins, h('div.pick-track', {}, this.notch, this.needle));

  show(pick: LockPick | null): void {
    this.root.hidden = pick === null;
    if (!pick) return;
    if (this.pins.children.length !== pick.spec.pins) this.pins.replaceChildren(...Array.from({ length: pick.spec.pins }, () => h('i')));
    [...this.pins.children].forEach((node, i) => node.classList.toggle('set', i < pick.pin));
    this.notch.style.left = `${(pick.centre - pick.width / 2) * 100}%`;
    this.notch.style.width = `${pick.width * 100}%`;
    this.needle.style.left = `${pick.at * 100}%`;
    this.root.classList.toggle('jam', pick.jammed);
  }
}
