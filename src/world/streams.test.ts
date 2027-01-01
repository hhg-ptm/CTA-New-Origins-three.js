import { describe, expect, it } from 'vitest';
import { course, HALF_M, Streams } from './streams';
import { Terrain } from './terrain';
import { CACERES } from './zones/caceres';

describe('los arroyos', () => {
  const streams = new Streams(CACERES.streams ?? []);
  const terrain = new Terrain(CACERES.terrain);

  it('corren siempre cuesta abajo', () => {
    for (const line of streams.lines) for (let i = 1; i < line.length; i += 1) expect(line[i]!.level).toBeLessThanOrEqual(line[i - 1]!.level + 1e-6);
  });

  it('el agua descansa en su lecho: ni flota ni pasa de la rodilla', () => {
    const depths = streams.lines.flatMap((line) => line.slice(4, -4).map((p) => p.level - terrain.drawnHeightAt(p.x, p.z))).sort((a, b) => a - b);
    const wet = depths.filter((d) => d > 0.05);
    expect(wet.length / depths.length).toBeGreaterThan(0.93);
    expect(depths[depths.length >> 1]).toBeGreaterThan(0.12);
    expect(depths[Math.floor(depths.length * 0.99)]).toBeLessThan(0.5);
  });

  it('solo hay agua dentro del cauce', () => {
    const p = course(CACERES.streams![0]!)[10]!;
    expect(streams.levelAt(p.x, p.z)).toBeCloseTo(p.level, 1);
    expect(streams.levelAt(p.x - p.dz * (HALF_M + 4), p.z + p.dx * (HALF_M + 4))).toBeNull();
  });
});
