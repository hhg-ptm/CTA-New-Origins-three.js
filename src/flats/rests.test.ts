import { describe, expect, it } from 'vitest';
import { circleHitsPolygon, rotate } from '../core/geom';
import { inFrame, inMap, lieDown, mirrored, SOAKING } from '../core/repose';
import { PIECES, pieceOf } from './catalog';
import { Flats, shellOf } from './flats';
import { LISTINGS } from './listings';
import { BEDS, restNear, restsOf, SEATS, type Rest } from './rests';

const flats = new Flats<never>();

describe('Sentarse, tumbarse y ducharse en un piso', () => {
  it('todo asiento y toda cama del catálogo tienen su postura', () => {
    expect(PIECES.filter((p) => p.use === 'seat' && !SEATS[p.id]).map((p) => p.id)).toEqual([]);
    expect(PIECES.filter((p) => p.use === 'bed' && BEDS[p.id] === undefined).map((p) => p.id)).toEqual([]);
  });

  it.each(LISTINGS.map((l) => [l.id, l] as const))('%s: recién comprado se puede dormir, sentarse y ducharse', (_, l) => {
    const shell = shellOf(l);
    const { items } = flats.decorOf(l);
    const rests = restsOf(shell, items);
    for (const bed of items.filter((o) => BEDS[o.piece] !== undefined)) expect(rests.some((r) => r.item === bed && r.clear)).toBe(true);
    // A lo demás se llega si andando se queda uno a menos de 0,8 m de donde empieza la postura.
    const solids = shell.solids(items);
    const near = Array.from({ length: 33 * 33 }, (_, i) => ({ x: ((i % 33) - 16) * 0.05, z: (Math.floor(i / 33) - 16) * 0.05 })).filter((o) => Math.hypot(o.x, o.z) < 0.8);
    const reached = (r: Rest): boolean => near.some((o) => {
      const start = r.use === 'shower' ? r.stand : inMap(r.at, r.face, 0.54, 0);
      const p = { x: start.x + o.x, z: start.z + o.z };
      return ![...shell.stops, ...solids.map((s) => s.poly)].some((s) => circleHitsPolygon(p.x, p.z, 0.24, s)) && restNear(rests, shell, p) !== null;
    });
    expect(rests.filter((r) => r.use === 'shower').some(reached)).toBe(true);
    expect(rests.filter((r) => (r.use === 'sofa' || r.use === 'seat') && !reached(r)).map((r) => r.item.piece)).toEqual([]);
  });

  it('en la bañera no hay mampara: se está a lo largo, con cabeza, cadera y pies dentro', () => {
    let seen = 0;
    for (const l of LISTINGS) for (const r of restsOf(shellOf(l), flats.decorOf(l).items)) {
      const tub = r.item.piece.startsWith('banera');
      expect(r.tub !== null, r.item.piece).toBe(tub);
      if (!tub) continue;
      seen += 1;
      expect(r.cabin).toBeNull();
      const { w, d } = pieceOf(r.item.piece)!;
      for (const at of SOAKING) for (const f of [at.f - 0.5, at.f, at.f + at.reach + 0.12]) {
        const p = inMap(r.at, r.face, f, 0);
        const q = rotate(p.x - r.item.x, p.z - r.item.z, (-r.item.turn * Math.PI) / 180);
        expect(Math.abs(q.x)).toBeLessThan(w / 2);
        expect(Math.abs(q.z)).toBeLessThan(d / 2 - 0.2);
      }
    }
    expect(seen).toBe(4);
  });

  it('a la cama se sube por cualquiera de los dos lados, con el cuerpo al revés', () => {
    const keys = lieDown(0.6, 0.4);
    const other = keys.map(mirrored);
    expect(other[0]!.s).toBeCloseTo(-keys[0]!.s);
    expect(other.at(-1)!.limbs.ArmRight![0]).toBe(keys.at(-1)!.limbs.ArmLeft![0]);
    expect(other.map(mirrored)).toEqual(keys.map((k) => mirrored(mirrored(k))));
    // Quien mira a +Z tiene su izquierda en +X.
    expect(inFrame({ x: 0, z: 0 }, 0, 1, 0).s).toBeLessThan(0);
  });
});
