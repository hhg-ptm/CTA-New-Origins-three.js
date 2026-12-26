const WINDOW = 90;
/** Más lento que esto no llega a 50 imágenes por segundo. */
const SLOW_MS = 20.5;
const SCALES = [1, 0.82, 0.66, 0.5] as const;

const median = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1]!;

/**
 * Baja la resolución de dibujo (`scale`, sobre la pedida) cuando quien no llega es la gráfica. Si bajarla no
 * sirve de nada (pantalla a 30 Hz, ahorro de batería), la devuelve y no insiste.
 */
export class Pace {
  private level = 0;
  private settled = false;
  private before = 0;
  private readonly frames: number[] = [];
  private readonly busy: number[] = [];

  get scale(): number {
    return SCALES[this.level]!;
  }

  /** `frame`: lo que ha durado el fotograma; `busy`: lo que ha trabajado el procesador. True si cambia la escala. */
  note(frame: number, busy: number): boolean {
    // Un parón suelto (cambio de pestaña, carga) no cuenta.
    if (this.settled || frame > 200) return false;
    this.frames.push(frame);
    this.busy.push(busy);
    if (this.frames.length < WINDOW) return false;
    const [took, worked] = [median(this.frames), median(this.busy)];
    this.frames.length = 0;
    this.busy.length = 0;
    if (this.before > 0 && took > this.before * 0.94) {
      this.level -= 1;
      this.settled = true;
      return true;
    }
    this.before = 0;
    if (took < SLOW_MS || worked > took * 0.6 || this.level === SCALES.length - 1) return false;
    this.before = took;
    this.level += 1;
    return true;
  }

  reset(): void {
    Object.assign(this, { level: 0, settled: false, before: 0 });
    this.frames.length = 0;
    this.busy.length = 0;
  }
}
