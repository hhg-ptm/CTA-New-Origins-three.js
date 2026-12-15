/**
 * Constantes compartidas. Se mantienen los valores del proyecto Godot para que
 * el arte procedural y las medidas de celda sigan siendo comparables:
 * 1 celda = 1 m, 1 planta = 2,45 m (192 px a 78,38 px/m).
 */

/** Píxeles por metro horizontales del proyecto original (IsoConfig). */
export const PX_PER_M = 90.50966799187809;

/** Lado de una celda en metros. */
export const CELL_M = 1;

/** Altura de una planta (2,45 m). */
export const FLOOR_M = 2.45;

/** Grosor de muro y de forjado. */
export const WALL_THICK = 0.14;
export const SLAB_THICK = 0.16;
export const ROOF_THICK = 0.18;

/** Fracción inferior del muro que se conserva en el corte. */
export const WALL_KEEP_FRACTION = 0.25;

export const PLAYER = {
  radius: 0.24,
  height: 1.72,
  walk: 3.1,
  run: 5.3,
  accel: 18,
} as const;

export const CAMERA = {
  elevationDeg: 30,
  azimuthDeg: 45,
  distance: 40,
  zoomMin: 0.4,
  zoomMax: 2.6,
  follow: 9,
} as const;
