import type { Plate, Printed } from './thumbWorker';

/** Si el hilo no contesta a la primera en este tiempo, no se cuenta con él. */
const PATIENCE_MS = 8000;

/**
 * Pasa a archivo lo dibujado en un lienzo sin parar el juego: el lienzo se copia dentro de la gráfica y lo lee otro hilo.
 * Con `toBlob`, cada imagen esperaba a que la gráfica acabara todo lo que tenía pendiente. Donde no se pueda, `toBlob`.
 */
export class Printer {
  private worker: Worker | null = null;
  private readonly waiting = new Map<string, () => void>();
  private tried = false;

  constructor(private readonly done: (id: string, file: Blob) => void) {
    try {
      if (typeof OffscreenCanvas === 'undefined') return;
      this.worker = new Worker(new URL('./thumbWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<Printed>) => {
        this.done(data.id, data.file);
        this.waiting.get(data.id)?.();
        this.waiting.delete(data.id);
      };
    } catch {
      this.worker = null;
    }
  }

  /** Lo que hay ahora en el lienzo. Solo espera al resultado con la primera, para saber si el hilo funciona. */
  async print(id: string, canvas: HTMLCanvasElement): Promise<void> {
    if (!this.worker) {
      this.direct(id, canvas);
      return;
    }
    const first = !this.tried;
    this.tried = true;
    let works = true;
    try {
      const image = await createImageBitmap(canvas);
      const reply = new Promise<boolean>((resolve) => {
        this.waiting.set(id, () => resolve(true));
        if (!first) return;
        this.worker!.onerror = () => resolve(false);
        setTimeout(() => resolve(false), PATIENCE_MS);
      });
      this.worker.postMessage({ id, image } satisfies Plate, [image]);
      if (first) works = await reply;
    } catch {
      works = false;
    }
    if (works) return;
    this.worker?.terminate();
    this.worker = null;
    this.direct(id, canvas);
  }

  private direct(id: string, canvas: HTMLCanvasElement): void {
    canvas.toBlob((file) => { if (file) this.done(id, file); });
  }

  /** Cierra el hilo cuando acabe lo que le queda. */
  async close(): Promise<void> {
    const { worker } = this;
    if (!worker) return;
    const left = Promise.all([...this.waiting].map(([id, resolve]) => new Promise<void>((over) => { this.waiting.set(id, () => { resolve(); over(); }); })));
    await Promise.race([left, new Promise((resolve) => { setTimeout(resolve, PATIENCE_MS); })]);
    worker.terminate();
    this.worker = null;
  }
}
