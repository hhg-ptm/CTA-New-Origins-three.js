import type { Rect } from '../world/reach';
import { MapPainter, SIDE_PX, TILE_PX, tileRect, type Shapes } from './mapPainter';

/** Niveles de detalle: `2 ** nivel` píxeles por metro. El más lejano se guarda siempre, de fondo. */
export const FAR_LEVEL = -2;
const NEAR_LEVEL = 3;
/** Teselas guardadas (1 MB cada una) y encargadas a la vez. */
const KEPT = 150;
const AT_ONCE = 6;

type Tile = ImageBitmap | HTMLCanvasElement;

export const tileKey = (level: number, i: number, j: number): string => `${level},${i},${j}`;

/** Nivel con el que se ve nítido a `scale` píxeles de pantalla por metro. */
export const levelFor = (scale: number): number => Math.min(NEAR_LEVEL, Math.max(FAR_LEVEL, Math.ceil(Math.log2(scale) - 0.05)));

/**
 * El plano a trozos y por niveles, como en los mapas de la web. Los dibuja otro hilo según se van
 * viendo; mientras llega uno, en su sitio va el del nivel más lejano, ampliado.
 */
export class MapTiles {
  private readonly tiles = new Map<string, Tile>();
  private readonly asked = new Set<string>();
  private worker: Worker | null = null;
  private painter: MapPainter | null = null;
  private started = false;
  /** Las del fondo que faltan: se encargan cuando no hay nada a la vista que esperar. */
  private readonly rest: string[] = [];
  /** Sube cada vez que llega una tesela: hay algo nuevo que enseñar. */
  version = 0;

  constructor(private readonly shapes: Shapes) {}

  private start(): void {
    this.started = true;
    if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
      try {
        const worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }: MessageEvent<{ key: string; image: ImageBitmap }>) => { this.keep(data.key, data.image); };
        // Sin hilo aparte se dibuja aquí, de una en una.
        worker.onerror = () => {
          this.worker = null;
          this.asked.clear();
          this.painter ??= new MapPainter(this.shapes);
          this.version += 1;
        };
        worker.postMessage(this.shapes);
        this.worker = worker;
      } catch {
        this.worker = null;
      }
    }
    if (!this.worker) this.painter = new MapPainter(this.shapes);
    this.background();
  }

  /** Apunta las teselas del fondo. */
  private background(): void {
    const side = SIDE_PX / 2 ** FAR_LEVEL;
    const keys = new Set<string>();
    for (const r of this.shapes.reach) {
      for (let j = Math.floor(r.z0 / side); j <= Math.floor(r.z1 / side); j += 1) for (let i = Math.floor(r.x0 / side); i <= Math.floor(r.x1 / side); i += 1) keys.add(tileKey(FAR_LEVEL, i, j));
    }
    this.rest.push(...keys);
  }

  private ask(key: string): void {
    this.asked.add(key);
    this.worker!.postMessage({ key });
  }

  private keep(key: string, tile: Tile): void {
    this.asked.delete(key);
    this.tiles.set(key, tile);
    this.version += 1;
    for (const old of this.tiles.keys()) {
      if (this.tiles.size <= KEPT) break;
      if (old.startsWith(`${FAR_LEVEL},`)) continue;
      const gone = this.tiles.get(old)!;
      if ('close' in gone) gone.close();
      this.tiles.delete(old);
    }
  }

  private known(key: string): Tile | null {
    const tile = this.tiles.get(key);
    if (!tile) return null;
    // La recién usada, al final: se tira la que lleve más tiempo sin verse.
    this.tiles.delete(key);
    this.tiles.set(key, tile);
    return tile;
  }

  /** Pinta el recuadro `seen` en un lienzo ya colocado en metros; `scale` son píxeles reales por metro. */
  draw(ctx: CanvasRenderingContext2D, seen: Rect, scale: number): void {
    if (!this.started) this.start();
    const level = levelFor(scale);
    const side = SIDE_PX / 2 ** level;
    const [mx, mz] = [(seen.x0 + seen.x1) / 2, (seen.z0 + seen.z1) / 2];
    const missing: { key: string; off: number }[] = [];
    for (let j = Math.floor(seen.z0 / side); j <= Math.floor(seen.z1 / side); j += 1) {
      for (let i = Math.floor(seen.x0 / side); i <= Math.floor(seen.x1 / side); i += 1) {
        const key = tileKey(level, i, j);
        const { rect } = tileRect(key);
        if (!this.shapes.reach.some((r) => r.x0 < rect.x1 && r.x1 > rect.x0 && r.z0 < rect.z1 && r.z1 > rect.z0)) continue;
        const tile = this.known(key);
        if (tile) {
          ctx.drawImage(tile, rect.x0, rect.z0, rect.x1 - rect.x0, rect.z1 - rect.z0);
          continue;
        }
        if (!this.asked.has(key)) missing.push({ key, off: Math.hypot((i + 0.5) * side - mx, (j + 0.5) * side - mz) });
        this.standIn(ctx, level, i, j, rect);
      }
    }
    // Primero, el centro.
    missing.sort((a, b) => a.off - b.off);
    if (!this.worker) {
      const next = missing[0]?.key;
      if (next) this.paintHere(next);
      return;
    }
    for (const { key } of missing.slice(0, Math.max(0, AT_ONCE - this.asked.size))) this.ask(key);
    if (this.asked.size > 0) return;
    let next = this.rest.pop();
    while (next && this.tiles.has(next)) next = this.rest.pop();
    if (next) this.ask(next);
  }

  /** El trozo que toca de una tesela más lejana, ampliado. */
  private standIn(ctx: CanvasRenderingContext2D, level: number, i: number, j: number, rect: Rect): void {
    for (let up = level - 1; up >= FAR_LEVEL; up -= 1) {
      const shrink = 2 ** (level - up);
      const key = tileKey(up, Math.floor(i / shrink), Math.floor(j / shrink));
      const tile = this.tiles.get(key);
      if (!tile) continue;
      const { rect: whole, scale } = tileRect(key);
      ctx.drawImage(tile, (rect.x0 - whole.x0) * scale, (rect.z0 - whole.z0) * scale, (rect.x1 - rect.x0) * scale, (rect.z1 - rect.z0) * scale, rect.x0, rect.z0, rect.x1 - rect.x0, rect.z1 - rect.z0);
      return;
    }
  }

  private paintHere(key: string): void {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TILE_PX;
    const { rect, scale } = tileRect(key);
    this.painter?.paint(canvas.getContext('2d')!, rect, scale);
    this.keep(key, canvas);
  }
}
