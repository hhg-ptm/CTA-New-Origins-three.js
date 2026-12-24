import { describe, expect, it } from 'vitest';
import { blindAlley, Route } from './roads';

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
