/**
 * Cocheras de los autobuses urbanos, en la avenida de la Hispanidad: el patio, sus plazas y por dónde se entra, calcados de
 * la ortofoto del PNOA (IGN, CC BY 4.0).
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

export const ASPHALT = [at([[-260, 1068.8], [-248.5, 1061.4], [-232, 1061.4], [-232, 1070.4], [-200.4, 1070.4], [-183.4, 1131.8], [-256, 1143.8], [-253.6, 1110], [-261, 1083]]), at([[-248.5, 1056], [-232, 1056], [-232, 1062], [-248.5, 1062]])];
/** Oficina y almacén, a este lado del taller. */
export const SEEN = [{ floors: 1, poly: at([[-244.6, 1108], [-236.6, 1106.6], [-235.2, 1112], [-243.4, 1113.4]]) }, { floors: 1, poly: at([[-235.4, 1114.6], [-229.4, 1113], [-228.8, 1116], [-234.6, 1117.6]]) }];
/** Marquesina del lavadero y los surtidores. */
export const CANOPIES = [{ kind: 'aparcamiento', high: 4.6, poly: at([[-241.2, 1086.2], [-239, 1085.8], [-234.6, 1105.8], [-236.8, 1106.3]]) }];
/** Tapias: al frente, con el hueco de la puerta, a levante y al fondo. */
export const WALLS = [[[-259.6, 1061.6], [-248.8, 1061.6]], [[-231.6, 1061.6], [-201.4, 1062.6], [-199, 1069.4], [-182.6, 1132.6], [-257, 1145]]].map(at);

const line = (x, z, u, v) => [x, z, x + u, z + v];
export const STRIPES = [
  ...Array.from({ length: 7 }, (_, i) => line(-259.6 - i * 0.12, 1069 + i * 4.6, 8, 6)),
  ...Array.from({ length: 11 }, (_, i) => line(-210 + i * 0.93, 1074.4 + i * 3.5, 9.6, -0.6)),
  ...Array.from({ length: 18 }, (_, i) => line(-254 + i * 3.5, 1128.8 - i * 0.58, 0.9, 11.6)),
];
/** Por dónde entra el autobús que acaba el servicio: del cruce de la avenida, por la puerta, a su plaza. */
export const WAY_IN = at([[-254, 1054.2], [-245.6, 1058.4], [-243, 1066], [-246.4, 1079], [-248.6, 1094], [-247.4, 1108], [-241.6, 1118], [-235.6, 1124], [-233, 1129], [-232.2, 1133.5]]);
/** El cruce del que sale. */
export const TURN = { x: -267.06, z: 1054.09 };
