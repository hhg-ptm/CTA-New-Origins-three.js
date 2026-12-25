/**
 * Edificios que se vacían para meter dentro un concesionario, un taller o una sala pública. Son
 * naves y locales en los que, según el Catastro, no vive nadie: así ningún vecino
 * se encuentra su casa convertida en garaje. `tools/build_ciudad.mjs` lee de aquí
 * el sitio y las medidas, comprueba que no haya viviendas y para si las hay; por
 * eso este archivo no importa nada.
 *
 * `near` es un punto de la fachada; `w`, el ancho y `d`, el fondo, en metros.
 */
export interface HallSite {
  name: string;
  near: { x: number; z: number };
  w: number;
  d: number;
  /** Metros que se retira de la fachada del Catastro, para que quede acera delante. */
  back?: number;
}

export const HALL_SITES: readonly HallSite[] = [
  // Local comercial de 1950 en la calle Diana.
  { name: 'AUTOMÓVILES SILVA', near: { x: 147, z: -727 }, w: 27.4, d: 11.4 },
  // Centro de ocio de 2004 en la calle Roma.
  { name: 'MOTOR ANDALUCÍA', near: { x: -595, z: 85 }, w: 18, d: 13 },
  // Nave de 1944 en Gil Cordero.
  { name: 'CHAPA Y PINTURA GUADALUPE', near: { x: -394, z: 130 }, w: 15, d: 12, back: 2 },
  // Nave de 1983 en Lucio Cornelio Balbo.
  { name: 'TALLERES ROSILLO', near: { x: 15, z: -370 }, w: 15.8, d: 9.7 },
  // Nave de 1910 en la calle San José.
  { name: 'MECÁNICA EL ARCO', near: { x: 231, z: -850 }, w: 10.9, d: 9.5 },
  // Local de 1974 junto al parque del Rodeo.
  { name: 'TALLER HISPANIDAD', near: { x: 347.6, z: 902.4 }, w: 9, d: 9.8 },
  // Nave del polígono viejo de San Marquino.
  { name: 'TALLERES LA RIBERA', near: { x: 1106, z: -586.5 }, w: 12, d: 10 },
  // Vestíbulo de la estación, en la avenida de Alemania.
  { name: 'ESTACIÓN DE CÁCERES', near: { x: -622.4, z: 1038 }, w: 17, d: 9 },
  // Palacio de Congresos, por la fachada norte.
  { name: 'PALACIO DE CONGRESOS', near: { x: -143.5, z: 963.7 }, w: 12.7, d: 22 },
  // La estación de autobuses, por la avenida.
  { name: 'ESTACIÓN DE AUTOBUSES', near: { x: -349, z: 1133 }, w: 16, d: 9 },
  // Nave del polígono de Las Capellanías.
  { name: 'TALLERES EL TRAILER', near: { x: -3337.6, z: -1438 }, w: 14, d: 11.5 },
  // Nave del polígono Mejostilla.
  { name: 'MECÁNICA PTOLOMEO', near: { x: 954.1, z: -3706.6 }, w: 11.4, d: 12 },
];
