/**
 * Constantes compartidas. Se mantienen los valores del proyecto Godot para que
 * el arte procedural y las medidas de celda sigan siendo comparables:
 * 1 celda = 1 m, 1 planta = 2,45 m (192 px a 78,38 px/m).
 */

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
  walk: 2,
  run: 5.3,
  accel: 18,
} as const;

/**
 * Vistas a ras de suelo (tecla `O`). Desactivadas hasta la fase posterior al
 * mapa, que añadirá el detalle de cerca que necesitan; el código se conserva.
 */
export const GROUND_VIEWS: boolean = false;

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

/**
 * Dinero con el que se empieza. De momento es de pruebas: da para comprar todo
 * lo que hay en las tiendas. La cifra de la partida normal era 180 €.
 */
export const START_MONEY = 1_000_000;
