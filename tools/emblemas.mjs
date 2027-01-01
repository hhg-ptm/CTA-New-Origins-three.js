/**
 * Edificios que el mapa abierto y el Catastro dan por un solo bulto o partidos en trozos que no se ven: el Palacio de
 * Congresos y el pabellón El Perú. Las esquinas de fuera son las de OpenStreetMap (ODbL); los cuerpos, los de la foto
 * aérea; los altos, a pie de calle. `level` es la cota de la que se mide `high`; `flat`, que la cubierta es plana aunque tenga color de teja.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** Un punto dentro de cada bulto que sustituyen. */
export const NOT_BUILT = at([[-125, 1000], [-560, 272], [-519.4, 246], [-511, 230], [-579, 280], [-205, 970]]);

export const SEEN = [
  // Palacio de Congresos: el brazo en L de travertino, con la esquina de la glorieta rehundida hasta los 3,4 m.
  { flat: true, floors: 4, level: -12.2, high: 13.3, poly: at([[-118.94, 961.8], [-121.05, 1024.15], [-137.04, 1023.6], [-137.21, 1028.6], [-177.35, 1027.24], [-176.94, 1018], [-133.9, 1019.4], [-133.06, 961.25]]) },
  // El vestíbulo y las salas, más bajos, en medio.
  { flat: true, floors: 2, level: -12.2, high: 10.3, poly: at([[-133.06, 961.25], [-133.9, 1019.4], [-176.94, 1018], [-176.94, 1017.51], [-175.56, 1005.86], [-173.6, 989.7], [-160.5, 1007.64], [-158.7, 1006.53], [-160.19, 1004.1], [-152.48, 998.52], [-147.08, 991.94], [-161.81, 978.18], [-159.6, 976.2], [-160.44, 970.53], [-169.1, 960.71], [-167.62, 959.48], [-151.19, 963.75], [-135.92, 963.59], [-136.21, 971.44], [-133.44, 971.55]]) },
  // La sala grande, girada, y la torre del escenario.
  { flat: true, floors: 4, level: -13.2, high: 15.4, poly: at([[-175, 953], [-169.1, 960.71], [-160.44, 970.53], [-159.6, 976.2], [-161.81, 978.18], [-173.6, 989.7], [-178.5, 994], [-196.2, 972.6]]) },
  { flat: true, floors: 4, level: -13.2, high: 13.4, poly: at([[-161.81, 978.18], [-147.08, 991.94], [-152.48, 998.52], [-160.19, 1004.1], [-158.7, 1006.53], [-160.5, 1007.64], [-173.6, 989.7]]) },
  { flat: true, floors: 3, level: -13.2, high: 9.4, poly: at([[-184.6, 1017.18], [-184.04, 1004.05], [-175.56, 1005.86], [-176.94, 1017.51]]) },
  // El Perú: la nave de la esquina, el cuerpo bajo de la avenida, su torreón y el cuerpo pardo de detrás.
  { flat: true, floors: 4, level: 13.2, high: 12.4, poly: at([[-528.79, 211.5], [-519.43, 216.4], [-505.74, 223.56], [-524.6, 268.8], [-567.5, 250.7]]) },
  { flat: true, floors: 3, level: 13.2, high: 9.4, poly: at([[-567.5, 250.7], [-524.6, 268.8], [-536, 296.18], [-543.11, 293.21], [-545.52, 299], [-574.67, 286.85], [-569.84, 275.26], [-576.96, 272.29], [-576.22, 270.51], [-583.99, 267.28]]) },
  { flat: true, floors: 4, level: 13.2, high: 12.6, poly: at([[-588.78, 272.13], [-583.99, 267.28], [-576.22, 270.51], [-576.96, 272.29], [-578.3, 276.5], [-582.33, 274.82]]) },
  { flat: true, floors: 3, level: 13.2, high: 8.8, poly: at([[-569.84, 275.26], [-574.67, 286.85], [-582.11, 283.76], [-581.34, 281.86], [-584.69, 280.47], [-582.33, 274.82], [-578.3, 276.5], [-576.96, 272.29]]) },
  // La casilla que hay junto a la sala grande.
  { flat: true, floors: 1, level: -11, high: 4, poly: at([[-198.5, 973.8], [-210.87, 973.46], [-209.34, 970.74], [-217.07, 970.56], [-214.23, 965.27], [-198.5, 965.4]]) },
];

/** El anfiteatro a poniente de la sala grande: arriates de hierba seca en abanico, con las gradas entre ellos. */
const px = (list) => list.map(([u, v]) => ({ x: Math.round((-129.9 + (u - 509) * 0.17) * 100) / 100, z: Math.round((1009.2 + (v - 288.5) * 0.17) * 100) / 100 }));
export const BEDS = [
  [[80, 125], [122, 103], [150, 150], [108, 172]], [[112, 178], [152, 153], [182, 186], [142, 222]], [[168, 222], [188, 192], [236, 196], [234, 235], [178, 236]],
  [[-15, 168], [23, 121], [66, 123], [101, 168], [55, 216], [1, 208]], [[62, 220], [106, 180], [160, 240], [128, 285], [70, 266]],
].map(px);
