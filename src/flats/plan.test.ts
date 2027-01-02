import { describe, expect, it } from 'vitest';
import { pieceOf } from './catalog';
import { Shell, type Placed } from './decor';
import { LISTINGS } from './listings';
import { areaOf, wallsOf } from './plan';

describe('Planos de las viviendas', () => {
  it('las habitaciones llenan la planta sin huecos ni pisarse', () => {
    for (const { id, plan } of LISTINGS) {
      expect(areaOf(plan), id).toBeCloseTo(plan.w * plan.d, 5);
      for (const a of plan.rooms) for (const b of plan.rooms) if (a !== b) {
        expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-6 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1e-6, `${id}: ${a.id} y ${b.id}`).toBe(false);
      }
    }
  });

  it('cada puerta y cada ventana están en un muro, y ninguna se pisa con otra', () => {
    for (const { id, plan } of LISTINGS) {
      const walls = wallsOf(plan);
      const holes = walls.flatMap((w) => w.holes);
      expect(holes.length, id).toBe(plan.doors.length + plan.windows.length + 1);
      for (const w of walls) w.holes.forEach((h, i) => {
        expect(h.from, id).toBeGreaterThan(w.from + 0.05);
        expect(h.to, id).toBeLessThan(w.to - 0.05);
        if (i > 0) expect(h.from, id).toBeGreaterThan(w.holes[i - 1]!.to);
      });
    }
  });

  it('se entregan con muebles que caben, con paso a todas las habitaciones, cama y armario', () => {
    for (const { id, plan, fixed, items } of LISTINGS) {
      const bare = new Shell(plan, []);
      for (const o of [...fixed, ...items]) {
        expect(pieceOf(o.piece), o.piece).toBeDefined();
        const rest: Placed[] = [...fixed, ...items].filter((p) => p !== o);
        expect(bare.refusal(o, rest), `${id}: ${o.piece} en ${o.x}, ${o.z}`).toBeNull();
      }
      const shell = new Shell(plan, fixed);
      expect(shell.walkable([]), `${id} vacía`).toBe(true);
      expect(shell.walkable(items), id).toBe(true);
      for (const use of ['bed', 'wardrobe']) expect(items.some((o) => pieceOf(o.piece)!.use === use), `${id}: ${use}`).toBe(true);
    }
  });
});
