/** Terreno que se dibuja, en metros desde el paseo de Cánovas: x hacia el este y z hacia el sur. */
export const CAJA = { x0: -4192, z0: -5984, x1: 3744, z1: 4128 };
/** Por donde se anda: el rectángulo entero, sin huecos. */
export const REACH = [{ x0: -4120, z0: -5930, x1: 3690, z1: 4075 }];
/** Las partes que se hicieron barrio a barrio, con la foto delante. Lo que queda entre ellas es el campo de alrededor. */
export const HECHO = [
  { x0: -2616, z0: -2296, x1: 1228, z1: 1716 },
  // Las Capellanías, y la carretera que la une con Cabezarrubia.
  { x0: -4120, z0: -2470, x1: -2600, z1: -1060 }, { x0: -2960, z0: -1080, x1: -2600, z1: -760 },
  // Gredos, la Ronda, Mejostilla y Nueva Ciudad; Cáceres el Viejo; Vegas del Mocho, el Seminario y Las Candelas.
  { x0: 300, z0: -3224, x1: 2408, z1: -2280 }, { x0: 1180, z0: -3850, x1: 2200, z1: -3200 }, { x0: 1200, z0: -2300, x1: 2408, z1: -1260 },
  // Aldea Moret y Casa Plata.
  { x0: -1520, z0: 1700, x1: 1336, z1: 3096 },
  // El polígono Mejostilla, al norte de Gredos.
  { x0: 440, z0: -4200, x1: 1080, z1: -3180 }, { x0: 1040, z0: -3790, x1: 1340, z1: -3180 },
  // El campus, y al sur de la avenida, la Residencial Universidad y la Ronda hasta San Marquino.
  { x0: 1190, z0: -1560, x1: 3690, z1: -540 }, { x0: 1190, z0: -600, x1: 2540, z1: -60 },
  // Vistahermosa, entre la Ronda Sureste y Maltravieso.
  { x0: 1190, z0: 880, x1: 1660, z1: 2060 },
  // La Ronda Sureste hasta la glorieta de la Ribera, la carretera de la Montaña y el santuario.
  { x0: 1190, z0: -90, x1: 1480, z1: 900 }, { x0: 1300, z0: -90, x1: 1800, z1: 440 }, { x0: 1700, z0: 240, x1: 2130, z1: 800 }, { x0: 2030, z0: 560, x1: 2430, z1: 1090 },
  // El recinto ferial y la ITV, entre la carretera de Mérida y la cañada.
  { x0: -130, z0: 2780, x1: 930, z1: 4075 },
  // El polígono Ganadero, más allá de Cáceres el Viejo.
  { x0: 1010, z0: -5930, x1: 1985, z1: -3700 },
];

/** Geográficas a UTM 29N, y de ahí a metros del mapa: x hacia el este y z hacia el sur. */
function utm(lat, lon) {
  const [a, f, rad] = [6378137, 1 / 298.257222101, Math.PI / 180];
  const e2 = f * (2 - f);
  const [p, l, ep] = [lat * rad, (lon + 9) * rad, e2 / (1 - e2)];
  const n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const [t, c, A] = [Math.tan(p) ** 2, ep * Math.cos(p) ** 2, l * Math.cos(p)];
  const m = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  return {
    e: 500000 + 0.9996 * n * (A + ((1 - t + c) * A ** 3) / 6 + ((5 - 18 * t + t * t + 72 * c - 58 * ep) * A ** 5) / 120),
    n: 0.9996 * (m + n * Math.tan(p) * ((A * A) / 2 + ((5 - t + 9 * c + 4 * c * c) * A ** 4) / 24 + ((61 - 58 * t + t * t + 600 * c - 330 * ep) * A ** 6) / 720)),
  };
}
export const ZERO = utm(39.47035, -6.378);
/** De latitud y longitud a metros del mapa. */
export const ground = ({ lat, lon }) => { const p = utm(lat, lon); return { x: p.e - ZERO.e, z: ZERO.n - p.n }; };
