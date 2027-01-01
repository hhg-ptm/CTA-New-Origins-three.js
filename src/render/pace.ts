const WINDOW = 90;
/** Más lento que esto no llega a 57 imágenes por segundo. */
const SLOW_MS = 17.6;
const SCALES = [1, 0.82, 2 / 3, 0.5] as const;
/** Tiene que ir mal todas estas ventanas seguidas: un tropiezo suelto no baja nada. */
const STREAK = 2;
/** Parte del fotograma que puede llevarse el procesador para que valga la pena bajar. */
const BUSY = 0.85;
/** Por debajo de los píxeles de la pantalla se nota: ahí solo se baja si el freno es claramente la gráfica. */
const BUSY_BLURRED = 0.6;

const median = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1]!;
/** Media sin los cinco peores. La mediana no sirve: con la pantalla mandando, los fotogramas perdidos no se ven en ella. */
const mean = (list: readonly number[]): number => {
  const calm = [...list].sort((a, b) => a - b).slice(0, -5);
  return calm.reduce((a, b) => a + b, 0) / calm.length;
};

/**
 * Baja la resolución de dibujo (`scale`, sobre la pedida) cuando quien no llega es la gráfica. Si bajarla no
 * sirve de nada (pantalla a 30 Hz, ahorro de batería), la devuelve y no insiste.
 */
export class Pace {
  /** Escala con la que se dibuja justo un píxel por cada uno de la pantalla. */
  sharp = 1;
  private level = 0;
  /** Desde dónde se empezó a probar, y cuánto duraba allí el fotograma. */
  private from = 0;
  private before = 0;
  private slow = 0;
  private settled = false;
  private readonly frames: number[] = [];
  private readonly busy: number[] = [];

  get scale(): number {
    return SCALES[this.level]!;
  }

  /** `frame`: lo que ha durado el fotograma; `busy`: lo que ha trabajado el procesador. True si cambia la escala. */
  note(frame: number, busy: number): boolean {
    // Un parón suelto (cambio de pestaña) no cuenta.
    if (this.settled || frame > 200) return false;
    this.frames.push(frame);
    this.busy.push(busy);
    if (this.frames.length < WINDOW) return false;
    const [took, worked] = [mean(this.frames), median(this.busy)];
    this.clear();
    if (this.before > 0) {
      if (took <= this.before * 0.94) this.before = 0;
      // Con la pantalla mandando, un escalón puede no bastar para ganar un fotograma: se prueba otro.
      else if (this.level - this.from < 2 && this.worth(took, worked)) return this.lower();
      else {
        this.level = this.from;
        this.settled = true;
        return true;
      }
    }
    this.slow = took >= SLOW_MS && this.worth(took, worked) ? this.slow + 1 : 0;
    if (this.slow < STREAK) return false;
    this.before = took;
    this.from = this.level;
    return this.lower();
  }

  /** Fotogramas que no dicen nada de la gráfica (cargando, de viaje, compilando): se empieza a contar otra vez. */
  skip(): void {
    this.slow = 0;
    this.clear();
  }

  /** Se ha viajado: lo medido en el otro sitio no sirve para comparar. */
  forget(): void {
    this.before = 0;
    this.skip();
  }

  reset(): void {
    this.level = 0;
    this.settled = false;
    this.forget();
  }

  private worth(took: number, worked: number): boolean {
    const next = SCALES[this.level + 1];
    return next !== undefined && worked <= took * (next < this.sharp - 0.001 ? BUSY_BLURRED : BUSY);
  }

  private lower(): boolean {
    this.slow = 0;
    this.level += 1;
    return true;
  }

  private clear(): void {
    this.frames.length = 0;
    this.busy.length = 0;
  }
}
