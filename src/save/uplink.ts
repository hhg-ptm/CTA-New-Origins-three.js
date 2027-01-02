import type { Uplink } from './keeper';

/** Lo que hay en la nube de un jugador. */
export interface Remote {
  /** `rev` tiene que ser el siguiente al que hay: si no, es que otro ha guardado después. */
  write(text: string, rev: number, session: string): Promise<void>;
  /** Por dónde va y de qué sesión es lo último; `null` si no hay nada. */
  peek(): Promise<{ rev: number; session: string } | null>;
}

export interface UplinkHost {
  remote: Remote;
  session: string;
  /** Número de lo último que hay en la nube. */
  rev: number;
  /** Ya está arriba: la copia de este navegador queda al día. */
  synced(text: string, rev: number): void;
  now(): number;
}

/** Lo que se le cuenta al jugador. */
export interface Tell {
  saved(): void;
  warn(text: string): void;
  /** Ha abierto la partida en otro sitio: aquí no se guarda más. */
  lost(): void;
}

/** Espera mínima entre subidas según lo que haya pasado, en segundos. */
export const GAP_S = { time: 180, moment: 60, urgent: 15, leave: 5 } as const;
/** Subidas por hora como mucho, pase lo que pase. El plan gratuito da 20.000 al día para todos los jugadores. */
export const HOURLY = 80;
const RETRY_S = 60;
const QUOTA_RETRY_S = 900;
const HOUR_MS = 3_600_000;

const codeOf = (error: unknown): string => String((error as { code?: unknown } | null)?.code ?? '');

/** Sube la partida sin pasarse: agrupa los cambios y guarda siempre lo último. */
export class Cloud implements Uplink {
  private pending: string | null = null;
  private gap: number = GAP_S.time;
  private since: number = GAP_S.urgent;
  private hold = 0;
  private sending: Promise<boolean> | null = null;
  private readonly sent: number[] = [];
  private troubled = false;
  private over = false;
  tell: Tell = { saved() {}, warn() {}, lost() {} };

  constructor(private readonly host: UplinkHost) {}

  offer(text: string, why: keyof typeof GAP_S): void {
    if (this.over) return;
    this.pending = text;
    this.gap = Math.min(this.gap, GAP_S[why]);
    // Al irse no habrá otra ocasión.
    if (why === 'leave') this.update(0);
  }

  update(dt: number): void {
    this.since += dt;
    this.hold = Math.max(0, this.hold - dt);
    if (this.pending === null || this.sending || this.over || this.hold > 0 || this.since < this.gap) return;
    const hour = this.host.now() - HOUR_MS;
    while (this.sent.length > 0 && this.sent[0]! < hour) this.sent.shift();
    if (this.sent.length >= HOURLY) return;
    void this.send();
  }

  /** Sube ya lo que falte, al cerrar la sesión. `false` si no se ha podido. */
  async finish(): Promise<boolean> {
    await this.sending;
    return this.pending === null || (!this.over && this.send());
  }

  private send(): Promise<boolean> {
    return this.sending = this.attempt().finally(() => { this.sending = null; });
  }

  private async attempt(): Promise<boolean> {
    const text = this.pending!;
    const { host, gap } = this;
    this.pending = null;
    this.gap = GAP_S.time;
    this.since = 0;
    this.sent.push(host.now());
    try {
      try {
        await host.remote.write(text, host.rev + 1, host.session);
      } catch (error) {
        // Puede que llegara y se perdiera la respuesta, o que alguien haya guardado después.
        const there = /permission-denied|not-found|already-exists|failed-precondition/.test(codeOf(error)) ? await host.remote.peek() : undefined;
        if (there === undefined) throw error;
        // Nadie ha guardado después: es la nube la que no admite la partida, y aquí se sigue guardando.
        if (there ? there.rev === host.rev && there.session !== host.session : host.rev === 0) throw error;
        if (there?.session !== host.session) {
          this.over = true;
          this.tell.lost();
          return false;
        }
        if (there.rev !== host.rev + 1) {
          host.rev = there.rev;
          await host.remote.write(text, host.rev + 1, host.session);
        }
      }
      host.rev += 1;
      host.synced(text, host.rev);
      this.troubled = false;
      this.tell.saved();
      return true;
    } catch (error) {
      // Lo más nuevo que haya llegado mientras tanto vale más que esto.
      this.pending ??= text;
      this.gap = Math.min(this.gap, gap);
      const full = /resource-exhausted/.test(codeOf(error));
      this.hold = full ? QUOTA_RETRY_S : RETRY_S;
      const refused = /permission-denied|unauthenticated|not-found/.test(codeOf(error));
      if (!this.troubled) this.tell.warn(refused ? `La nube del juego no admite tu partida (${codeOf(error)}). Se guarda solo en este navegador.` : full ? 'La nube ha llegado a su límite de hoy. Tu partida se guarda en este navegador y se subirá cuando se pueda.' : 'No se puede subir la partida. Se guarda en este navegador y se subirá al volver la conexión.');
      this.troubled = true;
      return false;
    }
  }
}
