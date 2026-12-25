import { describe, expect, it } from 'vitest';
import { CACERES } from '../world/zones/caceres';
import mapa from '../world/zones/caceres-mapa.json';
import type { Vec2 } from './geom';
import { distanceLabel, footGraph, Guide, Wayfinder, roadGraph, type RoutePlan } from './navigate';
import type { RoadNet } from './roads';

const roads = roadGraph(CACERES.roads);
const wayfinder = new Wayfinder(roads, footGraph(mapa.foot.nodes, mapa.foot.links));
const far = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const onRoad = (p: Vec2): Vec2 => wayfinder.drives(p, { x: 0, z: 0 })[0]!.points[1]!;

/** Cada paso por la calzada va dentro de un tramo y en su sentido. */
function legal(plan: RoutePlan): boolean {
  const { from, to } = plan.drive!;
  for (let i = from; i < to; i += 1) {
    const [p, q] = [plan.points[i]!, plan.points[i + 1]!];
    const ok = Array.from(roads.from).some((_, l) => {
      const [a, b] = [roads.nodes[roads.from[l]!]!, roads.nodes[roads.to[l]!]!];
      const on = (v: Vec2): number => {
        const t = ((v.x - a.x) * (b.x - a.x) + (v.z - a.z) * (b.z - a.z)) / roads.length[l]! ** 2;
        return Math.hypot(v.x - a.x - (b.x - a.x) * t, v.z - a.z - (b.z - a.z) * t) < 0.1 && t > -0.01 && t < 1.01 ? t : NaN;
      };
      return on(q) > on(p) - 1e-6;
    });
    if (!ok) return false;
  }
  return true;
}

describe('Rutas', () => {
  it('va por la calle y en su sentido, y respeta las de una sola dirección', () => {
    const net: RoadNet = { nodes: [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 100 }, { x: 0, z: 100 }], links: [{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 0 }] };
    const ring = new Wayfinder(roadGraph(net), null);
    expect(ring.drives({ x: 20, z: 0 }, { x: 80, z: 0 })[0]!.metres).toBeCloseTo(60);
    // Para volver hay que dar toda la vuelta a la manzana.
    expect(ring.drives({ x: 80, z: 0 }, { x: 20, z: 0 })[0]!.metres).toBeCloseTo(340);
  });

  it('no usa los carriles del autobús', () => {
    const net: RoadNet = { nodes: [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 50, z: 80 }], links: [{ from: 0, to: 1, bus: true }, { from: 0, to: 2 }, { from: 2, to: 1 }] };
    const [plan] = new Wayfinder(roadGraph(net), null).drives({ x: 0, z: 0 }, { x: 100, z: 0 });
    expect(plan!.points.some((p) => p.z > 79)).toBe(true);
  });

  it('en Cáceres se llega de casi cualquier calle a cualquier otra sin ir en dirección prohibida', () => {
    let reached = 0;
    const tries = 60;
    for (let i = 0; i < tries; i += 1) {
      const from = roads.nodes[(i * 37) % roads.nodes.length]!;
      const to = roads.nodes[(i * 101 + 50) % roads.nodes.length]!;
      if (far(from, to) < 1) { reached += 1; continue; }
      const plans = wayfinder.drives(from, to);
      if (plans.length > 0) reached += 1;
      for (const plan of plans) {
        expect(legal(plan)).toBe(true);
        expect(far(plan.points[0]!, from)).toBeLessThan(1);
        expect(plan.metres).toBeGreaterThan(far(from, to) * 0.6);
      }
    }
    expect(reached).toBeGreaterThan(tries * 0.9);
  }, 20000);

  it('ofrece recorridos distintos y el corto no es más largo que el rápido', () => {
    const plans = wayfinder.drives({ x: -60, z: 150 }, { x: 470, z: -300 });
    expect(plans.length).toBeGreaterThan(1);
    const [fast, short] = [plans[0]!, plans.find((p) => p.kind === 'short')];
    if (short) expect(short.metres).toBeLessThan(fast.metres);
    for (const p of plans) expect(p.seconds).toBeGreaterThanOrEqual(fast.seconds - 12);
  });

  it('a la Plaza Mayor se llega en coche hasta donde se puede y luego andando', () => {
    const plaza = { x: 545, z: -540 };
    const [plan] = wayfinder.drives({ x: -60, z: 150 }, plaza);
    expect(plan!.drive!.to).toBeLessThan(plan!.points.length - 1);
    expect(far(plan!.points[plan!.points.length - 1]!, plaza)).toBeLessThan(1);
  });

  it('a pie se atraviesa el casco antiguo', () => {
    const [from, to] = [{ x: 566, z: -529 }, { x: 600, z: -345 }];
    const plan = wayfinder.walk(from, to);
    expect(plan.points.length).toBeGreaterThan(5);
    expect(plan.metres).toBeLessThan(far(from, to) * 2.2);
  });

  it('la guía descuenta lo andado, rehace la ruta al salirse y avisa al llegar', () => {
    const [from, to] = [{ x: 566, z: -529 }, { x: 600, z: -345 }];
    const guide = new Guide(wayfinder);
    guide.follow(wayfinder.walk(from, to), to, false);
    const start = guide.metres;
    const line = guide.plan!.points;
    guide.update(0.1, line[3]!, false);
    expect(guide.metres).toBeLessThan(start - 5);
    const before = guide.plan;
    const lost = { x: 520, z: -560 };
    for (let i = 0; i < 20; i += 1) guide.update(0.1, lost, false);
    expect(guide.plan).not.toBe(before);
    expect(far(guide.ahead.points[0]!, lost)).toBeLessThan(5);
    expect(guide.update(0.1, { x: 602, z: -347 }, false)).toBe(true);
    expect(guide.plan).toBeNull();
  });

  it('al subirse al coche pasa a ir por la calzada', () => {
    const to = { x: 470, z: -300 };
    const from = onRoad({ x: -60, z: 150 });
    const guide = new Guide(wayfinder);
    guide.follow(wayfinder.walk(from, to), to, false);
    for (let i = 0; i < 20; i += 1) guide.update(0.1, from, true);
    expect(guide.plan!.travel).toBe('car');
  });

  it('escribe las distancias como en un cartel', () => {
    expect(distanceLabel(4)).toBe('10 m');
    expect(distanceLabel(347)).toBe('350 m');
    expect(distanceLabel(1240)).toBe('1,2 km');
  });
});
