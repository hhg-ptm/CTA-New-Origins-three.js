import type { Card } from '../game/corners';
import { h, keycap } from './dom';

const BOND = { amigo: 'Le caes bien', conocido: 'Te conoce', enemigo: 'No te traga' } as const;

/**
 * Conversación con alguien de un rincón: quién es, qué dice y qué se le puede
 * contestar, con las teclas 1 a 4 o el ratón. No para el juego.
 */
export class TalkCard {
  readonly root = h('div.talk', { hidden: true });
  private shown: Card | null = null;

  constructor(private readonly hooks: { answer(n: number): void; close(): void }) {}

  /** Repinta solo si ha cambiado algo; `card` se crea nueva en cada consulta. */
  update(card: Card | null): void {
    const old = this.shown;
    if (!card) {
      if (old) this.root.hidden = true;
      this.shown = null;
      return;
    }
    if (old && old.text === card.text && old.name === card.name && old.replies.length === card.replies.length && old.replies.every((r, i) => r.say === card.replies[i]!.say && r.ok === card.replies[i]!.ok)) return;
    this.shown = card;
    this.root.hidden = false;
    this.root.replaceChildren(
      h('header', {}, h('b', {}, card.name), h('span', {}, card.title), card.bond ? h(card.bond === 'enemigo' ? 'em.sour' : 'em', {}, BOND[card.bond]) : null),
      h('p', {}, card.text),
      h('div.talk-replies', {}, ...card.replies.map((r, i) => h(r.ok ? 'button.talk-reply' : 'button.talk-reply.short', {
        type: 'button', tabIndex: -1,
        // Sin quedarse con el foco: el espacio y las flechas siguen siendo del juego.
        onmousedown: (event) => event.preventDefault(),
        onclick: () => this.hooks.answer(i),
      }, keycap(String(i + 1)), h('span', {}, r.say), r.cost > 0 ? h('small', {}, `${r.cost} €`) : null))),
      h('button.talk-close', { type: 'button', tabIndex: -1, onmousedown: (event) => event.preventDefault(), onclick: () => this.hooks.close() }, keycap('Esc'), h('span', {}, card.leave ?? 'Irse')),
    );
    if (!old || old.text !== card.text) {
      this.root.classList.remove('fresh');
      void this.root.offsetWidth;
      this.root.classList.add('fresh');
    }
  }
}
