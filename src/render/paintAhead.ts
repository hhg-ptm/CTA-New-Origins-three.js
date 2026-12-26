import type { Painted } from './textures';

/** Las texturas, que se empiezan a pintar nada más abrir la página. `undefined` si el hilo falla: se pintan al necesitarlas. */
export const painted = new Promise<Painted | undefined>((resolve) => {
  try {
    const worker = new Worker(new URL('./paintWorker.ts', import.meta.url), { type: 'module' });
    const over = (result?: Painted): void => { worker.terminate(); resolve(result); };
    worker.onmessage = ({ data }: MessageEvent<Painted>) => over(data);
    worker.onerror = () => over();
    // Si no contesta, no se espera para siempre.
    setTimeout(() => over(), 15000);
  } catch {
    resolve(undefined);
  }
});
