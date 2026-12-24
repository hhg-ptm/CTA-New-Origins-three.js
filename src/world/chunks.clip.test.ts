import { describe, expect, it } from 'vitest';
import { pointInPolygon } from '../core/geom';
import { clipTo } from './chunks';

describe('recorte de pavimentos', () => {
  it('dentro del cuadro, el recorte tapa lo mismo que el polígono entero', () => {
    // Una estrella con un hueco enganchado por una línea de ida y vuelta, como los barrios.
    const star = Array.from({ length: 40 }, (_, i) => { const r = i % 2 ? 22 : 47; return { x: Math.cos((i / 40) * Math.PI * 2) * r, z: Math.sin((i / 40) * Math.PI * 2) * r }; });
    const hole = [{ x: 8, z: 2 }, { x: 8, z: 14 }, { x: -9, z: 11 }];
    const poly = [...star, star[0]!, ...hole, hole[0]!, star[0]!];
    const [x0, z0, x1, z1] = [-4, -6, 36, 34];
    const cut = clipTo(poly, x0, z0, x1, z1);
    for (let x = x0 + 0.37; x < x1; x += 0.71) for (let z = z0 + 0.41; z < z1; z += 0.73) expect(pointInPolygon(x, z, cut), `${x}, ${z}`).toBe(pointInPolygon(x, z, poly));
    expect(clipTo(poly, 100, 100, 120, 120)).toEqual([]);
  });
});
