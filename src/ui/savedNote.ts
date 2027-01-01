import { h } from './dom';

/** «Guardado», en pequeño y un momento: se nota si se busca y no estorba si no. */
export class SavedNote {
  readonly root = h('div.hud-saved', { role: 'status' });
  private timer = 0;

  show(text = 'Guardado'): void {
    this.root.textContent = text;
    this.root.classList.add('on');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.root.classList.remove('on'), 1600);
  }
}
