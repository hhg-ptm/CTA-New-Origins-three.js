/**
 * Fincas que el Catastro da de una forma que en la calle no se reconoce: se corrigen en su sitio, sin cambiar el orden
 * de las demás, porque del orden sale el número de cada casa y con él su color. Plantas, de la foto aérea (IGN) y el
 * Catastro; los altos y lo que hay en los bajos, mirado a pie de calle. Coordenadas del juego.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** Un punto dentro de cada finca y lo que cambia; `gone`, que se la ha comido la de al lado. */
export const EDITS = [
  // La gasolinera de la avenida de la Universidad: el Catastro da por nave la finca entera. Es una tienda baja tras la marquesina.
  [1284, -1313, { parcel: 'foto', flat: true, floors: 1, high: 4.1, poly: at([[1257.5, -1302.5], [1259.5, -1291], [1277, -1297], [1275, -1306]]) }],
  // Plaza de Albatros. Primero se quita el bajo que se come la torre: después ese punto ya es de ella.
  [-115, -344, { gone: true }],
  // La torre de levante llega hasta la plaza: el bajo de delante es suyo.
  [-108, -353, { parcel: 'madrila', floors: 11, high: 34.2, poly: at([[-107.51, -335.13], [-126.2, -345], [-113.6, -368.7], [-106.4, -364.8], [-109.8, -358.5], [-105.7, -356.4], [-101.3, -364.7], [-93.9, -360.7]]) }],
  // Y el cuerpo comercial del sur, cuatro alturas sobre la plaza: bajos de copas y tres filas de ventanas.
  [-131, -297, { parcel: 'madrila', floors: 4, level: -10.2, high: 12.9, civic: false }],
];

/** La plaza de Albatros es de solería: en la foto aérea las copas la tapan y pasa por jardín. */
export const LOSA = [
  [[-168, -336], [-160, -338.6], [-150, -347.5], [-128, -342], [-124.5, -331], [-134, -308.5], [-140, -310.5], [-166, -322]],
].map(at);

/** Suelo de la gasolinera. */
export const ASPHALT = [
  [[1324.5, -1329.6], [1317.4, -1325.4], [1289.4, -1302.9], [1257, -1282.2], [1247.2, -1299.6], [1231.6, -1314.2], [1323.4, -1334]],
].map(at);

/** Marquesina negra, con el nombre en la cenefa y el poste de precios junto a la avenida. */
export const CANOPIES = [
  { kind: 'gasolinera', high: 4.9, name: 'REPSAL', totem: { x: 1243.5, z: -1312.5 }, poly: at([[1259.5, -1315.7], [1262, -1304], [1280.6, -1307.9], [1278.1, -1319.6]]) },
];
