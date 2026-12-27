/**
 * La Montaña: la explanada del santuario, sus casas y sus canchos. Lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0)
 * y no viene en el mapa abierto; las huellas del santuario, la casa de ejercicios y el bar son las de OpenStreetMap (ODbL)
 * y las alturas, las del modelo de edificios del IGN (láser desde avión).
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** Explanada de aparcar, delante del santuario, y la terraza alta de la casa de ejercicios. */
export const ASPHALT = [
  [[2302.7, 776.8], [2287.8, 770.2], [2279.2, 769], [2270.4, 769], [2259.9, 785.4], [2258, 789.2], [2260.6, 793.6], [2267, 795.2], [2266.9, 803], [2269.1, 809.4], [2280.6, 803.8], [2286.6, 797], [2292, 803], [2296, 799], [2290.5, 790], [2300, 784]],
  [[2336, 894.3], [2344.7, 886.9], [2352, 893], [2363.4, 908.9], [2366.9, 915.7], [2368, 921.2], [2365, 924.6], [2355.2, 912.9], [2352.7, 914.7]],
].map(at);

/** El Catastro da el santuario por una casa de un piso y parte en trozos la de ejercicios. */
export const NOT_BUILT = at([[2290, 825], [2309, 857], [2318.5, 864], [2322, 871.5]]);

/** Cuerpos del santuario, la casa de ejercicios y el bar de La Montaña. */
export const SEEN = [
  // El de la puerta, el más alto; el que baja con la calle, la iglesia y la cabecera.
  { clay: 2, floors: 4, poly: at([[2269.1, 809.4], [2280.6, 803.8], [2281.7, 808.6], [2283.6, 815.6], [2272.2, 818.8], [2270.7, 815], [2270, 814.3]]) },
  { clay: 2, floors: 2, poly: at([[2281.7, 808.6], [2286.2, 812.3], [2287.6, 810.8], [2292.8, 815.4], [2291.5, 817.1], [2299.1, 821.6], [2294.6, 826.4], [2283.6, 815.6]]) },
  { clay: 2, floors: 3, poly: at([[2272.2, 818.8], [2283.6, 815.6], [2294.6, 826.4], [2284.6, 835.1], [2281.5, 832.4], [2280.7, 833.3], [2269, 822.6]]) },
  { clay: 2, floors: 2, poly: at([[2299.1, 821.6], [2304.3, 825.4], [2304.9, 828], [2304.7, 831.4], [2302.6, 834.3], [2302.6, 836.2], [2301.2, 837.8], [2299.3, 838.5], [2296.2, 836.1], [2291.7, 841.2], [2284.6, 835.1], [2294.6, 826.4]]) },
  { floors: 1, poly: at([[2296.4, 861.9], [2311.2, 849.9], [2314.2, 853.3], [2305.8, 863.4], [2301.4, 868]]) },
  { floors: 3, poly: at([[2314.2, 853.3], [2315.5, 854.8], [2313.4, 856.6], [2322.6, 867.2], [2324.4, 865.8], [2329, 871.1], [2326.9, 873], [2336.8, 885.2], [2331.4, 889.8], [2319.5, 880.2], [2314.9, 883.9], [2308.5, 876.5], [2313.1, 872.2], [2305.8, 863.4]]) },
  { floors: 1, poly: at([[2336.8, 885.2], [2338.6, 883.9], [2341.1, 887], [2331.6, 894.9], [2328.6, 891.4], [2331.4, 889.8]]) },
  { floors: 1, poly: at([[2302.7, 812.3], [2306.3, 808.5], [2302.6, 805], [2307.9, 799.2], [2312.1, 802.1], [2314.8, 798.8], [2325.4, 810.1], [2320.7, 816], [2324.1, 818.8], [2316.8, 826.4], [2313.6, 823.5], [2315.3, 821.5], [2311.5, 818.4], [2309.8, 820.2], [2306.2, 817.2], [2306.7, 816.1]]) },
];

/**
 * Plazas de la explanada, medidas en la foto aérea: cada raya, de la tapia hacia dentro. Junto a la del norte, junto a la
 * de poniente y, en medio, dos filas espalda con espalda.
 */
const spot = ([u, v]) => ({ x: Math.round((2274.6 + (u - 518) * 0.0849) * 100) / 100, z: Math.round((771.6 + (v - 300) * 0.0849) * 100) / 100 });
const rows = [
  [[557, 297, 553, 355], [588, 300, 582, 358], [618, 305, 611, 362], [650, 312, 640, 369], [680, 320, 663, 375], [708, 331, 687, 385], [735, 343, 711, 396], [762, 355, 737, 408], [790, 368, 764, 420], [818, 380, 792, 434]],
  [[449, 318, 497, 357], [431, 344, 479, 384], [414, 369, 462, 409], [397, 394, 445, 434], [380, 419, 428, 459], [363, 443, 411, 483], [346, 468, 394, 508]],
  [[571, 419, 627, 440], [554, 446, 607, 468], [536, 473, 587, 495], [518, 501, 568, 522], [503, 527, 555, 550]],
  [[571, 419, 515, 398], [554, 446, 500, 425], [536, 473, 485, 450], [518, 501, 467, 480], [503, 527, 452, 505]],
].map((row) => row.map(([a, b, c, d]) => [spot([a, b]), spot([c, d])]));
export const STRIPES = [
  ...rows.flatMap((row, i) => row.map(([p, q]) => (i === 3 ? [q.x, q.z, p.x, p.z] : [p.x, p.z, q.x, q.z]))),
  // La raya que separa las dos filas de en medio.
  [rows[2][0][0].x, rows[2][0][0].z, rows[2][4][0].x, rows[2][4][0].z],
];
export const BAYS = rows.flatMap((row) => row.slice(1).map(([p, q], i) => {
  const [o, r] = row[i];
  return { x: (p.x + q.x + o.x + r.x) / 4, z: (p.z + q.z + o.z + r.z) / 4, heading: Math.round(Math.atan2(p.x + o.x - q.x - r.x, p.z + o.z - q.z - r.z) * 1e4) / 1e4 };
}));

/**
 * La cumbre conserva las cotas del modelo del IGN: el alisado de la ciudad se comía los muros de contención y dejaba la
 * explanada en cuesta. Recuadro y metros en los que se empalma con lo de alrededor.
 */
export const SUMMIT = { x0: 2222, z0: 752, x1: 2362, z1: 905, blend: 28 };

/** Lo que se pone a mano en la explanada: ni árboles, ni farolas, ni bancos encima. */
export const PLACED = [[2274.6, 771.6, 4], [2273, 801.2, 4.5], [2300.7, 800.3, 4]];

/** Canchos de cuarcita, `[x, z, tamaño]`: bajo la esquina del santuario, al pie del Sagrado Corazón y en la ladera. */
export const ROCKS = [
  [2282.6, 804.6, 2.4], [2284.2, 806.8, 2.5], [2286.4, 809, 2.2], [2288.9, 811.2, 1.8], [2283.4, 802.9, 1.6], [2291.6, 813.2, 1.3],
  [2297.6, 797.6, 2.4], [2299.4, 796.3, 2.2], [2302, 796.6, 2.5], [2303.8, 799, 2.3], [2301.6, 803.8, 2.4], [2299.5, 803.4, 2], [2296.4, 794.4, 2], [2295.2, 791.4, 2.3], [2297.4, 789.2, 2.4], [2293.6, 788.6, 1.8], [2299.6, 791.8, 2.1], [2302.6, 793.6, 2],
  [2268.6, 764.6, 2.5], [2265.8, 763.2, 2.3], [2271.6, 763.8, 2], [2255.8, 777, 2.2], [2254.4, 780.6, 1.8], [2256, 772.8, 2.4],
  [2246, 747, 2.4], [2249.6, 750.4, 2.5], [2243.6, 742.2, 2], [2252.4, 756.2, 2.3], [2239, 734.6, 2.1], [2255, 743.4, 2.4], [2261, 748.6, 2.5], [2247.6, 737, 1.8],
];
/** La sierra alrededor del santuario: roca, olivos y sombra son grises en la foto, pero no hay más suelo hecho que el que rodea a las casas. */
export const WILD = { x0: 1950, x1: 2744, z0: 440, z1: 1104 };

/** Carretera de la Montaña, del lado del monte: acera desde la última horquilla hasta arriba. */
export const PAVED = [30319182];
