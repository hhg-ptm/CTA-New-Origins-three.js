import { describe, expect, it } from 'vitest';
import { LAYER, MapPainter, tileRect, type Shapes } from './mapPainter';
import { FAR_LEVEL, levelFor, tileKey } from './mapTiles';

/** Casas de 10 × 10 en fila, cada 100 m, sobre un suelo que lo cubre todo. */
function row(n: number): Shapes {
  const points: number[] = [-500, -500, 5000, -500, 5000, 500, -500, 500];
  const starts = [0, 4];
  const layer: number[] = [LAYER.floor];
  for (let i = 0; i < n; i += 1) {
    const x = i * 100;
    points.push(x, 0, x + 10, 0, x + 10, 10, x, 10);
    starts.push(points.length / 2);
    layer.push(LAYER.block);
  }
  return { points: new Float32Array(points), starts: new Uint32Array(starts), layer: new Uint8Array(layer), ink: new Uint8Array(layer.length), inks: ['#000'], reach: [{ x0: -500, z0: -500, x1: 5000, z1: 500 }] };
}

describe('Teselas del plano', () => {
  it('cada recuadro mira solo lo suyo, una vez y en orden', () => {
    const painter = new MapPainter(row(40));
    const layers = painter.within({ x0: 290, z0: -50, x1: 520, z1: 50 });
    expect(layers[LAYER.floor]).toEqual([0]);
    const blocks = layers[LAYER.block]!;
    for (const i of [4, 5, 6]) expect(blocks).toContain(i);
    expect(blocks.length).toBeLessThan(8);
    expect([...blocks].sort((a, b) => a - b)).toEqual(blocks);
    expect(new Set(blocks).size).toBe(blocks.length);
    expect(painter.within({ x0: 290, z0: 3000, x1: 520, z1: 3100 }).flat()).toEqual([]);
  });

  it('las teselas se tocan y el nivel nunca queda borroso', () => {
    const [a, b] = [tileRect(tileKey(1, 3, -2)), tileRect(tileKey(1, 4, -2))];
    expect(a.scale).toBe(2);
    expect(a.rect.x1).toBeGreaterThan(b.rect.x0);
    expect(a.rect.x1 - b.rect.x0).toBeLessThan(3);
    for (const scale of [0.3, 0.9, 1.7, 3, 7]) expect(2 ** levelFor(scale)).toBeGreaterThan(scale * 0.95);
    expect(levelFor(0.01)).toBe(FAR_LEVEL);
  });
});
