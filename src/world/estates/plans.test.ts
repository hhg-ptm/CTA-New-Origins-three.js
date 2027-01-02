import { describe, expect, it } from 'vitest';
import { FLOOR_M, PLAYER } from '../../config';
import { pointInPolygon, rectPolygon } from '../../core/geom';
import { Materials } from '../../render/materials';
import { CACERES } from '../zones/caceres';
import { inEstate, LUXURY_BUILDINGS, LUXURY_HALLS, LUXURY_POOLS, LUXURY_SHRUBS, LUXURY_TREES, LUXURY_YARDS } from '../zones/caceres-lujo';
import { armoury } from './decor';
import { footprint, type Box2 } from './plan';
import { Villa } from './villa';
import { yardPiece } from './yard';

const mats = new Materials();
const homes = CACERES.villas!.filter((b) => b.villa).map((def) => ({ def, plan: def.villa!, name: String(def.id) }));
const floorsOf = ({ plan }: (typeof homes)[number]): number[] => (plan.level === undefined ? Array.from({ length: plan.floors }, (_, i) => i) : [plan.level]);
const clash = (a: Box2, b: Box2, slack: number): boolean => a.x0 < b.x1 - slack && a.x1 > b.x0 + slack && a.z0 < b.z1 - slack && a.z1 > b.z0 + slack;

describe('planos de las casas de lujo', () => {
  it('los muebles que estorban no se pisan, no atraviesan muros ni tapan pasos', () => {
    for (const home of homes) for (const floor of floorsOf(home)) {
      const solid = home.plan.pieces(floor).filter((p) => p.top !== undefined).map((p) => ({ at: `${home.name}/${floor} ${p.x},${p.z}`, box: footprint(p) }));
      const wrong: string[] = [];
      for (const [i, a] of solid.entries()) {
        if (a.box.x0 < 0 || a.box.z0 < 0 || a.box.x1 > home.plan.w || a.box.z1 > home.plan.d) wrong.push(`${a.at} se sale`);
        for (const b of solid.slice(i + 1)) if (clash(a.box, b.box, 0.03)) wrong.push(`${a.at} pisa ${b.at}`);
        for (const w of home.plan.walls(floor)) {
          const box = (from: number, to: number, half: number): Box2 => (w.axis === 'x' ? { x0: from, x1: to, z0: w.at - half, z1: w.at + half } : { x0: w.at - half, x1: w.at + half, z0: from, z1: to });
          if (w.inner && clash(a.box, box(w.from, w.to, 0.03), 0.01)) wrong.push(`${a.at} atraviesa ${w.axis}${w.at}`);
          for (const h of w.holes) if (h.kind === 'door' && clash(a.box, box(h.a + 0.15, h.b - 0.15, 0.45), 0.05)) wrong.push(`${a.at} tapa el paso ${w.axis}${w.at} ${h.a}`);
        }
      }
      expect(wrong).toEqual([]);
    }
  });

  it('el sitio del armero está en el mueble y de frente a él: ahí se cuelgan las armas', () => {
    for (const home of homes) for (const spot of home.plan.spots.filter((s) => s.kind === 'armoury')) {
      const box = home.plan.pieces(spot.floor).find((p) => p.make === armoury)!;
      expect([box.x, box.z, (box.turn + 2) % 4], home.name).toEqual([spot.at.x, spot.at.z, spot.face]);
      expect(spot.at.y, home.name).toBe(1);
    }
  });

  it('desde la entrada se llega andando a todos los cuartos y a todos los sitios', () => {
    for (const home of homes) {
      const house = new Villa(mats, { ...home.def, x0: 0, z0: 0, angle: 0, y: 0 });
      house.load();
      for (const floor of floorsOf(home)) {
        const free = (i: number, j: number): boolean => i > 0 && j > 0 && i < home.plan.w * 10 && j < home.plan.d * 10 && !house.collide(i / 10, j / 10, PLAYER.radius, floor, floor * FLOOR_M + 0.1);
        const spots = house.spots.filter((s) => s.floor === floor);
        const seen = new Set<string>();
        const queue: [number, number][] = [];
        const from = spots[0]!.stand;
        for (let i = -2; i <= 2; i += 1) for (let j = -2; j <= 2; j += 1) queue.push([Math.round(from.x * 10) + i, Math.round(from.z * 10) + j]);
        while (queue.length > 0) {
          const [i, j] = queue.pop()!;
          if (seen.has(`${i},${j}`) || !free(i, j)) continue;
          seen.add(`${i},${j}`);
          queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
        }
        const near = (x: number, z: number, r: number): boolean => [...seen].some((key) => { const [i, j] = key.split(',').map(Number); return Math.hypot(i! / 10 - x, j! / 10 - z) < r; });
        for (const s of spots) expect(near(s.stand.x, s.stand.z, 0.2), `${home.name}/${floor} ${s.kind}`).toBe(true);
        for (const r of home.plan.rooms(floor)) expect([...seen].some((key) => { const [i, j] = key.split(',').map(Number); return i! / 10 > r.x0 + 0.3 && i! / 10 < r.x1 - 0.3 && j! / 10 > r.z0 + 0.3 && j! / 10 < r.z1 - 0.3; }), `${home.name}/${floor} ${r.name}`).toBe(true);
        if (floor === 0) expect(near(home.plan.door + 0.6, home.plan.d - 0.8, 0.4), `${home.name} entrada`).toBe(true);
        const level = (y: number): boolean => Math.abs(y - floor * FLOOR_M) < 0.1;
        for (const end of house.flights().flatMap((f) => [f.foot, f.head])) if (level(end.y)) expect(near(end.x, end.z, 0.5), `${home.name}/${floor} escalera`).toBe(true);
      }
    }
  });

  it('en la finca nada cae dentro de la casa, del garaje ni del agua', () => {
    const taken = [
      ...LUXURY_BUILDINGS.map((b) => rectPolygon(b.x0 + b.w / 2, b.z0 + b.d / 2, b.w + 0.3, b.d + 0.3, b.angle ?? 0)),
      ...LUXURY_HALLS.map((h) => rectPolygon(h.x, h.z, h.w + 0.3, h.d + 0.3, h.angle)), ...LUXURY_POOLS.map((p) => p.poly),
    ];
    const wrong: string[] = [];
    const check = (what: string, points: readonly { x: number; z: number }[]): void => {
      for (const p of points) if (!inEstate(p.x, p.z) || taken.some((t) => pointInPolygon(p.x, p.z, t))) { wrong.push(what); return; }
    };
    for (const y of LUXURY_YARDS) { const size = yardPiece(y.kind).size ?? [0.1, 0.1]; check(`${y.kind} ${y.x.toFixed(1)},${y.z.toFixed(1)}`, [y, ...rectPolygon(y.x, y.z, size[0], size[1], y.angle)]); }
    for (const t of [...LUXURY_TREES, ...LUXURY_SHRUBS]) check(`${t.kind} ${t.x.toFixed(1)},${t.z.toFixed(1)}`, [t]);
    expect(wrong).toEqual([]);
  });
});
