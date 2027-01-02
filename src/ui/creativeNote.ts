import { h } from './dom';

/** Recuerda, mientras dure el modo creativo, que nada de lo que se haga se guarda. */
export class CreativeNote {
  readonly root = h('div.hud-creative', { role: 'status', hidden: true });

  show(on: boolean): void {
    this.root.textContent = on ? 'Modo creativo: no se guarda nada' : '';
    this.root.hidden = !on;
  }
}
