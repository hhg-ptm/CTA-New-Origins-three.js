import type { PremisesKind } from '../../empire/catalog';
import type { Blocker } from '../hallRooms';

/**
 * Dónde va cada cosa en un local. En los ejes de la nave: +Z hacia la calle desde la fachada; dentro, z negativa.
 * De aquí salen el dibujo, los obstáculos y los sitios en los que se hace algo.
 */
export interface Spot {
  x: number;
  z: number;
}
/** Estantería: centro, ancho y fondo. Las largas van a lo largo de la pared. */
export interface Rack extends Spot {
  w: number;
  d: number;
  /** Baldas, y metros entre ellas. */
  shelves: number;
  gap: number;
}
interface Size {
  w: number;
  d: number;
}

/** Hueco entre los muros y los muebles. */
const WALL = 0.3;

export const deskAt = ({ w, d }: Size): Spot => ({ x: -w / 2 + WALL + 0.85, z: -d + WALL + 0.4 });
/** Palé de material, junto a la puerta; solo lo hay donde se produce. */
export const feedAt = (kind: PremisesKind, { w }: Size): Spot | null => (kind === 'trastero' || kind === 'centro' ? null : { x: -w / 2 + WALL + 0.65, z: -1.3 });

/** `more`: baldas de más que se le han puesto. */
export function racksOf(kind: PremisesKind, { w, d }: Size, more = 0): Rack[] {
  const side = (z: number, long: number): Rack => ({ x: w / 2 - WALL - 0.3, z, w: 0.6, d: long, shelves: 4 + more, gap: 0.55 });
  if (kind === 'trastero') return [side(-d + 1.4, 2), side(-d + 3.6, 2)];
  if (kind === 'cultivo') return [side(-d + 1.6, 2.2), side(-d + 4, 2.2)];
  if (kind === 'centro') {
    const tall = (x: number, z: number): Rack => ({ x, z, w: 1.2, d: 5, shelves: 3 + more, gap: 1.35 });
    return [tall(w / 2 - 1, -d + 3.2), tall(w / 2 - 1, -d + 8.8), tall(w / 2 - 1, -d + 14.4), tall(5, -d + 4.4), tall(5, -d + 10.6), tall(-5, -d + 5.6), tall(-5, -d + 11.8)];
  }
  return [side(-d + 1.6, 2.2), side(-d + 4, 2.2), side(-d + 6.4, 2.2)];
}

/** Altillo: encima de las estanterías o, donde son altas, de la línea de embalaje. Por debajo se pasa de pie. */
export function loftAt(kind: PremisesKind, size: Size): Spot & { w: number; d: number; y: number } {
  if (kind === 'centro') return { x: -size.w / 2 + WALL + 1, z: packingAt(size).z, w: 2, d: 7, y: 3.3 };
  const racks = racksOf(kind, size);
  const ends = racks.flatMap((r) => [r.z - r.d / 2, r.z + r.d / 2]);
  const [far, near] = [Math.min(...ends), Math.max(...ends)];
  return { x: size.w / 2 - WALL - 0.75, z: (far + near) / 2, w: 1.6, d: near - far, y: 3.25 };
}

/** Bancadas de un cultivo: centro de cada una. */
export const TRAY = { w: 1.9, d: 2.2 } as const;
export const traysOf = ({ w }: Size): Spot[] => [-w / 2 + 1.75, -w / 2 + 4.75].flatMap((x) => [-3.9, -6.8, -9.7].map((z) => ({ x, z })));

export const TABLE = { w: 1, d: 4.4 } as const;
export const tablesOf = ({ w }: Size): Spot[] => [{ x: -w / 2 + 1.9, z: -6 }, { x: -w / 2 + 4.6, z: -6 }];
export const pressAt = ({ w, d }: Size): Spot => ({ x: -w / 2 + 4.6, z: -d + 3.6 });
export const dryerAt = ({ w, d }: Size): Spot => ({ x: -w / 2 + 1.7, z: -d + 3.9 });

export const TANK_R = 0.7;
export const tanksOf = ({ w }: Size): Spot[] => [-4.6, -7.1, -9.6].map((z) => ({ x: -w / 2 + 1.3, z }));
export const benchesOf = ({ w }: Size): Spot[] => [{ x: -w / 2 + 4.3, z: -5.4 }, { x: -w / 2 + 4.3, z: -10.2 }];
export const BENCH = { w: 1, d: 3.4 } as const;
export const coolerAt = ({ d }: Size): Spot => ({ x: 0.4, z: -d + 0.8 });

export const packingAt = ({ w, d }: Size): Spot => ({ x: -w / 2 + 1, z: -d + 9 });
export const truckAt = ({ w }: Size): Spot => ({ x: -w / 2 + 1.5, z: -3.4 });

export function blockersOf(kind: PremisesKind, size: Size): Blocker[] {
  const desk = deskAt(size);
  const feed = feedAt(kind, size);
  const at = ({ x, z }: Spot, w: number, d: number, top: number): Blocker => [x, z, w, d, top];
  return [
    at(desk, 1.5, 0.75, 1.1),
    ...racksOf(kind, size).map((r) => at(r, r.w, r.d, r.shelves * r.gap)),
    ...(feed ? [at(feed, 1.1, 1.1, 0.9)] : []),
    ...(kind === 'cultivo' ? traysOf(size).map((t) => at(t, TRAY.w, TRAY.d, 1.2)) : []),
    ...(kind === 'procesado' ? [...tablesOf(size).map((t) => at(t, TABLE.w, TABLE.d, 1)), at(pressAt(size), 1.4, 1.2, 2.2), at(dryerAt(size), 1.8, 1.1, 2.2)] : []),
    ...(kind === 'laboratorio' ? [...tanksOf(size).map((t) => at(t, TANK_R * 2, TANK_R * 2, 2.6)), ...benchesOf(size).map((b) => at(b, BENCH.w, BENCH.d, 1.4)), at(coolerAt(size), 1.2, 0.8, 2)] : []),
    ...(kind === 'centro' ? [at(packingAt(size), 1, 6, 1), at(truckAt(size), 1.2, 2.5, 2.1)] : []),
  ];
}

export type Duty = 'desk' | 'stock' | 'feed';
/** Dónde se pone uno para usar el ordenador, la estantería y el palé. */
export function dutiesOf(kind: PremisesKind, size: Size): (Spot & { duty: Duty; reach: number })[] {
  const desk = deskAt(size);
  const feed = feedAt(kind, size);
  return [
    { duty: 'desk', x: desk.x, z: desk.z + 0.8, reach: 1.1 },
    ...racksOf(kind, size).map((r) => ({ duty: 'stock' as const, x: r.x - r.w / 2 - 0.45, z: r.z, reach: r.d / 2 + 0.3 })),
    ...(feed ? [{ duty: 'feed' as const, x: feed.x + 0.95, z: feed.z, reach: 0.9 }] : []),
  ];
}
