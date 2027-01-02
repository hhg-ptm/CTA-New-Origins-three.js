import { describe, expect, it } from 'vitest';
import { pointInPolygon } from '../../core/geom';
import { cutOut } from './carve';

const host = (): Parameters<typeof cutOut>[0] => ({ id: 1, poly: [{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 30, z: 20 }, { x: 0, z: 20 }], seen: [0, 1, 2, 3], feet: [5, 6, 7, 8], fronts: [0, 1, 2, 2, 3, 4] });
const area = (poly: readonly { x: number; z: number }[]): number => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]!; return s + p.x * q.z - q.x * p.z; }, 0) / 2);

describe('recorte de un local', () => {
  it('en medio de la fachada deja un bocado y todo lo demás igual', () => {
    const cut = cutOut(host(), { x: 15, z: 0 }, 10, 12)!;
    expect([cut.x, cut.z]).toEqual([15, 0]);
    // Mira hacia −Z, a la calle.
    expect(Math.cos(cut.angle)).toBeCloseTo(-1);
    const { poly, seen, feet, fronts } = cut.rest!;
    expect(area(poly)).toBeCloseTo(600 - 10.1 * 12.05);
    expect(pointInPolygon(15, 5, poly)).toBe(false);
    expect(pointInPolygon(3, 5, poly)).toBe(true);
    expect(seen).toEqual([0, -1, -1, -1, 0, 1, 2, 3]);
    expect(feet).toHaveLength(8);
    // El comercio de la fachada se pierde; el de atrás cambia de número de lado.
    expect(fronts).toEqual([6, 3, 4]);
  });

  it('en una esquina se la lleva entera, sin dejar una astilla', () => {
    const { rest } = cutOut(host(), { x: 5.05, z: 0 }, 10, 12)!;
    expect(rest!.poly).toHaveLength(6);
    expect(area(rest!.poly)).toBeCloseTo(600 - 10.1 * 12.05, 0);
    expect(rest!.seen).toEqual([-1, -1, 0, 1, 2, 3]);
  });

  it('a todo lo ancho deja solo el fondo', () => {
    const { rest } = cutOut(host(), { x: 15, z: 0 }, 29.4, 12)!;
    expect(rest!.poly).toHaveLength(4);
    expect(Math.min(...rest!.poly.map((p) => p.z))).toBeCloseTo(12.05);
  });

  it('donde no cabe, no hay local', () => {
    expect(cutOut(host(), { x: 15, z: 0 }, 31, 5)).toBeNull();
    expect(cutOut(host(), { x: 15, z: 9 }, 5, 5)).toBeNull();
  });
});
