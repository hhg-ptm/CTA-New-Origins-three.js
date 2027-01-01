/**
 * Los tres brazos del mapa: Las Capellanías a poniente; Gredos, la Ronda, Mejostilla, Nueva Ciudad, Cáceres el
 * Viejo, Vegas del Mocho y Las Candelas al nordeste; y Aldea Moret y Casa Plata al sur. Lo que se ve en la ortofoto
 * del PNOA (IGN, CC BY 4.0) y no viene en el mapa abierto.
 */
import * as CAMPUS from './campus.mjs';
import * as COCHERAS from './cocheras.mjs';
import * as FERIAL from './ferial.mjs';
import * as LABORAL from './laboral.mjs';
import * as MONTE from './monte.mjs';

const at = (list) => list.map(([x, z]) => ({ x, z }));
/** Todo es campo menos los barrios, que aquí salen solos de las casas y de la foto. Con matas más claras que en la dehesa. */
export const CAMPO = [
  [[-4192, -5984], [-2656, -5984], [-2656, 4128], [-4192, 4128]], [[-2656, -5984], [3744, -5984], [3744, -2336], [-2656, -2336]],
  [[1264, -2336], [3744, -2336], [3744, 4128], [1264, 4128]], [[-2656, 1756], [1264, 1756], [1264, 4128], [-2656, 4128]],
].map(at).map((poly) => Object.assign(poly, { sparse: true }));
export const BARRIOS = [];
export const SOLARES = [];
export const WOODS = [];
export const DIRT = CAMPUS.DIRT;
/** Suelo de los solares que el Catastro da por construidos y no lo están. */
export const ASPHALT = [
  // Gasolinera de la avenida de Gredos.
  [[600.6, -2539.9], [600.6, -2541.9], [625.7, -2572.4], [626.2, -2618.8], [651.3, -2618.6], [650.8, -2560], [646.1, -2548.9], [647.5, -2540.1], [637.2, -2539.5], [634.4, -2548.3], [627.1, -2548.4], [627, -2539.6]],
  // Pista de prácticas de una autoescuela, en Mejostilla.
  [[1789.5, -2437.3], [1749.2, -2384.8], [1662.6, -2451.2], [1660.7, -2462.5], [1682.2, -2489.9], [1728, -2454], [1737.3, -2482.3], [1751.5, -2474.2], [1779.4, -2453.3], [1777.8, -2451.2], [1787.9, -2443.5], [1785.5, -2440.4]],
  // Aparcamiento de un supermercado, en Casa Plata.
  [[437.4, 2337.4], [476.3, 2418.5], [425.2, 2442.9], [386.5, 2361.7]],
].map(at).concat(CAMPUS.ASPHALT, MONTE.ASPHALT, COCHERAS.ASPHALT, FERIAL.ASPHALT);
/** Plazas en batería del aparcamiento de Casa Plata: seis filas a lo largo. */
export const BATTERY = [[3.8, 1], [16.8, -1], [21.8, 1], [34.8, -1], [39.8, 1], [52.8, -1]].map(([d, side]) => ({
  from: [437.4 - 0.9 * d + 0.433 * 5, 2337.4 + 0.433 * d + 0.9 * 5], to: [437.4 - 0.9 * d + 0.433 * 84, 2337.4 + 0.433 * d + 0.9 * 84], side,
}));
export const NO_LOT = [...FERIAL.NO_LOT];
export const NOT_BUILT = at([[631, -2560], [1741, -2452], [431, 2390], [-672, 1813], [946, 2253]]).concat(CAMPUS.NOT_BUILT, MONTE.NOT_BUILT);
/** El edificio de la pista de prácticas. */
export const SEEN = [{ floors: 1, poly: at([[1747, -2446], [1761, -2460], [1779, -2441], [1764, -2427]]) }, ...CAMPUS.SEEN, ...LABORAL.SEEN, ...MONTE.SEEN, ...COCHERAS.SEEN, ...FERIAL.SEEN];
export const COURTS = [];
export const CANOPIES = [
  ...CAMPUS.CANOPIES, ...COCHERAS.CANOPIES, ...LABORAL.CANOPIES,
  { kind: 'gasolinera', high: 4.8, poly: at([[626.8, -2564], [639.9, -2573], [647.3, -2563], [633.1, -2551.6]]) },
  { kind: 'aparcamiento', high: 3.2, poly: at([[636.5, -2612], [644.5, -2612], [644.5, -2587], [636.5, -2587]]) },
];
export const NO_TRAFFIC = [];
/** Arroyos que llevan agua a la vista. */
export const STREAM = /R[ií]vera del Marco|Arroyo (de Aguas Vivas|de Campo ?[Ff]r[ií]o|del Campo|de la Plata)/;
/** Pasarelas de verdad, que no son tablones sobre un arroyo: van en `BRIDGES` con su altura. */
export const NOT_PATH = [257266368, 61986258, 864583221, 1380263231];
/** Un sendero de parque que el mapa abierto da por puente. */
export const NOT_BRIDGE = [310763166];
/** Cotas de los tableros: modelo de superficie del IGN (MDS, 5 m). */
export const BRIDGES = [
  ...CAMPUS.BRIDGES,
  {
    // La Ronda Norte sobre la calle de Los Picapiedra, cada calzada por su tablero.
    name: 'ronda-norte', kind: 'road', y: [-75.6, -76.9], axis: at([[1544.5, -1774.2], [1587, -1752.5]]), wide: 5.3, lanes: [[0, 8]], over: [37803415],
    level: -82, below: { line: at([[1532, -1717], [1595, -1795]]), half: 13, y: [-81, -83], slope: 1.6 },
    ramps: [{ line: at([[1490, -1800], [1544.5, -1774.2]]), y: [-73, -75.6], half: 7 }, { line: at([[1587, -1752.5], [1614, -1740.3], [1650, -1729.4]]), y: [-76.9, -79.4], half: 7 }],
  },
  {
    name: 'ronda-norte-sur', kind: 'road', y: [-74.8, -76.5], axis: at([[1534.5, -1763.3], [1580.5, -1738.7]]), wide: 5.3, lanes: [[0, 8]], over: [37803417],
    level: -82, below: { line: at([[1532, -1717], [1595, -1795]]), half: 13, y: [-81, -83], slope: 1.6 },
    ramps: [{ line: at([[1500, -1780], [1534.5, -1763.3]]), y: [-73.9, -74.8], half: 7 }, { line: at([[1580.5, -1738.7], [1618.6, -1725.2], [1647, -1716.4]]), y: [-76.5, -79.1], half: 7 }],
  },
  {
    // Un poco más allá, sobre el camino que pasa a la huerta.
    name: 'camino', kind: 'road', y: [-79.4, -80], axis: at([[1650, -1729.4], [1666, -1725.1]]), wide: 5.3, lanes: [[0, 8]], over: [421749435],
    level: -84, below: { line: at([[1646, -1695], [1651.2, -1707.8], [1661.8, -1733.7], [1668, -1743]]), half: 2.6, y: [-84, -84], slope: 2.2 },
    ramps: [{ line: at([[1666, -1725.1], [1708, -1714.3]]), y: [-80, -81.2], half: 7 }],
  },
  {
    name: 'camino-sur', kind: 'road', y: [-79.1, -79.6], axis: at([[1647, -1716.4], [1663, -1712.2]]), wide: 5.3, lanes: [[0, 8]], over: [421749437],
    level: -84, below: { line: at([[1646, -1695], [1651.2, -1707.8], [1661.8, -1733.7], [1668, -1743]]), half: 2.6, y: [-84, -84], slope: 2.2 },
    ramps: [{ line: at([[1663, -1712.2], [1706, -1701.3]]), y: [-79.6, -81.2], half: 7 }],
  },
  {
    // Y sobre la Ribera del Marco.
    name: 'ribera', kind: 'road', y: [-81.2, -82.7], axis: at([[1708, -1714.3], [1750.5, -1702.5]]), wide: 5.3, lanes: [[0, 8]], over: [112390204],
    level: -88.6, below: { line: at([[1726, -1673], [1740, -1715], [1760, -1727]]), half: 5, y: [-88.6, -90], slope: 1.4 },
    ramps: [{ line: at([[1750.5, -1702.5], [1773, -1695], [1801, -1682]]), y: [-82.7, -84.1], half: 7 }],
  },
  {
    name: 'ribera-sur', kind: 'road', y: [-81.2, -82.7], axis: at([[1706, -1701.3], [1747, -1689.9]]), wide: 5.3, lanes: [[0, 8]], over: [112390202],
    level: -88.6, below: { line: at([[1726, -1673], [1740, -1715], [1760, -1727]]), half: 5, y: [-88.6, -90], slope: 1.4 },
    ramps: [{ line: at([[1747, -1689.9], [1770, -1682], [1799, -1667]]), y: [-82.7, -84.8], half: 7 }],
  },
  { name: 'senda-ribera', kind: 'foot', wide: 1.5, line: [[1716.5, -1681.5, -87.4], [1744, -1674.6, -86.6]] },
  {
    // La avenida de la Universidad, también sobre la Ribera.
    name: 'universidad', kind: 'road', y: [-76.4, -76.4], axis: at([[1560, -1318.3], [1596.5, -1293.4]]), wide: 11.8, lanes: [[-5.4, 7.2], [5.4, 7.2]], over: [112390187, 112390190],
    level: -80.6, below: { line: at([[1544, -1271], [1561, -1293], [1579, -1310], [1597, -1327]]), half: 8, y: [-78.8, -81.4], slope: 0.9 },
    ramps: [{ line: at([[1530, -1338], [1560, -1318.3]]), y: [-76.2, -76.4], half: 13 }, { line: at([[1596.5, -1293.4], [1625, -1275]]), y: [-76.4, -76.1], half: 13 }],
  },
  {
    // La avenida de la Constitución sobre las vías.
    name: 'constitucion', kind: 'road', y: [6.6, 6.4], axis: at([[-571.5, 1750], [-601.5, 1773]]), wide: 5, lanes: [[0, 7]], over: [33439468],
    level: 0, below: { line: at([[-602, 1700], [-590, 1746], [-583, 1771], [-575, 1812]]), half: 9.5, y: [0, -0.8], slope: 2 },
    ramps: [{ line: at([[-515.8, 1678.8], [-537.5, 1714.7], [-571.5, 1750]]), y: [2.5, 6.6], half: 6.5 }, { line: at([[-601.5, 1773], [-631.4, 1794.1], [-658.5, 1819.6], [-679.8, 1846.3]]), y: [6.4, 4.2], half: 6.5 }],
  },
  {
    // El tren sobre la misma avenida, a la entrada de Aldea Moret.
    name: 'tren-aldea', kind: 'rail', wide: 2.6, line: [[-1106, 2497, -2.4], [-1080.5, 2522.5, -2.4]], piers: [],
    level: -8.9, below: { line: at([[-1040, 2470], [-1059, 2484], [-1077.5, 2487], [-1100, 2515], [-1128, 2546]]), half: 9.5, y: [-5.4, -9.4], slope: 1.6 },
    ramps: [{ line: at([[-1130, 2470], [-1106, 2497]]), y: [-2.3, -2.4], half: 3.5 }, { line: at([[-1080.5, 2522.5], [-1050, 2552]]), y: [-2.4, -2.2], half: 3.5 }],
  },
  {
    // Y sobre el camino que sale del polígono de Las Capellanías.
    name: 'tren-capellanias', kind: 'rail', wide: 2.6, line: [[-3948.5, -1350, -41.6], [-3939.5, -1331, -41.3]], piers: [],
    level: -46, below: { line: at([[-3925, -1355], [-3936, -1345], [-3949.3, -1332.5], [-3968.5, -1323.4]]), half: 3.4, y: [-46, -46], slope: 1.6 },
    ramps: [{ line: at([[-3965, -1390], [-3948.5, -1350]]), y: [-43, -41.6], half: 3 }, { line: at([[-3939.5, -1331], [-3915, -1290]]), y: [-41.3, -40.5], half: 3 }],
  },
  {
    // La carretera de Badajoz, ya en la orilla del mapa, sobre el corredor de las vías.
    name: 'badajoz', kind: 'road', y: [4.4, 5], axis: at([[-1036, 3060.3], [-1000, 3054.6]]), wide: 5, lanes: [[0, 7]], over: [24323810],
    level: -0.8, below: { line: at([[-1009, 3020], [-1018, 3057], [-1024, 3092]]), half: 10, y: [-0.8, -0.6], slope: 1.6 },
    ramps: [{ line: at([[-1100, 3069], [-1072, 3063.6], [-1036, 3060.3]]), y: [2, 4.4], half: 6.5 }, { line: at([[-1000, 3054.6], [-953.5, 3043.7]]), y: [5, 6.2], half: 6.5 }],
  },
  // Pasarela de la N-521, con sus dos rampas.
  { name: 'pasarela-521', kind: 'foot', wide: 1.4, line: [[-3072, -1709, -18.9], [-3061, -1676, -17.3], [-3105, -1658, -17.2], [-3121, -1705, -20.4], [-3124.2, -1703.6, -20.4], [-3109, -1660.6, -23.4]] },
  // La larga pasarela de Aldea Moret sobre las vías.
  { name: 'pasarela-aldea', kind: 'foot', wide: 1.5, line: [[-442, 2693.2, 0.06], [-510, 2657.4, 4.7], [-556.7, 2633.3, 4.5], [-600, 2578, -0.95]] },
];

/** Edificios públicos que el Catastro no da como tales. */
export const CIVIC = [[-1331, 2324], ...CAMPUS.CIVIC];
