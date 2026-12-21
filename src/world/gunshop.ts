/**
 * Coordenadas compartidas de la armería del barrio inicial (edificio 4) y del
 * alijo ilegal de la casa 3. Las usan el mobiliario, la población del chunk,
 * el mundo y la interfaz de juego.
 */
export const GUNSHOP_BUILDING_ID = 4;

/** Mostrador de la armería: centro y tamaño en planta (metros). */
export const GUNSHOP_COUNTER = { x: 5.05, z: -9.45, w: 2.6, d: 0.6 } as const;

/** Punto de atención al público: el jugador puede abrir la tienda si está cerca. */
export const GUNSHOP_INTERACT = { x: 5.05, z: -9.25, radius: 2.0 } as const;

/** El armero espera detrás del mostrador, delante de la escalera. */
export const GUNSHOP_CLERK = { x: 5.05, z: -10.02 } as const;

/** Pistola sin registrar escondida en la planta baja de la casa 3. */
export const GUNSHOP_PICKUP = {
  id: 'house3-stash',
  weaponId: 'pistol_unregistered',
  // Zona de entrada de la casa 3 (edificio 3), libre de muebles por el
  // keep-clear de la puerta: detrás del muro, fuera de la vista de la calle.
  x: -1.4,
  z: -5.95,
  floor: 0,
} as const;

/** Radio para recoger un arma del suelo. */
export const PICKUP_RADIUS = 1.4;
