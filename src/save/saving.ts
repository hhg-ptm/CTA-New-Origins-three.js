import { Keeper, type KeeperHost } from './keeper';
import type { Who } from './greet';

/** La partida que se está jugando, si es de una cuenta. Sin cuenta no hace nada. */
export class Saving {
  private keeper: Keeper | null = null;

  constructor(private readonly host: Pick<KeeperHost, 'capture' | 'marks' | 'tell'>) {}

  /** Hay cuenta y se guarda. En modo creativo deja de guardarse. */
  get on(): boolean {
    return this.keeper !== null && !this.keeper.stopped;
  }

  get account(): boolean {
    return this.keeper !== null;
  }

  begin(who: Who): void {
    if (who.as !== 'account') return;
    const { tell } = this.host;
    if (who.uplink) who.uplink.tell = { ...tell, lost: () => {
      this.stop();
      tell.lost();
    } };
    this.keeper = new Keeper({ ...this.host, shelf: who.shelf, uplink: who.uplink });
    // Al cambiar de pestaña o cerrar: es lo último que el navegador deja hacer.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    window.addEventListener('pagehide', () => this.flush());
    // Recién empezada ya queda apuntada: si se cierra a los diez segundos, existe.
    this.flush();
  }

  update(dt: number): void {
    this.keeper?.update(dt);
  }

  flush(): void {
    this.keeper?.flush();
  }

  /** No se vuelve a guardar nada en esta página. */
  stop(): void {
    if (this.keeper) this.keeper.stopped = true;
  }
}
