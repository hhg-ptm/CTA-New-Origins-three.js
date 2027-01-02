import { FLOORS, GROUPS, MOODS, PAINTS, PIECES, pieceOf, STYLES, USED, type Group, type Piece } from '../flats/catalog';
import type { Draft } from '../flats/flats';
import type { Placed } from '../flats/decor';
import { h, keycap, put } from './dom';
import { euros } from './phoneKit';
import type { PieceShots } from './pieceShots';
import './decorate.css';

export type Shelf = Group | 'almacen' | 'paredes' | 'suelos' | 'luz';

/** Lo que el panel pide a quien lleva la reforma. */
export interface DecorateHooks {
  /** Coge uno nuevo para ponerlo; con algo elegido y `swap`, lo cambia por él. */
  pick(kind: { piece: string; tint: number }, swap: boolean): void;
  finish(look: { paint?: string; floor?: string }, all: boolean): void;
  light(mood: string): void;
  recolour(tint: number): void;
  carry(): void;
  turn(): void;
  remove(): void;
  undo(): void;
  confirm(): void;
  cancel(): void;
  sell(kind: { piece: string; tint: number }): void;
  balance(): number;
  /** Habitación a la que se mira: la que se pinta. */
  room(): { id: string; name: string } | null;
}

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const SHELVES: readonly (readonly [Shelf, string])[] = [...(Object.entries(GROUPS) as [Group, string][]), ['paredes', 'Paredes'], ['suelos', 'Suelos'], ['luz', 'Ambiente'], ['almacen', 'Almacén']];

/** Panel de la reforma: catálogo a la izquierda, lo elegido abajo y la cuenta arriba a la derecha. */
export class DecorateUi {
  readonly root: HTMLElement;
  private draft: Draft | null = null;
  private shelf: Shelf = 'asientos';
  /** Color mirado de cada mueble. */
  private readonly looked = new Map<string, number>();
  private swapping = false;
  private chosen: Placed | null = null;
  private readonly title = h('b');
  private readonly tabs = h('nav.deco-tabs', { role: 'tablist' });
  private readonly list = h('div.deco-list');
  private readonly bill = h('div.deco-bill');
  private readonly total = h('b');
  private readonly note = h('p.deco-note', { role: 'status' });
  private readonly bar = h('div.deco-bar', { hidden: true });
  private readonly undoKey: HTMLButtonElement;
  private readonly accept: HTMLButtonElement;
  private noteLeft = 0;

  constructor(private readonly hooks: DecorateHooks, private readonly shots: PieceShots) {
    this.undoKey = this.button('deco-soft', () => hooks.undo(), 'Deshacer');
    this.accept = this.button('deco-main', () => hooks.confirm(), 'Confirmar');
    const keys = h('footer.deco-keys', {}, keycap('W A S D'), h('span', {}, 'mover la vista'), keycap('Botón central'), h('span', {}, 'girarla'), keycap('R'), h('span', {}, 'girar'), keycap('Supr'), h('span', {}, 'retirar'), keycap('Esc'), h('span', {}, 'soltar o salir'));
    this.root = h('section.deco', { hidden: true }, h('div.deco-panel', {}, h('header', {}, h('small', {}, 'Decorar'), this.title), this.tabs, this.list, keys),
      h('aside.deco-sum', {}, this.bill, h('div.deco-total', {}, h('span', {}, 'A pagar'), this.total), this.accept, h('div', {}, this.undoKey, this.button('deco-soft', () => hooks.cancel(), 'Cancelar'))), this.note, this.bar);
  }

  private button(cls: string, act: () => void, ...children: (Node | string | null)[]): HTMLButtonElement {
    return h(`button.${cls}`, { type: 'button', tabIndex: -1, onclick: act }, ...children);
  }

  get open(): boolean {
    return this.draft !== null;
  }

  /** Parte de la pantalla que tapa el catálogo. */
  get covered(): number {
    return (this.root.firstElementChild as HTMLElement).getBoundingClientRect().right / Math.max(1, window.innerWidth);
  }

  show(draft: Draft): void {
    this.draft = draft;
    this.chosen = null;
    this.swapping = false;
    this.root.hidden = false;
    put(this.title, draft.listing.name);
    this.goShelf('asientos');
    this.sync();
    this.select(null);
  }

  close(): void {
    this.draft = null;
    this.root.hidden = true;
    this.shots.close();
  }

  update(dt: number): void {
    if (this.noteLeft <= 0) return;
    this.noteLeft -= dt;
    if (this.noteLeft <= 0) this.note.classList.remove('in');
  }

  say(text: string, bad = false): void {
    put(this.note, text);
    this.note.classList.add('in');
    this.note.classList.toggle('bad', bad);
    this.noteLeft = 3.2;
  }

  /** Lo que se avisó ya no viene al caso. */
  hush(): void {
    this.noteLeft = 0;
    this.note.classList.remove('in');
  }

  /** Pone al día la cuenta y lo que depende de ella. */
  sync(): void {
    const { draft, hooks } = this;
    if (!draft) return;
    const lines = draft.bill();
    const { cost } = draft;
    this.bill.replaceChildren(...lines.slice(0, 7).map((l) => h('div', {}, h('span', {}, l.count > 1 ? `${l.name} × ${l.count}` : l.name), h('em', {}, euros(l.price)))), ...(lines.length > 7 ? [h('div', {}, h('span', {}, `y ${lines.length - 7} cosas más`), h('em', {}, ''))] : []));
    put(this.total, euros(cost));
    const short = cost > hooks.balance();
    this.accept.disabled = !draft.dirty || short;
    put(this.accept, short ? 'No te llega' : cost > 0 ? 'Pagar y confirmar' : 'Confirmar');
    this.undoKey.disabled = !draft.undoable;
    if (this.shelf === 'almacen') this.fill();
  }

  /** La habitación a la que se mira ha cambiado. */
  roomChanged(): void {
    if (this.shelf === 'paredes' || this.shelf === 'suelos') this.fill();
  }

  /** Lo elegido en la casa, con lo que se puede hacer con ello. */
  select(item: Placed | null): void {
    this.chosen = item;
    if (!item) this.swapping = false;
    this.bar.hidden = item === null;
    if (!item) {
      if (this.draft && this.swapping) this.fill();
      return;
    }
    const piece = pieceOf(item.piece)!;
    this.bar.replaceChildren(h('b', {}, piece.name), ...(piece.tints.length > 1 ? [this.chips(piece, item.tint, (t) => this.hooks.recolour(t))] : []),
      this.button('deco-soft', () => this.hooks.carry(), 'Mover'), this.button('deco-soft', () => this.hooks.turn(), 'Girar'),
      this.button(this.swapping ? 'deco-soft.on' : 'deco-soft', () => {
        this.swapping = !this.swapping;
        if (this.swapping && piece.group !== 'fijo') this.goShelf(piece.group);
        this.select(item);
        if (this.swapping) this.say('Elige en el catálogo por qué lo cambias.');
      }, 'Cambiar por otro'), this.button('deco-soft', () => this.hooks.remove(), 'Retirar'));
  }

  private chips(piece: Piece, at: number, pick: (tint: number) => void): HTMLElement {
    return h('span.deco-chips', {}, ...piece.tints.map((c, i) => h(i === at ? 'button.on' : 'button', { type: 'button', tabIndex: -1, title: `Color ${i + 1}`, ariaLabel: `Color ${i + 1}`, style: `background:${css(c)}`, onclick: (event: MouseEvent) => { event.stopPropagation(); pick(i); } })));
  }

  private goShelf(shelf: Shelf): void {
    this.shelf = shelf;
    this.tabs.replaceChildren(...SHELVES.map(([id, name]) => h(id === shelf ? 'button.on' : 'button', { type: 'button', role: 'tab', tabIndex: -1, ariaSelected: `${id === shelf}`, onclick: () => this.goShelf(id) }, name)));
    this.list.scrollTop = 0;
    this.fill();
  }

  private fill(): void {
    const { draft, shelf } = this;
    if (!draft) return;
    this.shots.forget();
    if (shelf === 'paredes' || shelf === 'suelos') this.finishes(draft, shelf === 'paredes');
    else if (shelf === 'luz') {
      this.list.replaceChildren(h('p', {}, 'El color de la luz de toda la casa. Las lámparas que pongas la hacen más fuerte.'), ...MOODS.map((m) => this.swatch(m.name, css(m.color), m.price === 0 ? 'Gratis' : euros(m.price), draft.decor.mood === m.id, () => this.hooks.light(m.id))));
    } else if (shelf === 'almacen') {
      const kept = draft.stored();
      this.list.replaceChildren(h('p', {}, kept.length > 0 ? 'Lo que retiras y ya era tuyo. Ponerlo otra vez no cuesta, en esta casa o en otra.' : 'Aquí acaba lo que retiras, si ya era tuyo. Ahora no hay nada.'), ...kept.map((o) => this.card(pieceOf(o.piece)!, o.tint, `Tienes ${o.count}`, draft.dirty ? null : Math.round(pieceOf(o.piece)!.price * USED))));
    } else this.list.replaceChildren(...PIECES.filter((p) => p.group === shelf).map((p) => this.card(p, this.looked.get(p.id) ?? 0)));
  }

  private finishes(draft: Draft, walls: boolean): void {
    const room = this.hooks.room();
    const look = room ? draft.decor.looks[room.id]! : null;
    const all = h('input', { type: 'checkbox', checked: this.everywhere, onchange: () => { this.everywhere = all.checked; this.fill(); } });
    const rooms = this.everywhere ? draft.listing.plan.rooms.map((r) => r.id) : room ? [room.id] : [];
    this.list.replaceChildren(h('p', {}, this.everywhere ? 'Toda la casa' : room ? `Habitación a la que miras: ${room.name.toLowerCase()}` : 'Mira a una habitación.'), h('label.deco-all', {}, all, 'En toda la casa'),
      ...(walls ? PAINTS : FLOORS).map((f) => {
        const part = walls ? { paint: f.id } : { floor: f.id };
        const on = !this.everywhere && (walls ? look?.paint : look?.floor) === f.id;
        const cost = rooms.reduce((n, id) => n + draft.costOf(id, part), 0);
        return this.swatch(f.name, css(f.color), cost === 0 ? 'Gratis' : euros(cost), on, () => this.hooks.finish(part, this.everywhere));
      }));
  }
  private everywhere = false;

  private swatch(name: string, color: string, price: string, on: boolean, act: () => void): HTMLElement {
    return h(on ? 'button.deco-swatch.on' : 'button.deco-swatch', { type: 'button', tabIndex: -1, onclick: () => { act(); this.fill(); } }, h('i', { style: `background:${color}` }), h('span', {}, name), h('em', {}, price));
  }

  private card(piece: Piece, tint: number, tag?: string, sell: number | null = null): HTMLElement {
    const image = h('img', { alt: '', draggable: false });
    this.shots.get(piece.id, tint, (url) => { image.src = url; });
    const spare = this.draft!.spareOf({ piece: piece.id, tint });
    const card = h('div.deco-card', { role: 'button', onclick: () => this.hooks.pick({ piece: piece.id, tint }, this.swapping && this.chosen !== null) }, image,
      h('b', {}, piece.name), h('small', {}, `${STYLES[piece.style]} · ${(piece.w * 100).toFixed(0)} × ${(piece.d * 100).toFixed(0)} cm`),
      h('div', {}, h('em', {}, tag ?? (spare > 0 ? `Tienes ${spare}` : euros(piece.price))), !tag && piece.tints.length > 1 ? this.chips(piece, tint, (t) => {
        this.looked.set(piece.id, t);
        card.replaceWith(this.card(piece, t));
      }) : null, sell !== null ? this.button('deco-sell', () => this.hooks.sell({ piece: piece.id, tint }), `Vender por ${euros(sell)}`) : null));
    if (sell !== null) card.querySelector('.deco-sell')!.addEventListener('click', (event) => event.stopPropagation());
    return card;
  }
}
