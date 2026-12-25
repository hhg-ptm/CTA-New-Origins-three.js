/**
 * La parte sur de la ciudad: lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0) y no viene en el mapa
 * abierto, o hay que levantar aparte. Todo en coordenadas del juego.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/**
 * Coches en batería: centro de la fila, de un extremo a otro. `side` dice a qué lado queda la calle
 * (1, a la derecha según se recorre la fila), que es por donde se entra.
 */
export const BATTERY = [
  // Calles sin salida de la avenida de Isabel de Moctezuma.
  { from: [-62, 594.4], to: [-16, 597.7], side: 1 }, { from: [-51, 607], to: [-17, 610], side: -1 },
  { from: [-65, 642.4], to: [-18, 645.6], side: 1 }, { from: [-67, 654.8], to: [-20, 658], side: -1 },
  { from: [-69, 690], to: [-20, 694.2], side: 1 }, { from: [-70, 703], to: [-21, 706.4], side: -1 },
  { from: [-72, 737.6], to: [-23, 742], side: 1 }, { from: [-76, 749.6], to: [-30, 753.4], side: -1 },
  // Sánchez Manzano.
  { from: [-29, 440], to: [-15, 428], side: 1 }, { from: [18, 403.6], to: [28, 398.6], side: 1 },
  { from: [-27, 456], to: [-7, 442], side: -1 }, { from: [6, 432.4], to: [30, 417.6], side: -1 },
  // Cuauhtémoc y el patio de Huayna Cápac.
  { from: [14, 555.4], to: [26, 554.6], side: 1 }, { from: [28.5, 551.4], to: [46, 541.8], side: 1 },
  { from: [45, 602], to: [72, 580.6], side: 1 }, { from: [46, 615], to: [75, 597.6], side: -1 },
  // El Redoble y la avenida de la Bondad.
  { from: [292, 918], to: [359, 912.4], side: 1 }, { from: [291, 932], to: [308, 930], side: -1 }, { from: [347, 925.8], to: [388, 925], side: -1 },
  { from: [310, 1006], to: [368, 999.6], side: 1 },
  { from: [254.4, 855], to: [259.8, 899], side: -1 }, { from: [269.4, 877], to: [270.8, 899], side: 1 },
  { from: [331.6, 799], to: [334.8, 821], side: 1 },
  // Atahualpa.
  { from: [18, 789], to: [62, 785.4], side: 1 }, { from: [70, 783.6], to: [100, 780], side: 1 },
  { from: [56, 796.4], to: [98, 791.6], side: -1 }, { from: [13, 803], to: [30, 801.4], side: -1 },
];

/** Edificios que están en el mapa abierto y no en el Catastro: vía y plantas. */
export const MISSING = [
  [770695063, 2], [1329758751, 1], [1329758794, 1], [1330254509, 1], [1330254510, 1], [1330254511, 1], [1330475443, 1], [1330511095, 1], [1330709376, 1],
  [1330709395, 1], [1346238600, 1], [1346238601, 1], [1346970192, 1], [1354448090, 1], [1464862826, 1], [1539159881, 1], [1548088834, 1],
];
/** Los que no trae ninguno de los dos y se ven en la foto. */
export const SEEN = [
  // La nave de las placas solares, junto a la avenida de la Ruta de la Plata.
  { floors: 2, poly: at([[-575, 287.6], [-560, 294.4], [-564.6, 301], [-541.4, 310.4], [-550, 330], [-572, 372.4], [-590, 367], [-577, 335], [-592, 329.4]]) },
  // La tienda de la gasolinera.
  { floors: 1, poly: at([[-438, 889], [-430.6, 888.5], [-428.6, 902], [-435.4, 903.4]]) },
  { floors: 1, poly: at([[-453.3, 935.5], [-447.5, 938.3], [-453.5, 951], [-460.2, 947.6]]) },
];

/** Marquesinas: el recinto que cubren y lo que levantan. */
export const CANOPIES = [
  { kind: 'andén', high: 5.2, poly: at([[-663, 1002.5], [-654.3, 1002.5], [-646.5, 1079.5], [-654.5, 1079.5]]) },
  { kind: 'andén', high: 5.2, poly: at([[-647.4, 1000.5], [-641.4, 1000.5], [-633, 1079.5], [-639, 1079.5]]) },
  { kind: 'andén', high: 5.6, poly: at([[663.8, 612.5], [672.5, 608], [712, 691.5], [703.8, 695]]) },
  { kind: 'gasolinera', high: 4.8, poly: at([[-447.4, 909.6], [-439.8, 912], [-451, 939], [-458.4, 936]]) },
];

/** Tren parado en la vía de apartadero: centro de las dos puntas. */
export const TRAIN = { from: [-683.4, 953], to: [-679.4, 995.5] };
/** Hasta dónde llega el campo seco al otro lado de las vías. */
export const YARD = at([[-736, 640], [-722, 690], [-712, 760], [-704, 850], [-698, 940], [-690, 1104], [-736, 1104]]);

/** La pista de atletismo de la Ciudad Deportiva. */
export const TRACK = { kind: 'atletismo', x: 749.2, z: 649.2, w: 172, d: 90, angle: -1.1278 };

/** Parques con tierra y arbolado: el del Rodeo. */
export const WOODS = [-17907507, 440566210];

/**
 * Puentes. Los de coche son un tablero llano de esquinas dadas; la pasarela, una cinta de 2,2 m que sigue
 * una línea con alturas. Las alturas salen del modelo de superficies del IGN, medido con láser. `level` es la calzada de abajo, que en el modelo del terreno sale a medio subir.
 */
export const BRIDGES = [
  {
    // Avenida de Cervantes sobre la de la Hispanidad.
    name: 'cervantes', kind: 'road', y: [-13.2, -13.2], axis: at([[486, 972], [506, 998.6]]),
    // Dos metros y medio más largo por punta que el vuelo: el tablero apoya en tierra firme.
    poly: at([[471.8, 976.5], [499.8, 970.1], [523.7, 1001.9], [495.6, 1008.2]]),
    lanes: [[-3.5, 7.4], [5.1, 7.4]], over: [29438083, 29438086, 29438084, 23022701, 29438087, 38086133],
    level: -18.2, below: { line: at([[455, 996.4], [494, 990.2], [545, 976]]), half: 8.6 },
    ramps: [{ line: at([[466, 953], [487.5, 975]]), y: [-13, -13.2], half: 13 }, { line: at([[507, 1001], [522, 1021]]), y: [-13.2, -13.2], half: 13 }],
  },
  {
    // Avenida del Brocense sobre el lago del Rodeo.
    name: 'brocense', kind: 'road', y: [-13, -12.9], axis: at([[548.9, 439.1], [567.8, 476.7]]), wide: 6.4,
    lanes: [[0, 7.6]], over: [112390194, 775923331, 112390206],
    level: -19.45, below: { line: at([[541, 458], [576, 458]]), half: 7.5 },
    ramps: [{ line: at([[546, 418], [546.4, 434], [550.4, 442]]), y: [-13.6, -13], half: 6 }, { line: at([[566.2, 473.5], [573, 488]]), y: [-12.9, -13.3], half: 6 }],
  },
  {
    // Pasarela de la avenida del Ferrocarril, junto a la estación.
    name: 'ferrocarril', kind: 'foot', wide: 1.1,
    line: [[-571, 1025.8, 0.5], [-548.7, 1001.7, 3.9], [-548.2, 974.5, 6.4], [-511.6, 974.5, 6.4], [-511.2, 945, 4.2], [-508.8, 945, 4.2], [-508.9, 977, 1.05]],
  },
];

/** Pasos de cebra que el mapa abierto pone fuera de sitio, donde se ven pintados. `left` y `right`, del centro a cada bordillo. Con dos medidas, el paso ya está cuadrado y no se toca. */
export const ZEBRAS = [
  [438.6, 938.5, -0.274, [2, 2]], [446.9, 948, -1.67, [2.3, 2.3]], [586.4, 952.3, -1.68, 2.2], [392.7, 1002.9, 1.62, 6.2, true],
  [477.2, 942.2, -1.69, 2.2], [-343.4, 1064.6, 0.2, 2.3], [531.6, 1057, 1.22, 2.4], [-283.7, 569.9, 2.55, 8.2], [192.9, 564.1, -1, [8.6, 8]],
  [-488.6, 456.9, 2.65, 4.3], [-536, 611.5, 2.65, 2.3], [-580.7, 603, -1.57, 2.4], [163, 1032.5, 1.66, [5.5, 8.1]], [743, 1051.8, 1.15, 4.3],
  [891.5, 438.3, -2.82, 3.2, true],
  [-91.5, 337.2, 0, 5.5], [-77.5, 357.5, 1.4, 5], [-48.5, 455, 1.5, 7.5], [-198, 379.6, 1.145, 4.5], [-180.7, 364.2, -0.49, 5], [-172, 369.8, -0.49, 3.6, true], [-133, 412.1, 1.18, 8.3],
  [-265.5, 525.8, -0.43, 4.5], [-259.8, 529.6, -0.43, 3.4], [-296.3, 542.4, 1.107, 4], [481.3, 303.4, 0.69, 3.5], [551.6, 303.3, 1.5, 4.3], [152.7, 550.8, 2.28, 4], [115.8, 579.8, 2.28, 4],
  [363.5, 537, 0.62, 4.5], [-471.8, 737.8, -0.49, 4], [524, 748.5, 0.62, 5], [649.5, 808.8, 1.82, 4], [708.8, 787, 1.87, 3.7], [716.5, 820.7, 0.84, 4.5], [758.2, 848.7, 2.25, 3.5],
  [-577.8, 974.5, 1.99, 4.7], [-470.6, 949.3, 1.65, 3.7], [-305.7, 932.2, 1.13, 3.8], [-268.9, 1060.5, 0, 3.3], [67.2, 960.5, 1.57, 3], [387.5, 1019.8, 0, 3.5], [420.5, 957.4, 0.67, 4],
  [593.4, 989.5, 1.2, 4], [732.2, 1040.6, 0.64, 4.5], [872.6, 377.5, 0.34, 4.7], [876.7, 367.5, 1.3, 2.6], [876.2, 1047.1, 0.15, 3.5], [-588.5, 519.5, 1.1, 5],
].map(([x, z, angle, half, lit]) => ({ x, z, angle, left: half[0] ?? half, right: half[1] ?? half, ...(half[0] ? { exact: true } : {}), ...(lit ? { lit } : {}) }));

/** Farolas que estorban a los coches al girar. */
export const NO_LAMP = [[-9.05, 795.24]];

/** Pasos del mapa abierto que en la foto no están. */
export const NO_ZEBRA = [[403.8, 1009], [402.4, 991.7], [549.4, 293.8], [-579.3, 523.1]];

/** Calzada que falta en el mapa: bandas de aparcamiento, una travesía con coches y un aparcamiento de barrio. */
export const ASPHALT = [
  [[-87.5, 288], [-81.6, 288], [-81.6, 348], [-87, 348]],
  [[-88, 352], [-80, 355], [-68, 363], [-72, 370], [-88, 370]],
  [[108, 577], [147.5, 545], [156.5, 555], [117, 586]],
  [[561.5, 474.5], [571.5, 469.5], [574.5, 476], [565, 481]],
  [[219, 968], [262, 966], [262, 985], [239, 990], [239, 1010], [222, 1008]],
].map(at);

/** Cebreados de los cruces y las glorietas. */
export const HATCHES = [
  [[-491, 990], [-489, 1008], [-499, 1003]], [[-266, 1037], [-258, 1028.5], [-251.5, 1037]], [[-716, 337], [-710, 336], [-707, 349], [-711, 351]],
  [[-656, 323], [-651, 323], [-654, 343], [-657, 339]], [[-582, 1026.5], [-576.5, 1033], [-583, 1039]], [[418.5, 606], [424, 603.5], [424, 616]], [[438.5, 636], [447.5, 634.5], [443, 640]],
].map(at);

/** Descampados de hierba seca. */
export const DRY = [
  [[808, 722], [820, 690], [815, 655], [845, 665], [865, 690], [885, 705], [893, 745], [850, 762], [830, 765], [808, 745]],
  [[342, 765], [355, 757], [405, 746], [420, 765], [397, 783], [386, 779], [383, 786], [396, 797], [402, 812], [410, 825], [392, 818], [372, 793], [355, 782]],
  [[803, 918], [803, 900], [815, 886], [834, 888], [837, 907]],
  [[-665, 727], [-650, 724], [-618, 772], [-600, 806], [-620, 803], [-640, 792], [-658, 770]],
].map(at);
/** Aparcamientos de tierra. */
export const DIRT = [[[-674, 512], [-652, 512], [-650, 577], [-674, 577]],
  // Orillas del lago del Rodeo junto al puente.
  [[530, 455], [543, 446], [559.5, 478.5], [548, 486], [536, 470]], [[557, 439], [575, 436], [585, 455], [573, 470]],
].map(at);
