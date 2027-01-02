import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng';
import { blindAlley, laneEnds, nearestOnRoad, Route } from './roads';

describe('calle más cercana', () => {
  it('es la misma que mirándolas todas, de cerca y de lejos', () => {
    const rnd = mulberry32(5);
    const nodes = Array.from({ length: 120 }, () => ({ x: rnd() * 1500, z: rnd() * 1500 }));
    const links = Array.from({ length: 260 }, (_, i) => ({ from: Math.floor(rnd() * 120), to: Math.floor(rnd() * 120), ...(i % 5 ? {} : { bus: true }) })).filter((l) => l.from !== l.to);
    const net = { nodes, links };
    const gapTo = (at: { x: number; z: number }, i: number): number => {
      const [a, b] = laneEnds(net, i);
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z);
    };
    for (let k = 0; k < 300; k += 1) {
      const at = { x: rnd() * 3000 - 700, z: rnd() * 3000 - 700 };
      const buses = k % 2 === 0;
      const least = Math.min(...links.map((l, i) => (l.bus && !buses ? Infinity : gapTo(at, i))));
      const found = nearestOnRoad(net, at, buses);
      expect(found.off).toBeCloseTo(least, 6);
      expect(links[found.link]!.bus && !buses).toBeFalsy();
    }
  });
});

describe('callejones', () => {
  it('sin destino, nadie se mete en una calle sin salida', () => {
    // Un cuadrado con un callejón de dos tramos colgado de una esquina.
    const nodes = [[0, 0], [40, 0], [40, 40], [0, 40], [70, 0], [100, 0]].map(([x, z]) => ({ x: x!, z: z! }));
    const links = [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [4, 5]].flatMap(([from, to]) => [{ from: from!, to: to! }, { from: to!, to: from! }]);
    const net = { nodes, links };
    expect(links.map((_, i) => i).filter((i) => blindAlley(net, i))).toEqual([8, 10]);
    let n = 0;
    const route = new Route(net, 0, () => (n = (n + 0.37) % 1));
    for (let i = 0; i < 400; i += 1) {
      route.travel(5);
      expect(blindAlley(net, route.link)).toBe(false);
    }
  });
});
