/** Comprime las miniaturas en su propio hilo: leer el dibujo de la gráfica para la imagen al que lo pide. */
export interface Plate { id: string; image: ImageBitmap }
export interface Printed { id: string; file: Blob }

const scope = self as unknown as { onmessage: ((event: MessageEvent<Plate>) => void) | null; postMessage(data: Printed): void };
let canvas: OffscreenCanvas | null = null;
let queue = Promise.resolve();

async function print({ id, image }: Plate): Promise<void> {
  if (!canvas || canvas.width !== image.width || canvas.height !== image.height) canvas = new OffscreenCanvas(image.width, image.height);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.globalCompositeOperation = 'copy';
  g.drawImage(image, 0, 0);
  image.close();
  scope.postMessage({ id, file: await canvas.convertToBlob() });
}

// De una en una: todas usan el mismo lienzo.
scope.onmessage = ({ data }) => { queue = queue.then(() => print(data)); };
