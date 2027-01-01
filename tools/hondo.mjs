/**
 * El sur profundo de la ciudad: la estación de autobuses, Nuevo Cáceres, Las Trescientas, Llopis Ivorra, Maltravieso y
 * Vistahermosa. Lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0) y no viene en el mapa abierto. Coordenadas del juego.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** Campo y descampados. Las calles llevan su acera encima. */
export const CAMPO = [
  // Las vías y su ladera, hasta la avenida.
  [[-690, 1000], [-681, 1000], [-678, 1104], [-546, 1104], [-544, 1212], [-525, 1306], [-510, 1406], [-504, 1490], [-509, 1601], [-512, 1640], [-540, 1701], [-592, 1748], [-600, 1760], [-736, 1760], [-736, 1104], [-690, 1104]],
  [[-500, 1640], [-480, 1615], [-466, 1690], [-460, 1760], [-560, 1760], [-525, 1710]],
  // Solares del final de la avenida de la Hispanidad y de Nuevo Cáceres.
  [[-497, 1110], [-420, 1108], [-415, 1125], [-445, 1160], [-450, 1180], [-497, 1190]],
  [[-500, 1158], [-462, 1155], [-456, 1182], [-452, 1228], [-484, 1232], [-498, 1190]], [[-36, 1272], [0, 1268], [8, 1290], [-32, 1296]],
  [[402, 1670], [500, 1655], [570, 1635], [585, 1632], [584, 1690], [570, 1725], [530, 1760], [468, 1760], [440, 1725], [410, 1690]],
  [[842, 1436], [872, 1424], [880, 1440], [868, 1472], [862, 1478]],
  [[8, 1470], [62, 1462], [80, 1545], [72, 1553], [28, 1565]],
  // El descampado de los áridos, entre los dos institutos.
  [[785, 1170], [840, 1158], [945, 1167], [940, 1270], [800, 1273], [768, 1270], [725, 1262], [705, 1222], [735, 1205]],
  // La Ribera y el campo de levante.
  [[960, 1104], [1264, 1104], [1264, 1285], [1100, 1345], [957, 1383], [951, 1250], [955, 1180]],
  [[965, 1398], [1085, 1352], [1100, 1395], [1030, 1432], [1008, 1420]],
  [[1130, 1350], [1264, 1292], [1264, 1420], [1225, 1385], [1190, 1368], [1160, 1370], [1125, 1390]],
  [[962, 1402], [1008, 1420], [1015, 1450], [1040, 1570], [1040, 1640], [1055, 1720], [1080, 1760], [1062, 1760], [1042, 1712], [1016, 1632], [985, 1530], [957, 1440]],
  // El talud de las naves de la carretera de Mérida.
  [[868, 1535], [885, 1545], [868, 1600], [862, 1680], [868, 1760], [832, 1760], [835, 1650], [845, 1580]],
].map(at);
/** Barrios dentro del campo: Vistahermosa y las naves junto a las vías. */
export const BARRIOS = [
  [[1005, 1180], [1035, 1155], [1115, 1158], [1137, 1270], [1110, 1300], [1100, 1335], [1030, 1345], [1025, 1310], [1008, 1240]],
  [[-736, 1690], [-668, 1680], [-645, 1650], [-615, 1650], [-608, 1760], [-736, 1760]],
].map(at);
/** Parques con tierra y arbolado. */
export const WOODS = [441948238, 35807451, 35966549, 426442368, 154490439, 441891724, 422623177, 426806022];
/** La losa que protege la cueva de Maltravieso, en medio del parque. */
export const SLAB = at([[654, 1336], [664, 1334], [674, 1356], [682, 1356], [694, 1368], [708, 1384], [700, 1400], [666, 1400], [656, 1388], [658, 1378], [644, 1370], [642, 1356], [650, 1352]]);
/** La plazoleta redonda del centro de interpretación. */
export const PLAZA = at(Array.from({ length: 16 }, (_, i) => [749 + Math.cos((i * Math.PI) / 8) * 14, 1380 + Math.sin((i * Math.PI) / 8) * 14]));
/** Tierra removida y montones de árido. */
export const DIRT = [
  [[838, 1192], [874, 1190], [872, 1246], [858, 1248], [846, 1236], [836, 1212]], [[893, 1230], [906, 1226], [920, 1246], [920, 1256], [896, 1256]],
].map(at);

/** Asfalto que no viene en el mapa: patios de la estación de autobuses, bomberos, el supermercado y la gasolinera. */
export const ASPHALT = [
  [[-319, 1091], [-280, 1096], [-270, 1089], [-273, 1115], [-275, 1145], [-288, 1145], [-314, 1187], [-307, 1199], [-325, 1202], [-332, 1232], [-337, 1243], [-385, 1230], [-382, 1217], [-360, 1224], [-335, 1205], [-322, 1190], [-292, 1122], [-296, 1109], [-322, 1100]],
  [[-259, 1067], [-197, 1069], [-182, 1132], [-257, 1147]],
  [[390, 1520], [416, 1514], [508, 1506], [510, 1514], [432, 1528], [436, 1546], [484, 1540], [488, 1564], [460, 1569], [436, 1560], [408, 1540]],
  [[-398, 1562], [-389, 1562], [-380, 1624], [-342, 1619], [-338, 1630], [-345, 1636], [-372, 1636], [-392, 1620], [-404, 1600]],
  [[946, 1467], [974, 1518], [992, 1570], [1012, 1630], [1010, 1665], [1000, 1670], [970, 1630], [955, 1628], [934, 1599], [955, 1588], [920, 1538], [915, 1522]],
  [[1001, 1672], [1012, 1670], [1030, 1708], [1025, 1715], [1018, 1711]],
].map(at);
/** Aparcamiento del mapa abierto que en la foto es un parque. */
export const NO_LOT = [426482223];
/** Edificios del Catastro que en la foto son un aparcamiento al aire. */
/** … o la marquesina de las dársenas. */
export const NOT_BUILT = [{ x: 1016, z: 1696 }, { x: -297, z: 1172 }];
/** Los que no trae nadie y se ven en la foto: naves de las vías, la casa de campo y el taller de los autobuses. */
export const SEEN = [
  { floors: 1, poly: at([[-607, 1261], [-595, 1259], [-590, 1316], [-602, 1320]]) }, { floors: 1, poly: at([[-662, 1344], [-654, 1342], [-646, 1376], [-654, 1378]]) },
  { floors: 1, poly: at([[-688, 1562], [-654, 1560], [-652, 1582], [-688, 1584]]) }, { floors: 1, poly: at([[-682, 1585], [-652, 1583], [-652, 1608], [-682, 1611]]) },
  { floors: 1, poly: at([[-570, 1600], [-560, 1594], [-551, 1612], [-562, 1618]]) }, { floors: 1, poly: at([[-233, 1086], [-222, 1084], [-215, 1106], [-227, 1109]]) },
];
/** Marquesinas: el aparcamiento de la estación, la gasolinera y su lavadero. */
export const CANOPIES = [
  { kind: 'andén', high: 5, poly: at([[-288, 1144.5], [-277, 1150], [-307, 1199], [-316.5, 1190]]) },
  { kind: 'aparcamiento', high: 3.6, poly: at([[-601, 1108], [-589, 1108], [-586, 1152], [-598, 1152]]) }, { kind: 'aparcamiento', high: 3.6, poly: at([[-586, 1108], [-573, 1108], [-570, 1150], [-583, 1150]]) },
  { kind: 'gasolinera', high: 4.8, poly: at([[967, 1589], [974, 1587], [981, 1609], [975, 1611]]) }, { kind: 'gasolinera', high: 4, poly: at([[941, 1507], [951, 1510], [942, 1529], [932, 1525]]) },
];
/** Los patios de los autobuses: por ahí no pasa el tráfico. */
export const NO_TRAFFIC = [153045369, 1447803048];
