import { pointInPolygon, type Vec2 } from '../core/geom';

/** Las catorce zonas de la ciudad. El punto es donde se pone quien vende en ella: junto a una parada de autobús conocida. */
export interface Barrio {
  name: string;
  x: number;
  z: number;
  poly: readonly Vec2[];
}

/** Esquinas que comparten unas zonas con otras: así no quedan huecos ni se pisan. */
const [W, E, N, S] = [-4120, 3690, -5930, 4075];
const P = {
  nw: [W, N], ne: [E, N], sw: [W, S], se: [E, S],
  a: [-2400, N], b: [-750, N], c: [W, -600], d: [-2400, -600], e: [-1500, -250], f: [-800, -280], g: [-750, -1500], h: [-700, -640], i: [900, -660], j: [760, -1420],
  m: [1500, -1450], n: [E, -1700], o: [E, -250], p: [1500, -450], q: [E, 800], r: [420, 760], s: [380, 330], t: [480, 60], u: [860, -200], v: [-330, 320], w: [-330, -150],
  x: [-300, 1250], y: [-800, 1250], z: [330, 1550], k: [0, 1650], l: [E, 1650], aa: [100, S], bb: [-1900, S], cc: [-1500, 1100],
} as const satisfies Record<string, readonly [number, number]>;
const ring = (...keys: (keyof typeof P)[]): Vec2[] => keys.map((key) => ({ x: P[key][0], z: P[key][1] }));

export const BARRIOS: readonly Barrio[] = [
  { name: 'Centro', x: 147, z: -223, poly: ring('h', 'i', 'u', 't', 's', 'v', 'w', 'f') },
  { name: 'San Francisco', x: 757, z: 99, poly: ring('i', 'p', 'o', 'q', 'r', 's', 't', 'u') },
  { name: 'Las Delicias', x: 235, z: -989, poly: ring('g', 'j', 'i', 'h') },
  { name: 'Moctezuma', x: -90, z: 517, poly: ring('v', 's', 'r', 'z', 'k', 'x') },
  { name: 'El Perú', x: -582, z: 260, poly: ring('f', 'w', 'v', 'x', 'y') },
  { name: 'Nuevo Cáceres', x: -1140, z: 136, poly: ring('e', 'f', 'y', 'cc') },
  { name: 'Espíritu Santo', x: 712, z: 1058, poly: ring('r', 'q', 'l', 'z') },
  { name: 'Aldea Moret', x: -949, z: 2072, poly: ring('cc', 'y', 'x', 'k', 'aa', 'bb') },
  { name: 'Mejostilla', x: 1134, z: -2235, poly: ring('b', 'ne', 'n', 'm', 'j', 'g') },
  { name: 'El Junquillo', x: -1766, z: 719, poly: ring('c', 'd', 'e', 'cc', 'bb', 'sw') },
  { name: 'Capellanías', x: -3510, z: -2032, poly: ring('nw', 'a', 'd', 'c') },
  { name: 'Cabezarrubia', x: -2076, z: -670, poly: ring('a', 'b', 'g', 'h', 'f', 'e', 'd') },
  { name: 'Campus', x: 3094, z: -1125, poly: ring('j', 'm', 'n', 'o', 'p', 'i') },
  { name: 'Charca Musia', x: 1082, z: 1862, poly: ring('k', 'z', 'l', 'se', 'aa') },
];

/** Zona de un punto del mapa; fuera de él, ninguna. */
export const barrioAt = (x: number, z: number): string | null => BARRIOS.find((b) => pointInPolygon(x, z, b.poly))?.name ?? null;
