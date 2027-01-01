import { sameGame, writeSave, type SaveGame } from './format';
import { Moments, type Marks, type Moment } from './moments';

/** Dónde se deja la partida en el navegador. */
export interface Shelf {
  put(text: string, at: number): void;
}

/** Lo que la sube a la cuenta: decide cuándo toca. */
export interface Uplink {
  offer(text: string, why: 'time' | 'moment' | 'urgent' | 'leave'): void;
  update(dt: number): void;
}

export interface KeeperHost {
  /** La partida de ahora, o nada si no es momento: a medio viaje, en modo creativo. */
  capture(): SaveGame | null;
  marks(): Marks;
  shelf: Shelf;
  uplink?: Uplink | null;
  /** Se ha guardado algo importante. */
  saved(): void;
}

/** Cada cuánto se guarda en el navegador, y cada cuánto se mira si ha pasado algo. */
export const SHELF_S = 15;
const LOOK_S = 0.25;

/** Guarda la partida sola: cada cierto tiempo, en los momentos importantes y al irse. */
export class Keeper {
  private since = 0;
  private lookIn = 0;
  private readonly moments = new Moments();
  private last: SaveGame | null = null;
  /** Algo importante que no se pudo guardar en su momento: se guarda en cuanto se pueda. */
  private due: Moment = 'none';
  stopped = false;

  constructor(private readonly host: KeeperHost) {}

  update(dt: number): void {
    if (this.stopped) return;
    this.since += dt;
    this.lookIn -= dt;
    if (this.lookIn > 0) return;
    this.lookIn = LOOK_S;
    this.host.uplink?.update(LOOK_S);
    const seen = this.moments.look(this.host.marks());
    if (seen === 'urgent' || (seen === 'moment' && this.due === 'none')) this.due = seen;
    if (this.due !== 'none') {
      const { due } = this;
      if (!this.keep(due)) return;
      this.due = 'none';
      if (!this.host.uplink) this.host.saved();
    } else if (this.since >= SHELF_S) this.keep('time');
  }

  /** Ahora mismo: al irse o antes de algo que no tiene vuelta atrás. */
  flush(): void {
    if (!this.stopped) this.keep('leave');
  }

  private keep(why: 'time' | 'moment' | 'urgent' | 'leave'): boolean {
    const game = this.host.capture();
    if (!game) return false;
    this.since = 0;
    // Parado en una esquina no hay nada nuevo que subir.
    if (why !== 'urgent' && why !== 'leave' && this.last && sameGame(this.last, game)) return true;
    this.last = game;
    const text = writeSave(game);
    this.host.shelf.put(text, game.at);
    this.host.uplink?.offer(text, why);
    return true;
  }
}
