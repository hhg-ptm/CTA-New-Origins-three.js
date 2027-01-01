/**
 * El norte de más allá de la plaza de toros: Aguas Vivas, La Zambomba, Paseo Alto, el cementerio, Montesol y la primera
 * parte de La Mejostilla, hasta la Ronda Norte. Lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0) y no viene en el
 * mapa abierto. Coordenadas del juego.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** Campo y descampados. Las calles llevan su acera encima. */
export const CAMPO = [
  // Las dehesas de poniente, la charca del Oso y el campo al otro lado de la Ronda, hasta la carretera del Casar.
  [[-736, -2336], [434, -2336], [434, -2262], [388, -2216], [262, -2207], [100, -2200], [66, -2172], [40, -2196], [18, -2160], [-20, -2146], [-60, -2132], [-60, -2092], [-10, -2088], [-10, -2006],
    [-205, -1998], [-212, -1842], [-190, -1838], [-100, -1806], [-4, -1766], [120, -1702], [232, -1677], [398, -1677], [408, -1640], [440, -1598], [520, -1532], [546, -1504], [515, -1470], [498, -1412], [462, -1342],
    [474, -1326], [560, -1276], [622, -1244], [604, -1216], [478, -1216], [420, -1244], [408, -1282], [336, -1312], [262, -1347], [206, -1392], [186, -1352], [112, -1374], [92, -1356], [2, -1312], [2, -1262], [-22, -1262],
    [-24, -1312], [-100, -1352], [-180, -1352], [-208, -1340], [-196, -1296], [-140, -1216], [-736, -1216]],
  // Entre la avenida del Cordel de Merinas y la calle Charca del Oso.
  [[432, -1692], [562, -1694], [602, -1690], [692, -1608], [768, -1512], [744, -1424], [716, -1416], [640, -1478], [545, -1546], [462, -1606], [432, -1650]],
  // Los taludes de la Ronda, a un lado y a otro.
  [[452, -2290], [484, -2280], [505, -2264], [588, -2276], [592, -2284], [712, -2284], [706, -2336], [736, -2336], [732, -2246], [700, -2214], [600, -2204], [480, -2214], [460, -2234]],
  [[455, -2190], [475, -2185], [590, -2192], [690, -2188], [718, -2165], [738, -2135], [746, -2095], [716, -2098], [716, -2140], [690, -2158], [600, -2178], [480, -2173], [462, -2140], [458, -2105], [448, -2105], [455, -2160]],
  // El arroyo tapado de detrás del centro comercial.
  [[884, -2160], [950, -2160], [1050, -2122], [1052, -2096], [1000, -2022], [960, -1972], [936, -1934], [902, -1960], [890, -1975], [894, -2080]],
  [[915, -2270], [930, -2336], [965, -2336], [986, -2280], [1000, -2250], [1062, -2192], [1076, -2186], [1060, -2166], [990, -2182], [915, -2212]],
  [[965, -2336], [1172, -2336], [1108, -2226], [1076, -2190], [1000, -2250], [986, -2280]],
  [[1118, -2222], [1184, -2336], [1210, -2336], [1174, -2258], [1264, -2196], [1264, -2176]],
  [[768, -1946], [870, -1943], [914, -1920], [886, -1896], [874, -1902], [842, -1880], [838, -1932], [768, -1932]],
  // Solares sin edificar.
  [[-126, -1916], [-71, -1916], [-71, -1890], [-126, -1889]], [[256, -1743], [285, -1743], [285, -1698], [254, -1698]], [[492, -2145], [523, -2141], [523, -2099], [491, -2100]],
  // Entre el cementerio y la avenida de las Lavanderas.
  [[462, -1218], [480, -1206], [524, -1184], [549, -1171], [566, -1162], [650, -1151], [661, -1160], [663, -1206], [620, -1228], [600, -1240]],
  // La avenida de la Universidad.
  [[975, -1286], [1100, -1310], [1096, -1250], [1080, -1200], [1040, -1188], [1005, -1212], [978, -1262]],
  [[1002, -1307], [1036, -1341], [1064, -1326], [1060, -1319]],
  [[1106, -1284], [1126, -1284], [1178, -1250], [1264, -1290], [1264, -1200], [1090, -1200]],
].map(at);
/** Urbanizaciones y fincas dentro del campo: el suelo entre las casas es de acera o de cemento. */
export const BARRIOS = [].map(at);
/** Parques con tierra y arbolado. */
export const WOODS = [421678903, 30317483, 37802666, 31740989, 31740991, 33436338, 377628493];
/** La ampliación del cementerio, en obras. */
export const DIRT = [
  [[408, -1572], [440, -1580], [462, -1560], [450, -1540], [470, -1505], [492, -1470], [488, -1420], [462, -1352], [448, -1345], [402, -1390], [420, -1440], [408, -1490], [392, -1520]],
].map(at);

/** El aparcamiento del seminario. */
export const ASPHALT = [
  [[1140, -1422], [1171, -1418], [1165, -1383], [1155, -1353], [1142, -1337], [1132, -1320], [1119, -1328], [1117, -1383], [1131, -1399]],
].map(at);
/** Qué edificios se toman del mapa abierto cuando el Catastro no los trae, y hasta dónde. */
export const EXTRA = /^(yes|commercial|ruins)$/;
export const EXTRA_Z = -1216;
export const NO_LOT = [];
export const NOT_BUILT = [];
export const SEEN = [];
/** Gasolineras y lavaderos de la Ronda, el templete del parque y el aparcamiento del seminario. */
export const CANOPIES = [
  { kind: 'gasolinera', high: 4.6, poly: at([[9.4, -2075.6], [2.3, -2075.9], [1.5, -2054.2], [8.2, -2054]]) }, { kind: 'aparcamiento', high: 3.6, poly: at([[1.4, -2053.8], [7.5, -2053.8], [7, -2036.6], [1, -2036.6]]) },
  { kind: 'aparcamiento', high: 3.2, poly: at([[876, -2257.8], [876.4, -2249.6], [900.5, -2249.4], [901, -2256.8]]) }, { kind: 'aparcamiento', high: 3.2, poly: at([[910, -2245.5], [915.1, -2245.5], [916.7, -2262], [911.3, -2262.2]]) },
  { kind: 'aparcamiento', high: 3.4, poly: at([[807.3, -2093], [797.6, -2093.5], [798.5, -2109], [808.1, -2108.3]]) },
  { kind: 'aparcamiento', high: 2.9, poly: at([[1120, -1364], [1120, -1357], [1152, -1355], [1152, -1362]]) }, { kind: 'aparcamiento', high: 2.9, poly: at([[1119, -1353], [1119, -1346], [1151, -1345], [1151, -1352]]) },
  { kind: 'aparcamiento', high: 2.9, poly: at([[1119, -1341], [1119, -1335], [1144, -1335], [1144, -1341]]) },
];
export const NO_TRAFFIC = [];

/** Pasos sobre la Ronda Norte, con las alturas del modelo de superficies del IGN: el camino de la dehesa y el puente de la Victoria. */
export const BRIDGES = [
  { name: 'dehesa', kind: 'foot', wide: 2.2, line: [[-452, -1366.5, -37.6], [-443.3, -1362.7, -37.5], [-430, -1363.1, -37.8], [-408, -1363.7, -38.3], [-395.9, -1364, -38.6], [-388, -1359, -39.6], [-380, -1336, -41.7]] },
  { name: 'victoria', kind: 'foot', wide: 1.4, line: [[1098, -2191, -80.9], [1075, -2151, -78.5], [1050, -2111, -78.3], [1078, -2095, -79.3], [1109, -2080, -80.2], [1107, -2076.5, -80.3], [1088, -2086, -81.6]] },
];
/** Arroyos que corren al aire. */
export const STREAM = /Arroyo de (Aguas Vivas|Campofr[ií]o)/;
