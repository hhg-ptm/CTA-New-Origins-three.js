import { describe, expect, it } from 'vitest';
import type { PremisesKind, Site } from '../empire/catalog';
import { Empire } from '../empire/empire';
import { Wallet } from '../game/economy';
import { PremisesMarks } from './premisesMarks';

const site = (kind: PremisesKind, id: string = kind): Site => ({ id, kind, name: id.toUpperCase(), rate: 1 });
const SITES = [site('trastero'), site('cultivo'), site('trastero', 'perdido')];

function start() {
  const empire = new Empire(SITES, () => 0.5);
  const marks = new PremisesMarks({ empire, door: (id) => (id === 'perdido' ? null : { x: SITES.findIndex((s) => s.id === id) * 10, z: 0 }) });
  marks.look();
  return { empire, marks };
}

describe('negocios en el mapa', () => {
  it('sin comprar nada, todos están en venta y con su precio', () => {
    const { marks } = start();
    expect(marks.owned).toEqual([]);
    expect(marks.sale.map((m) => [m.id, m.kind, m.name, m.x])).toEqual([['trastero', 'forsale', 'Trastero', 0], ['cultivo', 'forsale', 'Cultivo', 10]]);
    expect(marks.sale[0]!.note).toContain('€');
    expect(marks.sale[1]!.note).toContain('antes hace falta un trastero');
  });

  it('al comprarlo cambia de lista, es el mismo y ya no pide lo anterior', () => {
    const { empire, marks } = start();
    const was = marks.sale[0];
    empire.buy(SITES[0]!, new Wallet(1e6));
    marks.update(1);
    expect(marks.owned).toEqual([was]);
    expect(was).toMatchObject({ kind: 'business', note: 'Trastero', warn: false });
    expect(marks.sale.map((m) => m.id)).toEqual(['cultivo']);
    expect(marks.sale[0]!.note).not.toContain('antes');
  });

  it('avisa del precinto, de la puerta rota y, sin esperar, de un registro', () => {
    const { empire, marks } = start();
    const b = empire.buy(SITES[0]!, new Wallet(1e6))!;
    b.sealed = 100;
    marks.look();
    expect(marks.owned[0]).toMatchObject({ warn: true, urgent: false, note: 'Precintado' });
    b.sealed = 0;
    b.broken = 1;
    marks.look();
    expect(marks.owned[0]).toMatchObject({ warn: true, note: 'La puerta está rota' });
    empire.law.raid = { site: 'trastero', stage: 'coming', left: 60 } as never;
    marks.look();
    expect(marks.owned[0]).toMatchObject({ warn: true, urgent: true });
  });
});
