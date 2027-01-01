/**
 * Constantes compartidas. Se mantienen los valores del proyecto Godot para que
 * el arte procedural y las medidas de celda sigan siendo comparables:
 * 1 celda = 1 m, 1 planta = 2,45 m (192 px a 78,38 px/m).
 */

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
  walk: 2,
  run: 5.3,
  accel: 18,
} as const;

export const CAMERA = {
  /** Campo de visión estrecho: perspectiva suave, cercana a la isométrica. */
  fov: 32,
  elevationDeg: 42,
  elevationMin: 30,
  elevationMax: 68,
  /** Tope al asomarse por encima de un muro que tapa al jugador. */
  liftMax: 80,
  azimuthDeg: 45,
  distance: 30,
  /** Lo bastante cerca para leer las caras. */
  distanceMin: 4.5,
  distanceMax: 62,
  /** Radianes por píxel arrastrado. */
  rotateSpeed: 0.006,
  follow: 9,
  ease: 10,
} as const;

/** Dinero con el que empieza una partida nueva, con cuenta o sin ella. */
export const FIRST_MONEY = 180;

/** Dinero de la zona de pruebas: da para comprar todo lo que hay en las tiendas. */
export const START_MONEY = 4_000_000;
