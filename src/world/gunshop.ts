/**
 * Medidas de la armería respecto a la esquina (x0, z0) de su edificio, para que
 * el local pueda estar en cualquier sitio y con cualquier giro.
 */

/** Mostrador: centro y tamaño en planta (metros). */
export const GUNSHOP_COUNTER = { x: 1.55, z: 2.05, w: 2.6, d: 0.6 } as const;

/** Punto de atención al público: el jugador puede abrir la tienda si está cerca. */
export const GUNSHOP_INTERACT = { x: 1.55, z: 2.25, radius: 2.0 } as const;

/** El armero espera detrás del mostrador, delante de la escalera. */
export const GUNSHOP_CLERK = { x: 1.55, z: 1.48 } as const;

/** Radio para recoger un arma del suelo. */
export const PICKUP_RADIUS = 1.4;
