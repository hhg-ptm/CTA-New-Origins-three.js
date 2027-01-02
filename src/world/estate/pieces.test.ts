import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PIECES } from '../../estate/catalog';
import { LISTINGS } from '../../estate/listings';
import { pointInPolygon } from '../../core/geom';
import { CACERES } from '../zones/caceres';
import { edgeFrame } from '../flats';
import { Materials } from '../../render/materials';
import { shellOf } from '../../estate/estate';
import { Loft } from './loft';
import { buildPiece, drawn } from './pieces';

const mats = new Materials();

describe('Muebles', () => {
  it('todo el catálogo tiene dibujo', () => {
    expect(PIECES.filter((p) => !drawn(p.id)).map((p) => p.id)).toEqual([]);
  });

  it('ninguno se sale de las medidas con las que se decide si cabe', () => {
    const over: string[] = [];
    for (const p of PIECES) {
      // En planta, justo. En alto, a lo que se mueve se le perdona un cojín; los grifos de lo que viene puesto no cuentan.
      const box = new THREE.Box3().setFromObject(buildPiece(mats, p.id, 0), true);
      const rise = p.group === 'fijo' ? 0 : box.max.y - p.h - 0.08;
      const out = Math.max(box.max.x - p.w / 2, -p.w / 2 - box.min.x, box.max.z - p.d / 2, -p.d / 2 - box.min.z, rise, -box.min.y);
      if (out > 0.02) over.push(`${p.id}: ${out.toFixed(3)}`);
    }
    expect(over).toEqual([]);
  });
});

describe('Viviendas en la ciudad', () => {
  it.each(LISTINGS.map((l) => [l.id, l] as const))('%s: cabe en su bloque, a su altura y con la puerta en la calle', (_, l) => {
    const block = CACERES.blocks!.find((b) => b.id === l.block)!;
    const loft = new Loft(l, block, shellOf(l));
    for (const c of loft.corners()) expect(pointInPolygon(c.x, c.z, block.poly)).toBe(true);
    expect(loft.y).toBeGreaterThan(block.flats!.base + 1);
    expect(loft.y + 2).toBeLessThan(block.y1 + 1);
    const p = loft.toPlan(loft.toWorld(1.25, 2.5).x, loft.toWorld(1.25, 2.5).z);
    expect(p.x).toBeCloseTo(1.25, 6);
    expect(p.z).toBeCloseTo(2.5, 6);
    expect(CACERES.blocks!.filter((b) => pointInPolygon(l.door.x, l.door.z, b.poly)).map((b) => b.id)).toEqual([]);
    const near = Math.min(...block.poly.map((_, i) => { const f = edgeFrame(block.poly, i); return Math.abs((l.door.x - f.origin.x) * f.out.x + (l.door.z - f.origin.z) * f.out.z); }));
    expect(near).toBeLessThan(1.6);
  });
});
