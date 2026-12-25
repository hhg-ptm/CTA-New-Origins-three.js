/** Dibuja las teselas del plano en su propio hilo: el juego no se para mientras. */
import { MapPainter, tileRect, TILE_PX, type Shapes } from './mapPainter';

let painter: MapPainter | null = null;

interface Scope {
  onmessage: ((e: MessageEvent<Shapes | { key: string }>) => void) | null;
  postMessage(data: { key: string; image: ImageBitmap }, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;

scope.onmessage = ({ data }) => {
  if ('points' in data) {
    painter = new MapPainter(data);
    return;
  }
  if (!painter) return;
  const { rect, scale } = tileRect(data.key);
  const canvas = new OffscreenCanvas(TILE_PX, TILE_PX);
  // Por software: así no le quita la gráfica al juego.
  painter.paint(canvas.getContext('2d', { willReadFrequently: true })!, rect, scale);
  const image = canvas.transferToImageBitmap();
  scope.postMessage({ key: data.key, image }, [image]);
};
