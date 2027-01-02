import { describe, expect, it } from 'vitest';
import type { EstateSite } from '../estate/catalog';
import { SaleMarks } from './saleMarks';

const SITES: EstateSite[] = [
  { id: 'nave', name: 'La nave', rate: 1, class: 'lockup', kind: 'nave' },
  { id: 'casa', name: 'La casa', rate: 1, class: 'home', kind: 'casa' },
  { id: 'perdida', name: 'Sin puerta', rate: 1, class: 'home', kind: 'casa' },
];

function start() {
  const mine = new Set<string>();
  const marks = new SaleMarks({
    sites: SITES, listings: [{ id: 'piso', name: 'El piso', price: 14500, door: { x: 5, z: 6, face: 0 } }],
    owns: (id) => mine.has(id), has: (id) => mine.has(id), door: (id) => (id === 'perdida' ? null : { x: 1, z: 2 }),
  });
  marks.look();
  return { mine, marks };
}

describe('casas, pisos y garajes en venta en el mapa', () => {
  it('cada uno con su dibujo y su precio', () => {
    const { marks } = start();
    expect(marks.sale.map((m) => [m.id, m.kind])).toEqual([['nave', 'lockupsale'], ['casa', 'homesale'], ['piso', 'flatsale']]);
    expect(marks.sale[0]!.note).toContain('28.000 €');
    expect(marks.sale[2]).toMatchObject({ x: 5, z: 6 });
  });

  it('al comprar uno deja de estar en venta y los demás siguen siendo los mismos', () => {
    const { mine, marks } = start();
    const [, casa] = marks.sale;
    mine.add('nave').add('piso');
    marks.update(1);
    expect(marks.sale).toEqual([casa]);
    expect(marks.sale[0]).toBe(casa);
  });
});
