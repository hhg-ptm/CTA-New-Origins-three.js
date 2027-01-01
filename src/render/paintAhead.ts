import type { Share } from './paintWorker';
import type { Painted } from './textures';

/** Una parte de las texturas. `undefined` si el hilo falla. */
const ask = (share: Share): Promise<Partial<Painted> | undefined> => new Promise((resolve) => {
  try {
    const worker = new Worker(new URL('./paintWorker.ts', import.meta.url), { type: 'module' });
    const over = (result?: Partial<Painted>): void => { worker.terminate(); resolve(result); };
    worker.onmessage = ({ data }: MessageEvent<Partial<Painted>>) => over(data);
    worker.onerror = () => over();
    worker.postMessage(share);
    // Si no contesta, no se espera para siempre.
    setTimeout(() => over(), 15000);
  } catch {
    resolve(undefined);
  }
});

/** Las texturas, que se empiezan a pintar nada más abrir la página. `undefined` si algún hilo falla: se pintan al necesitarlas. */
export const painted: Promise<Painted | undefined> = Promise.all([ask('surfaces'), ask('rest')]).then(([a, b]) => (a && b ? { ...a, ...b } as Painted : undefined));
