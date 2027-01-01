import { pointInPolygon, type Vec2 } from '../../core/geom';
import type { FlatsDef } from '../zone';

/**
 * Las tres sedes policiales, cada una con su planta de verdad: la comisaría de la Policía Central en la avenida
 * Pierre de Coubertin (siete alas negras en peine, con torres blancas entre ellas), la jefatura de la Ronda Local
 * junto a la avenida de la Hispanidad (nave de teja con un octógono detrás) y la comandancia de la Guardia Campera en
 * la avenida de la Universidad (ladrillo en U alrededor de un patio). Contornos: Catastro y OSM; las alas, sobre la
 * ortofoto del IGN; los altos, del modelo láser del IGN y, los de las torres, a ojo con fotografías.
 * Los edificios son los de la ciudad; los cuerpos, inventados, para no usar el nombre ni el emblema de ninguno de verdad.
 */
export interface Station extends Vec2 {
  name: string;
  /** Como se dice al llevar a alguien: «a la…». */
  to: string;
  /** La comandancia no es una comisaría: solo cuando pilla mucho más cerca. */
  last?: true;
}

/** Sitio en la calle, a la puerta de cada una. */
export const STATIONS: readonly Station[] = [
  { name: 'Comisaría de la Policía Central', to: 'la comisaría de la Policía Central', x: 70.6, z: 1607 },
  { name: 'Jefatura de la Ronda Local', to: 'la jefatura de la Ronda Local', x: -584.6, z: 951.6 },
  { name: 'Comandancia de la Guardia Campera', to: 'la comandancia de la Guardia Campera', x: 2268, z: -874, last: true },
];

/** La que queda más cerca de un punto. */
export function nearestStation(p: Vec2): Station {
  const far = (s: Station): number => Math.hypot(s.x - p.x, s.z - p.z) * (s.last ? 1.8 : 1);
  return STATIONS.reduce((a, b) => (far(b) < far(a) ? b : a));
}

interface StationBlock {
  id: number;
  poly: Vec2[];
  y0: number;
  y1: number;
  floors: number;
  base: number;
  seen: number[];
  civic: true;
  clay?: 1 | 2 | 3;
  faculty: NonNullable<FlatsDef['faculty']>;
}

const quad = (...at: number[]): Vec2[] => at.flatMap((x, i) => (i % 2 === 0 ? [{ x, z: at[i + 1]! }] : []));

/** Alas negras: esquinas NO, NE, SE y SO, cota de la calle y alto en la punta de poniente. */
const WINGS: readonly (readonly [poly: Vec2[], base: number, high: number])[] = [
  [quad(58.1, 1618.1, 79.3, 1613.3, 81, 1621, 58.8, 1626), -0.34, 4.9],
  [quad(59.5, 1634.1, 82.8, 1628.8, 84.6, 1636.6, 60.2, 1642.1), -0.9, 6.1],
  [quad(60.9, 1650.3, 86.3, 1644.5, 88, 1652.2, 61.6, 1658.1), -1.45, 8.6],
  [quad(62.3, 1666.3, 89.8, 1660.1, 91.5, 1667.7, 63, 1674.2), -2, 11.6],
  [quad(63.7, 1682.4, 93.3, 1675.8, 95, 1683.4, 66.2, 1689.8), -2.5, 14],
  [quad(69.4, 1697.5, 96.8, 1691.4, 98.5, 1699, 72.4, 1704.9), -1.9, 9],
  [quad(75.6, 1712.5, 100.3, 1706.9, 102, 1714.6, 78.6, 1719.9), -1.3, 7.4],
];
/** Torres blancas, entre un ala y la siguiente. */
const TOWERS: readonly (readonly [poly: Vec2[], base: number, high: number])[] = [
  [quad(72.7, 1622.9, 81, 1621, 82.8, 1628.8, 74.9, 1630.6), -0.6, 13],
  [quad(77.1, 1638.3, 84.6, 1636.6, 86.3, 1644.5, 79.4, 1646.1), -1.2, 13.4],
  [quad(81.6, 1653.6, 88, 1652.2, 89.8, 1660.1, 83.3, 1661.6), -1.7, 14.2],
  [quad(84.6, 1669.3, 91.5, 1667.7, 93.3, 1675.8, 85.8, 1677.5), -2.2, 15.8],
  [quad(87, 1685.2, 95, 1683.4, 96.8, 1691.4, 88.3, 1693.3), -2.2, 13.6],
  [quad(89.5, 1701, 98.5, 1699, 100.3, 1706.9, 90.7, 1709), -1.6, 11.6],
];

let next = 990001;
const block = (poly: Vec2[], base: number, y1: number, floors: number, faculty: StationBlock['faculty'], clay?: 1 | 2 | 3): StationBlock => ({
  id: next++, poly, y0: base - 3.4, y1, floors, base, seen: poly.map(() => -1), civic: true, faculty, ...(clay ? { clay } : {}),
});

export const STATION_BLOCKS: readonly StationBlock[] = [
  ...WINGS.map(([poly, base, high], i) => block(poly, base, base + high, Math.max(1, Math.round(high / 3.6)), { look: 'pizarra', landmark: 'cnp', rank: i })),
  ...TOWERS.map(([poly, base, high], i) => block(poly, base, base + high, 4, { look: 'torre', landmark: 'cnptorre', rank: i })),
  // La nave de la jefatura, el cuello y el octógono, que es un decágono.
  block(quad(-567.2, 941.9, -622.4, 949, -625, 928.5, -569.8, 921.4), 4.35, 8.55, 1, { look: 'jefatura', landmark: 'jefatura', hip: 'clay' }, 1),
  block(quad(-590.7, 916.9, -589, 928, -605.2, 930, -606.4, 918.8), 4.35, 8.95, 1, { look: 'jefatura', landmark: 'cuello', hip: 'clay' }, 1),
  block(quad(-602.6, 918.3, -608.9, 913.3, -610, 905.2, -605.1, 898.8, -597, 897.8, -590.5, 902.8, -589.5, 910.8, -594.6, 917.4), 4.35, 9.95, 1, { look: 'jefatura', landmark: 'octogono', hip: 'clay' }, 1),
  block(quad(2233.2, -884.1, 2248.6, -881.2, 2247.3, -869.4, 2285.6, -862.1, 2287.4, -873.3, 2303.6, -870.9, 2298.4, -840.8, 2227.5, -853.5), -68.9, -59.7, 2, { look: 'cuartel', landmark: 'cuartel' }),
];

/** Los edificios del Catastro a los que sustituyen: los que caen dentro de estas parcelas. */
const PLOTS: readonly Vec2[][] = [
  quad(56, 1616, 81, 1610.5, 105, 1716, 75, 1724, 56, 1650),
  quad(-627, 895, -585, 895, -563, 920, -565, 951, -627, 953),
  quad(2225, -886, 2306, -873, 2300, -839, 2226, -852),
];
export function isOldStation(poly: readonly Vec2[]): boolean {
  const c = { x: poly.reduce((s, p) => s + p.x, 0) / poly.length, z: poly.reduce((s, p) => s + p.z, 0) / poly.length };
  return PLOTS.some((plot) => pointInPolygon(c.x, c.z, plot));
}

/** ¿Lo tapan los muros nuevos, o la entrada? Ahí no va un árbol. */
const DOORWAYS = [quad(66, 1600, 75, 1600, 75, 1616, 66, 1616), quad(-590, 943, -579, 943, -579, 953, -590, 953), quad(2252, -880, 2284, -875, 2284, -862, 2252, -868)];
/** Con su recuadro: casi todos los árboles de la ciudad quedan fuera de todos. */
const COVERED = [...STATION_BLOCKS.map((b) => b.poly), ...DOORWAYS].map((poly) => {
  const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
  return { poly, x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
});
export const inStation = (p: Vec2): boolean => COVERED.some(({ poly, x0, x1, z0, z1 }) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && (
  pointInPolygon(p.x, p.z, poly) || poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < 0.9;
  })));

/** Verja de lamas de acero de la comisaría, abierta por la rampa de la entrada y por la de los coches. */
const RAILS = 12;
const run = (line: readonly number[]): number[][] => line.slice(2).flatMap((_, i) => (i % 2 ? [] : [[RAILS, line[i]! * 100, line[i + 1]! * 100, (line[i + 2]! - line[i]!) * 100, (line[i + 3]! - line[i + 1]!) * 100].map(Math.round)]));
export const STATION_FENCES: readonly number[][] = [
  ...run([57.6, 1626.4, 47.2, 1628.4, 52.4, 1651, 57.6, 1673.6, 62.4, 1694, 66.4, 1711]),
  ...run([67.8, 1717.4, 68.6, 1721.4, 88, 1717.9]),
];
