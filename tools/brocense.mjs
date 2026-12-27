/**
 * La isleta del Brocense, en el aparcamiento de San Francisco: medida en la foto aérea y mirada a pie de calle. Enlosada,
 * con la estatua en un redondel de césped, un plátano en cada esquina y sin plazas encima.
 */
export const STATUE = { x: 906.3, z: 355.4 };
const TURN = -1.386;
/** De los ejes de la isleta, el largo y el que mira a la Ronda, a los del mapa. */
const place = ([u, v]) => ({ x: Math.round((STATUE.x + u * Math.cos(TURN) + v * Math.sin(TURN)) * 100) / 100, z: Math.round((STATUE.z - u * Math.sin(TURN) + v * Math.cos(TURN)) * 100) / 100 });
export const ISLAND = [[-6.6, -4.9], [6, -4.9], [6, 4.3], [-6.6, 4.3]].map(place);
export const PLANES = [[-5.1, 3.3], [-5.15, -2.9], [4.57, 2.8], [4.4, -3.9]].map(place);
