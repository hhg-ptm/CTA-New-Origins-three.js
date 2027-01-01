/**
 * El campus, la Universidad Laboral, la Residencial Universidad y la Ronda por el viaducto de Valdeflores; y el
 * polígono Mejostilla. Lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0) y no viene en el mapa abierto.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** El viaducto de Valdeflores, en curva y cuesta abajo: por el medio de las dos calzadas, con su carril bici a cada lado. */
const VIADUCT = [[1471, -341.3, -30.1], [1551.5, -371.6, -34.6], [1613.5, -399.9, -38.2], [1683, -437.5, -42.3], [1721, -464.3, -44.8], [1754.9, -490, -47]];
const viaduct = (() => {
  const HALF = 14;
  const dir = ([x, z], [u, v]) => { const len = Math.hypot(u - x, v - z); return [(u - x) / len, (v - z) / len]; };
  // En los quiebros los tramos se cortan por la bisectriz, para que casen sin rendija.
  const edge = VIADUCT.map((p, i) => {
    const [a, b] = [dir(VIADUCT[Math.max(0, i - 1)], VIADUCT[Math.max(1, i)]), dir(VIADUCT[Math.min(i, VIADUCT.length - 2)], VIADUCT[Math.min(i + 1, VIADUCT.length - 1)])];
    const [tx, tz] = [a[0] + b[0], a[1] + b[1]];
    const k = (2 * HALF) / (tx * tx + tz * tz);
    return [1, -1].map((s) => ({ x: p[0] + tz * k * s, z: p[1] - tx * k * s }));
  });
  const run = VIADUCT.slice(1).map((q, i) => ({ axis: at([VIADUCT[i], q]), y: [VIADUCT[i][2], q[2]], poly: [edge[i][0], edge[i][1], edge[i + 1][1], edge[i + 1][0]] }));
  return {
    name: 'valdeflores', kind: 'road', axis: at([VIADUCT[0], VIADUCT.at(-1)]), run, lanes: [[-5.4, 7.2], [5.4, 7.2]], over: [476146576, 476146577, 1097727186, 1097727188],
    piers: VIADUCT.slice(1, -1).flatMap(([x, z], i) => [0.32, 0.68].map((t) => { const [a, b] = edge[i + 1]; return { x: Math.round((a.x + (b.x - a.x) * t + 0.7) * 10) / 10, z: Math.round((a.z + (b.z - a.z) * t - 0.4) * 10) / 10 }; })),
    // Debajo, la vereda del arroyo de Valdeflores y la calle que baja a la Residencial Universidad.
    level: -51.5, below: { line: at([[1720.5, -501.3], [1718.4, -485], [1738.2, -454.4], [1745.9, -445.6]]), half: 3.5, y: [-51, -51.6], slope: 0.8 }, path: { line: at([[1544, -340], [1500, -382]]), half: 2, y: [-38.4, -35.6] },
    ramps: [{ line: at([[1410, -316], [1471, -341.3]]), y: [-23.8, -30.1], half: 15 }, { line: at([[1754.9, -490], [1800, -529.5], [1850, -582]]), y: [-47, -50.6], half: 15 }],
  };
})();

/** Cotas de los tableros: modelo de superficie del IGN (MDS, 5 m). */
export const BRIDGES = [
  viaduct,
  {
    // La avenida de la Universidad pasa por encima de la calle que une las dos rotondas del campus.
    name: 'campus-norte', kind: 'road', y: [-75.3, -77.2], axis: at([[2657.6, -889.4], [2693.5, -890.1]]), wide: 5.6, lanes: [[0, 7.2]], over: [30808450],
    level: -82, below: { line: at([[2688, -925], [2680.4, -897], [2665.4, -865.6], [2658, -848]]), half: 7.5, y: [-82.3, -81.2], slope: 1.6 },
    ramps: [{ line: at([[2582.9, -899.1], [2630.2, -891.6], [2657.6, -889.4]]), y: [-74.9, -75.3], half: 7 }, { line: at([[2693.5, -890.1], [2749.2, -896.4]]), y: [-77.2, -78.5], half: 7 }],
  },
  {
    name: 'campus-sur', kind: 'road', y: [-74.7, -75.9], axis: at([[2651.9, -877.5], [2687.6, -877.8]]), wide: 5.6, lanes: [[0, 7.2]], over: [30808452],
    level: -82, below: { line: at([[2688, -925], [2680.4, -897], [2665.4, -865.6], [2658, -848]]), half: 7.5, y: [-82.3, -81.2], slope: 1.6 },
    ramps: [{ line: at([[2580, -888], [2624.6, -879.8], [2651.9, -877.5]]), y: [-74.6, -74.7], half: 7 }, { line: at([[2687.6, -877.8], [2723.4, -880.8], [2750, -884.5]]), y: [-75.9, -78], half: 7 }],
  },
];

/** Pista de atletismo de la Facultad de Ciencias del Deporte: de asfalto, con el campo de tierra dentro. */
export const TRACK = { kind: 'atletismo', x: 2512.4, z: -1100.6, w: 170, d: 83.6, angle: 1.17, dark: true };

/** Pasa a metros del juego lo medido en un recorte de la ortofoto: esquina y metros por píxel. */
const crop = (x, z, m) => (list) => list.map(([u, v]) => ({ x: Math.round((x + u * m) * 10) / 10, z: Math.round((z + v * m) * 10) / 10 }));
/** Calle interior: una tira de ancho fijo a lo largo de una línea. */
const lane = (line, half) => {
  const side = (s) => line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: p.x + ((b.z - a.z) / len) * half * s, z: p.z - ((b.x - a.x) / len) * half * s };
  });
  return [...side(1), ...side(-1).reverse()];
};
/** Marquesina alargada, por la línea de su eje. */
const shade = (line, half) => ({ kind: 'aparcamiento', high: 3, poly: lane(line, half) });

/** La comandancia: el Catastro da por edificio hasta las calles de dentro. */
const post = crop(2070, -960, 0.22);
/** Las obras del centro de investigación en almacenamiento de energía, al borde del campus. */
const works = crop(3540, -1100, 0.25);
/** El pabellón polideportivo, del que el Catastro solo da el anillo de fuera. */
const hall = crop(2860, -1540, 0.5);

/** Recintos en los que solo valen los edificios de más plantas que `floors`: lo demás lo pone `SEEN`. */
export const CLEARED = [
  { floors: 2, poly: at([[2060, -960], [2410, -960], [2410, -715], [2060, -715]]) },
  { floors: 1, poly: at([[3530, -1120], [3770, -1120], [3770, -780], [3530, -780]]) },
  { floors: 2, poly: at([[2735, -1035], [2835, -1035], [2835, -935], [2735, -935]]) },
];
export const NOT_BUILT = [post([[880, 473]])[0], hall([[222, 675]])[0]];
export const SEEN = [
  [2, [[345, 178], [655, 232], [645, 293], [410, 250], [372, 450], [300, 438]]], [2, [[450, 292], [637, 322], [605, 495], [418, 460]]], [1, [[655, 142], [710, 146], [705, 180], [652, 175]]],
  [3, [[742, 345], [812, 358], [806, 412], [980, 445], [988, 394], [1062, 405], [1038, 542], [716, 484]]], [2, [[540, 530], [595, 540], [570, 686], [515, 678]]], [2, [[710, 558], [760, 570], [737, 703], [676, 692]]],
  [1, [[778, 600], [808, 604], [806, 632], [900, 648], [904, 624], [935, 630], [920, 712], [762, 690]]], [2, [[962, 605], [1020, 615], [994, 753], [937, 742]]], [1, [[485, 824], [528, 831], [522, 865], [480, 858]]],
  [1, [[438, 498], [497, 508], [492, 530], [434, 522]]], [1, [[245, 348], [270, 350], [250, 427], [222, 422]]],
].map(([floors, poly]) => ({ floors, poly: post(poly) })).concat(
  { floors: 1, poly: works([[656, 420], [780, 492], [780, 575], [765, 610], [545, 495], [598, 372]]) }, { floors: 2, poly: works([[368, 762], [486, 822], [408, 965], [317, 915]]) },
  // Lo que el Catastro no trae: los institutos de investigación y el edificio del parque tecnológico, con el vuelo de su planta alta.
  { floors: 3, poly: at([[2859.4, -1175.2], [2905.1, -1163.9], [2894.5, -1116.4], [2862.3, -1125.7], [2859, -1119.2], [2823.7, -1137.1], [2830, -1150.8], [2872.6, -1140], [2875.9, -1154.2], [2855, -1158.6]]) },
  { floors: 2, poly: at([[2772.1, -1024.2], [2745.7, -970.6], [2799.5, -944], [2806.7, -959.3], [2825.5, -998]]) },
  { floors: 3, poly: hall([[245, 530], [358, 565], [318, 710], [208, 680]]) },
);
export const CIVIC = [...post([[880, 473], [735, 630], [980, 680], [555, 610]]).map((p) => [p.x, p.z]), ...hall([[280, 620]]).map((p) => [p.x, p.z]), [2885, -1150], [2785, -985]];
export const ASPHALT = [
  // Pista de prácticas de la autoescuela del polígono.
  at([[665, -3700], [762, -3629], [721, -3579], [697, -3625], [647, -3674]]),
  // Calles de la comandancia: la ronda de dentro, las dos que bajan, las que cruzan, el patio de armas y el aparcamiento.
  lane(post([[690, 200], [520, 180], [350, 155], [240, 270], [130, 430], [60, 580], [45, 660], [110, 720], [300, 810], [470, 890], [620, 920]]), 3),
  lane(post([[620, 920], [800, 955], [980, 980], [1200, 1030], [1310, 1045], [1340, 1000], [1400, 650], [1450, 370], [1440, 330], [1400, 305], [1250, 270], [1100, 235], [950, 208], [850, 202], [690, 200]]), 3),
  lane(post([[715, 120], [700, 200], [680, 370], [650, 560], [605, 860], [598, 920]]), 4), lane(post([[1125, 240], [1070, 570], [1000, 975]]), 3.2),
  lane(post([[130, 430], [400, 490], [600, 505], [660, 525]]), 3), lane(post([[640, 715], [780, 742], [1030, 775]]), 2.6),
  post([[742, 250], [1050, 292], [1036, 398], [988, 394], [980, 445], [806, 412], [812, 358], [728, 343]]), post([[165, 470], [270, 492], [150, 728], [60, 655]]),
];
export const DIRT = [
  // La subestación de la avenida de la Universidad.
  crop(1610, -1140, 0.5)([[0, 0], [290, 0], [440, 130], [475, 185], [335, 390], [195, 290], [130, 280], [0, 95]]),
  works([[560, 0], [800, 0], [800, 640], [600, 830], [400, 1010], [320, 1140], [170, 1030], [230, 760], [400, 460]]),
  // Tierra de alrededor de la pista de prácticas y el helipuerto de la comandancia.
  at([[608, -3730], [650, -3702], [664, -3700], [645, -3674], [625, -3680], [608, -3700]]), post([[355, 560], [410, 560], [428, 590], [415, 630], [380, 650], [345, 640], [334, 610], [338, 580]]),
];
const [north, south, law] = [crop(2640, -1160, 0.14), crop(2900, -1160, 0.2), crop(3290, -1060, 0.12)];
export const CANOPIES = [
  // Las de coches de la comandancia.
  ...[[[172, 455], [364, 493]], [[1141, 339], [1099, 562]], [[1093, 586], [1063, 755]], [[1052, 781], [1025, 940]], [[1425, 351], [1416, 410]], [[1409, 431], [1391, 544]], [[1384, 563], [1364, 677]], [[1351, 731], [1328, 868]],
    [[1320, 888], [1300, 1005]], [[1036, 623], [1016, 746]], [[1096, 317], [1082, 394]], [[755, 718], [913, 741]], [[488, 728], [578, 745]]].map((l) => shade(post(l), 2.4)),
  // La Politécnica: las filas entre árboles, la larga de la avenida y las tres del patio de abajo.
  ...[[[440, 300], [695, 418]], [[412, 350], [640, 455]], [[365, 400], [645, 528]], [[345, 455], [620, 582]], [[320, 518], [590, 640]], [[295, 565], [570, 692]], [[262, 628], [540, 753]], [[240, 675], [510, 798]], [[210, 738], [480, 862]]].map((l) => shade(north(l), 2.2)),
  ...[[[816, 368], [582, 856]]].map((l) => shade(north(l), 2.2)), ...[[[142, 948], [262, 908]], [[204, 1126], [323, 1087]]].map((l) => shade(north(l), 2)), shade(north([[142, 1049], [379, 967]]), 3.8),
  // Derecho, Empresariales y los institutos de investigación.
  shade(south([[307, 117], [746, 225]]), 4.7), shade(south([[918, 272], [1116, 322]]), 5), shade(law([[284, 396], [331, 919]]), 5), shade(law([[407, 372], [453, 893]]), 4.9),
];
