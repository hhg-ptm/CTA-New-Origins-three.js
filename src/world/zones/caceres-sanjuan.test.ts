import { describe, expect, it } from 'vitest';
import { pointInPolygon } from '../../core/geom';
import { CACERES } from './caceres';
import { JUAN_BLOCKS, JUAN_PARTS } from './caceres-sanjuan';

describe('iglesia de San Juan', () => {
  it('va por cuerpos, con la torre más alta que la nave y sin la iglesia de una pieza', () => {
    const near = CACERES.blocks.filter((b) => b.poly.some((p) => Math.hypot(p.x - 374, p.z + 353) < 14));
    expect(near.filter((b) => b.flats?.style === 'church').map((b) => b.id).sort()).toEqual(JUAN_BLOCKS.map((b) => b.id));
    expect(near.some((b) => b.flats?.style === 'belfry')).toBe(false);
    const top = (part: string): number => JUAN_PARTS.find(([name]) => name === part)![3];
    expect(top('torre')).toBeGreaterThan(top('nave') + 5);
  });

  it('ningún árbol ni farola queda dentro', () => {
    const inside = (p: { x: number; z: number }): boolean => JUAN_BLOCKS.some((b) => pointInPolygon(p.x, p.z, b.poly));
    expect(CACERES.trees.filter(inside)).toEqual([]);
    expect(CACERES.lamps.filter(inside)).toEqual([]);
  });
});

describe('La Madrila', () => {
  it('las discotecas están en la plaza de Albatros y en la calle Niza', () => {
    const at = (name: string): { x: number; z: number } => { const b = CACERES.buildings.find((o) => o.name === name)!; return { x: b.x0 + b.w / 2, z: b.z0 + b.d / 2 }; };
    const off = (name: string, x: number, z: number): number => Math.hypot(at(name).x - x, at(name).z - z);
    expect(off('LA LUCIÉRNAGA', -118, -346)).toBeLessThan(12);
    expect(off('SALA PENUMBRA', -133, -299)).toBeLessThan(12);
    expect(off('SALA NIZA', -236, -280)).toBeLessThan(16);
  });
});
