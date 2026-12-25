/**
 * Repaso de todo el mapa: edificios que se ven en la foto aérea y están en OpenStreetMap, pero no en el Catastro.
 * Identificador del contorno y plantas, sacadas del modelo de superficies del IGN; los más nuevos que ese vuelo, a ojo.
 */
export const MISSING = [
  [1545368893, 2], [1330254410, 1], [1334572011, 1], [260308368, 2], [1334571939, 1], [1330725755, 1],
  [1330254419, 2], [1330725856, 1], [590731644, 1], [1330511096, 1], [466170582, 1], [1348551234, 1], [770430797, 3],
  [1348551233, 1], [1332055704, 1], [1342769510, 1], [1328909711, 1], [466170882, 2], [1348551236, 1], [1131775134, 1], [1346238544, 1],
  [466170869, 2], [466170843, 2], [466170860, 2], [381356522, 1], [541039465, 2], [1329183650, 2], [1329711909, 1], [35966550, 1],
  [1329951489, 2], [1329200423, 1], [430011880, 1], [590773639, 1], [1346970193, 1], [1334571865, 1], [1330709393, 1], [1334571963, 1],
  [1329183649, 2], [1332137421, 1], [1167792010, 1], [1330511197, 6], [1342769509, 1], [1342769504, 1], [1342769503, 1], [429916010, 1],
  [1332055700, 3], [1329711904, 3], [1342769512, 1], [1427744841, 1], [1330254469, 2], [1342769548, 1], [1330514503, 3], [1329711889, 4],
  [106614622, 1], [1346175741, 1], [1330725796, 1], [1346175737, 1], [1329200426, 1], [1330709353, 1], [672019489, 1], [1330254328, 2],
  [1342769511, 1], [1330709407, 2], [1329711949, 1], [1101523702, 2], [1329711888, 2], [430011881, 1], [1332504006, 5], [430011882, 1],
  [1332060878, 1], [1342769626, 1], [1342769505, 1], [1330709364, 1], [1330254409, 1], [1454662685, 1], [1346160311, 1], [1342769693, 2],
  [1329183632, 1], [1427744843, 1], [1329200474, 2], [1427744842, 1], [1330511228, 1], [1427744840, 1], [1342769506, 1], [1209545408, 1],
  [1330514535, 1], [1346160317, 1], [1345993069, 1], [1329200476, 1], [1330514516, 2], [1334572012, 1], [590788735, 1], [731907417, 3],
  [1346970222, 1], [732194957, 2], [1329200424, 1], [1342769719, 1], [1329711906, 3], [1334572040, 1], [1354448086, 1], [1342769590, 2],
  [1529918020, 2], [1342769508, 1], [590788734, 1], [1342769718, 1], [1342769717, 1], [1528605423, 2], [1112137991, 3], [1372459615, 1],
  [1330475381, 1], [1342769507, 1], [732077672, 4], [1346238604, 1], [1332060873, 2], [1346175734, 1], [759858718, 2], [1346175736, 1],
  [1342769658, 1], [1436994347, 1],
];

const at = (list) => list.map(([x, z]) => ({ x, z }));
/** Los que en OpenStreetMap son la parcela entera o van enganchados por una esquina: su tejado, sobre la foto. */
export const SEEN = [
  { floors: 5, poly: at([[573.8, -973.6], [577.9, -960.3], [597.5, -967.9], [590.8, -986.2], [572, -979.2]]) },
  { floors: 5, poly: at([[573.4, -974], [571.6, -979.4], [567.5, -992.7], [549.7, -986.2], [555.3, -966.9]]) },
  { floors: 2, poly: at([[-709, -424], [-664.7, -408.3], [-671.3, -391.3], [-714.7, -408]]) },
];

/** Públicos, aunque el mapa abierto no lo diga: el centro de interpretación de Maltravieso. */
export const CIVIC = [[705, 1409]];

/** Una calle no se inclina de lado aunque cruce una ladera: es llana hasta `full` metros del bordillo y a `fade` más ya manda el monte. */
export const BENCH = { full: 3, fade: 8 };

/**
 * Medianas estrechas de las calles de dos calzadas, clasificadas sobre la foto aérea: la vía del mapa abierto a cuya
 * izquierda están. `hedge` va con tierra y plantas, `paved` es un bordillo enlosado y `lines`, dos rayas pintadas.
 */
export const MEDIANS = {
  hedge: { half: 0.8, ways: [31061541, 34068280, 34068284, 23029220, 140955932, 34171518, 136604064, 54371881, 166467722, 175769810, 36250663, 36994674, 36994677, 42033784, 166465015, 1374269461, 175769812, 27959023, 176641096, 23029614, 23029617, 32525738] },
  wide: { half: 2.3, ways: [32212948] },
  paved: { half: 0.6, ways: [28112344, 30026576, 232563880, 38086134, 29438087, 30762440, 29438074, 29438088, 317958102, 13798467, 30335215, 33943514, 862822163, 25573198, 23141938, 25573200, 75682241, 312187857, 312187858, 463697340] },
  // La calle Libra la lleva más ancha, a ras y con las puntas redondas.
  broad: { half: 0.9, ways: [30805610, 30916009, 30916010] },
  lines: { half: 0.45, ways: [61986239, 61986259, 310467788, 23141943, 23141944, 23141945, 388089399, 23210522, 31785949, 419912214, 1337066043, 23140568, 29722838, 29722839, 24311283, 31528892, 154294767, 23210526, 41763146, 26195926, 377841995, 29723879, 37144644, 30026163, 251729973, 59561356, 34107698, 276147122, 891429384, 29324434] },
};

/** Mediana de grava de la avenida de las Ciencias: palmeras de dos en dos y, pasado el cruce, ciruelos. */
export const GRAVA = [
  [[2784, -1119], [2794, -1116], [2828, -1180], [2816, -1184]],
  [[2780, -1114], [2792, -1109], [2772, -1074], [2767, -1077]],
].map((list) => list.map(([x, z]) => ({ x, z })));
export const PALMERAS = Array.from({ length: 7 }, (_, i) => [-1.9, 1.9].map((s) => [2791 + i * 4.7 + s * 0.89, -1121 - i * 9.4 + s * 0.45])).flat();

/** Las del seto de la calle Antonio Silva. */
PALMERAS.push([46, 44], [56, 50], [71, 58.6], [86, 67], [97, 73]);

/** Medianas con valla de tubo: Cervantes, Antonio Hurtado y Alemania. */
export const VALLADAS = [307440778, 463648756, 29410450, 307440781, 307440934, 311871249, 713397851, 31528892, 54597414, 296521619, 311871248, 1338717425, 1338717427, 23022701, 25170883, 29438084, 29438087, 310467788, 374948158, 30634891, 38086134];
/** Avenidas principales donde sí hay una fila de coches a la derecha. */
export const CON_FILA = [307440778, 463648756, 29410450, 307440781, 307440934, 311871249, 713397851, 31528892, 54597414, 296521619, 311871248, 1338717425, 1338717427, 23022701, 25170883, 29438084, 29438083, 38086133];
/** Doble calzada con dos filas de coches en el centro, espalda con espalda, y otra en cada bordillo: Salamanca, Gredos, Islas de Rodas y Túnez. */
export const FILA_DOBLE = [187533761, 1329758835, 24610193, 24610194, 24610195, 24610196, 32562116, 32562118, 24895399, 310763146, 655719704, 655719705];
/** Calles reformadas que el mapa abierto todavía da por asfaltadas. */
export const ADOQUINADAS = [673881762];

/** Plazas y patios de solado rojizo o arenoso que por su color en la foto pasaban por tierra. */
export const LOSA = [
  // Entre la Facultad de Filosofía y Letras y la Biblioteca Central del campus.
  [[3402, -1182.5], [3490, -1160.5], [3488, -1149], [3442, -1161.5], [3437.5, -1140.5], [3423, -1144], [3410, -1078], [3379, -1085]],
].map((list) => list.map(([x, z]) => ({ x, z })));

/** Arena o grava: la franja de cipreses de la plaza Erasmus, donde el mapa pone un estanque, y un patio de juegos. */
export const ARENA = [
  [[3415.8, -1143.3], [3427.5, -1141.3], [3413.7, -1080], [3401.7, -1083.3]],
].map((list) => list.map(([x, z]) => ({ x, z })));
export const CIPRESES = [
  ...Array.from({ length: 10 }, (_, i) => [3418 - i * 1.63, -1140.8 + i * 6.4]),
  ...Array.from({ length: 6 }, (_, i) => [3425.4 - i * 2.2, -1137 + i * 9.6]),
];

/** Las rayas de dos tandas de plazas que hacen esquina se pisan: se queda la primera. Las largas no son de aparcar. */
export function uncrossed(stripes) {
  const grid = new Map();
  const side = (a, b, c, d, x, z) => Math.sign((c - a) * (z - b) - (d - b) * (x - a));
  return stripes.filter((s) => {
    const [a, b, c, d] = s;
    if (Math.hypot(c - a, d - b) > 7) return true;
    const [i, j] = [Math.floor((a + c) / 16), Math.floor((b + d) / 16)];
    for (let u = -1; u <= 1; u += 1) for (let v = -1; v <= 1; v += 1) for (const [e, f, g, h] of grid.get(`${i + u},${j + v}`) ?? []) {
      const turn = Math.abs(Math.sin(Math.atan2(c - a, d - b) - Math.atan2(g - e, h - f)));
      if (turn > 0.2 && side(a, b, c, d, e, f) * side(a, b, c, d, g, h) < 0 && side(e, f, g, h, a, b) * side(e, f, g, h, c, d) < 0) return false;
    }
    const key = `${i},${j}`;
    (grid.get(key) ?? grid.set(key, []).get(key)).push(s);
    return true;
  });
}

/** Un carril y coches en batería a los dos lados, aunque el mapa abierto les dé dos: las dos calzadas de Atahualpa. */
export const UN_CARRIL = [154294771, 666930414];
/** Avenidas de las afueras sin acera: arcén y campo. */
export const SIN_ACERA = [23112477, 23112481, 54179926, 68339371, 450432312, 450432313, 307633762, 421812807];
/** Medianas anchas plantadas enteras de adelfas, aunque en la foto las tapen las sombras. */
export const ADELFAS = [23112477, 23112481, 36994669, 22966390];
/** Medianas con quitamiedos: la N-521 a la salida de la ciudad. */
export const QUITAMIEDOS = [54179926, 68339371, 450432312, 450432313, 307633762, 421812807];
/** Lo que corre pegado al bordillo: `side` 1 es a la derecha de la vía y -1 a la izquierda; `off`, los metros desde el borde. */
export const BORDES = [
  { kind: 'guard', way: 23112477, side: 1, off: 0.8, from: [-1320, 230], to: [-960, 398] },
  { kind: 'striped', way: 36994669, side: 1, off: 0.2, from: [-1785, 332], to: [-1640, 271] },
  { kind: 'barrier', way: 524406167, side: -1, off: 0.35, from: [900, -376], to: [890, -432] },
  { kind: 'wall', high: 0.8, way: 524406167, side: -1, off: 1.9, from: [900, -376], to: [890, -432] },
  // Entre San Roque y Caleros, que baja a su lado; la escalera lo corta.
  { kind: 'wall', high: 0.7, way: 34066807, side: 1, off: 1.7, from: [793, -290], to: [781, -274] },
];
/** Muros vistos a pie de calle. Sin `high`, de contención: suben hasta la ladera que sujetan. */
export const MUROS = [
  // San Roque, al pie de la muralla.
  { line: [[775.4, -309], [776.6, -300], [777.2, -292]] },
  // En medio queda la subida al paseo.
  { line: [[776.3, -287], [774.5, -281], [771.6, -270], [768.8, -260], [765, -250], [763, -238], [762.5, -230]] },
  // El mirador de Concepción Arenal: murete de piedra con barandilla.
  { high: 0.5, rail: true, line: [[401.5, -1285.2], [407.8, -1281], [413.4, -1274], [416.2, -1264.2], [417, -1257], [420, -1247]] },
];
/** Bolardos de hierro en el bordillo: la acera del mirador de Concepción Arenal, a partir del paso de peatones. */
export const BOLARDOS = [
  { way: 44071109, side: 1, off: 0.35, from: [398, -1285.5], to: [410, -1277], every: 1.7, most: 10 },
];
/**
 * Suelos de goma de la explanada de Amapola, medidos en la foto aérea: centro, hacia dónde va el largo, ancho y largo en metros,
 * color (0 ciruela, 1 azul) y el juego de encima. Qué juego es cada uno no se distingue desde el aire.
 */
export const GOMAS = [
  { x: -1905.9, z: 652.9, to: [-53, 78], wide: 3.4, deep: 9.3, tint: 0, toy: 'swings', across: true },
  { x: -1897, z: 653.5, to: [-48, 60], wide: 6.2, deep: 6.4, tint: 1, toy: 'playset' },
  { x: -1879.5, z: 654.7, to: [-37, 48], wide: 3.7, deep: 5.6, tint: 1, toy: 'rocker' },
  { x: -1868.4, z: 653.3, to: [-46, 64], wide: 4, deep: 7.7, tint: 0, toy: 'seesaw' },
];
/** Paneles de curva colgados de la valla de la Ronda de Fuente Rocha, mirando a la calzada. */
export const PANELES = [
  { way: 524406167, side: -1, off: 0.05, at: [[883, -429], [881.9, -420.5], [883.5, -411]] },
];
/** Tapia de ladrillo con reja. */
export const LADRILLO = [[[331.8, -707.5], [335.2, -701], [342, -687.5]]];

/** La avenida de San Blas, reformada: solado ocre de fachada a fachada y, por el centro, una calzada de adoquín gris a ras. */
export const ALBERO = [[[704, -1021], [727, -1021], [727, -917], [705, -920]]].map((list) => list.map(([x, z]) => ({ x, z })));
