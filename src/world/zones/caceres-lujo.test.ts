import { describe, expect, it } from 'vitest';
import { pointInPolygon, rectPolygon } from '../../core/geom';
import { Terrain } from '../terrain';
import { CACERES } from './caceres';
import { inEstate, LUXURY_BUILDINGS, LUXURY_GATES, LUXURY_HALLS, LUXURY_PLOTS, LUXURY_POOLS } from './caceres-lujo';
import { ADDRESSES, PROPERTIES } from './caceres-propiedades';

const homes = PROPERTIES.filter((s) => s.class === 'home' && s.annex);

describe('casas de lujo', () => {
  it('cada una tiene su casa, su garaje y dos cancelas', () => {
    expect(homes.length).toBeGreaterThan(0);
    for (const { id } of homes) {
      expect(CACERES.villas!.filter((b) => b.id === ADDRESSES.get(id))).toHaveLength(1);
      expect(LUXURY_HALLS.filter((h) => h.annex?.id === id)).toHaveLength(1);
      expect(LUXURY_GATES.filter((g) => g.site === id).map((g) => g.kind).sort()).toEqual(['car', 'foot']);
    }
  });

  it('no pisan nada de la ciudad: ni edificios, ni calzadas, ni naves', () => {
    for (const { poly } of LUXURY_PLOTS) {
      const hit = (other: readonly { x: number; z: number }[]): boolean => other.some((p) => pointInPolygon(p.x, p.z, poly)) || poly.some((p) => pointInPolygon(p.x, p.z, other));
      expect(CACERES.blocks.filter((b) => hit(b.poly))).toEqual([]);
      expect(CACERES.buildings.filter((b) => hit(rectPolygon(b.x0 + b.w / 2, b.z0 + b.d / 2, b.w, b.d, b.angle ?? 0)))).toEqual([]);
      expect(CACERES.surfaces.filter((s) => s.kind === 'asphalt' && hit(s.poly))).toEqual([]);
    }
  });

  it('dentro no queda mobiliario de la calle', () => {
    expect(CACERES.benches.filter((b) => inEstate(b.x, b.z))).toEqual([]);
  });

  it('la casa, el garaje y la piscina caben dentro de la finca', () => {
    for (const b of LUXURY_BUILDINGS) for (const p of rectPolygon(b.x0 + b.w / 2, b.z0 + b.d / 2, b.w, b.d, b.angle ?? 0)) expect(inEstate(p.x, p.z)).toBe(true);
    for (const pool of LUXURY_POOLS) for (const p of pool.poly) expect(inEstate(p.x, p.z, -1)).toBe(true);
  });

  it('el suelo de la finca es llano y su borde casa con el de la ciudad', () => {
    const ground = new Terrain(CACERES.terrain!);
    for (const [i, gate] of LUXURY_GATES.entries()) expect(Math.abs(ground.heightAt(gate.x, gate.z) - gate.y), `cancela ${i}`).toBeLessThan(0.02);
    for (const b of LUXURY_BUILDINGS) expect(Math.abs(ground.heightAt(b.x0 + b.w / 2, b.z0 + b.d / 2) - (b.y! - 0.1))).toBeLessThan(0.02);
  });
});
