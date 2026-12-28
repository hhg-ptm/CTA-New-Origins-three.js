import type { Vec2 } from '../../core/geom';
import type { FlatsDef, OldStyle } from '../zone';

/**
 * La iglesia de San Juan, por cuerpos: el mapa abierto solo trae el contorno, y levantado de una pieza no se reconoce.
 * El contorno es el de OpenStreetMap (ODbL); los cuerpos salen de la ortofoto del IGN y los altos, de contar hiladas en fotografías de la calle.
 */
export type JuanPart = 'nave' | 'reloj' | 'capilla' | 'torre' | 'presbiterio' | 'abside' | 'sacristia' | 'sala' | 'colgadizo';

const quad = (...at: number[]): Vec2[] => at.flatMap((x, i) => (i % 2 === 0 ? [{ x, z: at[i + 1]! }] : []));

/** Cuerpo, planta, cota de la calle, coronación y si la cubierta es a cuatro aguas. */
export const JUAN_PARTS: readonly (readonly [part: JuanPart, poly: Vec2[], base: number, top: number, hip: boolean])[] = [
  ['nave', quad(356, -346.4, 374.4, -358.4, 382.4, -346.2, 364, -334.2), -6.9, 4, false],
  ['reloj', quad(363.1, -360.6, 371.5, -366, 374.8, -357.8, 366.6, -352.6), -7.4, 4.3, true],
  ['capilla', quad(371.5, -366, 375.2, -368.4, 378.7, -363, 374.6, -360), -7.2, 1.3, true],
  ['torre', quad(372.5, -361, 377, -364.75, 380.6, -360.25, 376, -356.6), -7, 10.4, true],
  ['presbiterio', quad(374.4, -358.4, 381, -361.6, 390, -353.4, 382.4, -346.2), -6.4, 4.7, false],
  ['abside', quad(381, -359, 383.9, -364.7, 387.7, -364.4, 390.2, -358.8, 390.6, -356.6, 388.4, -352.6, 383, -351.6), -6, 5.3, true],
  ['sacristia', quad(377.3, -365.4, 381.6, -367.9, 383.9, -364.7, 383.4, -359.6, 379, -360.4), -6.8, 0.9, true],
  ['sala', quad(390.5, -357, 395.4, -349.1, 388.3, -344, 383.6, -350.6), -5.9, 0.4, true],
  ['colgadizo', quad(381.7, -345.7, 384.2, -344.6, 386.4, -347, 384.4, -349.6), -6, -1.2, true],
];

interface JuanBlock {
  id: number;
  poly: Vec2[];
  y0: number;
  y1: number;
  floors: number;
  base: number;
  seen: number[];
  style: OldStyle;
  clay: 1 | 2 | 3;
  faculty: NonNullable<FlatsDef['faculty']>;
}

/** Contorno en sentido positivo, como los del Catastro. */
const turned = (poly: Vec2[]): Vec2[] => (poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]!; return s + p.x * q.z - q.x * p.z; }, 0) > 0 ? poly : [...poly].reverse());

export const JUAN_BLOCKS: readonly JuanBlock[] = JUAN_PARTS.map(([, poly, base, top, hip], i) => ({
  id: 990101 + i, poly: turned(poly), y0: base - 2.4, y1: top, floors: 1, base, seen: poly.map(() => -1), style: 'church', clay: 2,
  faculty: { look: 'mamposteria', landmark: 'sanjuan', rank: i, ...(hip ? { hip: 'clay' as const } : {}) },
}));

/** La iglesia de una pieza y el campanario, que estaba en la punta contraria. */
export const isOldJuan = ({ style, poly }: { style?: OldStyle; poly: readonly Vec2[] }): boolean =>
  (style === 'church' || style === 'belfry') && poly.some((p) => Math.hypot(p.x - 372, p.z + 351) < 16);
