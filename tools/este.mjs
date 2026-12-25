/**
 * La parte este de la ciudad: la Ribera del Marco, San Marquino, Tenerías, San Francisco, la Huerta del Conde y el
 * Espíritu Santo. Lo que se ve en la ortofoto del PNOA (IGN, CC BY 4.0) y no viene en el mapa abierto. Coordenadas del juego.
 */
const at = (list) => list.map(([x, z]) => ({ x, z }));

/** Ladera de levante, huertas de la Ribera y campo hasta la Ronda Sureste. Las calles llevan su acera encima. */
export const CAMPO = at([
  [760, -376], [768, -420], [780, -455], [787, -476], [800, -470], [812, -462], [830, -480], [846, -540], [850, -600], [872, -620], [900, -655], [912, -700], [925, -790], [925, -880],
  [938, -925], [945, -1040], [935, -1090], [985, -1190], [1005, -1216], [1264, -1216], [1264, 1104], [1000, 1104], [988, 960], [975, 890], [985, 800], [1098, 742], [1104, 440], [1040, 420], [1000, 350],
  [1000, 300], [985, 250], [962, 225], [950, 180], [945, 110], [928, 72], [868, 58], [836, 8], [812, -8], [800, 10], [786, 22], [758, 16], [740, 40], [730, 0], [752, -5], [754, -58], [712, -60],
  [706, -120], [730, -205], [752, -240], [757, -300], [753, -330],
]);
/** Barrios dentro del campo: el suelo entre las casas es de acera o de cemento. */
export const BARRIOS = [
  // San Marquino y las naves de Aldea Moret viejo, hasta la calle de la Concordia.
  [[925, -478], [1000, -560], [1030, -610], [1052, -630], [1062, -655], [1130, -640], [1140, -590], [1144, -480], [1150, -455], [1250, -425], [1256, -330], [1140, -322], [1080, -300], [1064, -255], [1040, -290], [960, -300], [950, -345], [940, -400], [985, -432], [985, -455]],
  // Fuente Concejo, Marte y Venus.
  [[846, -205], [880, -215], [975, -330], [1010, -315], [960, -240], [935, -200], [900, -160], [870, -185]],
  // Matadero y Vadillo.
  [[925, -960], [980, -930], [960, -905], [930, -905]],
].map(at);

/** Carreteras de campo: sin acera. */
export const RURAL = /Montaña|Ronda Sur|Camino|Rotonda/;
/** Parques con tierra y arbolado. */
export const WOODS = [122834754, 682609506, 679251616, 1263404491, 1330475532, 427586929, 547058592];
/** Plazas de arena apisonada: la del Espíritu Santo. */
export const SAND = [[[877, 938], [903, 925], [931, 912], [929, 970], [888, 972]]].map(at);

/**
 * Desmontes: la Ronda Sureste corta el cerro del Amparo y el modelo del terreno del IGN es anterior a la obra. Línea con
 * alturas, medio ancho llano y pendiente del talud. En las puntas, las cotas del IGN; la zanja del medio es estimada: la
 * que deja paso bajo la pasarela, que va de ladera a ladera a ras del terreno.
 */
export const CUTS = [
  { line: [[1163, -128, 7.4], [1144, -103, 8.2], [1131, -60, 9], [1126, -22, 9.2], [1126, 20, 8], [1136, 55, 6.4], [1155, 92, 5], [1183, 114, 5]], half: 15, slope: 0.8 },
];
/** Pasarela sobre la Ronda Sureste: va de ladera a ladera. */
export const BRIDGES = [{ name: 'sureste', kind: 'foot', wide: 1.3, line: [[1165, -21, 17.1], [1097, -25, 13.2]] }];

/** Arroyos: vías del mapa abierto y ancho del agua. La Ribera del Marco va del Marco, al sur, a Vadillo, al norte. */
export const STREAM = { name: /R[ií]vera del Marco|Ribera del Marco/, wide: 1.5 };
/**
 * Asfalto sin tráfico: la calzada de servicio de la calle Concordia, pegada a la principal y sin salida propia, y el
 * paso por el medio de la glorieta de Vadillo, que se rodea.
 */
export const NO_TRAFFIC = [107219567, 446073157];
