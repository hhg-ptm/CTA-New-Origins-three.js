/**
 * Genera `src/world/zones/caceres.json` con datos abiertos:
 *  - Calles, jardines, pasos de cebra y árboles: OpenStreetMap (ODbL).
 *  - Huella y plantas de cada edificio: Dirección General del Catastro (INSPIRE).
 *  - Relieve: MDT05 del IGN (CC BY 4.0). Altura de los edificios: MDSn 2,5 m del IGN (CC BY 4.0).
 *
 * Y `caceres-mapa.json`, para el mapa del juego: nombres de calles y plazas, sitios
 * señalados y la red de caminos a pie.
 *
 *   node tools/build_ciudad.mjs [--svg salida.svg]
 *
 * El campo de entre los barrios sale de `campo.mjs`, que se pasa antes, y sus puentes de `puentes.mjs`.
 * Lo que rodea a la ciudad en el mapa (`caceres-comarca.json`) lo hace `comarca.mjs`.
 *
 * La primera vez descarga los datos a `tools/cache/` (no se versiona); para
 * actualizarlos basta con borrar esa carpeta.
 */
import { CAJA, HECHO, REACH } from './rectangulo.mjs';
import { countryBridges } from './puentes.mjs';
import * as CALCO from './calco.mjs';
import * as SUR from './sur.mjs';
import * as ESTE from './este.mjs';
import * as HONDO from './hondo.mjs';
import * as ALTO from './alto.mjs';
import * as PONIENTE from './poniente.mjs';
import * as BRAZOS from './brazos.mjs';
import * as CAMPUS from './campus.mjs';
import * as COCHERAS from './cocheras.mjs';
import * as BROCENSE from './brocense.mjs';
import * as EMBLEMAS from './emblemas.mjs';
import * as REHECHOS from './rehechos.mjs';
import * as LABORAL from './laboral.mjs';
import * as MONTE from './monte.mjs';
import * as FERIAL from './ferial.mjs';
import * as REPASO from './repaso.mjs';
import { garden } from './jardines.mjs';
import { wallColor } from './color_fachada.mjs';
import * as COLORES from './colores.mjs';
import { enclose, lotKind, redraw } from './cercas.mjs';
import { boundaries, fenceOff } from './lindes.mjs';
import { finishZebras } from './pasos.mjs';
import { furnish, offToys, playgrounds, TOYS } from './mobiliario.mjs';
import { LOCALES } from './locales.mjs';
import { inflateSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { smoothRoads } from './calzada.mjs';
import { HALL_SITES } from '../src/world/zones/caceres-naves.ts';
import { TIENDAS } from '../src/world/zones/caceres-tiendas.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, 'cache');
const OUT = join(HERE, '../src/world/zones/caceres.json');
const OUT_MAP = join(HERE, '../src/world/zones/caceres-mapa.json');

/** Centro del mapa (0, 0): paseo de Cánovas. */
const ORIGIN = { lat: 39.47035, lon: -6.378 };
/** Terreno que se dibuja y zona por la que se puede andar. */
const TERRAIN = { ...CAJA, cell: 4 };
const spanOf = (rects) => ({ x0: Math.min(...rects.map((r) => r.x0)), z0: Math.min(...rects.map((r) => r.z0)), x1: Math.max(...rects.map((r) => r.x1)), z1: Math.max(...rects.map((r) => r.z1)) });
const BOUNDS = { ...spanOf(REACH), rects: REACH };
/** Se detalla hasta 40 m más allá de donde llega el jugador. */
TERRAIN.rects = REACH.map((r) => ({ x0: Math.max(TERRAIN.x0, r.x0 - 40), z0: Math.max(TERRAIN.z0, r.z0 - 40), x1: Math.min(TERRAIN.x1, r.x1 + 40), z1: Math.min(TERRAIN.z1, r.z1 + 40) }));
/** Lo que había antes de los brazos. */
const CORE = { x0: -2656, z0: -2336, x1: 1264, z1: 1756 };
const BBOX = { s: 39.4668, w: -6.3876, n: 39.4824, e: -6.3664 };
/** Los datos se piden por franjas, según ha ido creciendo el mapa. El Catastro no sirve áreas grandes de una vez: cada franja va por cuadros. */
const STRIPS = [{ name: 'norte', w: -6.3814, e: BBOX.e, x: 3, z: 4 }, { name: 'oeste', w: BBOX.w, e: -6.3814, x: 2, z: 4 }, { name: 'sur', s: 39.4598, n: BBOX.s, w: -6.3884, e: -6.3656, x: 3, z: 2 }, { name: 'este', s: 39.4598, n: BBOX.n, w: -6.3680, e: -6.3600, x: 2, z: 6 }, { name: 'hondo', s: 39.4540, n: 39.4598, w: -6.3884, e: -6.3600, x: 4, z: 2 }, { name: 'alto', s: 39.4818, n: 39.4920, w: -6.3868, e: -6.3616, x: 4, z: 3 }, { name: 'poniente', s: 39.4540, n: 39.4926, w: -6.4096, e: -6.3866, x: 4, z: 8 },
  { name: 'capellanias', s: 39.4801, n: 39.4936, w: -6.4263, e: -6.4071, x: 3, z: 3 }, { name: 'enlace', s: 39.4775, n: 39.4810, w: -6.4126, e: -6.4078, x: 2, z: 1 }, { name: 'mejostilla', s: 39.4901, n: 39.5000, w: -6.3747, e: -6.3482, x: 4, z: 2 }, { name: 'viejo', s: 39.4986, n: 39.5051, w: -6.3637, e: -6.3507, x: 2, z: 2 },
  { name: 'mocho', s: 39.4806, n: 39.4914, w: -6.3636, e: -6.3485, x: 3, z: 3 }, { name: 'aldea', s: 39.4417, n: 39.4557, w: -6.3972, e: -6.3623, x: 5, z: 3 }, { name: 'poligono', s: 39.4985, n: 39.5088, w: -6.3734, e: -6.3619, x: 2, z: 3 }, { name: 'campus', s: 39.4700, n: 39.4850, w: -6.3648, e: -6.3338, x: 5, z: 4 }, { name: 'monte', s: 39.4604, n: 39.4716, w: -6.3646, e: -6.3492, x: 3, z: 3 },
  { name: 'ferial', s: 39.4334, n: 39.4455, w: -6.3806, e: -6.3680, x: 2, z: 2 }, { name: 'ganadero', s: 39.5030, n: 39.5242, w: -6.3646, e: -6.3526, x: 2, z: 4 },
  // Sus edificios, sacados del fichero del municipio con `franja.mjs`.
  { name: 'vista', s: 39.4500, n: 39.4604, w: -6.3632, e: -6.3580, x: 1, z: 1 },
  // Lo que quedaba entre unas y otras: sale de `campo.mjs`.
  { name: 'campo', s: 39.4325, n: 39.5258, w: -6.4279, e: -6.3330, x: 1, z: 1 }].map((o) => ({ s: BBOX.s, n: BBOX.n, ...o }));
/** De aquí para abajo, el sur: lo último que se añadió. */
const SOUTH = 300;
/** Y de aquí para la derecha, el este. */
const EAST = 909;
/** Y lo de más al sur: Llopis Ivorra, Las Trescientas, Nuevo Cáceres y Maltravieso. */
const DEEP_SOUTH = 1104;
/** Y lo de más al norte: Aguas Vivas, La Zambomba, Paseo Alto y Montesol. */
const HIGH_NORTH = -1216;
/** Y lo de más al oeste: Cabezarrubia, El Vivero, Macondo, La Sierrilla y El Junquillo. */
const FAR_WEST = -736;
/** Lo calcado a mano en las cuatro últimas partes. */
const LATE = Object.fromEntries(['CAMPO', 'BARRIOS', 'WOODS', 'DIRT', 'ASPHALT', 'NO_LOT', 'NOT_BUILT', 'SEEN', 'CANOPIES', 'NO_TRAFFIC'].map((k) => [k, [...HONDO[k], ...ALTO[k], ...PONIENTE[k], ...BRAZOS[k]]]));
/** Los tres brazos. */
const mix2 = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
/** El campo de entre los barrios, a más de cuarenta metros de cualquiera de ellos. */
const isOpen = (p) => !HECHO.some((o) => within(p, o, 40));
const isNew = (p) => !within(p, CORE);
/** Las partes hechas de una vez con la foto delante. */
const fresh = (p) => p.z > SOUTH || p.x > EAST || p.z < HIGH_NORTH || p.x < FAR_WEST;

// ------------------------------------------------------------------ descarga

async function cached(name, url, body) {
  const file = join(CACHE, name);
  if (!existsSync(file)) {
    mkdirSync(CACHE, { recursive: true });
    const reply = await fetch(url, { headers: { 'user-agent': 'map-build-script/1.0' }, ...(body ? { method: 'POST', body } : {}) });
    if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
    writeFileSync(file, Buffer.from(await reply.arrayBuffer()));
  }
  return readFileSync(file, 'latin1');
}

/** Geográficas a UTM 29N (ETRS89), las coordenadas del Catastro. */
function utm(lat, lon, central = -9) {
  const a = 6378137;
  const f = 1 / 298.257222101;
  const e2 = f * (2 - f);
  const rad = Math.PI / 180;
  const p = lat * rad;
  const l = (lon - central) * rad;
  const ep = e2 / (1 - e2);
  const n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const t = Math.tan(p) ** 2;
  const c = ep * Math.cos(p) ** 2;
  const A = l * Math.cos(p);
  const m = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  return {
    e: 500000 + 0.9996 * n * (A + ((1 - t + c) * A ** 3) / 6 + ((5 - 18 * t + t * t + 72 * c - 58 * ep) * A ** 5) / 120),
    n: 0.9996 * (m + n * Math.tan(p) * ((A * A) / 2 + ((5 - t + 9 * c + 4 * c * c) * A ** 4) / 24 + ((61 - 58 * t + t * t + 600 * c - 330 * ep) * A ** 6) / 720)),
  };
}
const ZERO = utm(ORIGIN.lat, ORIGIN.lon);
/** x hacia el este y z hacia el sur, en metros. */
const flat = (e, n) => ({ x: e - ZERO.e, z: ZERO.n - n });
const ground = (lat, lon) => {
  const p = utm(lat, lon);
  return flat(p.e, p.n);
};

// ----------------------------------------------------------------- geometría

const dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const signedArea = (poly) => poly.reduce((sum, p, i) => {
  const q = poly[(i + 1) % poly.length];
  return sum + p.x * q.z - q.x * p.z;
}, 0) / 2;
function inside(p, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
function toSegment(p, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return { t, x: a.x + dx * t, z: a.z + dz * t, d: Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) };
}
function toOutline(p, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i += 1) best = Math.min(best, toSegment(p, poly[i], poly[i + 1 === poly.length ? 0 : i + 1]).d);
  return best;
}
/** Douglas-Peucker sobre una línea abierta. */
function simplify(line, tolerance) {
  if (line.length < 3) return line;
  let worst = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i += 1) {
    const { d } = toSegment(line[i], line[0], line[line.length - 1]);
    if (d > worst) [worst, at] = [d, i];
  }
  if (worst <= tolerance) return [line[0], line[line.length - 1]];
  return [...simplify(line.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(line.slice(at), tolerance)];
}
function simplifyRing(ring, tolerance) {
  // Se parte por los dos vértices más alejados.
  let a = 0;
  let b = 1;
  let far = 0;
  ring.forEach((p, i) => ring.forEach((q, j) => { if (dist(p, q) > far) [far, a, b] = [dist(p, q), Math.min(i, j), Math.max(i, j)]; }));
  const one = simplify(ring.slice(a, b + 1), tolerance);
  const two = simplify([...ring.slice(b), ...ring.slice(0, a + 1)], tolerance);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
}
/** Reparte recintos por cuadros, para no mirarlos todos en cada consulta. */
function gridOf(items, polyOf, margin = 0, size = 16) {
  const cells = new Map();
  for (const item of items) {
    const b = box(polyOf(item));
    for (let j = Math.floor((b.z0 - margin) / size); j <= Math.floor((b.z1 + margin) / size); j += 1) {
      for (let i = Math.floor((b.x0 - margin) / size); i <= Math.floor((b.x1 + margin) / size); i += 1) {
        const key = i * 4096 + j;
        const list = cells.get(key);
        if (list) list.push(item);
        else cells.set(key, [item]);
      }
    }
  }
  const none = [];
  return (p) => cells.get(Math.floor(p.x / size) * 4096 + Math.floor(p.z / size)) ?? none;
}
/** ¿Hay en la lista algo a menos de `r` metros? Se va enterando de lo que se añade a la lista. */
function bagOf(list, posOf = (o) => o, size = 12) {
  let cells = new Map();
  let n = 0;
  let last;
  return (p, r, test = () => true) => {
    if (n > list.length || (n && list[n - 1] !== last)) { cells = new Map(); n = 0; }
    for (; n < list.length; n += 1) {
      last = list[n];
      const o = posOf(last);
      const key = Math.floor(o.x / size) * 4096 + Math.floor(o.z / size);
      const cell = cells.get(key);
      if (cell) cell.push(last);
      else cells.set(key, [last]);
    }
    for (let i = Math.floor((p.x - r) / size); i <= Math.floor((p.x + r) / size); i += 1) {
      for (let j = Math.floor((p.z - r) / size); j <= Math.floor((p.z + r) / size); j += 1) {
        for (const o of cells.get(i * 4096 + j) ?? []) if (dist(posOf(o), p) <= r && test(o)) return true;
      }
    }
    return false;
  };
}
let clock = performance.now();
/** Lo que ha tardado cada parte. */
const lap = (name) => { const now = performance.now(); console.log(`⏱ ${name}: ${((now - clock) / 1000).toFixed(1)} s`); clock = now; };
const round = (v, k = 100) => Math.round(v * k) / k;
const pack = (p) => ({ x: round(p.x), z: round(p.z) });
const box = (poly) => ({ x0: Math.min(...poly.map((p) => p.x)), x1: Math.max(...poly.map((p) => p.x)), z0: Math.min(...poly.map((p) => p.z)), z1: Math.max(...poly.map((p) => p.z)) });
const within = (p, b, margin = 0) => {
  if (!b.rects) return p.x > b.x0 - margin && p.x < b.x1 + margin && p.z > b.z0 - margin && p.z < b.z1 + margin;
  for (const o of b.rects) if (p.x > o.x0 - margin && p.x < o.x1 + margin && p.z > o.z0 - margin && p.z < o.z1 + margin) return true;
  return false;
};
/** Metros de un punto a lo que se detalla. */
const outOf = (p) => Math.min(...TERRAIN.rects.map((o) => Math.hypot(Math.max(o.x0 - p.x, 0, p.x - o.x1), Math.max(o.z0 - p.z, 0, p.z - o.z1))));
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------- relieve

const rasterOf = async (name, { s, n, w, e }) => {
  const mdt = await cached(name, `https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=2.0.1&request=GetCoverage&CoverageId=Elevacion4258_5&subset=Lat(${s - 0.0004},${n + 0.0004})&subset=Long(${w - 0.0006},${e + 0.0006})&format=application/asc`);
  const head = (key) => Number(mdt.match(new RegExp(`${key}\\s+([-\\d.]+)`))[1]);
  const size = { nx: head('ncols'), nz: head('nrows'), lon: head('xllcorner'), lat: head('yllcorner'), ...(/cellsize/.test(mdt) ? { dx: head('cellsize'), dy: head('cellsize') } : { dx: head('dx'), dy: head('dy') }) };
  return { ...size, samples: mdt.slice(mdt.search(/cellsize|dy /)).split('\n').slice(1).join(' ').trim().split(/\s+/).map(Number).filter(Number.isFinite).slice(0, size.nx * size.nz) };
};
const [upper, lower, right, bottom, top, left] = await Promise.all([rasterOf('oeste-mdt.asc', BBOX), rasterOf('sur-mdt.asc', STRIPS[2]), rasterOf('este-mdt.asc', STRIPS[3]), rasterOf('hondo-mdt.asc', STRIPS[4]), rasterOf('alto-mdt.asc', STRIPS[5]), rasterOf('poniente-mdt.asc', STRIPS[6])]);
/** El rectángulo entero, para los brazos y lo que se ve entre ellos. */
const whole = await rasterOf('entero3-mdt.asc', { s: 39.4325, n: 39.5258, w: -6.4279, e: -6.3330 });
const east = utm(ORIGIN.lat, ORIGIN.lon + 0.001);
const north = utm(ORIGIN.lat + 0.001, ORIGIN.lon);
/** Inversa local de la proyección, de sobra para esta distancia. */
function geographic(p) {
  const [a, b, c, d] = [east.e - ZERO.e, north.e - ZERO.e, east.n - ZERO.n, north.n - ZERO.n];
  const det = a * d - b * c;
  return { lon: ORIGIN.lon + ((p.x * d + p.z * b) / det) * 0.001, lat: ORIGIN.lat + ((-p.z * a - p.x * c) / det) * 0.001 };
}
/** Altura sobre el suelo medida con láser desde avión (IGN, MDSn de 2,5 m, CC BY 4.0): de los edificios o de la vegetación. */
const aloft = async (name, coverage) => {
  // El servicio no da el mapa entero de una vez: va en tres franjas.
  const [north, middle, south] = await Promise.all([[TERRAIN.z0, -4256], [-4256, 3136], [3136, TERRAIN.z1]].map(([z0, z1]) => aloftStrip(name, coverage, z0, z1)));
  return (p) => (p.z < -4256 ? north : p.z > 3136 ? south : middle)(p);
};
async function aloftStrip(name, coverage, z0, z1) {
  // Este modelo solo se sirve en el huso 30.
  const zone30 = (p) => { const g = geographic(p); return utm(g.lat, g.lon, -3); };
  const c = [[TERRAIN.x0, z0], [TERRAIN.x1, z0], [TERRAIN.x0, z1], [TERRAIN.x1, z1]].map(([x, z]) => zone30({ x, z }));
  const span = (k, pad) => `${Math.round(Math.min(...c.map((p) => p[k])) - pad)},${Math.round(Math.max(...c.map((p) => p[k])) + pad)}`;
  const file = await cached(`ciudad-${name}-${TERRAIN.x0}-${TERRAIN.x1}-${z0}-${z1}.asc`, `https://wcs-mds.idee.es/mds?service=WCS&version=2.0.1&request=GetCoverage&CoverageId=${coverage}&subset=x(${span('e', 20)})&subset=y(${span('n', 20)})&format=application/asc`);
  const head = (key) => Number(file.match(new RegExp(`${key}\\s+([-\\d.]+)`))[1]);
  const [cols, rows, west, floor, dx, dy] = ['ncols', 'nrows', 'xllcorner', 'yllcorner', 'dx', 'dy'].map(head);
  const samples = file.split('\n').filter((l) => /^\s*-?\d/.test(l)).join(' ').trim().split(/\s+/).map(Number);
  if (samples.length !== cols * rows) throw new Error(`${name}: tamaño inesperado`);
  return (p) => {
    const u = zone30(p);
    const [i, j] = [Math.floor((u.e - west) / dx), rows - 1 - Math.floor((u.n - floor) / dy)];
    return i < 0 || j < 0 || i >= cols || j >= rows ? 0 : samples[j * cols + i];
  };
}
const builtHeight = await aloft('mdsn', 'mdsn_e025');
const leafHeight = await aloft('mdsnv', 'mdsn_v025');
function rawHeight(p) {
  const g = geographic(p);
  const raster = isNew(p) ? whole : g.lon < -6.3872 ? left : g.lat > BBOX.n ? top : g.lat < STRIPS[4].n ? bottom : g.lon > BBOX.e ? right : g.lat > BBOX.s ? upper : lower;
  const { samples } = raster;
  const u = Math.max(0, Math.min(raster.nx - 1.001, (g.lon - raster.lon) / raster.dx - 0.5));
  const v = Math.max(0, Math.min(raster.nz - 1.001, raster.nz - 0.5 - (g.lat - raster.lat) / raster.dy));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const at = (x, z) => samples[z * raster.nx + x];
  return (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
}
const nx = (TERRAIN.x1 - TERRAIN.x0) / TERRAIN.cell + 1;
const nz = (TERRAIN.z1 - TERRAIN.z0) / TERRAIN.cell + 1;
const BASE = Math.round(rawHeight({ x: 0, z: 0 }));
// El MDT viene en metros enteros: se alisa para que las calles no hagan escalones.
let heights = Float64Array.from({ length: nx * nz }, (_, k) => rawHeight({ x: TERRAIN.x0 + (k % nx) * TERRAIN.cell, z: TERRAIN.z0 + Math.floor(k / nx) * TERRAIN.cell }) - BASE);
(() => { for (let pass = 0; pass < 10; pass += 1) {
  const at = (i, j) => heights[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  heights = heights.map((_, k) => {
    const i = k % nx;
    const j = Math.floor(k / nx);
    return (4 * at(i, j) + 2 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) + at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 16;
  });
} })();
(() => {
  const { x0, x1, z0, z1, blend } = MONTE.SUMMIT;
  const crisp = new Map();
  const [i0, i1, j0, j1] = [(x0 - blend - TERRAIN.x0) / TERRAIN.cell, (x1 + blend - TERRAIN.x0) / TERRAIN.cell, (z0 - blend - TERRAIN.z0) / TERRAIN.cell, (z1 + blend - TERRAIN.z0) / TERRAIN.cell].map(Math.round);
  for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
    const p = { x: TERRAIN.x0 + i * TERRAIN.cell, z: TERRAIN.z0 + j * TERRAIN.cell };
    const t = Math.max(0, 1 - Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1)) / blend);
    const k = t * t * (3 - 2 * t);
    crisp.set(j * nx + i, heights[j * nx + i] * (1 - k) + (rawHeight(p) - BASE) * k);
  }
  for (const [n, h] of crisp) heights[n] = h;
})();
/** Cambia la cota de los nudos de un recuadro. */
const shape = (b, margin, fn) => {
  const [i0, i1] = [Math.max(0, Math.ceil((b.x0 - margin - TERRAIN.x0) / TERRAIN.cell)), Math.min(nx - 1, Math.floor((b.x1 + margin - TERRAIN.x0) / TERRAIN.cell))];
  const [j0, j1] = [Math.max(0, Math.ceil((b.z0 - margin - TERRAIN.z0) / TERRAIN.cell)), Math.min(nz - 1, Math.floor((b.z1 + margin - TERRAIN.z0) / TERRAIN.cell))];
  for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) heights[j * nx + i] = fn({ x: TERRAIN.x0 + i * TERRAIN.cell, z: TERRAIN.z0 + j * TERRAIN.cell }, heights[j * nx + i]);
};
lap('relieve');
function heightAt(p) {
  const u = Math.max(0, Math.min(nx - 1.001, (p.x - TERRAIN.x0) / TERRAIN.cell));
  const v = Math.max(0, Math.min(nz - 1.001, (p.z - TERRAIN.z0) / TERRAIN.cell));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const at = (x, z) => heights[z * nx + x];
  return (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
}

// ----------------------------------------------------------------------- OSM

const osm = [...new Map((await Promise.all(STRIPS.map(async ({ name, s, n, w, e }) => JSON.parse(Buffer.from(await cached(`${name}-osm.json`, 'https://overpass-api.de/api/interpreter',
  new URLSearchParams({ data: `[out:json][timeout:120];(nwr(${s},${w},${n},${e}););out body geom;` })), 'latin1').toString('utf8')).elements))).flat().reverse().map((e) => [e.type + e.id, e])).values()].reverse();
const nodes = osm.filter((e) => e.type === 'node' && e.tags).map((e) => ({ id: e.id, tags: e.tags, ...ground(e.lat, e.lon) }));
const ways = osm.filter((e) => e.type === 'way' && e.tags && e.geometry).map((e) => ({ id: e.id, tags: e.tags, refs: e.nodes, line: e.geometry.map((g) => ground(g.lat, g.lon)) }));
// La carretera de Badajoz consta cortada por obras; se dibuja abierta, como en la foto y como la recorre el autobús.
(() => { for (const w of ways) if (w.tags.highway === 'construction' && w.tags.ref === 'N-523') w.tags = { ...w.tags, highway: 'primary' }; })();
// Las calles de las urbanizaciones del oeste son de coexistencia, pero tienen calzada y aceras.
(() => { for (const w of ways) if (w.tags.highway === 'living_street' && (w.line[0].x < FAR_WEST || isNew(w.line[0]))) w.tags = { ...w.tags, highway: 'residential' }; })();

// Caminos de tierra entre tapias que el mapa abierto da por calles.
(() => { for (const w of ways) if ([54597432, 183016298].includes(w.id)) w.tags = { ...w.tags, highway: 'track', surface: 'compacted' }; })();
(() => { for (const w of ways) if (REPASO.UN_CARRIL.includes(w.id)) w.tags = { ...w.tags, lanes: '1' }; })();
(() => { for (const [i, line] of COCHERAS.WALLS.entries()) ways.push({ id: -(i + 1), tags: { barrier: 'wall' }, refs: [], line }); })();

// Las plazas con jardín en medio vienen como relación: su borde vale como el de cualquier otra.
(() => { for (const rel of osm.filter((e) => e.type === 'relation' && e.tags && (e.tags.leisure === 'park' || e.tags.leisure === 'garden' || e.tags.landuse === 'grass'))) {
  for (const m of rel.members.filter((o) => o.role === 'outer' && o.geometry)) {
    const line = m.geometry.map((g) => ground(g.lat, g.lon));
    if (line.length > 3 && dist(line[0], line.at(-1)) < 0.1 && line.some((p) => p.z < -664 || p.x < -224 || fresh(p))) ways.push({ id: -rel.id, tags: rel.tags, refs: [], line });
  }
} })();

/** Plaza de toros: centro, radio de la fachada y rumbo de la puerta abierta. */
const BULLRING = (() => {
  const line = ways.find((w) => w.id === 376803613).line.slice(0, -1);
  const b = box(line);
  const c = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
  return { ...c, r: line.reduce((sum, p) => sum + dist(p, c), 0) / line.length, gate: 1.9 };
})();
(() => {
  // El ruedo es llano: el terreno se allana debajo y se funde con las calles de alrededor.
  const level = [0, 1, 2, 3, 4, 5, 6, 7].reduce((sum, k) => sum + heightAt({ x: BULLRING.x + Math.cos((k * Math.PI) / 4) * BULLRING.r, z: BULLRING.z + Math.sin((k * Math.PI) / 4) * BULLRING.r }), 0) / 8;
  shape({ x0: BULLRING.x, x1: BULLRING.x, z0: BULLRING.z, z1: BULLRING.z }, BULLRING.r + 20, (p, h) => {
    const d = dist(BULLRING, p);
    const t = Math.max(0, Math.min(1, (d - BULLRING.r - 3) / 16));
    return level + (h - level) * t * t * (3 - 2 * t);
  });
  console.log('plaza de toros', pack(BULLRING), 'radio', round(BULLRING.r), 'cota', round(level));
})();

// Los del campo salen del mapa abierto y del relieve; van con los de los brazos.
BRAZOS.BRIDGES.push(...countryBridges({ ways, ground: (p) => rawHeight(p) - BASE }));
const BRIDGES = [...SUR.BRIDGES, ...ESTE.BRIDGES, ...ALTO.BRIDGES, ...PONIENTE.BRIDGES, ...BRAZOS.BRIDGES];

/** Campo abierto al otro lado de la Ronda Norte. */
const COUNTRY = [[-736, -1216], [-262, -1216], [-255, -975], [-235, -900], [-300, -790], [-400, -740], [-590, -690], [-612, -560], [-645, -600], [-692, -664], [-736, -664]].map(([x, z]) => ({ x, z }));

/** Pistas de deporte y láminas de agua: llanas, así que el terreno se allana debajo. */
const middleOf = (poly) => ({ x: poly.reduce((s, p) => s + p.x, 0) / poly.length, z: poly.reduce((s, p) => s + p.z, 0) / poly.length });
/** El rectángulo de menos área que encierra un recinto; `w` es el lado largo. */
function snug(poly) {
  let best = null;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const len = dist(a, b);
    if (len < 1) return;
    const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
    const us = poly.map((p) => p.x * ux + p.z * uz);
    const vs = poly.map((p) => -p.x * uz + p.z * ux);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    if (best && best.area <= (u1 - u0) * (v1 - v0)) return;
    const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
    const long = u1 - u0 >= v1 - v0;
    best = { area: (u1 - u0) * (v1 - v0), x: u * ux - v * uz, z: u * uz + v * ux, w: long ? u1 - u0 : v1 - v0, d: long ? v1 - v0 : u1 - u0, angle: Math.atan2(-uz, ux) + (long ? 0 : Math.PI / 2) };
  });
  return best;
}
const TRACKS = [SUR.TRACK, CAMPUS.TRACK];
const flatOnes = ways.filter((w) => w.line.length > 3 && dist(w.line[0], w.line.at(-1)) < 0.1 && w.line.every((p) => within(p, TERRAIN, -6))).map((w) => ({ w, poly: w.line.slice(0, -1) }));
const courts = flatOnes.filter(({ w }) => w.tags.leisure === 'pitch' && w.tags.sport !== 'equestrian').map(({ w, poly }) => {
  const c = snug(poly);
  const sport = w.tags.sport ?? '';
  const kind = /skate/.test(sport) ? 'patines' : /tennis|padel/.test(sport) ? 'tenis' : /basketball/.test(sport) ? 'baloncesto' : /soccer|futsal/.test(sport) && c.w > 44 ? 'futbol' : 'patio';
  return { kind, poly, ...pack(c), w: round(c.w), d: round(c.d), angle: round(c.angle, 10000), ...(/grass/.test(w.tags.surface ?? '') ? { grass: true } : {}) };
}).filter((c) => c.w > 9 && c.d > 6 && c.w * c.d * 0.8 < Math.abs(signedArea(c.poly)));
(() => {
  // Las pistas de atletismo, cada una un óvalo con el campo dentro.
  for (const track of TRACKS) {
  const { w, d, angle, x, z } = track;
  const poly = Array.from({ length: 48 }, (_, k) => {
    const t = ((k + 0.5) / 48) * Math.PI * 2;
    const [u, v] = [(Math.cos(t) > 0 ? 1 : -1) * (w - d) / 2 + (Math.cos(t) * d) / 2, (Math.sin(t) * d) / 2];
    return { x: x + Math.cos(angle) * u + Math.sin(angle) * v, z: z - Math.sin(angle) * u + Math.cos(angle) * v };
  });
  for (let i = courts.length - 1; i >= 0; i -= 1) if (inside(courts[i], poly)) courts.splice(i, 1);
  courts.push({ ...track, poly });
  }
})();
const pools = flatOnes.filter(({ w }) => !REPASO.ARENA.some((poly) => inside(middleOf(w.line), poly))).filter(({ w }) => w.tags.leisure === 'swimming_pool' || ((w.tags.natural === 'water' || w.tags.amenity === 'fountain') && (w.line[0].x < -224 || fresh(w.line[0]))))
  .map(({ w, poly }) => ({ kind: w.tags.leisure ? 'piscina' : Math.abs(signedArea(poly)) > 330 ? 'estanque' : 'fuente', poly: simplifyRing(poly, 0.12) }))
  .filter((p) => Math.abs(signedArea(p.poly)) > 9);
(() => { for (const { was, ...own } of [...CALCO.COURTS, ...PONIENTE.COURTS, ...BRAZOS.COURTS]) {
  const [u, v] = [{ x: Math.cos(own.angle), z: -Math.sin(own.angle) }, { x: Math.sin(own.angle), z: Math.cos(own.angle) }];
  const poly = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, k]) => ({ x: own.x + (u.x * i * own.w + v.x * k * own.d) / 2, z: own.z + (u.z * i * own.w + v.z * k * own.d) / 2 }));
  const old = was && courts.find((c) => dist(c, { x: was[0], z: was[1] }) < 1);
  if (was && !old) console.log('pista a corregir que ya no está:', was.join(', '));
  if (old) Object.assign(old, own, { poly });
  else courts.push({ kind: 'patio', ...own, poly });
} })();
/** El relieve antes de allanar pistas: por él van las calles, y entre la calle y la pista queda el muro. */
const natural = heights;
/** Pistas hundidas: junto a una calle a otra cota no cabe allanar el terreno, así que llevan su propio suelo y un muro. */
const sunk = new Set();
const flatten = () => {
  heights = Float64Array.from(natural);
  const spread = [...courts.filter((c) => !sunk.has(c)), ...pools].map((o) => ({ poly: o.poly, box: box(o.poly), pool: pools.includes(o), level: [...o.poly, middleOf(o.poly)].reduce((s, p) => s + heightAt(p), 0) / (o.poly.length + 1) }));
  // Las que se tocan forman una sola explanada, a la misma cota.
  for (let turn = 0; turn < 4; turn += 1) for (const a of spread) for (const b of spread) {
    if (a === b || a.level === b.level || Math.abs(a.level - b.level) > 1.6 || !a.poly.some((p) => within(p, b.box, 8) && toOutline(p, b.poly) < 8)) continue;
    a.level = b.level = (a.level + b.level) / 2;
  }
  const around = gridOf(spread, (o) => o.poly, 15);
  shape(TERRAIN, 0, (p, h) => {
    const spread = around(p);
    // Entre dos a distinta cota manda la más cercana. Al contorno de una piscina llega la celda entera del terreno.
    const own = spread.reduce((best, o) => {
      if (!within(p, o.box, 5.7)) return best;
      const d = inside(p, o.poly) ? 0 : toOutline(p, o.poly);
      return d < (o.pool ? 5.7 : 5) && (!best || d < best.d) ? { d, level: o.level } : best;
    }, null);
    if (own) return own.level;
    for (const o of spread) {
      if (!within(p, o.box, 14)) continue;
      const d = inside(p, o.poly) ? 0 : toOutline(p, o.poly);
      const t = Math.max(0, Math.min(1, (d - 5) / 9));
      h = o.level + (h - o.level) * t * t * (3 - 2 * t);
    }
    return h;
  });
};
/** La calle, llana de lado a lado: el terreno se nivela a la cota de su eje, y la ladera sigue detrás de las aceras. */
const bench = () => {
  const { full, fade } = REPASO.BENCH;
  const flattened = heights;
  heights = natural;
  const kerb = new Float64Array(heights.length).fill(99);
  const [top, sum, level] = [new Float64Array(heights.length), new Float64Array(heights.length), new Float64Array(heights.length)];
  for (const w of ways) {
    if (!/^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$/.test(w.tags.highway ?? '') || w.tags.tunnel || w.tags.bridge) continue;
    const lanes = Number(w.tags.lanes) || (/residential|living/.test(w.tags.highway) ? 1 : 2);
    const flat = (lanes === 1 ? 2.6 : lanes * 1.65 + 0.2) + full;
    for (let k = 1; k < w.line.length; k += 1) {
      const [a, b] = [w.line[k - 1], w.line[k]];
      const [x0, x1, z0, z1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)].map((v, i) => (v - (i < 2 ? TERRAIN.x0 : TERRAIN.z0) + (i % 2 ? 1 : -1) * (flat + fade)) / TERRAIN.cell);
      for (let j = Math.max(0, Math.ceil(z0)); j <= Math.min(nz - 1, z1); j += 1) for (let i = Math.max(0, Math.ceil(x0)); i <= Math.min(nx - 1, x1); i += 1) {
        const p = { x: TERRAIN.x0 + i * TERRAIN.cell, z: TERRAIN.z0 + j * TERRAIN.cell };
        const s = toSegment(p, a, b);
        const t = Math.min(1, 1 - (s.d - flat) / fade);
        if (t <= 0) continue;
        const u = Math.max(0, Math.min(1, s.t));
        const weight = (t * t * (3 - 2 * t)) / (1 + s.d);
        const n = j * nx + i;
        sum[n] += weight;
        level[n] += weight * heightAt({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
        kerb[n] = Math.min(kerb[n], s.d - flat + full);
        top[n] = Math.max(top[n], t * t * (3 - 2 * t));
      }
    }
  }
  const sports = gridOf([...courts, ...pools], (o) => o.poly, 2);
  // La piscina manda sobre el talud de la calle: a su alrededor el jardín queda llano, a su cota.
  const yards = gridOf(pools, (o) => o.poly, 7);
  heights = flattened.map((h, n) => {
    if (!top[n]) return h;
    const p = { x: TERRAIN.x0 + (n % nx) * TERRAIN.cell, z: TERRAIN.z0 + Math.floor(n / nx) * TERRAIN.cell };
    if (dist(p, BULLRING) < BULLRING.r + 4 || (kerb[n] > 0.5 && yards(p).some((o) => inside(p, o.poly) || toOutline(p, o.poly) < 5.7)) || (kerb[n] > 3 && sports(p).some((o) => inside(p, o.poly)))) return h;
    return h + (level[n] / sum[n] - h) * top[n];
  });
};
/** Puntos de una pista cada par de metros, corridos `out` metros hacia fuera del borde: solo los del contorno. */
const rimOf = ({ x, z, w, d, angle }, out) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const at = (u, v) => ({ x: x + c * u + s * v, z: z - s * u + c * v });
  const side = (len, f) => { const n = Math.max(1, Math.round(len / 2)); return Array.from({ length: n }, (_, k) => [f(-len / 2 + (len * k) / n), f(-len / 2 + (len * (k + 1)) / n)]); };
  const [a, b] = [w / 2 + out, d / 2 + out];
  return [...side(w, (u) => at(u, -b)), ...side(w, (u) => at(u, b)), ...side(d, (v) => at(-a, v)), ...side(d, (v) => at(a, v))];
};
(() => {
  flatten();
  bench();
  const spoilt = courts.filter((c) => {
    if (c.kind === 'atletismo') return false;
    const y = heightAt(c);
    return rimOf(c, -0.2).some(([p]) => Math.abs(heightAt(p) - y) > 0.12);
  });
  for (const c of spoilt) sunk.add(c);
  // Dos pistas pegadas van juntas: si una se hunde, la otra también.
  for (let turn = 0; turn < 3; turn += 1) for (const c of courts) if (c.kind !== 'atletismo' && !sunk.has(c) && [...sunk].some((o) => rimOf(o, 0).some(([p]) => inside(p, c.poly) || toOutline(p, c.poly) < 5))) sunk.add(c);
  if (sunk.size) { flatten(); bench(); }
})();
(() => {
  // Al alisar el relieve, los terraplenes de los puentes se funden con la calle de abajo: se rehacen los dos.
  const near = (p, line) => line.slice(1).reduce((best, b, i) => { const s = toSegment(p, line[i], b); return s.d < best.d ? { d: s.d, at: (i + Math.max(0, Math.min(1, s.t))) / (line.length - 1) } : best; }, { d: Infinity, at: 0 });
  // Pasada una punta que da a la calle, la rasante se funde con el terreno al 12 %, sin escalón. La que da al puente se corta,
  // y lo hondo de un puente largo (`firm`) acaba en el talud de sus estribos.
  const joints = BRIDGES.flatMap((b) => (b.axis ? [b.axis[0], b.axis.at(-1)] : b.kind === 'rail' ? [b.line[0], b.line.at(-1)].map(([x, z]) => ({ x, z })) : []));
  const loose = (e) => !joints.some((j) => dist(j, e) < 6);
  const mould = ({ line, half, firm }, y0, y1, slope) => {
    const ends = [[line[0], line[1]], [line.at(-1), line.at(-2)]].filter(([e]) => !firm && loose(e)).map(([e, q]) => { const len = dist(e, q); return { e, ux: (e.x - q.x) / len, uz: (e.z - q.z) / len }; });
    shape(box(line), half + 34, (p, h) => {
      const { d, at } = near(p, line);
      if (d > half + 34) return h;
      let fall = Math.max(0, d - half) * slope;
      for (const { e, ux, uz } of ends) {
        const over = (p.x - e.x) * ux + (p.z - e.z) * uz;
        if (over > 0 && Math.abs(dist(p, e) - d) < 0.01) fall = Math.max(0, Math.abs((p.x - e.x) * uz - (p.z - e.z) * ux) - half) * slope + over * 0.12;
      }
      const y = y0 + (y1 - y0) * at;
      return Math.max(y - fall, Math.min(y + fall, h));
    });
  };
  // En los brazos hay puentes seguidos: primero todos los terraplenes y luego los pasos de debajo, que si no uno tapa al otro.
  for (const b of BRAZOS.BRIDGES.filter((o) => o.level !== undefined)) for (const ramp of b.ramps) mould(ramp, ...ramp.y, 0.55);
  for (const b of BRIDGES.filter((o) => o.level !== undefined)) {
    if (!BRAZOS.BRIDGES.includes(b)) for (const ramp of b.ramps) mould(ramp, ...ramp.y, 0.55);
    mould(b.below, ...(b.below.y ?? [b.level, b.level]), b.below.slope ?? 0.8);
    if (b.path) mould(b.path, ...b.path.y, 0.8);
  }
  // Los apoyos de los puentes del campo van los últimos: lo hondo no se los come.
  for (const b of BRAZOS.BRIDGES) for (const seat of b.seats ?? []) mould({ ...seat, firm: true }, ...seat.y, seat.slope);
})();
  // Desmontes de la Ronda Sureste.
(() => {
  for (const { line, half, slope } of ESTE.CUTS) {
    const pts = line.map(([x, z, y]) => ({ x, z, y }));
    const b = box(pts);
    const ends = [[pts[0], pts[1]], [pts.at(-1), pts.at(-2)]].map(([e, q]) => { const len = dist(e, q); return { e, ux: (e.x - q.x) / len, uz: (e.z - q.z) / len }; });
    shape(b, half + 34, (p, h) => {
      const near = pts.slice(1).reduce((best, q, i) => { const s = toSegment(p, pts[i], q); return s.d < best.d ? { d: s.d, y: pts[i].y + (q.y - pts[i].y) * s.t } : best; }, { d: Infinity, y: 0 });
      let spare = Math.max(0, near.d - half) * slope;
      for (const { e, ux, uz } of ends) {
        const over = (p.x - e.x) * ux + (p.z - e.z) * uz;
        if (over > 0 && Math.abs(dist(p, e) - near.d) < 0.01) spare = Math.max(0, Math.abs((p.x - e.x) * uz - (p.z - e.z) * ux) - half) * slope + over * 0.12;
      }
      return near.d > half + 34 ? h : Math.max(near.y - spare, Math.min(near.y + spare, h));
    });
  }
})();
/** El agua: puntos con cota, siempre hacia abajo, a los dos lados de cada calle que la cruza. */
const streams = [];
(() => {
  const crossing = ways.filter((w) => w.tags.highway && !/^(footway|path|steps|cycleway|track)$/.test(w.tags.highway) && !BRAZOS.BRIDGES.some((b) => b.over?.includes(w.id)) && w.line.some((p) => p.x > 800 || p.z < HIGH_NORTH || p.x < FAR_WEST || isNew(p))).map((w) => ({ line: w.line, box: box(w.line) }));
  const roadGap = (p) => crossing.reduce((best, w) => (within(p, w.box, 12) ? w.line.slice(1).reduce((d, q, i) => Math.min(d, toSegment(p, w.line[i], q).d), best) : best), 99);
  for (const w of ways.filter((o) => o.tags.waterway && (ESTE.STREAM.name.test(o.tags.name ?? '') || ALTO.STREAM.test(o.tags.name ?? '') || BRAZOS.STREAM.test(o.tags.name ?? '')) && o.tags.tunnel !== 'culvert')) {
    const pts = [];
    w.line.slice(1).forEach((q, i) => { const a = w.line[i]; const n = Math.max(1, Math.round(dist(a, q) / 3)); for (let k = 0; k < n; k += 1) pts.push({ x: a.x + ((q.x - a.x) * k) / n, z: a.z + ((q.z - a.z) * k) / n }); });
    let level = Infinity;
    let run = [];
    const flush = () => { if (run.length > 2) streams.push({ wide: ESTE.STREAM.wide, line: run }); run = []; };
    for (const p of pts) {
      if (!within(p, TERRAIN, -8)) { flush(); level = Infinity; continue; }
      level = Math.min(level, heightAt(p) - 0.7);
      if (roadGap(p) < 9) flush();
      else run.push({ ...pack(p), y: round(level) });
    }
    flush();
  }
  const bed = gridOf(streams.flatMap((s) => s.line.slice(1).map((b, i) => [s.line[i], b])), (s) => s, 14);
  // Junto a los puentes de los brazos la orilla es un muro, no un talud: el tablero apoya casi encima.
  const steepAt = (p) => (BRAZOS.BRIDGES.some((o) => o.kind === 'road' && !o.run && toSegment(p, ...o.axis).d < 14) ? 2.2 : 0.5);
  shape(TERRAIN, 0, (p, h) => {
    for (const [a, b] of bed(p)) { const s = toSegment(p, a, b); h = Math.min(h, a.y + (b.y - a.y) * s.t - 0.45 + Math.max(0, s.d - 3) * steepAt(p)); }
    return h;
  });
  console.log('arroyo:', streams.length, 'tramos;', streams.flatMap((s) => s.line).length, 'puntos');
})();
/** Puentecillos de las sendas: de orilla a orilla, a la altura de sus dos puntas. */
(() => { for (const w of ways.filter((o) => o.tags.bridge === 'yes' && /^(footway|path)$/.test(o.tags.highway ?? '') && o.id !== 1195276451 && ![...BRAZOS.NOT_PATH, ...BRAZOS.NOT_BRIDGE].includes(o.id) && o.line.every((p) => (p.x > 850 || isNew(p)) && within(p, TERRAIN, -8)))) {
  const [a, b] = [w.line[0], w.line.at(-1)];
  const len = dist(a, b);
  const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
  let [from, to] = [{ x: a.x - ux * 1.5, z: a.z - uz * 1.5 }, { x: b.x + ux * 1.5, z: b.z + uz * 1.5 }];
  while (dist(from, to) < 26 && heightAt(from) < Math.max(heightAt(a), heightAt(b)) - 0.4) from = { x: from.x - ux, z: from.z - uz };
  while (dist(from, to) < 26 && heightAt(to) < Math.max(heightAt(a), heightAt(b)) - 0.4) to = { x: to.x + ux, z: to.z + uz };
  // Las puntas, en llano: ni en el talud ni con escalón.
  const steep = (p, s) => Math.abs(heightAt({ x: p.x + ux * s, z: p.z + uz * s }) - heightAt(p)) > 0.22;
  for (let k = 0; k < 6 && steep(from, -1); k += 1) from = { x: from.x - ux, z: from.z - uz };
  for (let k = 0; k < 6 && steep(to, 1); k += 1) to = { x: to.x + ux, z: to.z + uz };
  BRIDGES.push({ name: `senda-${w.id}`, kind: 'foot', wide: 1.1, line: [from, to].map((p) => [round(p.x), round(p.z), round(heightAt(p) + 0.06)]) });
} })();
const leisureNear = gridOf([...courts, ...pools], (o) => o.poly, 3);
const streamNear = gridOf(streams.flatMap((s) => s.line.slice(1).map((b, i) => [s.line[i], b])), (s) => s, 6);
const onLeisure = (p, margin = 0) => streamNear(p).some(([a, b]) => toSegment(p, a, b).d < 1.6 + margin) || leisureNear(p).some((o) => inside(p, o.poly) || toOutline(p, o.poly) < margin);

/** A cuánto se circula, en m/s. */
const paceOf = (w) => (w.tags.highway === 'residential' ? 5 : w.tags.highway === 'motorway' ? 11 : 7.5);
const DRIVABLE = new Set(['motorway', 'motorway_link', 'tertiary_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'tertiary', 'unclassified', 'residential', 'secondary_link']);
/** Calles cortadas al tráfico salvo a vecinos: se ven como tales, pero nadie pasa en coche. */
const DIRT = /ground|dirt|unpaved|gravel|compacted|earth/;
const closedOff = (w) => DIRT.test(w.tags.surface ?? '') || [w.tags.motor_vehicle, w.tags.motorcar, w.tags.access].some((v) => /^(no|permit|private|destination|delivery)$/.test(v ?? ''));
const SETT = /sett|cobblestone/;
const roads = ways.filter((w) => DRIVABLE.has(w.tags.highway) && !closedOff(w) && w.tags.tunnel !== 'yes').map((w) => {
  const lanes = Number(w.tags.lanes) || (w.tags.highway === 'residential' ? 1 : 2);
  const avenue = /Avenida (de España|de Clara Campoamor|Virgen)/.test(w.tags.name ?? '');
  const parking = avenue && lanes <= 2 && w.tags.highway !== 'residential';
  // La autovía lleva además su arcén.
  const half = (lanes === 1 ? 2.6 : (lanes * 3.3) / 2 + 0.2) + (w.tags.highway === 'motorway' ? 1.8 : 0);
  // En OSM una calle sin indicar es de doble sentido, salvo las glorietas.
  const both = !/^(yes|-1|true|1)$/.test(w.tags.oneway ?? (w.tags.junction ? 'yes' : 'no'));
  return { ...w, lanes, parking, both, left: half, right: half + (parking ? 2.1 : 0) };
});

(() => { for (const [x, z, tx, tz] of CALCO.NUDGES) {
  const hits = roads.flatMap((w) => w.line).filter((p) => dist(p, { x, z }) < 1.2);
  if (!hits.length) console.log(`nudo a mover que ya no está: ${x}, ${z}`);
  for (const p of new Set(hits)) Object.assign(p, { x: tx, z: tz });
} })();

(() => {
  // En las calles de dos calzadas pegadas la mediana manda: el lado de dentro se estrecha lo justo para que quepa, y ahí no se aparca.
  const single = roads.filter((w) => !w.both && !w.tags.junction && w.line.some(isNew));
  const near = gridOf(single.flatMap((w) => w.line.slice(1).map((b, i) => ({ w, a: w.line[i], b }))), (s) => [s.a, s.b], 14);
  let count = 0;
  for (const w of single) {
    const gaps = [];
    let all = 0;
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 1) continue;
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      for (let s = 1; s < len; s += 4) {
        const p = { x: a.x + ux * s, z: a.z + uz * s };
        all += 1;
        let best = 99;
        for (const o of near(p)) {
          const far = dist(o.a, o.b);
          if (o.w === w || far < 1 || ((o.b.x - o.a.x) * ux + (o.b.z - o.a.z) * uz) / far > -0.94) continue;
          // Solo cuenta la que viene de frente por la izquierda.
          const side = ((o.a.x - p.x) * uz - (o.a.z - p.z) * ux);
          if (side > 0) best = Math.min(best, toSegment(p, o.a, o.b).d);
        }
        if (best < 14) gaps.push(best);
      }
    }
    if (gaps.length < all * 0.6 || gaps.length < 3) continue;
    gaps.sort((m, n) => m - n);
    w.twin = gaps[gaps.length >> 1];
    w.left = Math.max(1.9, Math.min(w.left, w.twin / 2 - 1.2));
    count += 1;
  }
  console.log('calzadas con mediana:', count);
})();

/** Franja a los dos lados de una línea; `left` y `right` según el sentido. */
function ribbon(line, left, right) {
  const a = [];
  const b = [];
  line.forEach((p, i) => {
    const prev = line[Math.max(0, i - 1)];
    const next = line[Math.min(line.length - 1, i + 1)];
    // En los quiebros, por la bisectriz y con la escuadra alargada, para que la franja no se estreche.
    const [d0, d1] = [dist(prev, p), dist(p, next)];
    const [ux, uz] = [d0 ? (p.x - prev.x) / d0 : 0, d0 ? (p.z - prev.z) / d0 : 0];
    const [vx, vz] = [d1 ? (next.x - p.x) / d1 : ux, d1 ? (next.z - p.z) / d1 : uz];
    const [tx, tz] = [(d0 ? ux : vx) + vx, (d0 ? uz : vz) + vz];
    const len = Math.hypot(tx, tz) || 1;
    const wide = Math.min(1.45, 2 / Math.max(0.1, len));
    // Derecha del que avanza: con x al este y z al sur, (−dz, dx).
    const nxr = -tz / len;
    const nzr = tx / len;
    a.push({ x: p.x + nxr * right * wide, z: p.z + nzr * right * wide });
    b.push({ x: p.x - nxr * left * wide, z: p.z - nzr * left * wide });
  });
  return [...a, ...b.reverse()];
}
const disc = (c, r, n = 14) => Array.from({ length: n }, (_, i) => ({ x: c.x + Math.cos((i / n) * Math.PI * 2) * r, z: c.z + Math.sin((i / n) * Math.PI * 2) * r }));

/** Recinto convexo ensanchado desde su centro. */
const grown = (poly, by) => { const c = middleOf(poly); return poly.map((p) => { const d = dist(p, c) || 1; return { x: p.x + ((p.x - c.x) / d) * by * 1.3, z: p.z + ((p.z - c.z) / d) * by * 1.3 }; }); };

/** Tableros de los puentes: recintos con cota, barandillas y lo que por debajo queda demasiado bajo para pasar. */
const decks = BRIDGES.map((b) => {
  const run = (a, c, half, ya, yc) => {
    const len = dist(a, c);
    const [ux, uz] = [(c.x - a.x) / len, (c.z - a.z) / len];
    const [p, q] = [{ x: a.x - ux * half, z: a.z - uz * half }, { x: c.x + ux * half, z: c.z + uz * half }];
    return { poly: [[p, 1], [q, 1], [q, -1], [p, -1]].map(([o, s]) => ({ x: o.x + uz * half * s, z: o.z - ux * half * s })), a: { ...pack(a), y: ya }, b: { ...pack(c), y: yc } };
  };
  if (b.run) {
    // Viaducto de varios tramos: barandas por los dos costados y pilas en cada quiebro.
    const slabs = b.run.map(({ poly, axis: [a, c], y }) => ({ poly, a: { ...pack(a), y: y[0] }, b: { ...pack(c), y: y[1] } }));
    return { name: b.name, kind: 'road', lanes: b.lanes, slabs, rails: slabs.flatMap(({ poly }) => [[poly[0], poly[3]], [poly[1], poly[2]]]), piers: b.piers };
  }
  if (b.kind === 'road') {
    const [a, c] = b.axis;
    const len = dist(a, c);
    const [ux, uz] = [(c.x - a.x) / len, (c.z - a.z) / len];
    const poly = b.poly ?? [[0, 1], [0, -1], [len, -1], [len, 1]].map(([s, k]) => ({ x: a.x + ux * s + uz * b.wide * k, z: a.z + uz * s - ux * b.wide * k }));
    return { name: b.name, kind: 'road', lanes: b.lanes, slabs: [{ poly, a: { ...pack(a), y: b.y[0] }, b: { ...pack(c), y: b.y[1] } }], rails: [[poly[0], poly[3]], [poly[1], poly[2]]] };
  }
  const line = b.line.map(([x, z, y]) => ({ x, z, y }));
  const slabs = line.slice(1).map((p, i) => run(line[i], p, b.wide, line[i].y, p.y));
  // La baranda sigue los bordes de fuera; donde otro tramo sigue de largo, no hay.
  const inner = (p, own) => slabs.some((s, i) => i !== own && inside(p, s.poly) && toOutline(p, s.poly) > 0.06);
  const rails = [];
  slabs.forEach(({ poly }, own) => {
    const last = own === slabs.length - 1;
    for (const [p, q, open] of [[poly[0], poly[1]], [poly[2], poly[3]], [poly[1], poly[2], last], [poly[3], poly[0], own === 0]]) {
      if (open) continue;
      const n = Math.max(1, Math.round(dist(p, q) / 0.25));
      const spot = (k) => ({ x: p.x + ((q.x - p.x) * k) / n, z: p.z + ((q.z - p.z) * k) / n });
      let from = -1;
      for (let k = 0; k <= n; k += 1) {
        const free = k < n && !inner(spot(k + 0.5), own);
        if (free && from < 0) from = k;
        if (free || from < 0) continue;
        if (k - from > 1) rails.push([spot(from), spot(k)]);
        from = -1;
      }
    }
  });
  // Un apoyo cada diez metros, donde no estorbe a los coches.
  return { name: b.name, kind: b.kind, slabs, rails, ...(b.piers && { piers: b.piers }) };
});
const deckY = (s, p) => { const len2 = (s.b.x - s.a.x) ** 2 + (s.b.z - s.a.z) ** 2; const t = Math.max(0, Math.min(1, ((p.x - s.a.x) * (s.b.x - s.a.x) + (p.z - s.a.z) * (s.b.z - s.a.z)) / len2)); return s.a.y + (s.b.y - s.a.y) * t; };
(() => { for (const d of decks) {
  // Por debajo, donde no cabe una persona de pie, no se pasa.
  const low = [];
  for (const s of d.slabs) {
    const b = box(s.poly);
    const cells = [];
    for (let z = b.z0; z < b.z1; z += 0.8) for (let x = b.x0; x < b.x1; x += 0.8) { const p = { x: x + 0.4, z: z + 0.4 }; if (inside(p, s.poly) && deckY(s, p) - heightAt(p) < 2.3) cells.push([x, z]); }
    // Por filas: menos piezas.
    for (const z of new Set(cells.map((c) => c[1]))) { let run = null; for (const [x] of cells.filter((c) => c[1] === z)) { if (run && x - run[1] < 0.9) run[1] = x; else low.push(run = [x, x, z]); } }
  }
  d.low = low.map(([x0, x1, z]) => [round(x0), round(z), round(x1 + 0.8 - x0), 0.8]);
} })();
(() => { for (const d of decks.filter((o) => o.kind === 'foot')) d.span = d.slabs.map((s) => [s.a, s.b]); })();
const roadDecks = decks.filter((d) => d.kind === 'road');
/** ¿Pasa por encima un puente de coches? */
const underDeck = (p) => roadDecks.some((d) => d.slabs.some((s) => inside(p, s.poly)));
/** Calles que van por el tablero: abajo no dejan huella. */
const DECKED = new Set(BRIDGES.flatMap((b) => b.over ?? []));

/** Ortofoto del PNOA, por hojas. */
const SIDE = 512;
const PX = 0.5;
/** Las hojas se cuentan desde la primera esquina que tuvo el mapa, así que hacia el norte y hacia el oeste van en negativo. */
const SHEET_X = -736;
const SHEET_Z = -1216;
const firstX = Math.floor((TERRAIN.x0 - SHEET_X) / SIDE);
const across = Math.ceil((TERRAIN.x1 - SHEET_X) / SIDE) - firstX;
const first = Math.floor((TERRAIN.z0 - SHEET_Z) / SIDE);
const down = Math.ceil((TERRAIN.z1 - SHEET_Z) / SIDE) - first;
const sheets = await Promise.all(Array.from({ length: across * down }, async (_, k) => {
  const [i, j] = [(k % across) + firstX, Math.floor(k / across) + first];
  // Donde no hay detalle no hace falta foto.
  const [x, z] = [SHEET_X + i * SIDE, SHEET_Z + j * SIDE];
  if (!TERRAIN.rects.some((o) => o.x0 < x + SIDE && o.x1 > x && o.z0 < z + SIDE && o.z1 > z)) return null;
  const [e, n] = [ZERO.e + SHEET_X + i * SIDE, ZERO.n - SHEET_Z - j * SIDE];
  return readPng(Buffer.from(await cached(`${i < 0 ? `poniente-orto-${-i}_` : i ? `norte-orto-${i - 1}` : 'oeste-orto-0'}${j}.png`, `https://www.ign.es/wms-inspire/pnoa-ma?service=WMS&version=1.3.0&request=GetMap&layers=OI.OrthoimageCoverage&styles=&crs=EPSG:25829&bbox=${e},${n - SIDE},${e + SIDE},${n}&width=${SIDE / PX}&height=${SIDE / PX}&format=image/png`), 'latin1'));
}));
const photo = (p) => {
  const [u, v] = [Math.floor((p.x - SHEET_X - firstX * SIDE) / PX), Math.floor((p.z - SHEET_Z - first * SIDE) / PX)];
  const n = SIDE / PX;
  return (u >= 0 && v >= 0 && u < n * across && v < n * down && sheets[Math.floor(v / n) * across + Math.floor(u / n)]?.(u % n, v % n)) || [255, 255, 255];
};

/**
 * Verde de la ciudad: copas y césped según la foto, metro a metro. A pleno sol manda el verde; a la
 * sombra de una casa las copas siguen siendo menos azules que el suelo.
 */
const LAWN = { w: Math.floor(TERRAIN.x1 - TERRAIN.x0), h: Math.floor(TERRAIN.z1 - TERRAIN.z0) };
const [verdant, dusky] = (() => {
  // Mirar la foto entera lleva medio minuto: el resultado se guarda con las hojas.
  const covered = TERRAIN.rects.flatMap((o) => [o.x0, o.z0, o.x1, o.z1]).reduce((n, v) => (n * 31 + Math.round(v) + 65536) % 1e9, 7);
  const kept = join(CACHE, `verde-${TERRAIN.x0}-${TERRAIN.z0}-${LAWN.w}x${LAWN.h}-${covered}.bin`);
  if (existsSync(kept)) { const all = readFileSync(kept); return [all.subarray(0, all.length / 2), all.subarray(all.length / 2)]; }
  const raw = new Uint8Array(LAWN.w * LAWN.h);
  const dim = new Uint8Array(raw.length);
  for (let j = 0; j < LAWN.h; j += 1) for (let i = 0; i < LAWN.w; i += 1) {
    if (!within({ x: TERRAIN.x0 + i, z: TERRAIN.z0 + j }, TERRAIN)) continue;
    let [r, g, b] = [0, 0, 0];
    for (const v of [0.25, 0.75, 1.25]) for (const u of [0.25, 0.75, 1.25]) { const c = photo({ x: TERRAIN.x0 + i + u, z: TERRAIN.z0 + j + v }); r += c[0] / 9; g += c[1] / 9; b += c[2] / 9; }
    const sum = r + g + b;
    if (g > r && g > b && (sum < 285 || g - (r + b) / 2 > 4) || g - r > 4 && g - b > -6.5 && sum < 215) raw[j * LAWN.w + i] = 1;
    if (sum < 285) dim[j * LAWN.w + i] = 1;
  }
  // Una celda es verde si lo son casi todas las de alrededor: fuera coches, toldos y motas.
  const out = new Uint8Array(raw.length);
  for (let j = 1; j < LAWN.h - 1; j += 1) for (let i = 1; i < LAWN.w - 1; i += 1) {
    let n = 0;
    for (const v of [-1, 0, 1]) for (const u of [-1, 0, 1]) n += raw[(j + v) * LAWN.w + i + u];
    if (n > 4) out[j * LAWN.w + i] = 1;
  }
  writeFileSync(kept, Buffer.concat([out, dim]));
  return [out, dim];
})();
const lawnCell = (p) => Math.floor(p.z - TERRAIN.z0) * LAWN.w + Math.floor(p.x - TERRAIN.x0);
const isVerdant = (p) => within(p, TERRAIN, -1) && verdant[lawnCell(p)] === 1;
lap('foto');

/**
 * En los brazos nadie ha calcado los barrios a mano: es barrio lo que rodea a las casas y, en los polígonos,
 * la explanada gris de alrededor de las naves. Los solares y el campo tiran a pardo.
 */
async function barriosByPhoto() {
  const CELL = 2;
  const w = Math.ceil((TERRAIN.x1 - TERRAIN.x0) / CELL);
  const h = Math.ceil((TERRAIN.z1 - TERRAIN.z0) / CELL);
  const built = new Uint8Array(w * h);
  /** Naves, facultades y edificios públicos: en el campo, solo ellos tienen explanada; una caseta, no. */
  const large = new Uint8Array(w * h);
  for (const part of await cadastre('BuildingPart')) {
    if (Number(part.match(/numberOfFloorsAboveGround>(\d+)/)?.[1] ?? 0) < 1) continue;
    const v = part.match(/posList[^>]*>([^<]+)</)[1].trim().split(/\s+/).map(Number);
    const ring = Array.from({ length: v.length / 2 }, (_, i) => flat(v[i * 2], v[i * 2 + 1]));
    if (!isNew(ring[0]) || FERIAL.isRanch(ring[0]) || !within(ring[0], TERRAIN) || Math.abs(signedArea(ring)) < 40) continue;
    const b = box(ring);
    const roomy = Math.abs(signedArea(ring)) > 420;
    for (let z = b.z0; z < b.z1; z += CELL) for (let x = b.x0; x < b.x1; x += CELL) if (inside({ x, z }, ring) && within({ x, z }, TERRAIN)) { const c = Math.floor((z - TERRAIN.z0) / CELL) * w + Math.floor((x - TERRAIN.x0) / CELL); built[c] = 1; if (roomy) large[c] = 1; }
  }
  /** Celdas a menos de `r` metros de lo marcado (o de lo que falta por marcar). */
  const spread = (field, metres, of = 1) => {
    const n = Math.round(metres / CELL);
    const far = new Int16Array(field.length).fill(9999);
    for (let c = 0; c < field.length; c += 1) if (field[c] === of) far[c] = 0;
    for (let c = 0; c < far.length; c += 1) { const i = c % w; far[c] = Math.min(far[c], i ? far[c - 1] + 2 : 9999, c >= w ? far[c - w] + 2 : 9999, i && c >= w ? far[c - w - 1] + 3 : 9999, i < w - 1 && c >= w ? far[c - w + 1] + 3 : 9999); }
    for (let c = far.length - 1; c >= 0; c -= 1) { const i = c % w; far[c] = Math.min(far[c], i < w - 1 ? far[c + 1] + 2 : 9999, c < far.length - w ? far[c + w] + 2 : 9999, i < w - 1 && c < far.length - w ? far[c + w + 1] + 3 : 9999, i && c < far.length - w ? far[c + w - 1] + 3 : 9999); }
    const out = new Uint8Array(field.length);
    for (let c = 0; c < far.length; c += 1) out[c] = far[c] <= n * 2 ? 1 : 0;
    return out;
  };
  const close = spread(built, 7);
  const tight = spread(built, 2.5);
  const around = spread(built, 46);
  const apron = spread(large, 46);
  const grey = new Uint8Array(w * h);
  const brown = new Uint8Array(w * h);
  for (let c = 0; c < grey.length; c += 1) {
    if (!around[c] || built[c]) continue;
    const p = { x: TERRAIN.x0 + ((c % w) + 0.5) * CELL, z: TERRAIN.z0 + (Math.floor(c / w) + 0.5) * CELL };
    if (!isNew(p) || !within(p, TERRAIN) || within(p, MONTE.WILD) || (!apron[c] && isOpen(p))) continue;
    let [red, green, blue] = [0, 0, 0];
    for (const u of [-0.75, -0.25, 0.25, 0.75]) for (const v of [-0.75, -0.25, 0.25, 0.75]) { const q = photo({ x: p.x + u, z: p.z + v }); red += q[0]; green += q[1]; blue += q[2]; }
    // Hormigón, asfalto y grava son grises; la tierra y el pasto tiran a pardo, y lo verde ya va aparte.
    if (red - blue < red * 0.13 && green < red * 1.02 + 60) grey[c] = 1;
    if (red - blue > red * 0.15 && red + green + blue > 200 * 16) brown[c] = 1;
  }
  const town = new Uint8Array(w * h);
  for (let c = 0; c < town.length; c += 1) town[c] = grey[c] || (close[c] && (tight[c] || apron[c] || !isOpen({ x: TERRAIN.x0 + (c % w) * CELL, z: TERRAIN.z0 + Math.floor(c / w) * CELL })) ? 1 : 0);
  // Se cierran los huecos de hasta doce metros y se quitan las motas.
  const shut = spread(spread(town, 6), 6, 0).map((v) => 1 - v);
  const whole = spread(spread(shut, 4, 0).map((v) => 1 - v), 4);
  // Junto a colegios, facultades y bloques sueltos hay eras de tierra: si la foto las ve claras, mandan sobre el cierre.
  const bare = spread(built, 2.5);
  const earth = new Uint8Array(w * h);
  for (let j = 1; j < h - 1; j += 1) for (let i = 1; i < w - 1; i += 1) {
    if (!whole[j * w + i] || bare[j * w + i]) continue;
    let n = 0;
    for (const v of [-1, 0, 1]) for (const u of [-1, 0, 1]) n += brown[(j + v) * w + i + u];
    if (n > 5) earth[j * w + i] = 1;
  }
  const plots = spread(spread(earth, 3, 0).map((v) => 1 - v), 3);
  for (let c = 0; c < whole.length; c += 1) if (plots[c] && !bare[c]) whole[c] = 0;
  const rings = contours(Float32Array.from(whole), w, h, (i) => TERRAIN.x0 + (i + 0.5) * CELL, (j) => TERRAIN.z0 + (j + 0.5) * CELL).map((ring) => ({ ring, area: signedArea(ring) }));
  const sign = Math.sign(rings.reduce((m, o) => (Math.abs(o.area) > Math.abs(m.area) ? o : m)).area);
  const holes = rings.filter((o) => Math.sign(o.area) !== sign && Math.abs(o.area) > 260);
  const out = rings.filter((o) => Math.sign(o.area) === sign && Math.abs(o.area) > 200).map(({ ring }) => {
    const slim = (line) => { const far = line.reduce((m, p, i) => (dist(p, line[0]) > dist(line[m], line[0]) ? i : m), 0); return [...simplify(line.slice(0, far + 1), 1.1).slice(0, -1), ...simplify([...line.slice(far), line[0]], 1.1).slice(0, -1)]; };
    const poly = slim(ring);
    const all = [...poly];
    for (const hole of holes.filter((o) => inside(o.ring[0], ring))) { const inner = slim(hole.ring); if (inner.length > 3) all.push(...(all.length === poly.length ? [poly[0]] : []), ...inner, inner[0], poly[0]); }
    return all;
  });
  console.log('barrios vistos en la foto:', out.length, 'recintos,', out.reduce((n, p) => n + p.length, 0), 'vértices');
  return out;
}

const surfaces = [];
const paint = (kind, poly) => {
  const b = box(poly);
  if (TERRAIN.rects.some((o) => b.x1 > o.x0 && b.x0 < o.x1 && b.z1 > o.z0 && b.z0 < o.z1)) surfaces.push({ kind, poly: poly.map(pack) });
};
paint('paving', [{ x: TERRAIN.x0, z: TERRAIN.z0 }, { x: TERRAIN.x1, z: TERRAIN.z0 }, { x: TERRAIN.x1, z: TERRAIN.z1 }, { x: TERRAIN.x0, z: TERRAIN.z1 }]);
// Fuera de la muralla de levante, la ladera de la Ribera: tierra, huertas y olivos.
const SLOPE = ESTE.CAMPO;
const BARRIOS = [...ESTE.BARRIOS, ...LATE.BARRIOS, ...await barriosByPhoto()];
const barriosNear = gridOf(BARRIOS, (poly) => poly, 0, 64);
const inBarrio = (p) => barriosNear(p).some((poly) => inside(p, poly));
const rural = (p) => isNew(p) || inside(p, SLOPE) || LATE.CAMPO.some((poly) => inside(p, poly));
lap('barrios');
paint('field', SLOPE);
paint('field', COUNTRY);
(() => { for (const poly of LATE.CAMPO) paint('field', poly); })();
(() => { for (const poly of BARRIOS) paint('paving', poly); })();
(() => { for (const poly of [...PONIENTE.SOLARES, ...BRAZOS.SOLARES]) paint('field', poly); })();
/** Trozos de una vía que van por campo abierto, o los que no. Las calles con casas son calle también ahí. */
function stretches(w, wide) {
  if (w.tags.highway === 'residential') return wide ? [] : [w.line];
  const out = [];
  let run = [];
  w.line.slice(1).forEach((b, i) => {
    const a = w.line[i];
    const n = Math.max(1, Math.ceil(dist(a, b) / 12));
    for (let k = 0; k < n; k += 1) {
      const [p, q] = [k / n, (k + 1) / n].map((t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }));
      if (isOpen({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }) !== wide) { if (run.length) out.push(run); run = []; continue; }
      if (!run.length) run.push(p);
      run.push(q);
    }
  });
  if (run.length) out.push(run);
  return out;
}
// Toda calle de barrio tiene acera, también las que bordean el campo.
(() => { for (const w of roads) if (!ESTE.RURAL.test(w.tags.name ?? '') && ![...REPASO.SIN_ACERA, ...FERIAL.SIN_ACERA].includes(w.id) && !w.line.some(FERIAL.isRanch) && !DECKED.has(w.id) && w.line.some((p) => rural(p) || p.x > 700 && p.z > -80 && p.z < 420)) for (const line of stretches(w, false)) paint('paving', ribbon(line, w.left + 4.2, w.right + 4.2)); })();
// Las carreteras, en campo abierto, llevan una cuneta de tierra a cada lado: ni acera ni bordillo.
(() => { for (const w of roads) if (!DECKED.has(w.id)) for (const line of stretches(w, true)) paint('sand', ribbon(line, w.left + 1.5, w.right + 1.5)); })();
// En el polígono Ganadero y en el ferial, la calzada va entre dos cunetas de tierra.
(() => { for (const w of roads) if (FERIAL.SIN_ACERA.includes(w.id) || w.line.some(FERIAL.isRanch)) paint('sand', ribbon(w.line, w.left + 1.5, w.right + 1.5)); })();
(() => { for (const w of roads) if (MONTE.PAVED.includes(w.id)) paint('paving', ribbon(w.line, 0, w.right + 2.2)); })();
paint('field', SUR.YARD);
paint('soil', LABORAL.GARDEN);
(() => { for (const line of LABORAL.PATHS) paint('paving', ribbon(line, 1, 1)); })();
(() => { for (const poly of [LABORAL.PLAYGROUND, LABORAL.COURT]) paint('slabs', poly); })();
const closed = (w) => dist(w.line[0], w.line.at(-1)) < 0.1;
/** Calle de barrio de un solo carril, donde se aparca en línea si cabe. */
const oneLane = (w) => w.lanes === 1 && !w.both && (w.tags.highway === 'residential' || (/^(secondary|tertiary|unclassified)$/.test(w.tags.highway) && !w.twin && !/Avenida|Ronda/.test(w.tags.name ?? '')));
(() => { for (const w of ways.filter((o) => closed(o) && (/^(heath|scrub|grassland)$/.test(o.tags.natural ?? '') || /^(brownfield|orchard|construction|forest|meadow)$/.test(o.tags.landuse ?? '')))) paint('field', w.line.slice(0, -1)); })();
/** Parques de verdad, con tierra y arbolado: se pintan antes que sus caminos. */
const woods = ways.filter((w) => w.tags.leisure === 'park' && closed(w) && (SUR.WOODS.includes(w.id) || ESTE.WOODS.includes(w.id) || LATE.WOODS.includes(w.id) || /Parque (del Príncipe|Valhondo|El Refugio|Infantil San Blas)/.test(`${w.tags.name ?? ''} ${w.tags.designation ?? ''}`))).map((w) => ({ id: w.id, poly: w.line.slice(0, -1) }));
(() => { for (const w of woods) paint('field', w.poly); })();
const PASEO = 30824096;
const parks = ways.filter((w) => w.tags.leisure === 'park' && closed(w) && !woods.some((o) => o.id === w.id));
/** En los brazos hay parques que son un prado seco con sendas: se ve en la foto, porque tira a pardo. */
const meadows = new Set(parks.filter((w) => {
  if (!isNew(w.line[0])) return false;
  const b = box(w.line);
  let [all, grey] = [0, 0];
  for (let z = b.z0 + 1; z < b.z1; z += 2) for (let x = b.x0 + 1; x < b.x1; x += 2) if (inside({ x, z }, w.line)) { const c = photo({ x, z }); all += 1; if (c[0] - c[2] < c[0] * 0.13 && !isVerdant({ x, z })) grey += 1; }
  return grey < all * 0.6;
}));
(() => { for (const w of meadows) paint('field', w.line.slice(0, -1)); })();
/** Vías del tren y andenes. */
const tracks = ways.filter((w) => w.tags.railway === 'rail' && w.tags.tunnel !== 'yes').flatMap((w) => clipped(w.line).map((line) => ({ wired: w.tags.electrified === 'contact_line', over: Boolean(w.tags.bridge), line: simplify(line, 0.12) })));
const platforms = ways.filter((w) => w.tags.railway === 'platform' && closed(w)).map((w) => simplifyRing(w.line.slice(0, -1), 0.1));
(() => { for (const t of tracks.filter((o) => !o.over)) t.line.slice(1).forEach((p, i) => paint('sand', ribbon([t.line[i], p], 2.3, 2.3))); })();
(() => { for (const poly of platforms) paint('slabs', poly); })();
// Por donde solo se anda: losa o empedrado, de fachada a fachada.
const walks = ways.filter((o) => ['pedestrian', 'living_street', 'steps', 'footway', 'path', 'track', 'cycleway'].includes(o.tags.highway) || (DRIVABLE.has(o.tags.highway) && closedOff(o))).filter((o) => (o.tags.footway !== 'sidewalk' || woods.some((w) => LATE.WOODS.includes(w.id) && o.line.every((p) => inside(p, w.poly)))) && o.tags.footway !== 'crossing');
const woodsNear = gridOf(woods, (w) => w.poly, 0, 64);
const wild = (p) => woodsNear(p).some((w) => inside(p, w.poly)) || inside(p, COUNTRY) || rural(p) && !inBarrio(p);
const floorOf = (w) => (SETT.test(w.tags.surface ?? '') ? 'cobble' : w.tags.highway === 'track' && /asphalt|concrete|paved/.test(w.tags.surface ?? '') ? 'paving' : w.tags.highway === 'track' || DRIVABLE.has(w.tags.highway) && DIRT.test(w.tags.surface ?? '') || (/^(footway|path)$/.test(w.tags.highway) && !/asphalt|concrete|paving/.test(w.tags.surface ?? '') && wild(w.line[w.line.length >> 1])) ? 'sand' : w.tags.highway === 'cycleway' ? 'paving' : 'slabs');
(() => { for (const area of [true, false]) {
  for (const w of walks.filter((o) => (closed(o) && o.tags.area !== 'no' && (o.tags.area === 'yes' || o.tags.highway === 'pedestrian')) === area)) {
    const half = /^(footway|path|cycleway)$/.test(w.tags.highway) ? 1.3 : w.tags.highway === 'track' || DIRT.test(w.tags.surface ?? '') ? 1.7 : w.tags.highway === 'steps' ? 2 : 3.4;
    paint(floorOf(w), area ? w.line.slice(0, -1) : ribbon(w.line, half, half));
  }
} })();
(() => { for (const w of parks) if (!meadows.has(w)) paint(w.id === PASEO || w.id === 30824095 ? 'mosaic' : 'slabs', w.line.slice(0, -1)); })();
(() => { for (const w of ways.filter((o) => o.tags.leisure === 'playground' && closed(o))) paint('sand', w.line.slice(0, -1)); })();
(() => { for (const poly of ESTE.SAND) paint('sand', poly); })();
(() => { for (const poly of [HONDO.SLAB, HONDO.PLAZA]) paint('slabs', poly); })();
{
  // La línea del mapa abierto no siempre va por el medio: entre dos fachadas se corre hasta que quepa acera a los dos lados.
  const walls = [];
  for (const part of await cadastre('BuildingPart')) {
    if (Number(part.match(/numberOfFloorsAboveGround>(\d+)/)?.[1] ?? 0) < 1) continue;
    const v = part.match(/posList[^>]*>([^<]+)</)[1].trim().split(/\s+/).map(Number);
    const ring = Array.from({ length: v.length / 2 }, (_, i) => flat(v[i * 2], v[i * 2 + 1]));
    ring.slice(1).forEach((p, i) => { if (within(p, TERRAIN, -10)) walls.push([ring[i], p]); });
  }
  const near = gridOf(walls, (s) => s, 10);
  /** Metros hasta la primera fachada en una dirección. */
  const reach = (p, dx, dz) => near(p).reduce((best, [a, b]) => {
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const det = ex * dz - ez * dx;
    if (Math.abs(det) < 1e-6) return best;
    const t = (ex * (a.z - p.z) - ez * (a.x - p.x)) / det;
    const u = (dx * (a.z - p.z) - dz * (a.x - p.x)) / det;
    return t > -1.5 && t < best && u >= 0 && u <= 1 ? t : best;
  }, 99);
  const key = (p) => `${Math.round(p.x * 20)},${Math.round(p.z * 20)}`;
  // En varias pasadas: en un cruce tira cada calle hacia su sitio, y una sola lo deja a medias.
  for (let pass = 1; pass <= 4; pass += 1) {
  const pulls = new Map();
  for (const w of roads) {
    if (w.tags.junction || w.lanes > 2) continue;
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 3 || !within(a, TERRAIN)) continue;
      const n = { x: -(b.z - a.z) / len, z: (b.x - a.x) / len };
      const wants = [];
      // Si solo cabe una fila de coches, va del lado que ya es más ancho.
      let lean = 0;
      for (let k = 1; k < 10; k += 1) { const p = { x: a.x + ((b.x - a.x) * k) / 10, z: a.z + ((b.z - a.z) * k) / 10 }; const [right, left] = [reach(p, n.x, n.z), reach(p, -n.x, -n.z)]; if (left < 11.5 && right < 11.5) lean += left - right; }
      for (let k = 1; k < 10; k += 1) {
        const p = { x: a.x + ((b.x - a.x) * k) / 10, z: a.z + ((b.z - a.z) * k) / 10 };
        const [right, left] = [reach(p, n.x, n.z), reach(p, -n.x, -n.z)];
        const wide = left + right;
        if (left > 11.5 || right > 11.5 || wide < 3.4 || wide > 14) continue;
        // Donde se aparca a los dos lados, además, la mitad de la calle tiene que dar para una fila de coches.
        const row = oneLane(w) ? 4.8 - Math.min(w.left, w.right) : 0;
        const least = Math.min(Math.max(1.3, row), (wide - w.left - w.right) / 2);
        const [spareL, spareR] = [left - w.left, right - w.right];
        if (row && wide >= 8.1 && wide < 9.6) { wants.push({ k, want: lean >= 0 ? (left < 4.8 ? 4.8 - left : right < 3.1 ? right - 3.1 : 0) : right < 4.8 ? right - 4.8 : left < 3.1 ? 3.1 - left : 0 }); continue; }
        wants.push({ k, want: spareL < least ? least - spareL : spareR < least ? spareR - least : 0 });
      }
      if (wants.length < 3) continue;
      // Cada extremo mira su mitad: hay ejes que entran centrados y salen pegados a una fachada.
      const middle = (list) => { const s = list.map((o) => o.want).sort((p, q) => p - q); return Math.max(-3.4, Math.min(3.4, s[s.length >> 1])); };
      for (const [p, half] of [[a, wants.filter((o) => o.k <= 5)], [b, wants.filter((o) => o.k >= 5)]]) { const shift = middle(half.length > 1 ? half : wants); pulls.set(key(p), [...(pulls.get(key(p)) ?? []), { n, shift, len }]); }
    }
  }
  let moved = 0;
  const move = new Map();
  for (const [k, list] of pulls) {
    // Mínimos cuadrados: cada calle solo tira del cruce hacia sus lados.
    let [xx, xz, zz, x, z] = [0.05, 0, 0.05, 0, 0];
    for (const { n, shift } of list) { xx += n.x * n.x; xz += n.x * n.z; zz += n.z * n.z; x += n.x * shift; z += n.z * shift; }
    const det = xx * zz - xz * xz;
    const d = { x: (x * zz - z * xz) / det, z: (z * xx - x * xz) / det };
    const far = Math.hypot(d.x, d.z);
    if (far < 0.1) continue;
    const s = Math.min(1, 3.4 / far);
    move.set(k, { x: d.x * s, z: d.z * s });
    moved += 1;
  }
  const crossing = nodes.filter((n) => n.tags?.highway === 'crossing');
  for (const p of new Set([...roads.flatMap((w) => w.line), ...crossing])) { const d = move.get(key(p)); if (d) Object.assign(p, { x: p.x + d.x, z: p.z + d.z }); }
  console.log('nudos centrados entre fachadas:', moved, 'pasada', pass);
  }
}
for (const w of roads) if (process.env.CERCA) { const [x, z] = process.env.CERCA.split(',').map(Number); if (w.line.some((p, i) => i && toSegment({ x, z }, w.line[i - 1], p).d < 8)) console.log('CERCA', w.id, JSON.stringify(w.tags)); }
const asphalt = [];
const sett = new Set();
(() => { for (const w of ways.filter((o) => o.tags.highway === 'service' && !/parking_aisle/.test(o.tags.service ?? '') && o.tags.tunnel !== 'yes' && !/Parking/.test(o.tags.name ?? ''))) asphalt.push(ribbon(simplify(w.line, 0.3), 1.8, 1.8)); })();
(() => { for (const w of ways.filter((o) => CALCO.AISLES.includes(o.id))) asphalt.push(ribbon(simplify(w.line, 0.3), 4.3, 4.3)); })();
asphalt.push(...CALCO.ASPHALT, ...SUR.ASPHALT, ...LATE.ASPHALT, ...REHECHOS.ASPHALT);
/** Aparcamientos del sur con su recinto, y los pasillos por los que se reparten las plazas. */
const lots = ways.filter((w) => w.tags.amenity === 'parking' && !LATE.NO_LOT.includes(w.id) && closed(w) && !/street_side|underground|multi-storey|rooftop/.test(w.tags.parking ?? '') && fresh(w.line[0]) && w.line.some((p) => within(p, TERRAIN))).map((w) => w.line.slice(0, -1));
const aisles = ways.filter((w) => /parking_aisle/.test(w.tags.service ?? '') && w.tags.tunnel !== 'yes' && !FERIAL.isDirtLane(w) && w.line.some((p) => fresh(p) && within(p, TERRAIN)));
(() => { for (const poly of lots) asphalt.push(poly); })();
(() => { for (const w of aisles) asphalt.push(ribbon(simplify(w.line, 0.3), 3, 3)); })();
(() => { for (const w of roads) {
  asphalt.push(ribbon(w.line, w.left, w.right));
  // Las esquinas se redondean donde acaba cada tramo.
  for (const p of [w.line[0], w.line.at(-1)]) asphalt.push(disc(p, w.left));
} })();
(() => {
  // Donde se juntan varias calles quedan triángulos de acera de un palmo: no son isletas, son huecos entre tiras.
  const CELL = 0.5;
  const LEAST_M2 = 12;
  const cols = Math.ceil((TERRAIN.x1 - TERRAIN.x0) / CELL);
  const rows = Math.ceil((TERRAIN.z1 - TERRAIN.z0) / CELL);
  const taken = new Uint8Array(cols * rows);
  for (const poly of asphalt) {
    const b = box(poly);
    for (let j = Math.max(0, Math.floor((b.z0 - TERRAIN.z0) / CELL)); j < Math.min(rows, Math.ceil((b.z1 - TERRAIN.z0) / CELL)); j += 1) {
      const z = TERRAIN.z0 + (j + 0.5) * CELL;
      // Por aspas en vez de por pares, que las tiras se cruzan consigo mismas en las curvas cerradas.
      const cuts = [];
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; if (p.z <= z !== q.z <= z) cuts.push([p.x + ((z - p.z) * (q.x - p.x)) / (q.z - p.z), q.z > p.z ? 1 : -1]); });
      cuts.sort((m, n) => m[0] - n[0]);
      let turns = 0;
      cuts.forEach(([x, turn], k) => {
        turns += turn;
        if (turns !== 0 && k + 1 < cuts.length) for (let i = Math.max(0, Math.ceil((x - TERRAIN.x0) / CELL - 0.5)); i < Math.min(cols, (cuts[k + 1][0] - TERRAIN.x0) / CELL - 0.5); i += 1) taken[j * cols + i] = 1;
      });
    }
  }
  let filled = 0;
  for (let start = 0; start < taken.length; start += 1) {
    if (taken[start]) continue;
    // Lo grande se deja en cuanto se ve que lo es: 3 es «de los grandes».
    const cells = [start];
    taken[start] = 2;
    let edge = false;
    for (let k = 0; k < cells.length; k += 1) {
      const [i, j] = [cells[k] % cols, Math.floor(cells[k] / cols)];
      if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1 || cells.length * CELL * CELL > LEAST_M2) { edge = true; break; }
      for (const n of [cells[k] - 1, cells[k] + 1, cells[k] - cols, cells[k] + cols]) if (!taken[n]) { taken[n] = 2; cells.push(n); } else if (taken[n] === 3) edge = true;
      if (edge) break;
    }
    if (edge || cells.length * CELL * CELL > LEAST_M2) { for (const c of cells) taken[c] = 3; continue; }
    const pts = cells.flatMap((c) => { const [x, z] = [TERRAIN.x0 + (c % cols) * CELL, TERRAIN.z0 + Math.floor(c / cols) * CELL]; const o = 0.4; return [{ x: x - o, z: z - o }, { x: x + CELL + o, z: z - o }, { x: x + CELL + o, z: z + CELL + o }, { x: x - o, z: z + CELL + o }]; }).sort((m, n) => m.x - n.x || m.z - n.z);
    const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h.at(-1).x - h.at(-2).x) * (p.z - h.at(-2).z) - (h.at(-1).z - h.at(-2).z) * (p.x - h.at(-2).x) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); };
    const hull = [...half(pts), ...half([...pts].reverse())];
    asphalt.push(hull);
    filled += 1;
  }
  console.log('huecos de acera entre calles rellenos:', filled);
})();
// Tramo sin firme anotado en una plaza empedrada: como el resto de la plaza.
(() => { for (const w of roads.filter((o) => REPASO.ADOQUINADAS.includes(o.id) || SETT.test(o.tags.surface ?? '') || (!o.tags.surface && o.tags.name && roads.some((q) => q.tags.name === o.tags.name && SETT.test(q.tags.surface ?? ''))))) sett.add(w); })();
(() => {
  // Lo que solo toca calles adoquinadas (la vía de servicio de una plaza, el hueco entre dos calles) va de adoquín.
  const lines = (list) => gridOf(list.map((w) => ribbon(w.line, w.left, w.right)), (poly) => poly, 1);
  const [paved, plain] = [lines([...sett]), lines(roads.filter((w) => !sett.has(w)))];
  const touches = (poly, by) => poly.some((p) => by(p).some((o) => inside(p, o) || toOutline(p, o) < 0.6));
  for (const poly of asphalt) paint(touches(poly, paved) && !touches(poly, plain) ? 'setts' : 'asphalt', poly);
})();
(() => {
  // El ferial: las calles de tierra de los aparcamientos, las de asfalto del recinto, sus explanadas y las pistas de arena del hípico.
  const lanes = ways.filter((w) => w.tags.highway === 'service' && w.line.some(FERIAL.isFair));
  for (const w of lanes) if (w.tags.surface !== 'asphalt') paint('sand', ribbon(w.line, 2.1, 2.1));
  for (const poly of FERIAL.YARDS) paint('asphalt', poly);
  for (const poly of FERIAL.GREEN) paint('field', poly);
  for (const w of lanes) if (w.tags.surface === 'asphalt') paint('asphalt', ribbon(w.line, 3.2, 3.2));
  for (const poly of FERIAL.ARENA) paint('sand', poly);
})();
(() => { for (const w of sett) paint('setts', ribbon(w.line, w.left, w.right)); })();
(() => { for (const p of pools) paint('slabs', p.kind === 'estanque' ? p.poly : grown(p.poly, p.kind === 'piscina' ? 1.6 : 0.9)); })();
(() => { for (const c of courts) paint(c.grass ? 'soil' : 'paving', c.poly); })();
(() => { for (const poly of SUR.DRY) paint('field', poly); })();
(() => { for (const poly of [...SUR.DIRT, ...LATE.DIRT]) paint('sand', poly); })();
for (const { x, z, w, d, angle } of TRACKS) { const [a, b] = [(w - d) / 2, d / 2 - 9.8]; paint('soil', [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => ({ x: x + Math.cos(angle) * u + Math.sin(angle) * v, z: z - Math.sin(angle) * u + Math.cos(angle) * v }))); }
paint('slabs', disc(BULLRING, BULLRING.r + 1.6, 40));
paint('sand', disc(BULLRING, BULLRING.r * 0.7, 40));
// Isletas y rotondas, por encima de la calzada.
const greens = ways.filter((w) => closed(w) && (w.tags.landuse === 'grass' || w.tags.landuse === 'village_green' && !w.tags.name || w.tags.leisure === 'garden')).map((w) => ({ id: w.id, poly: simplifyRing(w.line.slice(0, -1), 0.15) }));
(() => { for (const g of greens) paint('soil', g.poly); })();

let asphaltNear = gridOf(asphalt, (poly) => poly, 2);
const onRoad = (p, margin = 0) => asphaltNear(p).some((poly) => inside(p, poly) || (margin > 0 && toOutline(p, poly) < margin));
const paseo = parks.find((w) => w.id === PASEO);
const onRing = (p, margin = 0) => dist(p, BULLRING) < BULLRING.r + margin;
const parksNear = gridOf(parks, (w) => w.line, 0, 64);
const inPark = (p) => parksNear(p).some((w) => inside(p, w.line));
let greensNear = gridOf(greens, (g) => g.poly);
const onGreen = (p) => greensNear(p).some((g) => inside(p, g.poly));

// ---------------------------------------------------------------- edificios

async function cadastre(type) {
  if (!cadastre.read?.has(type)) (cadastre.read ??= new Map()).set(type, await readCadastre(type));
  return cadastre.read.get(type);
}
async function readCadastre(type) {
  const cut = (from, to, k, n) => Math.round(from - 20 + ((to - from + 40) * k) / n);
  const sheets = (await Promise.all(STRIPS.map(async (strip) => {
    const a = utm(strip.s, strip.w);
    const b = utm(strip.n, strip.e);
    const own = [];
    for (let i = 0; i < strip.x; i += 1) {
      for (let j = 0; j < strip.z; j += 1) {
        own.push(await cached(`${strip.name}-${type}-${i}${j}.xml`, `https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2&request=getfeature&typenames=bu:${type}&srsname=EPSG::25829&bbox=${[cut(a.e, b.e, i, strip.x), cut(a.n, b.n, j, strip.z), cut(a.e, b.e, i + 1, strip.x), cut(a.n, b.n, j + 1, strip.z)].join()}`));
      }
    }
    return own;
  }))).flat();
  // Lo que cae entre dos cuadros viene repetido.
  const seen = new Set();
  return sheets.flatMap((xml) => xml.split(`<bu-ext2d:${type} `).slice(1)).filter((item) => {
    const id = item.match(/gml:id="([^"]+)"/)[1];
    return !seen.has(id) && seen.add(id);
  });
}
/** Año de construcción de cada parcela. */
const fiches = await cadastre('Building');
const years = new Map(fiches.map((b) => [b.match(/gml:id="ES\.SDGC\.BU\.([^_"]+)/)[1], Number(b.match(/beginning>(\d{4})/)?.[1] ?? 1970)]));
/** Uso de cada parcela y viviendas que tiene. */
const uses = new Map(fiches.map((b) => [b.match(/gml:id="ES\.SDGC\.BU\.([^_"]+)/)[1], { use: b.match(/currentUse>([^<]+)/)?.[1] ?? '', homes: Number(b.match(/numberOfDwellings>(\d+)/)?.[1] ?? 1) }]));
const parcels = new Map();
for (const part of await cadastre('BuildingPart')) {
  const parcel = part.match(/gml:id="ES\.SDGC\.BU\.([^_"]+)/)[1];
  const floors = Number(part.match(/numberOfFloorsAboveGround>(\d+)/)?.[1] ?? 0);
  if (floors < 1) continue;
  const rings = [...part.matchAll(/posList[^>]*>([^<]+)</g)].map((m) => {
    const v = m[1].trim().split(/\s+/).map(Number);
    return Array.from({ length: v.length / 2 - 1 }, (_, i) => flat(v[i * 2], v[i * 2 + 1]));
  });
  const outer = rings[0];
  if (!outer.some((p) => within(p, TERRAIN, -3))) continue;
  if (!parcels.has(parcel)) parcels.set(parcel, []);
  parcels.get(parcel).push({ floors, rings });
}

/** Une recintos que comparten lados: los lados repetidos se anulan y quedan los contornos. */
function union(polys, voids = []) {
  const key = (p) => `${Math.round(p.x * 50)},${Math.round(p.z * 50)}`;
  const all = [...polys, ...voids].flat();
  const edges = new Map();
  for (const poly of [...polys, ...voids]) {
    const ring = signedArea(poly) > 0 === !voids.includes(poly) ? poly : [...poly].reverse();
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      // Vértices de otros recintos que caen en este lado.
      const cuts = all.map((p) => ({ p, s: toSegment(p, a, b) })).filter(({ s }) => s.d < 0.03 && s.t > 1e-3 && s.t < 1 - 1e-3).sort((m, n) => m.s.t - n.s.t).map(({ p }) => p);
      const chain = [a, ...cuts, b];
      for (let k = 0; k + 1 < chain.length; k += 1) {
        const from = key(chain[k]);
        const to = key(chain[k + 1]);
        if (from === to) continue;
        const back = `${to}|${from}`;
        if (edges.has(back)) edges.delete(back);
        else edges.set(`${from}|${to}`, { from, to, at: chain[k] });
      }
    });
  }
  const next = new Map();
  for (const e of edges.values()) next.set(e.from, [...(next.get(e.from) ?? []), e]);
  const rings = [];
  for (;;) {
    const first = [...next.values()].find((list) => list.length > 0)?.[0];
    if (!first) break;
    const ring = [];
    for (let e = first; e;) {
      ring.push(e.at);
      const list = next.get(e.from);
      list.splice(list.indexOf(e), 1);
      if (e.to === first.from) break;
      e = next.get(e.to)?.[0];
    }
    if (ring.length > 2) rings.push(ring);
  }
  // Manzana con patio: el patio se queda abierto, y la manzana se parte en dos por donde menos muro corta.
  const yards = rings.filter((o) => signedArea(o) < -90);
  return rings.filter((o) => signedArea(o) > 0).flatMap((ring) => opened(ring, yards));
}
function opened(ring, yards) {
  const own = yards.filter((o) => inside({ x: (o[0].x + o[1].x) / 2, z: (o[0].z + o[1].z) / 2 }, ring)).sort((a, b) => signedArea(a) - signedArea(b));
  if (own.length === 0) return [ring];
  const c = { x: own[0].reduce((s, p) => s + p.x, 0) / own[0].length, z: own[0].reduce((s, p) => s + p.z, 0) / own[0].length };
  // Desde el centro del patio, cada rumbo da un corte: de su último muro a la primera fachada, si no pisa nada más.
  const hits = (o, ux, uz) => o.flatMap((a, i) => {
    const b = o[(i + 1) % o.length];
    const [u, v] = [(a.x - c.x) * uz - (a.z - c.z) * ux, (b.x - c.x) * uz - (b.z - c.z) * ux];
    if (u > 0 === v > 0) return [];
    const at = { x: a.x + ((b.x - a.x) * u) / (u - v), z: a.z + ((b.z - a.z) * u) / (u - v) };
    const s = (at.x - c.x) * ux + (at.z - c.z) * uz;
    return s > 0 ? [{ i, at, s }] : [];
  }).sort((a, b) => a.s - b.s);
  const cuts = Array.from({ length: 72 }, (_, k) => {
    const [ux, uz] = [Math.cos((k * Math.PI) / 36 + 0.013), Math.sin((k * Math.PI) / 36 + 0.013)];
    const y = hits(own[0], ux, uz).at(-1);
    const x = y && hits(ring, ux, uz).find((o) => o.s > y.s);
    return x && !own.slice(1).some((o) => hits(o, ux, uz).some((h) => h.s > y.s && h.s < x.s)) ? { k, x, y, len: x.s - y.s } : null;
  }).filter(Boolean);
  let best = null;
  for (const m of cuts) for (const n of cuts) if (n.k - m.k >= 24 && n.k - m.k <= 48 && (!best || m.len + n.len < best[0].len + best[1].len)) best = [m, n];
  if (!best) return [ring];
  const arc = (o, from, to) => { const out = [from.at]; for (let i = (from.i + 1) % o.length; ; i = (i + 1) % o.length) { out.push(o[i]); if (i === to.i) break; } return [...out, to.at]; };
  opened.count = (opened.count ?? 0) + 1;
  const [m, n] = best;
  return [[m, n], [n, m]].map(([p, q]) => [...arc(ring, p.x, q.x), ...arc(own[0], q.y, p.y)]).flatMap((half) => opened(half, own.slice(1)));
}

const TALL = 3;
let blocks = [];
(() => { for (const [parcel, parts] of parcels) {
  // Los cuerpos bajos van juntos; de los altos, cada altura por su lado: una torre sobre un cuerpo de tres plantas son dos volúmenes.
  const tiers = [parts.filter((p) => p.floors < TALL)];
  for (const p of parts.filter((q) => q.floors >= TALL).sort((m, n) => m.floors - n.floors)) {
    const last = tiers.length > 1 ? tiers.at(-1) : null;
    if (last && p.floors - last[0].floors < 2) last.push(p);
    else tiers.push([p]);
  }
  // Un casetón o un ático pequeño no hace volumen aparte.
  const reach = (list) => list.reduce((s, p) => s + Math.abs(signedArea(p.rings[0])), 0);
  for (let i = tiers.length - 1; i > 1; i -= 1) if (reach(tiers[i]) < 60 || reach(tiers[i - 1]) < 60) tiers[i - 1].push(...tiers.splice(i, 1)[0]);
  for (const group of tiers) {
    if (group.length === 0) continue;
    for (const ring of union(group.map((p) => p.rings[0]), group.flatMap((p) => p.rings.slice(1).filter((o) => Math.abs(signedArea(o)) > 90)))) {
      if (signedArea(ring) < 14) continue;
      const poly = simplifyRing(ring, 0.7);
      if (poly.length < 3 || signedArea(poly) < 14) continue;
      // Plantas: las que ocupan más superficie dentro de ese contorno.
      const votes = new Map();
      for (const p of group) {
        const c = { x: p.rings[0].reduce((s, q) => s + q.x, 0) / p.rings[0].length, z: p.rings[0].reduce((s, q) => s + q.z, 0) / p.rings[0].length };
        if (inside(c, ring)) votes.set(p.floors, (votes.get(p.floors) ?? 0) + Math.abs(signedArea(p.rings[0])));
      }
      const floors = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? group[0].floors;
      blocks.push({ parcel, floors, poly });
    }
  }
} })();
console.log('manzanas abiertas por el patio:', opened.count ?? 0);
(() => { for (const [id, floors] of [...SUR.MISSING, ...REPASO.MISSING, ...FERIAL.MISSING]) {
  const w = ways.find((o) => o.id === id);
  if (!w) { console.log('edificio que ya no está en el mapa:', id); continue; }
  const ring = simplifyRing(w.line.slice(0, -1), 0.4);
  if (ring.every((p) => within(p, TERRAIN, -4))) blocks.push({ parcel: `osm${id}`, floors, poly: signedArea(ring) > 0 ? ring : ring.reverse() });
} })();
(() => {
  // En el norte, lo que el Catastro no trae y el mapa abierto sí: las calles de nichos del cementerio, alguna nave y una ruina.
  const built = gridOf(blocks, (b) => b.poly, 0);
  let extra = 0;
  for (const w of ways.filter((o) => ALTO.EXTRA.test(o.tags.building ?? '') && o.line.length > 3 && o.line.every((p) => (p.z < ALTO.EXTRA_Z || isNew(p)) && within(p, TERRAIN, -4)))) {
    const poly = simplifyRing(w.line.slice(0, -1), 0.3);
    if (poly.length < 3 || Math.abs(signedArea(poly)) < 14) continue;
    const b = box(poly);
    let [all, hit] = [0, 0];
    for (let x = b.x0 + 0.5; x < b.x1; x += 1) for (let z = b.z0 + 0.5; z < b.z1; z += 1) if (inside({ x, z }, poly)) { all += 1; if (built({ x, z }).some((o) => inside({ x, z }, o.poly))) hit += 1; }
    if (hit > all * 0.12) continue;
    blocks.push({ parcel: `osm${w.id}`, floors: Number(w.tags['building:levels']) || 1, poly: signedArea(poly) > 0 ? poly : poly.reverse() });
    extra += 1;
  }
  console.log('edificios del mapa abierto que no trae el Catastro:', extra);
})();
/** Fincas que se quitan: guardan su puesto en la lista para que las demás conserven su número. */
const holes = [];
for (const [x, z, edit] of REHECHOS.EDITS) {
  const b = blocks.find((o) => inside({ x, z }, o.poly));
  if (!b) throw new Error(`Sin finca que rehacer en ${x}, ${z}`);
  if (edit.gone) {
    holes.push({ b: Object.assign(b, edit), next: blocks[blocks.indexOf(b) + 1] });
    blocks.splice(blocks.indexOf(b), 1);
    continue;
  }
  Object.assign(b, edit, edit.poly && { poly: signedArea(edit.poly) > 0 ? edit.poly : [...edit.poly].reverse() });
}
// Lo que cubre una marquesina no es un edificio: se levanta aparte, y la tienda de al lado va en `SEEN`.
blocks = blocks.filter((b) => ![...SUR.CANOPIES, ...LATE.CANOPIES].some((c) => inside({ x: c.poly.reduce((n, p) => n + p.x, 0) / c.poly.length, z: c.poly.reduce((n, p) => n + p.z, 0) / c.poly.length }, b.poly)));
blocks = blocks.filter((b) => !inside(middleOf(b.poly), LABORAL.AREA) && ![...LATE.NOT_BUILT, ...EMBLEMAS.NOT_BUILT].some((p) => inside(p, b.poly)) && !CAMPUS.CLEARED.some((c) => b.floors <= c.floors && inside(middleOf(b.poly), c.poly)));
(() => { for (const { poly, ...own } of [...SUR.SEEN, ...LATE.SEEN, ...REPASO.SEEN, ...EMBLEMAS.SEEN]) blocks.push({ parcel: 'foto', ...own, poly: signedArea(poly) > 0 ? poly : [...poly].reverse() }); })();
(() => {
  // Una pista a ras de suelo que el Catastro da por construida no es una casa; y la que está en una azotea o la piscina cubierta no se dibujan en el suelo.
  const share = (a, b) => { const o = box(a); let [all, hit] = [0, 0]; for (let x = o.x0 + 0.5; x < o.x1; x += 1) for (let z = o.z0 + 0.5; z < o.z1; z += 1) if (inside({ x, z }, a)) { all += 1; if (inside({ x, z }, b)) hit += 1; } return hit / (all || 1); };
  const near = gridOf(blocks, (b) => b.poly, 1);
  const gone = new Set();
  for (const list of [courts, pools]) for (let i = list.length - 1; i >= 0; i -= 1) {
    const { poly } = list[i];
    const under = new Set([...poly, middleOf(poly)].flatMap((p) => near(p)));
    for (const b of under) {
      if (gone.has(b) || share(poly, b.poly) < 0.4) continue;
      if (list === courts && b.floors === 1 && share(b.poly, poly) > 0.7) { gone.add(b); continue; }
      console.log('bajo techo:', list[i].kind, pack(middleOf(poly)));
      list.splice(i, 1);
      break;
    }
  }
  console.log('pistas que constaban como casa:', gone.size);
  blocks = blocks.filter((b) => !gone.has(b));
})();
// Lo bajo que queda dentro de un bloque alto no se ve.
(() => { for (const b of blocks) b.box = box(b.poly); })();
const over = gridOf(blocks, (b) => b.poly, 0.5);
blocks = blocks.filter((b) => !over(b.poly[0]).some((o) => o !== b && o.floors > b.floors && b.poly.every((p) => inside(p, o.poly) || toOutline(p, o.poly) < 0.4)));
// Ni quioscos ni templetes: esos van modelados a mano.
blocks = blocks.filter((b) => !b.poly.every((p) => inPark(p)));
// La plaza de toros se levanta aparte.
blocks = blocks.filter((b) => !onRing({ x: b.poly.reduce((s, q) => s + q.x, 0) / b.poly.length, z: b.poly.reduce((s, q) => s + q.z, 0) / b.poly.length }, 1.5));

// ------------------------------------------------------------ piezas con nombre

const outline = (id) => {
  const ring = simplifyRing(ways.find((w) => w.id === id).line.slice(0, -1), 0.4);
  return signedArea(ring) > 0 ? ring : ring.reverse();
};
/** Cuadrado de lado `side` girado para que un lado siga el rumbo `angle`. */
const square = (c, side, angle) => {
  const [u, v] = [{ x: Math.cos(angle) * side / 2, z: Math.sin(angle) * side / 2 }, { x: -Math.sin(angle) * side / 2, z: Math.cos(angle) * side / 2 }];
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: c.x + u.x * a + v.x * b, z: c.z + u.z * a + v.z * b }));
  return signedArea(ring) > 0 ? ring : ring.reverse();
};
/** Cuadrado con una esquina en `p`, un lado hacia `q` y el resto del lado de `inner`. */
const corner = (p, q, inner, side) => {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [ux, uz] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
  const s = (inner[0] - p[0]) * -uz + (inner[1] - p[1]) * ux > 0 ? 1 : -1;
  const ring = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ({ x: p[0] + (ux * a - uz * s * b) * side, z: p[1] + (uz * a + ux * s * b) * side }));
  return signedArea(ring) > 0 ? ring : ring.reverse();
};
const node = (id) => nodes.find((n) => n.id === id);
/** Rumbo de la muralla de poniente, de la torre de Bujaco al foro de los Balbos. */
const RAMPART = Math.atan2(-20.2, -13.4) - 0.029;
const special = [
  { style: 'townhall', floors: 2, high: 13.5, poly: outline(22358108) },
  { style: 'tower', floors: 1, high: 25, poly: outline(385037728) },
  { style: 'chapel', crown: 'porch', floors: 1, high: 6.2, poly: outline(568471701) },
  { style: 'theatre', floors: 2, high: 12, poly: outline(385030732) },
  { style: 'tower', floors: 1, high: 16, poly: square(node(5856037679), 7, RAMPART) },
  { style: 'tower', floors: 1, high: 17, poly: square(node(2408675382), 7.5, RAMPART) },
  { style: 'belfry', crown: 'finials', floors: 1, high: 20, poly: square({ x: 362, z: -341.5 }, 7.5, Math.atan2(12, -8)) },
  // Campanarios: la concatedral, las dos torres blancas de San Francisco Javier, San Mateo y Santiago.
  { style: 'belfry', crown: 'finials', floors: 1, high: 25, poly: corner([648.1, -480.1], [656, -488.8], [660, -475], 8) },
  { style: 'belfry', crown: 'spire', floors: 1, high: 22, poly: corner([640.4, -390.1], [658, -380.8], [636, -370], 5.6) },
  { style: 'belfry', crown: 'spire', floors: 1, high: 22, poly: corner([658.2, -380.7], [640.6, -390.1], [636, -370], 5.6) },
  { style: 'belfry', crown: 'finials', floors: 1, high: 21, poly: corner([578.9, -323.3], [592.2, -315], [596, -335], 7) },
  { style: 'belfry', crown: 'finials', floors: 1, high: 23, poly: corner([723.3, -661.5], [733.3, -669.5], [745, -665], 6.5) },
  // Casa de Toledo-Moctezuma, con su torre de cúpula.
  { style: 'belfry', crown: 'dome', floors: 1, high: 18, poly: corner([638.9, -559], [626, -570], [630, -582], 8) },
  { style: 'tower', floors: 1, high: 24, poly: outline(1239507133) },
  { style: 'tower', crown: 'round', floors: 1, high: 17, poly: outline(467504814) },
  { style: 'tower', floors: 1, high: 14, poly: outline(978693971) },
  { style: 'tower', crown: 'adobe', floors: 1, high: 11, poly: outline(547024032) },
  { style: 'tower', crown: 'adobe', floors: 1, high: 9, poly: outline(385037715) },
  { style: 'tower', crown: 'adobe', floors: 1, high: 11, poly: disc(node(777395949), 4.2, 8) },
  { style: 'tower', floors: 1, high: 15, poly: square(node(2408674671), 7, RAMPART) },
];
(() => { for (const w of ways.filter((o) => o.tags.amenity === 'place_of_worship' && o.tags.building && ![568471701, 312890715].includes(o.id) && closed(o))) {
  if (!w.line.every((p) => within(p, TERRAIN, -4))) continue;
  const poly = outline(w.id);
  const small = /Ermita/.test(w.tags.name ?? '');
  const bells = [385037720, 385037721, 759878874].includes(w.id);
  special.push({ style: small ? 'chapel' : 'church', floors: 1, high: small ? 7 : w.id === 385037720 ? 9.5 : 13.5, poly, ...(bells ? { crown: 'gable' } : {}) });
} })();
const centroid = (poly) => ({ x: poly.reduce((s, q) => s + q.x, 0) / poly.length, z: poly.reduce((s, q) => s + q.z, 0) / poly.length });
/** Parte de `poly` que pisa `other`, por muestreo. */
const overlap = (poly, other) => {
  const b = box(poly);
  let all = 0;
  let hit = 0;
  for (let x = b.x0 + 0.5; x < b.x1; x += 1) for (let z = b.z0 + 0.5; z < b.z1; z += 1) if (inside({ x, z }, poly)) { all += 1; if (inside({ x, z }, other)) hit += 1; }
  return all ? hit / all : 0;
};
blocks = blocks.filter((b) => !special.some((s) => { const c = centroid(s.poly); return dist(c, centroid(b.poly)) < 60 && overlap(b.poly, s.poly) > 0.45; }));
blocks.push(...special.map((s, i) => ({ parcel: `pieza-${i}`, ...s })));
// Lienzos de la muralla, con el hueco del Arco de la Estrella; las casas adosadas la tapan.
(() => {
  const rampart = ways.find((w) => w.id === 62237628).line;
  const nearest = (lat, lon) => rampart.reduce((a, b) => (dist(b, ground(lat, lon)) < dist(a, ground(lat, lon)) ? b : a));
  const door = rampart.indexOf(nearest(39.474918, -6.370955));
  const toward = (a, b, d) => ({ x: a.x + ((b.x - a.x) * d) / dist(a, b), z: a.z + ((b.z - a.z) * d) / dist(a, b) });
  const [before, gate, after] = [rampart[door - 1], rampart[door], rampart[door + 2]];
  // Hueco de siete metros para el arco.
  const runs = [[toward(gate, before, 3.4), before], [toward(gate, rampart[door + 2], 3.4), ...rampart.slice(door + 2, door + 5), ...rampart.slice(-4)]];
  console.log('arco en', pack(gate), 'rumbo de la muralla', round(Math.atan2(before.z - after.z, before.x - after.x)));
  const near = gridOf(blocks, (b) => b.poly);
  const taken = (p) => near(p).some((b) => inside(p, b.poly));
  for (const run of runs) {
    for (let i = 1; i < run.length; i += 1) {
      const [a, b] = [run[i - 1], run[i]];
      const n = Math.max(1, Math.round(dist(a, b) / 2));
      const at = (k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
      let from = -1;
      for (let k = 0; k <= n; k += 1) {
        const free = k < n && !taken(at(k + 0.5));
        if (free && from < 0) from = k;
        if (free || from < 0) continue;
        if (k - from >= 2) {
          const poly = ribbon([at(from), at(k)], 1.1, 1.1);
          blocks.push({ parcel: 'muralla', style: 'rampart', floors: 1, high: 8.5, poly: signedArea(poly) > 0 ? poly : poly.reverse() });
        }
        from = -1;
      }
    }
  }
})();
(() => {
  // Lienzos de levante, de tapial y mampostería, con hueco donde los cruza una calle.
  const near = gridOf(blocks, (b) => b.poly);
  const ways2 = ways.filter((w) => w.tags.highway && w.tags.footway !== 'sidewalk');
  const crossed = (p) => ways2.some((w) => w.line.some((q, i) => i > 0 && dist(q, p) < 200 && toSegment(p, w.line[i - 1], q).d < 2.6));
  for (const id of [62250091, 848967840, 385037711, 889150257]) {
    const line = ways.find((w) => w.id === id).line;
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1], line[i]];
      const n = Math.max(1, Math.round(dist(a, b) / 1.5));
      const at = (k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
      let from = -1;
      for (let k = 0; k <= n; k += 1) {
        const free = k < n && !near(at(k + 0.5)).some((o) => inside(at(k + 0.5), o.poly)) && !crossed(at(k + 0.5)) && dist(at(k + 0.5), { x: 755.6, z: -374.4 }) > 4.4;
        if (free && from < 0) from = k;
        if (from < 0 || (free && k - from < 6)) continue;
        if (k > from) {
          const poly = ribbon([at(from), at(k)], 0.9, 0.9);
          blocks.push({ parcel: 'muralla', style: 'rampart', floors: 1, high: 6.5, poly: signedArea(poly) > 0 ? poly : poly.reverse(), ...(id === 848967840 || id === 889150257 ? { crown: 'adobe' } : {}) });
        }
        from = free ? k : -1;
      }
    }
  }
})();
/** Recinto amurallado y, dentro, la judería vieja: casas bajas y encaladas. */
const INTRAMUROS = [[531, -435], [550, -487], [567, -489], [591, -526], [609, -560], [646, -563], [664, -590], [700, -563], [748, -529], [779, -499], [790, -486], [756, -378], [752, -321], [746, -250], [705, -225], [690, -205], [645, -172], [622, -180], [560, -205], [541, -240], [545, -300], [541, -380]].map(([x, z]) => ({ x, z }));
const JEWRY = [[692, -372], [757, -385], [756, -250], [705, -225], [668, -215], [668, -262], [690, -282], [688, -330]].map(([x, z]) => ({ x, z }));
// Intramuros se comparte la calle: se pasea por el empedrado y los pocos coches van detrás.
(() => { for (const s of surfaces) if (s.kind === 'setts' && inside(centroid(s.poly), INTRAMUROS)) s.kind = 'cobble'; })();
const palaces = [...nodes.filter((n) => /^(monument|castle|manor|building)$/.test(n.tags.historic ?? '')), ...ways.filter((w) => /^(monument|castle|manor|building)$/.test(w.tags.historic ?? '') && closed(w)).map((w) => centroid(w.line))];
(() => { for (const b of blocks) {
  if (b.style) continue;
  const c = centroid(b.poly);
  if (b.floors <= 5 && inside(c, INTRAMUROS)) {
    const size = signedArea(b.poly);
    b.style = inside(c, JEWRY) && size < 260 ? 'white' : size > 150 || Math.floor(c.x * 7 + c.z * 3) % 5 < 2 ? 'manor' : 'old';
    continue;
  }
  const year = years.get(b.parcel) ?? 1970;
  if (b.floors <= 4 && palaces.some((p) => within(p, box(b.poly), 1) && (inside(p, b.poly) || toOutline(p, b.poly) < 1))) b.style = 'palace';
  else if (b.floors <= 4 && year < 1952) b.style = 'old';
} })();
// Casas señaladas: crestería de los Golfines y las Veletas, y torres de casa fuerte.
(() => { for (const [x, z, set] of [[647, -768, { style: 'manor' }], [650, -425, { style: 'manor', crown: 'crest' }], [637, -431, { style: 'tower', high: 17 }], [652, -285, { style: 'manor', crown: 'crest' }], [579, -342, { style: 'tower', crown: 'ivy', high: 15 }]]) {
  const b = blocks.find((o) => inside({ x, z }, o.poly));
  if (b) Object.assign(b, set);
  else console.log('sin casa en', x, z);
} })();
(() => {
  // Alturas medidas: el modelo de superficies del IGN trae cada 2,5 m lo que levanta un edificio. Donde las plantas
  // del Catastro se van de lo medido en más de planta y media, manda lo medido. Lo que en el vuelo no estaba se deja.
  const RISE = { old: [3.4, 3.1], palace: [4.2, 3.8], manor: [4.4, 3.9], white: [3, 2.7] };
  /** Una nave o un supermercado que no salen en el vuelo: lo que miden las demás de la ciudad. */
  const HALL = 7;
  let [taller, lower, guessed, houses] = [0, 0, 0, 0];
  for (const b of blocks) {
    if (b.high || b.crown || (b.style && !RISE[b.style])) continue;
    const e = box(b.poly);
    const seen = [];
    // En las casas unifamiliares el Catastro cuenta como plantas el semisótano y la buhardilla: se miden más de cerca.
    const house = !b.style && b.floors >= 2 && b.floors <= 4 && signedArea(b.poly) < 220;
    const [every, rim] = house ? [1, 1.2] : [2, 1.6];
    for (let x = e.x0 + 1; x < e.x1; x += every) for (let z = e.z0 + 1; z < e.z1; z += every) if (inside({ x, z }, b.poly) && toOutline({ x, z }, b.poly) > rim) seen.push(builtHeight({ x, z }));
    if (seen.length < 8 || seen.filter((v) => !(v > 1.5)).length > seen.length * 0.2) {
      if (!b.style && b.floors === 1 && signedArea(b.poly) > 600) { b.high = HALL; guessed += 1; }
      continue;
    }
    seen.sort((p, q) => p - q);
    const [mid, top] = [seen[seen.length >> 1], seen[Math.floor(seen.length * 0.8)]];
    const [ground, step] = RISE[b.style] ?? [3.7, 3.05];
    const now = ground + (b.floors - 1) * step;
    if (house) {
      const fits = Math.max(1, Math.round((top - 1.2 - ground) / step) + 1);
      if (fits < b.floors) { b.floors = fits; houses += 1; }
      continue;
    }
    // En una nave, el error de una planta ya es el doble de su altura.
    const slack = b.floors < TALL && !b.style ? 1.4 : 3;
    if (now > mid - slack && now < top + slack) continue;
    // Mitad alta y mitad baja: no es una sola altura, así que no se toca.
    if (top - seen[Math.floor(seen.length * 0.2)] > 7) continue;
    const floors = Math.max(1, Math.round((mid + 0.6 - ground) / step) + 1);
    if (floors === b.floors && !(b.floors < TALL && !b.style)) continue;
    if (floors > b.floors || floors === b.floors) {
      // Un patio entre pisos o la cumbrera de un tejado viejo miden de más: solo suben los bloques grandes y sin estilo.
      if (signedArea(b.poly) < 200) continue;
      if (floors > b.floors) taller += 1;
      if (b.style) { b.floors = Math.min(floors, b.floors + 2); continue; }
      // Una nave de una planta no gana pisos con ventanas: gana techo.
      if (b.floors < TALL) b.high = round(mid);
      else b.floors = floors;
      continue;
    }
    lower += 1;
    b.floors = floors;
  }
  console.log('edificios con la altura medida por el IGN: suben', taller, 'y bajan', lower, '; naves sin medir', guessed, '; casas con una planta de más', houses);
})();
// Lo que pisa la calzada son vuelos o pasos subterráneos.
blocks = blocks.filter((b) => {
  const c = { x: b.poly.reduce((s, q) => s + q.x, 0) / b.poly.length, z: b.poly.reduce((s, q) => s + q.z, 0) / b.poly.length };
  return b.style === 'tower' || b.style === 'belfry' || !(onRoad(c) && signedArea(b.poly) < 120);
});
(() => {
  // Piezas que se pisan en planta: el catastro y lo colocado a mano no casan al centímetro. La que manda se
  // queda entera y a la otra se le quita una franja, por la línea de alguno de los lados de la primera.
  const BARE = new Set(['tower', 'rampart', 'belfry']);
  const MONUMENT = new Set(['church', 'chapel', 'theatre', 'townhall']);
  const shared = (p, q) => {
    const [a, b] = [box(p), box(q)];
    const [x0, z0, x1, z1] = [Math.max(a.x0, b.x0), Math.max(a.z0, b.z0), Math.min(a.x1, b.x1), Math.min(a.z1, b.z1)];
    let n = 0;
    if (x1 - x0 > 0.4 && z1 - z0 > 0.4) for (let x = x0 + 0.2; x < x1; x += 0.4) for (let z = z0 + 0.2; z < z1; z += 0.4) if (inside({ x, z }, p) && inside({ x, z }, q)) n += 1;
    return n * 0.16;
  };
  const area = (p) => Math.abs(signedArea(p));
  /** Lo que queda de `p` por fuera de la recta que pasa por el lado a→b de un contorno positivo. */
  const outer = (p, a, b) => {
    const off = (v) => (v.x - a.x) * (b.z - a.z) - (v.z - a.z) * (b.x - a.x);
    const out = [];
    p.forEach((v, i) => {
      const w = p[(i + 1) % p.length];
      const [s, t] = [off(v), off(w)];
      if (s >= 0) out.push(v);
      if ((s > 0 && t < 0) || (s < 0 && t > 0)) out.push({ x: v.x + ((w.x - v.x) * s) / (s - t), z: v.z + ((w.z - v.z) * s) / (s - t) });
    });
    return out.filter((v, i) => dist(v, out[(i + 1) % out.length]) > 0.15);
  };
  const rank = (b) => (BARE.has(b.style) ? 3 : MONUMENT.has(b.style) ? 2 : b.style ? 1 : 0) * 1e6 + b.floors * 1e4 + Math.min(9999, area(b.poly));
  let [cut, gone, left] = [0, 0, 0];
  const dropped = new Set();
  const near = gridOf(blocks, (b) => b.poly, 1);
  for (const b of blocks) {
    const others = new Set(b.poly.concat(centroid(b.poly)).flatMap((p) => [...near(p)]));
    for (const o of others) {
      if (o === b || dropped.has(o) || dropped.has(b) || rank(o) < rank(b) || (rank(o) === rank(b) && blocks.indexOf(o) > blocks.indexOf(b))) continue;
      // Un campanario sale de su iglesia, y una torre alta, de los bajos de su manzana.
      if (o.style === 'belfry' || b.style === 'belfry' || (o.style === 'rampart' && b.style === 'rampart') || (!o.style && !b.style && o.floors !== b.floors)) continue;
      const both = shared(b.poly, o.poly);
      if (both < 0.8) continue;
      const size = area(b.poly);
      if (both > size * 0.6) {
        dropped.add(b);
        gone += 1;
        if (process.env.VER) console.log('fuera', b.parcel, Math.round(centroid(b.poly).x), Math.round(centroid(b.poly).z), Math.round(size), 'por', o.parcel);
        continue;
      }
      const ring = signedArea(o.poly) > 0 ? o.poly : [...o.poly].reverse();
      let best = null;
      ring.forEach((p, i) => {
        const rest = outer(b.poly, p, ring[(i + 1) % ring.length]);
        if (rest.length < 3 || area(rest) < size * 0.4 || area(rest) < 14 || (best && area(rest) <= area(best))) return;
        if (shared(rest, o.poly) < both * 0.12) best = rest;
      });
      if (best) {
        b.poly = best;
        cut += 1;
      } else left += 1;
    }
  }
  blocks = blocks.filter((b) => !dropped.has(b));
  console.log(`solapes: ${cut} recortados, ${gone} fuera, ${left} sin arreglo`);
  if (process.env.VER) process.exit();
})();
/**
 * Explanadas que son un plano: el que mejor se ajusta a las cotas de `sure`. Llega hasta la tapia, y ahí corta; donde
 * `open`, se empalma poco a poco.
 */
const level = (name, poly, sure, open = () => false) => {
  const b = box(poly);
  const c = centroid(poly);
  const at = [];
  for (let x = b.x0; x <= b.x1; x += 2) for (let z = b.z0; z <= b.z1; z += 2) if (inside({ x, z }, poly) && toOutline({ x, z }, poly) > 3 && sure({ x, z })) at.push([x - c.x, z - c.z, rawHeight({ x, z }) - BASE]);
  const mean = at.reduce((n, o) => n + o[2], 0) / at.length;
  const [mx, mz] = [0, 1].map((k) => at.reduce((n, o) => n + o[k], 0) / at.length);
  const sum = (f) => at.reduce((n, o) => n + f(o[0] - mx, o[1] - mz, o[2] - mean), 0);
  const [xx, zz, xz, xh, zh] = [sum((x) => x * x), sum((x, z) => z * z), sum((x, z) => x * z), sum((x, z, h) => x * h), sum((x, z, h) => z * h)];
  const det = xx * zz - xz * xz;
  const [gx, gz] = [(xh * zz - zh * xz) / det, (zh * xx - xh * xz) / det];
  shape(b, 8, (p, h) => {
    const d = inside(p, poly) ? 0 : toOutline(p, poly);
    const plane = mean + gx * (p.x - c.x - mx) + gz * (p.z - c.z - mz);
    if (!open(p)) return d < 1.6 ? plane : h;
    return d < 7 ? plane + (h - plane) * (d / 7) : h;
  });
  console.log(`${name}: ${round(mean)} m, pendiente ${round(Math.hypot(gx, gz) * 100)} %`);
};
level('explanada de la Montaña', MONTE.ASPHALT[0], () => true, (p) => p.z > 794 && p.x > 2272);
// El modelo del IGN reparte dentro del patio el muro del fondo, que sube a la calle de atrás.
level('patio de las cocheras', COCHERAS.ASPHALT[0], (p) => p.z < 1112 && p.x < -205, (p) => p.z < 1066);
/**
 * La calzada, sin jorobas: donde una explanada, una piscina o un cruce de rasantes deja un escalón en el asfalto,
 * se reparte entre los nudos de la propia calle; la acera la sigue y lo de detrás se queda como está.
 */
(() => {
  const spans = BRIDGES.flatMap((b) => [b.axis, b.line, b.below?.line, ...(b.ramps ?? []).map((o) => o.line), b.path?.line].filter(Boolean)).map((line) => line.map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p)));
  const spansNear = gridOf(spans, (line) => line, 30);
  const nearBridge = (p) => spansNear(p).some((line) => line.slice(1).some((q, i) => toSegment(p, line[i], q).d < 30));
  const lawns = gridOf([...courts, ...pools], (o) => o.poly, 6);
  const roadNear = gridOf(asphalt, (poly) => poly, 7);
  // 2, calzada; 1, acera y lo que hay hasta la fachada; 0, no se toca.
  const part = new Uint8Array(heights.length);
  const spots = [];
  for (let n = 0; n < heights.length; n += 1) {
    const [i, j] = [n % nx, Math.floor(n / nx)];
    if (i < 1 || j < 1 || i > nx - 2 || j > nz - 2) continue;
    const p = { x: TERRAIN.x0 + i * TERRAIN.cell, z: TERRAIN.z0 + j * TERRAIN.cell };
    const near = roadNear(p);
    if (!near.length) continue;
    const d = near.reduce((m, poly) => Math.min(m, inside(p, poly) ? 0 : toOutline(p, poly)), 99);
    if (d > 6.5 || nearBridge(p) || (d > 0 && lawns(p).some((o) => inside(p, o.poly) || toOutline(p, o.poly) < 5.7))) continue;
    part[n] = d < 2.5 ? 2 : 1;
    spots.push(n);
  }
  const [before, after] = smoothRoads(heights, nx, part);
  console.log(`jorobas en la calzada: ${before} antes, ${after} ahora`);
})();
/** Naves sin viviendas que se vacían para un concesionario o un taller: `x`, `z`, el centro de su fachada; `angle`, hacia dónde mira. */
const halls = HALL_SITES.map((site) => {
  let best = null;
  for (const b of blocks) {
    if (b.style && b.style !== 'old') continue;
    b.poly.forEach((p, i) => {
      const q = b.poly[(i + 1) % b.poly.length];
      const { d } = toSegment(site.near, p, q);
      if (dist(p, q) > site.w && (!best || d < best.away)) best = { b, i, p, q, away: d };
    });
  }
  if (!best || best.away > 3) throw new Error(`Sin nave para ${site.name}`);
  const { b, i, p, q } = best;
  const { use, homes } = b.flat ? { use: 'public', homes: 0 } : uses.get(b.parcel) ?? {};
  if (homes !== 0 || /residential/.test(use)) throw new Error(`En la nave de ${site.name} vive gente`);
  const len = dist(p, q);
  const [ux, uz] = [(q.x - p.x) / len, (q.z - p.z) / len];
  const at = (s, d) => ({ x: p.x + ux * s - uz * d, z: p.z + uz * s + ux * d });
  const s = Math.max(0.05, Math.min(len - site.w - 0.05, (site.near.x - p.x) * ux + (site.near.z - p.z) * uz - site.w / 2));
  const back = site.back ?? 0;
  const rect = [at(s, back), at(s + site.w, back), at(s + site.w, back + site.d), at(s, back + site.d)];
  if (!rect.every((c) => inside(c, b.poly) || toOutline(c, b.poly) < 0.4)) throw new Error(`${site.name} no cabe en su nave`);
  // Lo que queda del edificio: el fondo, si la nave ocupa todo el frente, o todo menos el bocado.
  // Con un palmo de aire, para que su alero no asome dentro.
  const deep = (v) => -(v.x - p.x) * uz + (v.z - p.z) * ux - back - site.d - 0.45;
  const rest = s < 1.2 && len - s - site.w < 1.2
    ? b.poly.flatMap((v, k) => { const w = b.poly[(k + 1) % b.poly.length]; const [m, n] = [deep(v), deep(w)]; return [...(m >= 0 ? [v] : []), ...(m * n < 0 ? [{ x: v.x + ((w.x - v.x) * m) / (m - n), z: v.z + ((w.z - v.z) * m) / (m - n) }] : [])]; })
    : [...b.poly.slice(0, i + 1), at(s, 0), at(s, site.d), at(s + site.w, site.d), at(s + site.w, 0), ...b.poly.slice(i + 1)];
  if (rest.length > 2 && signedArea(rest) > signedArea(b.poly) * 0.25) b.poly = rest;
  else blocks.splice(blocks.indexOf(b), 1);
  const middle = at(s + site.w / 2, back);
  const level = heightAt(at(s + site.w / 2, back - 0.8));
  // El suelo de dentro, llano y a la altura de la puerta: hay que igualar los nudos que tocan la nave, menos los de la calle: dentro manda la cota de la nave (`terraces`).
  // Por detrás solo se rebaja lo que asomaría dentro: si allí la calle va más baja, el muro baja hasta ella.
  shape(box(rect), 8, (v, h) => {
    if ((!inside(v, rect) && toOutline(v, rect) >= TERRAIN.cell * 1.42) || onRoad(v, 1)) return h;
    return deep(v) + site.d + 0.45 < 2 ? level : Math.min(h, level);
  });
  blocks.push({ parcel: 'nave', style: 'hall', floors: 2, poly: signedArea(rect) > 0 ? rect : rect.reverse() });
  /** Punto de la calle, a `u` metros del centro de la fachada y `v` por delante. */
  const ahead = (u, v) => at(s + site.w / 2 + u, back - v);
  let road = 1;
  while (road < 20 && !onRoad(ahead(0, road))) road += 0.5;
  return { ...pack(middle), angle: Math.round(Math.atan2(uz, -ux) * 1e4) / 1e4, y: round(level), rect, pavement: [ahead(-site.w / 2, 0), ahead(site.w / 2, 0), ahead(site.w / 2, 2.6), ahead(-site.w / 2, 2.6)], apron: [ahead(-site.w / 2, 0), ahead(site.w / 2, 0), ahead(site.w / 2, road + 1), ahead(-site.w / 2, road + 1)], clear: [-0.36, -0.12, 0.12, 0.36].flatMap((u) => Array.from({ length: Math.ceil(road / 2) + 1 }, (_, k) => ({ ...ahead(u * site.w, k * 2), r: 2.2 }))) };
});
// Mientras se reparte todo lo demás, la plaza de toros cuenta como un edificio.
blocks.push({ parcel: 'toros', style: 'bullring', floors: 3, poly: disc(BULLRING, BULLRING.r, 40) });
(() => { for (const b of blocks) b.box = box(b.poly); })();
const blocksNear = gridOf(blocks, (b) => b.poly, 5);
const builtAt = (p, except) => blocksNear(p).reduce((most, b) => (b !== except && within(p, b.box) && inside(p, b.poly) ? Math.max(most, b.floors) : most), 0);

/** Calle abierta: lo que se alcanza desde el paseo sin atravesar edificios. */
const open = (() => {
  const w = TERRAIN.x1 - TERRAIN.x0;
  const h = TERRAIN.z1 - TERRAIN.z0;
  const solid = new Uint8Array(w * h);
  // Lo que no se detalla cuenta como cerrado: por ahí no se llega a ninguna parte.
  solid.fill(1);
  for (const o of TERRAIN.rects) for (let z = o.z0; z < o.z1; z += 1) solid.fill(0, (z - TERRAIN.z0) * w + o.x0 - TERRAIN.x0, (z - TERRAIN.z0) * w + o.x1 - TERRAIN.x0);
  for (const b of blocks) for (let z = Math.floor(b.box.z0) + 0.5; z < b.box.z1; z += 1) for (let x = Math.floor(b.box.x0) + 0.5; x < b.box.x1; x += 1) if (within({ x, z }, TERRAIN) && inside({ x, z }, b.poly)) solid[(z - 0.5 - TERRAIN.z0) * w + x - 0.5 - TERRAIN.x0] = 1;
  const seen = new Uint8Array(w * h);
  const queue = new Uint32Array(w * h);
  queue[0] = (0 - TERRAIN.z0) * w - TERRAIN.x0 - 20;
  let tail = 1;
  seen[queue[0]] = 1;
  for (let k = 0; k < tail; k += 1) {
    const i = queue[k] % w;
    const j = Math.floor(queue[k] / w);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = (j + dj) * w + i + di;
      if (i + di < 0 || j + dj < 0 || i + di >= w || j + dj >= h || seen[c] || solid[c]) continue;
      seen[c] = 1;
      queue[tail++] = c;
    }
  }
  return (p) => within(p, TERRAIN) && seen[Math.floor(p.z - TERRAIN.z0) * w + Math.floor(p.x - TERRAIN.x0)] === 1;
})();

/** Primera planta visible de cada lado; −1 si es medianera o da a un patio. */
(() => { for (const b of blocks) {
  b.seen = b.poly.map((p, i) => {
    const q = b.poly[(i + 1) % b.poly.length];
    const len = dist(p, q);
    if (len < 1.6) return -1;
    let lowest = 99;
    let street = false;
    for (const t of [0.2, 0.5, 0.8]) {
      // Un lienzo de muralla arrimado no tapa la fachada.
      const away = (d) => ({ x: p.x + (q.x - p.x) * t + ((q.z - p.z) / len) * d, z: p.z + (q.z - p.z) * t - ((q.x - p.x) / len) * d });
      const at = blocksNear(away(1.6)).some((o) => o.style === 'rampart' && inside(away(1.6), o.poly)) ? away(4.2) : away(1.6);
      const next = builtAt(at, b);
      if (next < b.floors) lowest = Math.min(lowest, next);
      if (open(at)) street = true;
    }
    if (lowest === 99) return -1;
    return street || lowest > 0 ? lowest : -1;
  });
} })();

/** Color de una pista, a grandes rasgos: roja, azul o verde. */
const floorTint = (c) => {
  const [r, g, b] = [-0.3, -0.15, 0.15, 0.3].flatMap((u) => [-0.3, 0.3].map((v) => photo({ x: c.x + Math.cos(c.angle) * c.w * u + Math.sin(c.angle) * c.d * v, z: c.z - Math.sin(c.angle) * c.w * u + Math.cos(c.angle) * c.d * v }))).reduce((s, q) => s.map((v, k) => v + q[k] / 8), [0, 0, 0]);
  if (r > g * 1.12 && r > b * 1.12) return { tint: 'rojo' };
  if (b > r * 1.15) return { tint: 'azul' };
  return g > r * 1.04 && g > b * 1.04 ? { tint: 'verde' } : {};
};

// Aparcamiento en línea en las calles donde cabe sin comerse la acera.
let slim = 0;
(() => { for (const w of roads) {
  if (w.parking || w.lanes > 2 || sett.has(w) || w.tags.junction) continue;
  // En las avenidas del sur no se aparca en la calzada.
  if (fresh(w.line[w.line.length >> 1]) && /^(motorway|trunk|primary|secondary)/.test(w.tags.highway) && !/Dionisio Acedo/.test(w.tags.name ?? '') && !REPASO.CON_FILA.includes(w.id) && !REPASO.FILA_DOBLE.includes(w.id)) continue;
  // Lo corriente en el barrio: un sentido, un carril y coches a los dos lados, que juntos piden 7,7 m entre bordillos.
  const rows = REPASO.FILA_DOBLE.includes(w.id);
  const single = rows || oneLane(w);
  const need = single ? [3.1, 3.9, 4.3] : null;
  let room = 0;
  let spare = 0;
  let all = 0;
  for (let i = 1; i < w.line.length; i += 1) {
    const [a, b] = [w.line[i - 1], w.line[i]];
    const len = dist(a, b);
    for (let s = 1; s < len; s += 3) {
      const at = (off) => ({ x: a.x + ((b.x - a.x) * s) / len - ((b.z - a.z) / len) * off, z: a.z + ((b.z - a.z) * s) / len + ((b.x - a.x) / len) * off });
      all += 1;
      if ((need ?? [w.right + 0.5, w.right + 2, w.right + 3.4]).every((d) => !builtAt(at(d)) && !onGreen(at(d)))) room += 1;
      if ((need ?? [w.left + 0.5, w.left + 2, w.left + 3.8]).every((d) => !builtAt(at(-d)) && !onGreen(at(-d)))) spare += 1;
    }
  }
  if (rows) console.log('fila doble', w.id, w.tags.name, 'derecha', round(room / all), 'izquierda', round(spare / all), 'carriles', w.lanes, w.twin ?? '');
  // En las calles de un carril, y en las de doble sentido, se aparca también al otro lado.
  if (single && (!w.twin || rows) && all > 2) {
    // Cada plaza se comprueba luego por su cuenta: basta con que quepan en la mayor parte de la calle.
    if (spare / all > 0.7) w.across = 3.85 - w.left;
    if (room / all > 0.7) { w.parking = true; w.right = 3.85; }
    if (w.across || w.parking) { w.slim = true; slim += 1; }
  } else if (!w.twin && all > 5 && spare / all > 0.8 && (w.lanes === 1 || w.both)) w.across = 2.1;
  if (!w.slim && all > 5 && room / all > 0.8) {
    w.parking = true;
    w.right += 2.1;
  }
  if (!w.across && !w.parking) continue;
  // Con dos filas espalda con espalda en medio, no queda acera entre las dos calzadas.
  const strip = ribbon(w.line, rows ? Math.max(5.4, w.left + (w.across ?? 0)) : w.left + (w.across ?? 0), w.right);
  asphalt.push(strip);
  paint('asphalt', strip);
} })();
console.log('calles de un sentido con coches en línea:', slim);
asphaltNear = gridOf(asphalt, (poly) => poly, 2);

/** Plazas en batería: las calcadas de la foto y las de los aparcamientos, a los dos lados de cada pasillo. */
const stalls = [];
const stallMarks = [];
(() => {
  const [DEEP, WIDE] = [4.9, 2.5];
  const kerb = roads.concat(aisles.map((w) => ({ line: w.line, left: 2.9, right: 2.9 })));
  const lines = gridOf(kerb.flatMap((w) => w.line.slice(1).map((b, i) => ({ a: w.line[i], b, half: Math.min(w.left, w.right) }))), (s) => [s.a, s.b], 5);
  const taken = new Map();
  const cell = (p) => `${Math.floor(p.x / 6)},${Math.floor(p.z / 6)}`;
  const near = (p) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => taken.get(`${Math.floor(p.x / 6) + i},${Math.floor(p.z / 6) + j}`) ?? []));
  /** Una fila: `into` es el rumbo con el que se entra. */
  const lay = (a, b, into, check) => {
    const len = dist(a, b);
    const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
    const n = Math.floor(len / WIDE + 0.05);
    const [dx, dz] = [Math.sin(into), Math.cos(into)];
    let before = false;
    for (let k = 0; k < n; k += 1) {
      const s = (len - n * WIDE) / 2 + (k + 0.5) * WIDE;
      const c = { x: a.x + ux * s, z: a.z + uz * s };
      const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => ({ x: c.x + ux * i * WIDE * 0.5 + dx * j * DEEP * 0.5, z: c.z + uz * i * WIDE * 0.5 + dz * j * DEEP * 0.5 }));
      const feel = corners.map((p) => ({ x: c.x + (p.x - c.x) * 0.86, z: c.z + (p.z - c.z) * 0.86 }));
      if ([...feel, c].some((p) => builtAt(p) || !within(p, TERRAIN, -6)) || feel.some((p) => inside(p, BROCENSE.ISLAND)) || near(c).some((o) => Math.abs((o.x - c.x) * ux + (o.z - c.z) * uz) < WIDE - 0.2 && Math.abs((o.x - c.x) * dx + (o.z - c.z) * dz) < DEEP - 0.4) || !check(c, feel)) { before = false; continue; }
      const bay = { x: c.x, z: c.z, heading: Math.round(into * 1e4) / 1e4 };
      taken.set(cell(c), [...(taken.get(cell(c)) ?? []), bay]);
      stalls.push({ ...pack(bay), heading: bay.heading });
      asphalt.push(corners);
      paint('asphalt', corners);
      const line = (p, q) => stallMarks.push([p.x, p.z, q.x, q.z]);
      if (!before) line(corners[0], corners[1]);
      line(corners[3], corners[2]);
      before = true;
    }
  };
  for (const { from, to, side } of [...SUR.BATTERY, ...BRAZOS.BATTERY]) {
    const [a, b] = [{ x: from[0], z: from[1] }, { x: to[0], z: to[1] }];
    const along = Math.atan2(b.x - a.x, b.z - a.z);
    // Quien recorre la fila tiene la calle a la derecha: se entra hacia la izquierda.
    lay(a, b, along + (side * Math.PI) / 2, () => true);
    // De la fila a la calle no queda acera en medio.
    const out = (d) => [a, b].map((p) => ({ x: p.x - Math.sin(along + (side * Math.PI) / 2) * d, z: p.z - Math.cos(along + (side * Math.PI) / 2) * d }));
    const gap = [...out(2.2), ...out(4.6).reverse()];
    asphalt.push(gap);
    paint('asphalt', gap);
  }
  // Filas de la calle vistas en la foto del IGN: rayas cada dos metros y medio junto al bordillo, repasadas una a una.
  for (const [ax, az, bx, bz, into] of JSON.parse(readFileSync(new URL('./baterias.json', import.meta.url), 'utf8'))) {
    const [a, b] = [{ x: ax, z: az }, { x: bx, z: bz }];
    const clear = (feel) => feel.every((p) => lines(p).every((s) => toSegment(p, s.a, s.b).d > s.half - 0.15));
    const before = stalls.length;
    lay(a, b, into, (c, feel) => clear(feel));
    if (stalls.length === before) continue;
    const out = (d) => [a, b].map((p) => ({ x: p.x - Math.sin(into) * d, z: p.z - Math.cos(into) * d }));
    const gap = [...out(2.2), ...out(4.2).reverse()];
    asphalt.push(gap);
    paint('asphalt', gap);
  }
  for (const w of aisles) {
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 5) continue;
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const lot = lots.find((poly) => inside(mid, poly));
      if (inside(mid, MONTE.ASPHALT[0])) continue;
      for (const side of [1, -1]) {
        const [ox, oz] = [((b.z - a.z) / len) * side, (-(b.x - a.x) / len) * side];
        const off = 3 + DEEP / 2;
        lay({ x: a.x + ox * off, z: a.z + oz * off }, { x: b.x + ox * off, z: b.z + oz * off }, Math.atan2(ox, oz), (c, feel) => (!lot || inside(c, lot)) && feel.filter(isVerdant).length < 2 && !onGreen(c) && !onLeisure(c, 2)
          && feel.every((p) => lines(p).every((s) => toSegment(p, s.a, s.b).d > s.half - 0.1)));
      }
    }
  }
  paint('slabs', BROCENSE.ISLAND);
  for (const poly of EMBLEMAS.BEDS) paint('field', poly);
  for (const o of MONTE.BAYS) stalls.push({ ...pack(o), heading: o.heading });
  console.log('plazas en batería:', stalls.length);
})();
asphaltNear = gridOf(asphalt, (poly) => poly, 2);

// Soportales: la planta baja se retranquea y deja paso bajo los pisos.
const plaza = ways.find((w) => w.id === 62237623).line.slice(0, -1);
(() => { for (const b of blocks) {
  const hall = b.style === 'townhall';
  if (!hall && (b.style === 'theatre' || b.style === 'tower' || b.style === 'rampart' || b.style === 'belfry' || b.floors < 2)) continue;
  let best = null;
  b.poly.forEach((p, i) => {
    const q = b.poly[(i + 1) % b.poly.length];
    const len = dist(p, q);
    const out = { x: (q.z - p.z) / len, z: -(q.x - p.x) / len };
    if (len < 3.5 || (best && len < best.len)) return;
    if (hall ? out.z > -0.6 : out.x + out.z < 0.9 || out.x < 0.35) return;
    // De la fachada a la plaza, sin nada en medio.
    let far = 1;
    const ahead = () => ({ x: (p.x + q.x) / 2 + out.x * far, z: (p.z + q.z) / 2 + out.z * far });
    while (far < 27 && !inside(ahead(), plaza)) {
      if (builtAt(ahead())) return;
      far += 1;
    }
    if (far >= 27) return;
    best = { i, p, q, len, out };
  });
  if (!best) continue;
  const depth = hall ? 4 : 3;
  const back = (v) => ({ x: v.x - best.out.x * depth, z: v.z - best.out.z * depth });
  if (![back(best.p), back(best.q)].every((v) => inside(v, b.poly) || toOutline(v, b.poly) < 1.5)) continue;
  if (!b.style) b.style = 'old';
  b.level = Math.max(heightAt(best.p), heightAt(best.q), heightAt({ x: (best.p.x + best.q.x) / 2, z: (best.p.z + best.q.z) / 2 })) + 0.05;
  // El fondo se corre por los muros de los lados, aunque no hagan escuadra: si se apartara de ellos, quedaría una cuña abierta por la que se cruza la casa.
  const along = (v, w) => {
    const len = dist(v, w);
    const lean = -((w.x - v.x) * best.out.x + (w.z - v.z) * best.out.z) / len;
    const far = depth / Math.max(lean, 0.01);
    return lean > 0.35 && far < len - 0.1 ? { x: v.x + ((w.x - v.x) * far) / len, z: v.z + ((w.z - v.z) * far) / len } : back(v);
  };
  const n = b.poly.length;
  b.notch = { edge: best.i, from: 0, to: round(best.len), arcade: depth, poly: b.poly.map((v, i) => pack(i === best.i ? along(v, b.poly[(i + n - 1) % n]) : i === (best.i + 1) % n ? along(v, b.poly[(i + 1) % n]) : v)) };
} })();

// Calles de tiendas.
(() => {
  const busy = ways.filter((o) => o.tags.highway && /Pintores|San Antón|Moret|Paneras|San Pedro|Gran Vía|Plaza Mayor|Plaza de San Juan|Roso de Luna|Ezponda|Parras|Gabriel y Galán|Donoso|Margallo|Barrio Nuevo|Avenida de San Blas/.test(o.tags.name ?? ''));
  for (const b of blocks) if (b.style === 'old' && busy.some((w) => w.line.some((_, i) => i > 0 && dist(centroid(b.poly), w.line[i]) < 90 && b.poly.some((p) => toSegment(p, w.line[i - 1], w.line[i]).d < 8)))) b.trade = true;
})();

// ------------------------------------------------------------------ comercios

const SHOPS = TIENDAS;
const FACE = 0.27;
const shops = [];
const blocksAt = gridOf(blocks, (b) => b.poly);
/**
 * Lo de dentro de un local cae entero en su bloque y en ninguno más: si la planta tiene ahí un entrante, el recorte se cruza
 * consigo mismo, y si otro bloque lo pisa, su muro sale en medio del local.
 */
const hollow = (b, at, s, w, d) => {
  const [across, deep] = [Math.ceil(w / 0.2), Math.ceil(d / 0.2)];
  for (let i = 0; i <= across; i += 1) for (let k = 0; k <= deep; k += 1) {
    const p = at(s + (w * i) / across, FACE + (d * k) / deep);
    if (!inside(p, b.poly) || blocksAt(p).some((o) => o !== b && inside(p, o.poly))) return false;
  }
  return true;
};
SHOPS.forEach((shop, n) => {
  let best = null;
  for (const b of blocks) {
    if (b.floors < (shop.within < 100 ? 1 : isNew(shop.near) && (shop.near.x < -2000 || shop.near.z < -3400) ? 1 : shop.near.x > 200 || isNew(shop.near) ? 2 : TALL) || b.notch || (b.style && b.style !== 'old') || dist(centroid(b.poly), shop.near) > (shop.within ?? 160)) continue;
    b.poly.forEach((p, i) => {
      if (b.seen[i] !== 0) return;
      const q = b.poly[(i + 1) % b.poly.length];
      const len = dist(p, q);
      if (len < shop.w + 2) return;
      const ux = (q.x - p.x) / len;
      const uz = (q.z - p.z) / len;
      // Contorno positivo con z al sur: el interior queda en (−uz, ux).
      const at = (s, d) => ({ x: p.x + ux * s - uz * d, z: p.z + uz * s + ux * d });
      for (let s = 1; s + shop.w + 1 <= len; s += 0.5) {
        const corners = [at(s - 0.6, 0.05), at(s + shop.w + 0.6, 0.05), at(s + shop.w + 0.6, shop.d + 0.7), at(s - 0.6, shop.d + 0.7), at(s + shop.w / 2, shop.d + 0.7), at(s - 0.6, shop.d / 2), at(s + shop.w + 0.6, shop.d / 2)];
        if (!corners.every((c) => inside(c, b.poly))) continue;
        const front = at(s + shop.w / 2, -2);
        if (!open(front) || (!shop.lane && onRoad(front)) || !open(at(s + shop.w / 2, -3.4)) || [0.5, shop.w / 2, shop.w - 0.5].some((o) => !open(at(s + o, -0.7)) || !open(at(s + o, -1.3)))) continue;
        const slope = Math.abs(heightAt(at(s, -0.5)) - heightAt(at(s + shop.w, -0.5)));
        const score = dist(front, shop.near) + slope * (shop.lane ? 12 : 60);
        if ((!best || score < best.score) && hollow(b, at, s, shop.w, shop.d)) best = { score, b, i, s, at, ux, uz, len };
      }
    });
  }
  if (!best) throw new Error(`Sin sitio para ${shop.name}`);
  const { b, i, s, at, ux, uz } = best;
  const cut = [at(s - 0.3, 0), at(s - 0.3, shop.d + 0.35), at(s + shop.w + 0.3, shop.d + 0.35), at(s + shop.w + 0.3, 0)];
  b.notch = { edge: i, from: round(s - 0.3), to: round(s + shop.w + 0.3), poly: [...b.poly.slice(0, i + 1), ...cut, ...b.poly.slice(i + 1)].map(pack) };
  // La fachada del local queda enrasada con la del bloque.
  const middle = at(s + shop.w / 2, FACE + shop.d / 2);
  // En cuesta manda la puerta, que no siempre está en el centro (el local va de derecha a izquierda del lado).
  const door = at(shop.lane ? s + shop.w - shop.door - 0.6 : s + shop.w / 2, -0.8);
  shops.push({ id: 10 + n, kind: shop.kind, name: shop.name, x0: round(middle.x - shop.w / 2), z0: round(middle.z - shop.d / 2), w: shop.w, d: shop.d, angle: Math.round(Math.atan2(uz, -ux) * 1e4) / 1e4, y: round(heightAt(door) + 0.06) });
  b.shopY = heightAt(door) + 0.06;
});

// ------------------------------------------------------------------ viviendas en bajos

/** Fachadas que dan a un patio de manzana del que no se sale a la calle: x, z y rumbo. Las vigila `caceres-viviendas.test.ts`. */
const SHUT = [[846, -939, 2.8014], [695, -3055, 2.6382], [-954, 2491, -2.338], [2009, -488, -0.0255], [1936, -490, -0.0255], [863, -945, 0.931], [-2221, -47, 0.6973], [2210, -425, -0.0239]];
/**
 * Pisos bajos en los que se puede entrar. Solo donde el Catastro da vivienda en la planta baja y ningún comercio, y
 * bien separados: uno por barrio, más o menos. Por dentro son inventados; no retratan la casa de nadie.
 */
const homes = [];
await (async () => {
  const file = join(CACHE, 'bajos.json');
  if (!existsSync(file)) return;
  const units = JSON.parse(readFileSync(file, 'utf8'));
  const lived = (b) => {
    const ground = (units[b.parcel] ?? []).filter(([floor]) => /^(00|BJ|0)$/.test(floor));
    return ground.some(([, use, size]) => use === 'Residencial' && size >= 55) && ground.every(([, use]) => !/comerci|oficina|ocio|hostel|hotel|sanidad|espect/i.test(use));
  };
  const SIZES = [[8, 9], [7.4, 8.4], [8.6, 8.6]];
  for (const b of blocks) {
    if (b.notch || b.civic || b.floors < 2 || (b.style && b.style !== 'old') || !lived(b)) continue;
    const c = centroid(b.poly);
    if (isOpen(c) || homes.some((h) => dist(h, c) < 260) || shops.some((s) => dist({ x: s.x0, z: s.z0 }, c) < 40)) continue;
    let [w, d] = SIZES[homes.length % SIZES.length];
    let best = null;
    let any = false;
    // Si hay tramos pero ninguno sale limpio, se vuelve a mirar más fino y luego con la planta más pequeña.
    for (const [wide, deep, step] of [[w, d, 0.5], [w, d, 0.1], [...SIZES[1], 0.1]]) {
      if (best || (step < 0.5 && !any)) break;
      [w, d] = [wide, deep];
      b.poly.forEach((p, i) => {
        if (b.seen[i] !== 0) return;
        const q = b.poly[(i + 1) % b.poly.length];
        const len = dist(p, q);
        if (len < w + 4) return;
        const [ux, uz] = [(q.x - p.x) / len, (q.z - p.z) / len];
        const at = (s, t) => ({ x: p.x + ux * s - uz * t, z: p.z + uz * s + ux * t });
        if (SHUT.some(([x, z, angle]) => dist(at(len / 2, -1.2), { x, z }) < 45 && Math.cos(Math.atan2(uz, -ux) - angle) > 0.95)) return;
        for (let s = 0.9; s + w + 0.9 <= len; s += step) {
          if (![at(s - 0.6, 0.05), at(s + w + 0.6, 0.05), at(s + w + 0.6, d + 0.7), at(s - 0.6, d + 0.7), at(s + w / 2, d + 0.7), at(s - 0.6, d / 2), at(s + w + 0.6, d / 2)].every((v) => inside(v, b.poly))) continue;
          // Se puede llegar a la puerta y asomarse a la ventana.
          if ([0.5, w / 2, w - 0.5].some((o) => [-0.7, -1.3, -2].some((t) => !open(at(s + o, t)))) || onRoad(at(s + w / 2, -1.2))) continue;
          const feet = [0, 0.25, 0.5, 0.75, 1].map((k) => heightAt(at(s + w * k, -0.5)));
          const slope = Math.max(...feet) - Math.min(...feet);
          // Hacia una punta de la fachada, para dejarle sitio al portal.
          const score = slope * 10 + Math.min(s, len - s - w) * 0.1;
          if (slope < 0.3 && (!best || score < best.score)) {
            any = true;
            if (hollow(b, at, s, w, d)) best = { score, i, s, at, ux, uz };
          }
        }
      });
    }
    if (!best) {
      // Sin un tramo limpio se queda sin casa, pero guarda el sitio y el número: así no se mueven las demás.
      if (any) homes.push({ x: c.x, z: c.z });
      continue;
    }
    const { i, s, at, ux, uz } = best;
    const cut = [at(s - 0.3, 0), at(s - 0.3, d + 0.35), at(s + w + 0.3, d + 0.35), at(s + w + 0.3, 0)];
    b.notch = { edge: i, from: round(s - 0.3), to: round(s + w + 0.3), poly: [...b.poly.slice(0, i + 1), ...cut, ...b.poly.slice(i + 1)].map(pack) };
    const middle = at(s + w / 2, FACE + d / 2);
    const y = heightAt(at(s + w / 2, -0.8)) + 0.06;
    homes.push({ x: c.x, z: c.z, def: { id: 300 + homes.length, x0: round(middle.x - w / 2), z0: round(middle.z - d / 2), w, d, angle: Math.round(Math.atan2(uz, -ux) * 1e4) / 1e4, y: round(y) } });
    b.shopY = y;
  }
  console.log('viviendas en bajos:', homes.filter((h) => h.def).length);
  // Portales en los que se entra: bloques de vecinos según el Catastro. Dan a la calle a pie llano y van bien repartidos.
  // Vestíbulo y rellano son inventados.
  const [w, d] = [6.4, 7.2];
  const doors = [];
  for (const b of blocks) {
    const { use = '', homes: flats = 0 } = uses.get(b.parcel) ?? {};
    if (b.notch || b.civic || b.style || b.floors < 4 || !/residential/.test(use) || flats < 6) continue;
    const c = centroid(b.poly);
    if (doors.some((h) => dist(h, c) < 190) || homes.some((h) => dist(h, c) < 60) || shops.some((s) => dist({ x: s.x0, z: s.z0 }, c) < 40)) continue;
    let best = null;
    let any = false;
    // Si hay tramos pero ninguno sale limpio, se vuelve a mirar más fino.
    for (const step of [0.5, 0.1]) {
      if (best || (step < 0.5 && !any)) break;
      b.poly.forEach((p, i) => {
        if (b.seen[i] !== 0) return;
        const q = b.poly[(i + 1) % b.poly.length];
        const len = dist(p, q);
        if (len < w + 2.4) return;
        const [ux, uz] = [(q.x - p.x) / len, (q.z - p.z) / len];
        const at = (s, t) => ({ x: p.x + ux * s - uz * t, z: p.z + uz * s + ux * t });
        if (SHUT.some(([x, z, angle]) => dist(at(len / 2, -1.2), { x, z }) < 45 && Math.cos(Math.atan2(uz, -ux) - angle) > 0.95)) return;
        for (let s = 0.9; s + w + 0.9 <= len; s += step) {
          if (![at(s - 0.6, 0.05), at(s + w + 0.6, 0.05), at(s + w + 0.6, d + 0.7), at(s - 0.6, d + 0.7), at(s + w / 2, d + 0.7), at(s - 0.6, d / 2), at(s + w + 0.6, d / 2)].every((v) => inside(v, b.poly))) continue;
          if ([0.5, w / 2, w - 0.5].some((o) => [-0.7, -1.3, -2].some((t) => !open(at(s + o, t)))) || onRoad(at(s + w / 2, -1.2))) continue;
          const feet = [0, 0.25, 0.5, 0.75, 1].map((k) => heightAt(at(s + w * k, -0.5)));
          const slope = Math.max(...feet) - Math.min(...feet);
          const score = slope * 10 + Math.abs(s + w / 2 - len / 2) * 0.1;
          if (slope < 0.25 && (!best || score < best.score)) {
            any = true;
            if (hollow(b, at, s, w, d)) best = { score, i, s, at, ux, uz };
          }
        }
      });
    }
    if (!best) {
      if (any) doors.push({ x: c.x, z: c.z });
      continue;
    }
    const { i, s, at, ux, uz } = best;
    const cut = [at(s - 0.3, 0), at(s - 0.3, d + 0.35), at(s + w + 0.3, d + 0.35), at(s + w + 0.3, 0)];
    const middle = at(s + w / 2, FACE + d / 2);
    const y = heightAt(at(s + w / 2, -0.8)) + 0.06;
    b.notch = { edge: i, from: round(s - 0.3), to: round(s + w + 0.3), portal: true, poly: [...b.poly.slice(0, i + 1), ...cut, ...b.poly.slice(i + 1)].map(pack) };
    b.shopY = y;
    doors.push({ x: c.x, z: c.z, def: { id: 400 + doors.length, portal: true, x0: round(middle.x - w / 2), z0: round(middle.z - d / 2), w, d, angle: Math.round(Math.atan2(uz, -ux) * 1e4) / 1e4, y: round(y) } });
  }
  homes.push(...doors);
  console.log('portales:', doors.filter((h) => h.def).length);
  homes.splice(0, homes.length, ...homes.filter((h) => h.def));
})();

// ---------------------------------------------------------- red de circulación

/** Los coches pueden seguir un poco más allá de donde llega el jugador. */
const RUN = { rects: TERRAIN.rects.map((o) => ({ x0: o.x0 + 5, z0: o.z0 + 5, x1: o.x1 - 5, z1: o.z1 - 5 })) };
/** Parte del tramo que queda dentro, yendo de dentro afuera. */
const cutAt = (a, b) => { let [low, high] = [0, 1]; for (let k = 0; k < 24; k += 1) { const t = (low + high) / 2; if (within({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, RUN)) low = t; else high = t; } return low; };
const spots = new Map();
const links = [];
const tight = (a, b) => {
  const len = dist(a, b);
  for (let s = 0; s <= len; s += 1) {
    const c = { x: a.x + ((b.x - a.x) * s) / (len || 1), z: a.z + ((b.z - a.z) * s) / (len || 1) };
    if (blocksNear(c).some((o) => within(c, o.box, 1.4) && (inside(c, o.poly) || toOutline(c, o.poly) < 1.05))) return true;
  }
  return false;
};
/** Metros del eje de la calle al centro de cada carril, sin rozar las casas. */
const laneSide = (a, b, wanted) => {
  let room = 9;
  const len = dist(a, b);
  for (let s = 0; s <= len; s += 1) {
    const c = { x: a.x + ((b.x - a.x) * s) / (len || 1), z: a.z + ((b.z - a.z) * s) / (len || 1) };
    for (const o of blocksNear(c)) if (within(c, o.box, 4)) room = Math.min(room, toOutline(c, o.poly));
  }
  return Math.max(0, Math.min(wanted, round(room - 1.25)));
};
/** Extremos de un tramo por donde va el coche: en doble sentido, a la derecha del eje. */
const laneOf = (l) => {
  const [a, b] = [spots.get(l.from), spots.get(l.to)];
  const len = dist(a, b) || 1;
  const [ox, oz] = [(-(b.z - a.z) / len) * (l.side ?? 0), ((b.x - a.x) / len) * (l.side ?? 0)];
  return [{ x: a.x + ox, z: a.z + oz }, { x: b.x + ox, z: b.z + oz }];
};
(() => { for (const w of roads.filter((o) => ![...ESTE.NO_TRAFFIC, ...LATE.NO_TRAFFIC].includes(o.id))) {
  // Con dos carriles en el mismo sentido se circula por el derecho; en doble sentido, cada cual por el suyo.
  const shift = w.lanes === 2 && !w.both ? 1.65 : 0;
  const wanted = !w.both ? 0 : w.lanes >= 2 || /Fuente Fría/.test(w.tags.name ?? '') ? 1.65 : 1.3;
  const lane = ribbon(w.line, 0, shift).slice(0, w.line.length);
  w.refs.forEach((ref, i) => {
    const spot = spots.get(ref) ?? { x: 0, z: 0, n: 0 };
    spots.set(ref, { x: spot.x + lane[i].x, z: spot.z + lane[i].z, n: spot.n + 1 });
    // Por donde un coche no cabe entre las casas no se circula.
    if (i > 0 && tight(w.line[i - 1], w.line[i])) return;
    if (i === 0) return;
    const side = w.both ? laneSide(w.line[i - 1], w.line[i], wanted) : 0;
    links.push({ from: w.refs[i - 1], to: ref, speed: paceOf(w), parking: w.parking, across: Boolean(w.across) && !w.both, side, ...(w.slim ? { slim: true } : {}) });
    if (w.both) links.push({ from: ref, to: w.refs[i - 1], speed: paceOf(w), parking: Boolean(w.across), side });
  });
} })();
(() => { for (const s of spots.values()) Object.assign(s, { x: s.x / s.n, z: s.z / s.n }); })();
(() => {
  // Las calles que se salen se cortan en el borde mismo del mapa.
  const beyond = (ref) => !within(spots.get(ref), RUN);
  for (const l of [...links]) {
    if (beyond(l.from) === beyond(l.to)) continue;
    const [inner, outer] = beyond(l.to) ? [l.from, l.to] : [l.to, l.from];
    const [a, b] = [spots.get(inner), spots.get(outer)];
    const cut = cutAt(a, b) * 0.999;
    if (cut * dist(a, b) < 6) continue;
    const id = `${inner}/${outer}`;
    spots.set(id, { x: a.x + (b.x - a.x) * cut, z: a.z + (b.z - a.z) * cut });
    links.push(l.from === inner ? { ...l, to: id } : { ...l, from: id }, l.from === inner ? { ...l, from: id } : { ...l, to: id });
    l.gone = true;
  }
})();
let net = links.filter((l) => !l.gone && within(spots.get(l.from), RUN) && within(spots.get(l.to), RUN));
(() => {
  // Donde el mapa corta una avenida, quien sale por un lado vuelve por el otro: media vuelta ya fuera del
  // alcance del jugador. Sin ella los barrios del borde se quedarían sin tráfico.
  const outside = (ref) => !within(spots.get(ref), RUN);
  for (let i = links.length - 1; i >= 0; i -= 1) if (links[i].gone) links.splice(i, 1);
  const exits = [...new Set(links.filter((l) => !outside(l.from) && outside(l.to)).map((l) => l.from))].filter((ref) => !links.some((l) => l.from === ref && !outside(l.to)));
  const entries = [...new Set(links.filter((l) => outside(l.from) && !outside(l.to)).map((l) => l.to))];
  for (const a of exits) {
    const near = entries.filter((b) => b !== a && dist(spots.get(a), spots.get(b)) < 60 && dist(spots.get(a), spots.get(b)) > 9).sort((p, q) => dist(spots.get(a), spots.get(p)) - dist(spots.get(a), spots.get(q)));
    const b = near.find((o) => !net.some((l) => l.from === a && l.to === o) && !tight(spots.get(a), spots.get(o)) && !within(spots.get(a), BOUNDS, 4) && !within(spots.get(o), BOUNDS, 4));
    if (!b) continue;
    net.push({ from: a, to: b, speed: 4, parking: false, side: 0 });
    const strip = ribbon([spots.get(a), spots.get(b)], 2.2, 2.2);
    asphalt.push(strip);
    paint('asphalt', strip);
    console.log('media vuelta en', pack(spots.get(a)), round(dist(spots.get(a), spots.get(b))), 'm');
  }
})();

/** Cabeceras según los folletos de la red urbana, donde OSM dice otra cosa. */
const LINE_NAMES = { LC: 'Plaza de América - Campus' };
/** Paradas junto a las que pasa una línea sin parar, y otras en las que para y OSM no lo recoge (folleto de la L3, 2019). */
const PASSES_BY = { L3: [4313286121, 4313286124, 4313286128, 726730879] };
const ALSO_STOPS = { L2: [46] };
/** Número de cada poste; el de estos cuatro está cambiado en OSM. */
const POSTS = { 1237103509: 51, 3870975368: 24, 936343771: 49, 3870985078: 257 };
const postOf = (n) => POSTS[n.id] ?? Number(n.tags.ref);
/**
 * Refuerzo de Mejostilla en días lectivos, por el número de cada poste (folletos RM). Por la mañana va por
 * Mejostilla y vuelve por la Avenida de la Universidad; por la tarde, al revés.
 */
const RM = {
  ref: 'RM', name: 'Plaza de Toros - Campus', color: 0x00a9a5,
  runs: [
    [49, 50, 51, 254, 215, 190, 272, 257, 182, 24, 25, 186, 70, 71, 72, 161, 73, 74, 66, 67, 68, 69, 29],
    [161, 73, 74, 66, 53, 258, 273, 190, 214, 157, 27, 28, 29, 49, 61, 62, 63, 186, 70, 71, 72, 161],
  ],
};
/** Nombre del poste: sin marcas ni erratas. */
const stopName = (n) => {
  // Hay postes que por nombre solo tienen el de la línea o su número.
  if (!n.tags.name || /^(?:l[ií]nea )?\d+$/i.test(n.tags.name)) return ways.filter((w) => w.tags.highway && w.tags.name && !/foot|path|steps|pedestrian/.test(w.tags.highway)).map((w) => ({ name: w.tags.name, d: Math.min(...w.line.slice(1).map((b, i) => toSegment(n, w.line[i], b).d)) })).reduce((a, b) => (b.d < a.d ? b : a)).name.replace(/^Calle /, 'C/ ').replace(/^Avenida /, 'Av. ');
  return n.tags.name
    .replace('(parada taxis)', '').replace('(Carrefour)', '(Hipermercado)').replace(/\s*\((?:Fte\. )?(?:Peugeot|Porcelanosa|Tuco|Norba|Prosegur|Catelsa|Subus)\)/, '')
    .replace('Univesidad', 'Universidad').replace('Hispandidad', 'Hispanidad').replace('Coubertín', 'Coubertin').replace('Cuatros Lugares', 'Cuatro Lugares').replace('n º', 'nº')
    .replace(/([a-záéíóúI])(\d)/g, '$1 $2').replace(/\.(?=[A-ZÁÉÍÓÚ][a-záéíóú])/g, '. ').replace(/\s+/g, ' ').trim();
};

/**
 * Líneas de autobús: las relaciones `route=bus` de OSM, trozo a trozo mientras no
 * se salgan del mapa. Cada trozo es la lista de nodos por los que pasa. Solo las
 * urbanas: los autocares de largo recorrido no paran en la ciudad más que en la estación.
 */
const lines = osm.filter((e) => e.type === 'relation' && e.tags?.type === 'route' && e.tags.route === 'bus' && /^L\w+$/.test(e.tags.ref)).map((rel) => {
  const runs = [];
  let run = [];
  const flush = () => {
    if (run.length > 1) runs.push(run);
    run = [];
  };
  /** Llega hasta el borde mismo del mapa, donde nadie lo ve aparecer. */
  const edgeOf = (inner, outer) => {
    const [a, b] = [spots.get(inner), spots.get(outer)];
    const cut = cutAt(a, b);
    const id = `${inner}/${outer}`;
    if (cut * dist(a, b) < 4) return;
    spots.set(id, { x: a.x + (b.x - a.x) * cut, z: a.z + (b.z - a.z) * cut });
    run.push(id);
  };
  const parts = rel.members.filter((m) => m.type === 'way' && !/platform|stop/.test(m.role)).map((m) => ways.find((w) => w.id === m.ref));
  parts.forEach((w, i) => {
    if (!w) {
      flush();
      return;
    }
    let refs = w.refs;
    if (refs.length > 3 && refs[0] === refs.at(-1) && refs.includes(run.at(-1))) {
      // Una glorieta entera: se entra por un punto y se sale por donde sigue la línea.
      const ring = refs.slice(0, -1);
      const at = ring.indexOf(run.at(-1));
      const turn = [...ring.slice(at), ...ring.slice(0, at)];
      const next = parts[i + 1]?.refs ?? [];
      const out = turn.findIndex((id, k) => k > 0 && (id === next[0] || id === next.at(-1)));
      refs = out > 0 ? turn.slice(0, out + 1) : turn;
    } else if (w.tags.oneway !== 'yes' && !w.tags.junction) {
      const next = parts[i + 1]?.refs;
      const ends = next ? [next[0], next.at(-1)] : [];
      if (run.length > 0 ? run.at(-1) === refs.at(-1) : ends.includes(refs[0])) refs = [...refs].reverse();
    }
    if (run.length > 0 && run.at(-1) !== refs[0]) flush();
    // Calles por las que solo pasa el autobús.
    const lane = ribbon(w.line, 0, Number(w.tags.lanes) === 2 ? 1.65 : 0).slice(0, w.line.length);
    w.refs.forEach((ref, k) => { if (!spots.has(ref)) spots.set(ref, { ...lane[k] }); });
    refs.forEach((ref, k) => {
      const here = within(spots.get(ref), RUN);
      if (here && run.length === 0 && k > 0) edgeOf(ref, refs[k - 1]);
      if (here && run.at(-1) !== ref) run.push(ref);
      if (here || run.length === 0) return;
      edgeOf(run.at(-1), ref);
      flush();
    });
  });
  flush();
  const reach = (list) => list.slice(1).reduce((sum, ref, i) => sum + dist(spots.get(list[i]), spots.get(ref)), 0);
  return { ref: rel.tags.ref, name: LINE_NAMES[rel.tags.ref] ?? rel.tags.name.replace(/^L\w+\s*\((.*)\)$/, '$1'), color: rel.tags.colour ?? '#444444', halts: rel.members.filter((m) => m.type === 'node').map((m) => m.ref), runs: runs.filter((list) => reach(list) > 60 && list.some((ref) => !isOpen(spots.get(ref)))) };
}).filter((l) => l.runs.length > 0);
(() => {
  // Solo lo que se puede recorrer sin acabar en un callejón: la mayor parte fuertemente conexa.
  const by = (key) => { const m = new Map(); for (const l of net) { const list = m.get(l[key]); if (list) list.push(l); else m.set(l[key], [l]); } return m; };
  const doors = { from: by('from'), to: by('to') };
  const reach = (start, list, a, b) => {
    const seen = new Set([start]);
    const queue = [start];
    for (const at of queue) for (const l of doors[a].get(at) ?? []) if (!seen.has(l[b])) { seen.add(l[b]); queue.push(l[b]); }
    return seen;
  };
  let best = new Set();
  const left = new Set(net.map((l) => l.from));
  while (left.size > 0) {
    const [start] = left;
    const out = reach(start, net, 'from', 'to');
    const back = reach(start, net, 'to', 'from');
    const both = new Set([...out].filter((id) => back.has(id)));
    for (const id of both) left.delete(id);
    left.delete(start);
    if (both.size > best.size) best = both;
  }
  if (process.argv.includes('--red')) {
    const lost = new Map();
    for (const l of net) if (!(best.has(l.from) && best.has(l.to))) { const w = roads.find((o) => o.refs.includes(l.from) && o.refs.includes(l.to)) ?? { tags: {} }; const k = `${w.tags.name} ${w.tags.oneway ?? 'doble'} ${w.id}`; lost.set(k, (lost.get(k) ?? 0) + dist(spots.get(l.from), spots.get(l.to))); }
    console.log([...lost].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v.toFixed(0)} m`).join('\n'));
    const tights = roads.filter((w) => w.line.some((p, i) => i > 0 && within(p, RUN) && tight(w.line[i - 1], p))).map((w) => `${w.tags.name} ${w.id} ${Math.round(w.line[0].x)},${Math.round(w.line[0].z)}`);
    const reachable = reach([...best][0], net, 'from', 'to');
    const backs = reach([...best][0], net, 'to', 'from');
    const all = new Set(net.flatMap((l) => [l.from, l.to]));
    const only = (s, o) => [...all].filter((id) => s.has(id) && !o.has(id)).length;
    console.log('se llega pero no se vuelve:', only(reachable, backs), 'se vuelve pero no se llega:', only(backs, reachable), 'ninguna:', [...all].filter((id) => !backs.has(id) && !reachable.has(id)).length);
    for (const w of roads) w.refs.forEach((ref, i) => { if (i === 0 || !all.has(ref)) return; const a = w.refs[i - 1]; if (net.some((l) => (l.from === a && l.to === ref) || (l.to === a && l.from === ref))) return; if (all.has(a)) console.log('cortado', w.tags.name, w.id, Math.round(spots.get(a).x), Math.round(spots.get(a).z), Math.round(dist(spots.get(a), spots.get(ref)))); });
    for (const l of net) if (best.has(l.from) !== best.has(l.to)) { const w = roads.find((o) => o.refs.includes(l.from) && o.refs.includes(l.to)); if (w && spots.get(l.from).x < -224) console.log(best.has(l.from) ? 'sale' : 'entra', w.tags.name, Math.round(spots.get(l.from).x), Math.round(spots.get(l.from).z)); }
    console.log('ESTRECHAS', tights.join('; '));
    console.log('CERRADAS', [...new Set(ways.filter((w) => DRIVABLE.has(w.tags.highway) && closedOff(w) && w.line[0].x < -224).map((w) => w.tags.name))].join('; '));
  }
  net = net.filter((l) => best.has(l.from) && best.has(l.to));
  // En un fondo de saco corto no hay sitio para dar la vuelta, y en uno estrecho el que sale topa con el que entra: no se entra.
  const [leaving, coming] = [by('from'), by('to')];
  const next = (id) => leaving.get(id) ?? [];
  const isStub = (l) => ((dist(spots.get(l.from), spots.get(l.to)) < 14 || (next(l.to).some((o) => o.to === l.from) && Math.abs(l.side ?? 0) < 1)) && next(l.to).every((o) => o.to === l.from)) || !coming.get(l.from)?.length;
  const cut = new Set();
  for (let queue = net; queue.length;) {
    const again = new Set();
    for (const l of queue) {
      if (cut.has(l) || !isStub(l)) continue;
      cut.add(l);
      leaving.set(l.from, next(l.from).filter((o) => o !== l));
      coming.set(l.to, coming.get(l.to).filter((o) => o !== l));
      for (const id of [l.from, l.to]) for (const o of [...next(id), ...(coming.get(id) ?? [])]) again.add(o);
    }
    queue = [...again];
  }
  net = net.filter((l) => !cut.has(l));
})();
// Lo que recorre el autobús y no los coches: tramos que solo usa él.
const linked = new Set(net.map((l) => `${l.from}>${l.to}`));
(() => { for (const run of lines.flatMap((l) => l.runs)) {
  run.slice(1).forEach((to, i) => {
    const key = `${run[i]}>${to}`;
    if (!linked.has(key)) linked.add(key) && net.push({ from: run[i], to, speed: 6, bus: true });
  });
} })();
// Las calles del autobús que se recorren en los dos sentidos también van por la derecha.
(() => { for (const l of net) if (!l.side && linked.has(`${l.to}>${l.from}`)) l.side = laneSide(spots.get(l.from), spots.get(l.to), 1.65); })();
(() => {
  // Los puntos intermedios de una calle se quitan mientras la curva lo permita.
  const doors = { from: new Map(), to: new Map() };
  const hang = (l) => { for (const key of ['from', 'to']) { const list = doors[key].get(l[key]); if (list) list.push(l); else doors[key].set(l[key], [l]); } };
  const drop = (l) => { l.gone = true; for (const key of ['from', 'to']) doors[key].set(l[key], doors[key].get(l[key]).filter((o) => o !== l)); };
  net.forEach(hang);
  for (let changed = true; changed;) {
    changed = false;
    net = net.filter((l) => !l.gone);
    for (const id of new Set(net.map((l) => l.from))) {
      const into = doors.to.get(id) ?? [];
      const out = doors.from.get(id) ?? [];
      if (dist(spots.get(id), COCHERAS.TURN) < 1 || into.length !== 1 || out.length !== 1 || into[0].from === out[0].to || into[0].side || out[0].side) continue;
      const [a, b] = [spots.get(into[0].from), spots.get(out[0].to)];
      const through = [...(into[0].via ?? []), spots.get(id), ...(out[0].via ?? [])];
      if (Math.max(...through.map((p) => toSegment(p, a, b).d)) > 0.9) continue;
      // Al enderezar no se arrima a una esquina que la calle rodeaba.
      if (tight(a, b) && !tight(a, spots.get(id)) && !tight(spots.get(id), b)) continue;
      const [one, two] = [into[0], out[0]];
      const joined = { from: into[0].from, to: out[0].to, speed: into[0].speed, parking: into[0].parking && out[0].parking, across: into[0].across && out[0].across, ...(into[0].slim ? { slim: true } : {}), via: through, refs: [...(into[0].refs ?? []), id, ...(out[0].refs ?? [])], ...(into[0].bus ? { bus: true } : {}) };
      drop(one);
      drop(two);
      net.push(joined);
      hang(joined);
      changed = true;
    }
  }
})();
net = net.filter((l) => !l.gone);
const ids = [...new Set(net.flatMap((l) => [l.from, l.to]))];
const rank = new Map(ids.map((id, i) => [id, i]));
const roadNet = { nodes: ids.map((id) => pack(spots.get(id))), links: net.map((l) => ({ from: rank.get(l.from), to: rank.get(l.to), speed: l.speed, ...(l.side ? { side: l.side } : {}), ...(l.bus ? { bus: true } : {}) })) };
(() => {
  // La entrada a las cocheras: solo la toman los autobuses que han acabado.
  const from = roadNet.nodes.reduce((best, p, i) => (dist(p, COCHERAS.TURN) < dist(roadNet.nodes[best], COCHERAS.TURN) ? i : best), 0);
  if (dist(roadNet.nodes[from], COCHERAS.TURN) > 3) console.log('cocheras: el cruce de entrada se ha movido');
  let last = from;
  for (const p of COCHERAS.WAY_IN) {
    roadNet.nodes.push(pack(p));
    roadNet.links.push({ from: last, to: roadNet.nodes.length - 1, speed: 3.5, bus: true });
    last = roadNet.nodes.length - 1;
  }
  roadNet.depot = roadNet.links.length - 1;
})();

// En calle estrecha el ancho supuesto se mete bajo las fachadas: ante cada casa que pisa la calzada se deja un palmo de acera.
(() => {
  const APRON = 0.6;
  const LANE = 1.35;
  const grow = (poly, by) => {
    const turn = Math.sign(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p.x * q.z - q.x * p.z; }, 0));
    const normal = (p, q) => { const l = dist(p, q) || 1; return { x: (turn * (q.z - p.z)) / l, z: (-turn * (q.x - p.x)) / l }; };
    return poly.map((p, i) => {
      const [m, n] = [normal(poly.at(i - 1), p), normal(p, poly[(i + 1) % poly.length])];
      const k = by / Math.max(0.5, 1 + m.x * n.x + m.z * n.z);
      return { x: p.x + (m.x + n.x) * k, z: p.z + (m.z + n.z) * k };
    });
  };
  const fronts = blocks.filter((b) => {
    const { poly } = b;
    return poly.some((p, i) => {
      const q = poly[(i + 1) % poly.length];
      const n = Math.max(1, Math.ceil(dist(p, q)));
      return Array.from({ length: n }, (_, k) => ({ x: p.x + ((q.x - p.x) * k) / n, z: p.z + ((q.z - p.z) * k) / n })).some((o) => onRoad(o, 0.3));
    });
  }).map((b) => grow(b.poly, APRON));
  // Y delante de talleres y concesionarios, una acera de verdad.
  for (const h of halls) fronts.push(h.pavement);
  for (const poly of fronts) paint('paving', poly);
  // Donde no cabe la acera, el carril manda.
  const near = gridOf(fronts, (poly) => poly, 3);
  const old = gridOf([...sett].map((w) => ribbon(w.line, w.left, w.right)), (poly) => poly, 2);
  for (const l of net) {
    const [a, b] = laneOf(l);
    const n = Math.max(1, Math.ceil(dist(a, b) / 0.5));
    let run = [];
    const lay = () => {
      if (run.length > 1) paint(old(run[0]).some((poly) => inside(run[0], poly)) ? (inside(run[0], INTRAMUROS) ? 'cobble' : 'setts') : 'asphalt', ribbon([run[0], run.at(-1)], LANE, LANE));
      run = [];
    };
    for (let k = 0; k <= n; k += 1) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
      if (near(p).some((poly) => inside(p, poly) || toOutline(p, poly) < LANE)) run.push(p);
      else lay();
    }
    lay();
  }
  console.log('casas con acera ganada a la calzada:', fronts.length);
})();

// La punta de una mediana llega a tocar el carril: por donde pasan coches manda la calzada.
(() => { for (const l of net) {
  const [a, b] = laneOf(l);
  const n = Math.ceil(dist(a, b)) || 1;
  for (let k = 0; k <= n; k += 1) {
    const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
    if (onGreen(p)) paint('asphalt', disc(p, 1.7, 8));
  }
} })();

// ------------------------------------------------------------------ autobuses

const edge = new Map();
net.forEach((l, i) => [l.from, ...(l.refs ?? []), l.to].reduce((a, b) => (edge.set(`${a}>${b}`, i), b)));
(() => { for (const line of lines) line.paths = line.runs.map((run) => run.slice(1).map((to, i) => edge.get(`${run[i]}>${to}`)).filter((l, i, list) => l !== list[i - 1])); })();
/** Paradas: el poste va en la acera, a la derecha del carril por el que llega el autobús. */
const here = new Set(nodes.filter((n) => n.tags.highway === 'bus_stop' && within(n, RUN)).map((n) => n.id));
const halts = nodes.filter((n) => n.tags.highway === 'bus_stop' && within(n, RUN)).flatMap((n) => {
  const near = [];
  for (const link of new Set(lines.flatMap((l) => l.paths.flat()))) {
    const [a, b] = laneOf(net[link]);
    const s = toSegment(n, a, b);
    const len = dist(a, b);
    const right = (-(b.z - a.z) * (n.x - s.x) + (b.x - a.x) * (n.z - s.z)) / len;
    const score = s.d + (right > 0 ? 0 : 20);
    if (score < 22) near.push({ score, link, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len, along: Math.min(s.t * len, len - 3), len });
  }
  if (!near.length) return [];
  near.sort((p, q) => p.score - q.score);
  // Donde una casa se come la acera, el poste se corre hasta el primer sitio libre, aunque sea en el tramo siguiente.
  const shiftOf = ({ link, ux, uz, along, len }) => {
    const [a] = laneOf(net[link]);
    const at = (off, s) => ({ x: a.x + ux * s - uz * off, z: a.z + uz * s + ux * off });
    const clear = (s) => { let k = 1; while (k < 9 && onRoad(at(k, s))) k += 0.1; return k < 9 && [-0.3, 0, 0.3].every((u) => [0.3, 0.5, 0.8].every((d) => !builtAt(at(k + d, s + u)))); };
    return [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8, 10, -10, 12, -12, 15, -15, 18, -18].find((s) => (!s || (along + s > 3 && along + s < len - 3)) && clear(along + s));
  };
  const best = near.find((o) => o.score < Math.min(20, near[0].score + 15) && shiftOf(o) !== undefined) ?? near[0];
  const { link, ux, uz, len } = best;
  // Sin sitio en toda la fachada, a media acera de las de palmo y medio que luego se dejan ante las casas.
  const tight = shiftOf(best) === undefined;
  const shift = shiftOf(best) ?? 0;
  const along = best.along + shift;
  const [a] = laneOf(net[link]);
  const at = (off, s = along) => ({ x: a.x + ux * s - uz * off, z: a.z + uz * s + ux * off });
  if (shift !== 0 || tight || best !== near[0]) console.log('parada corrida:', n.tags.name, shift, best === near[0] ? '' : 'a otro tramo');
  let kerb = 1;
  while (kerb < 9 && onRoad(at(kerb)) && !(tight && builtAt(at(kerb + 0.6)))) kerb += 0.1;
  const names = lines.filter((l) => l.paths.flat().includes(link) && !PASSES_BY[l.ref]?.includes(n.id) && (l.halts.includes(n.id) || ALSO_STOPS[l.ref]?.includes(postOf(n)) || l.halts.filter((id) => here.has(id)).length < 3));
  if (names.length === 0 || kerb >= 9) return [];
  const room = [0.4, 1.4, 2.6].every((d) => [-2, 0, 2].every((s) => {
    const p = at(kerb + d, along - 2.6 + s);
    return !onRoad(p) && !builtAt(p) && !onGreen(p);
  }));
  return [{ id: n.id, post: postOf(n), name: stopName(n), ...pack(at(kerb + (tight ? 0.3 : 0.5))), angle: Math.round(Math.atan2(ux, uz) * 1e4) / 1e4, link, along: round(along), kerb: round(kerb), shelter: room && n.tags.shelter !== 'no', lines: names.map((l) => l.ref) }];
});

(() => {
  // La RM va de poste en poste por el camino más corto que pueda hacer un autobús.
  const out = new Map();
  net.forEach((l, i) => { if (out.has(l.from)) out.get(l.from).push(i); else out.set(l.from, [i]); });
  const size = (i) => dist(spots.get(net[i].from), spots.get(net[i].to));
  const back = (i, j) => net[i].from === net[j].to;
  const way = (from, to) => {
    const cost = new Map([[from, 0]]);
    const before = new Map();
    const open = new Set([from]);
    while (open.size > 0) {
      const link = [...open].reduce((a, b) => (cost.get(b) < cost.get(a) ? b : a));
      open.delete(link);
      if (link === to && before.has(to)) {
        const path = [to];
        do path.unshift(before.get(path[0])); while (path[0] !== from);
        return path.slice(1);
      }
      for (const next of out.get(net[link].to) ?? []) {
        if (back(link, next)) continue;
        const paid = cost.get(link) + size(next);
        if (paid >= (next === from ? Infinity : cost.get(next) ?? Infinity)) continue;
        cost.set(next, paid);
        before.set(next, link);
        open.add(next);
      }
    }
    return null;
  };
  const posts = new Map(halts.filter((h) => h.post).map((h) => [h.post, h]));
  const missing = [...new Set(RM.runs.flat())].filter((p) => !posts.has(p));
  if (missing.length > 0) console.log('RM: postes que no están en el mapa', missing.join(' '));
  const paths = RM.runs.map((run) => {
    const list = run.filter((p) => posts.has(p)).map((p) => posts.get(p));
    const links = [list[0].link];
    for (const [i, h] of list.entries()) {
      if (i === 0 || (h.link === links.at(-1) && h.along > list[i - 1].along)) continue;
      const path = way(links.at(-1), h.link);
      if (!path) throw new Error(`RM: no hay camino hasta ${h.name}`);
      links.push(...path);
    }
    for (const h of list) if (!h.lines.includes('RM')) h.lines.push('RM');
    return links;
  });
  lines.push({ ref: RM.ref, name: RM.name, color: `#${RM.color.toString(16).padStart(6, '0')}`, halts: [], runs: [], paths });
})();

// ------------------------------------------------------ marcas y aparcamiento

const marks = [];
const crossings = nodes.filter((n) => n.tags.highway === 'crossing' && within(n, TERRAIN));
const zebras = [];
(() => { for (const c of crossings) {
  for (const w of roads) {
    const k = w.line.findIndex((p) => dist(p, c) < 0.2);
    if (k < 0) continue;
    const a = w.line[Math.max(0, k - 1)];
    const b = w.line[Math.min(w.line.length - 1, k + 1)];
    const len = dist(a, b);
    zebras.push({ ...pack(c), angle: Math.round(Math.atan2(b.x - a.x, b.z - a.z) * 1e4) / 1e4, left: round(w.left + (w.across ?? 0) - 0.3), right: round(w.right - 0.3), ...(c.tags.crossing === 'traffic_signals' || c.tags['crossing:signals'] === 'yes' ? { lit: true } : {}), len });
    break;
  }
} })();
/** Punto de un paso: `right` metros a la derecha de la marcha y `ahead` hacia delante. */
const onZebra = (z, right, ahead = 0) => ({ x: z.x - Math.cos(z.angle) * right + Math.sin(z.angle) * ahead, z: z.z + Math.sin(z.angle) * right + Math.cos(z.angle) * ahead });
/** Lo que de verdad se ve en el suelo, con las aceras ganadas ante las casas. */
const tops = gridOf(surfaces.slice(1), (s) => s.poly, 1);
// De arriba abajo, que lo de abajo son barrios de miles de lados.
const onTar = (p) => /asphalt|setts/.test(tops(p).findLast((s) => inside(p, s.poly))?.kind ?? '');
/** Del centro de un paso al bordillo de un lado (−1 izquierda, 1 derecha), hasta 14 m. */
const toKerb = (z, side, ahead = 0) => {
  let d = 0;
  while (d < 14 && onTar(onZebra(z, side * d, ahead))) d += 0.1;
  return d;
};
/** ¿Llega de bordillo a bordillo en todo su ancho? */
(() => { for (let i = zebras.length - 1; i >= 0; i -= 1) if (SUR.NO_ZEBRA.some(([x, z]) => dist(zebras[i], { x, z }) < 1.5)) zebras.splice(i, 1); })();
(() => { for (const own of [...CALCO.ZEBRAS, ...SUR.ZEBRAS]) {
  for (let i = zebras.length - 1; i >= 0; i -= 1) if (!zebras[i].traced && dist(zebras[i], own) < 10) zebras.splice(i, 1);
  const { exact, ...z } = own;
  zebras.push({ ...z, len: 10, traced: true });
} })();
// Los del sur van medidos a ojo en la foto: se cuadran con los bordillos de aquí, sin apartarse más de un par de metros.
(() => { for (const own of SUR.ZEBRAS) {
  if (own.exact) continue;
  const z = zebras.find((o) => o.traced && o.x === own.x && o.z === own.z);
  let best = null;
  for (let turn = -9; turn <= 9; turn += 1) for (let ahead = -5; ahead <= 5; ahead += 1) for (let aside = -4; aside <= 4; aside += 1) {
    const p = { ...z, ...onZebra(z, aside, ahead * 0.5), angle: z.angle + turn * 0.05 };
    if (!onTar(p)) continue;
    const [l, r] = [-1, 1].map((side) => [-2, -1, 0, 1, 2].map((a) => toKerb(p, side, a)));
    if (Math.min(...l) < 0.9 || Math.min(...r) < 0.9) continue;
    const reach = own.left + 3;
    const lean = [l, r].reduce((n, k) => n + (Math.min(...k) > reach ? 1.6 : Math.max(...k) - Math.min(...k)), 0);
    const score = lean + Math.abs(ahead) * 0.05 + Math.abs(aside) * 0.1 + Math.abs(turn) * 0.03;
    if (!best || score < best.score) best = { score, p, left: Math.min(reach, Math.min(...l) - 0.3), right: Math.min(reach, Math.min(...r) - 0.3) };
  }
  if (!best || best.score > 2.6) console.log(`paso del sur sin cuadrar: ${own.x}, ${own.z} (${best ? best.score.toFixed(1) : 'fuera de la calzada'})`);
  if (best) Object.assign(z, pack(best.p), { angle: Math.round(best.p.angle * 1e4) / 1e4, left: round(best.left), right: round(best.right) });
  else zebras.splice(zebras.indexOf(z), 1);
} })();
const fits = (z) => z.traced || [-1, 1].every((side) => [-1.8, 0, 1.8].every((ahead) => toKerb(z, side, ahead) < (side < 0 ? z.left : z.right) + 1.1));
/** Lado del paso `a` que queda de espaldas a `b`. */
const away = (a, b) => ((b.x - a.x) * -Math.cos(a.angle) + (b.z - a.z) * Math.sin(a.angle) > 0 ? -1 : 1);
// Donde la calle se abre en dos, el mapa trae un paso por calzada: es uno solo, de acera a acera.
(() => { for (let i = 0; i < zebras.length; i += 1) {
  const j = zebras.findIndex((o, k) => {
    const z = zebras[i];
    if (k <= i || dist(o, z) > 9 || fits(z) || fits(o) || Math.abs(Math.cos(o.angle - z.angle)) < 0.88) return false;
    const ahead = (o.x - z.x) * Math.sin(z.angle) + (o.z - z.z) * Math.cos(z.angle);
    // Si por fuera no hay acera cerca, son dos bocacalles seguidas.
    return Math.abs(ahead) < dist(o, z) * 0.6 && toKerb(z, away(z, o)) < 13 && toKerb(o, away(o, z)) < 13;
  });
  if (j < 0) continue;
  const [z, o] = [zebras[i], zebras[j]];
  const outer = (a, b) => onZebra(a, away(a, b) * toKerb(a, away(a, b)));
  const [a, b] = [outer(z, o), outer(o, z)];
  let angle = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
  if (Math.cos(angle - z.angle) < 0) angle -= Math.PI;
  const half = round(dist(a, b) / 2 - 0.3);
  zebras.splice(j, 1);
  zebras[i] = { ...pack({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }), angle: Math.round(angle * 1e4) / 1e4, left: half, right: half, ...(z.lit || o.lit ? { lit: true } : {}), len: z.len };
} })();
// Dos nodos del mismo paso, a tres metros: basta con uno.
(() => { for (let i = zebras.length - 1; i > 0; i -= 1) if (zebras.slice(0, i).some((o) => dist(o, zebras[i]) < 4)) zebras.splice(i, 1); })();
(() => { for (const z of zebras) {
  if (fits(z)) continue;
  // En la boca de una bocacalle: se mete en ella hasta que haya acera a los dos lados.
  const moved = Array.from({ length: 48 }, (_, i) => ({ ...z, ...onZebra(z, 0, (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2) * 0.5) })).find((at) => onRoad(at) && fits(at));
  if (moved) Object.assign(z, pack(moved));
} })();
(() => { for (const z of zebras) {
  if (fits(z)) continue;
  // Calzada partida con un solo carril en el mapa: el paso llega hasta la otra acera.
  const [left, right] = [toKerb(z, -1), toKerb(z, 1)];
  if (left < 13 && right < 13) Object.assign(z, { left: round(left - 0.3), right: round(right - 0.3) });
} })();
(() => {
  // Los que caen en la boca de un cruce quedan sesgados: se corren por su calle hasta donde los dos bordillos
  // van rectos, y se ponen a escuadra con ella.
  const EDGE = [-2, -1, 0, 1, 2];
  const kerbs = (z) => [-1, 1].map((side) => EDGE.map((ahead) => toKerb(z, side, ahead)));
  const bias = (z) => Math.max(...kerbs(z).map((k) => Math.max(...k) - Math.min(...k)));
  let [moved, removed] = [0, 0];
  for (const z of zebras.filter((o) => !o.traced)) {
    const was = bias(z);
    if (was < 1) continue;
    let best = null;
    for (const w of roads) for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 0.5 || toSegment(z, a, b).d > 14) continue;
      let angle = Math.atan2(b.x - a.x, b.z - a.z);
      if (Math.cos(angle - z.angle) < 0) angle += Math.PI;
      if (Math.cos(angle - z.angle) < 0.8) continue;
      for (let s = 0; s <= len; s += 0.5) {
        const p = { x: a.x + ((b.x - a.x) * s) / len, z: a.z + ((b.z - a.z) * s) / len, angle };
        const far = dist(p, z);
        if (far > 14 || (best && far >= best.far)) continue;
        const k = kerbs(p);
        if (Math.max(...k.map((v) => Math.max(...v) - Math.min(...v))) > 0.8 || k[0][2] + k[1][2] > 15 || k.some((v) => v[2] < 1)) continue;
        if (zebras.some((o) => o !== z && dist(o, p) < 6.5)) continue;
        best = { far, x: p.x, z: p.z, angle, left: Math.min(...k[0]) - 0.3, right: Math.min(...k[1]) - 0.3 };
      }
    }
    if (best) {
      Object.assign(z, pack(best), { angle: Math.round(Math.atan2(Math.sin(best.angle), Math.cos(best.angle)) * 1e4) / 1e4, left: round(best.left), right: round(best.right) });
      moved += 1;
    } else if (was > 3) {
      zebras.splice(zebras.indexOf(z), 1);
      removed += 1;
    }
  }
  // Ninguna raya se sube al bordillo.
  for (const z of zebras) for (const [key, side] of [['left', -1], ['right', 1]]) {
    const reach = Math.min(...EDGE.map((ahead) => toKerb(z, side, ahead)));
    if (reach > 1) z[key] = round(Math.min(z[key], reach - 0.3));
  }
  console.log(`pasos: ${moved} a escuadra, ${removed} fuera`);
})();
/** ¿Cae en un paso o en la acera por la que se entra en él? */
const zebraNear = bagOf(zebras, (z) => z, 24);
const onCrossing = (p) => zebraNear(p, 24, (z) => {
  // Lo lejano se descarta sin trigonometría: se pregunta por todos los pasos millones de veces.
  const far = Math.max(z.left, z.right) + 5;
  if (Math.abs(p.x - z.x) > far || Math.abs(p.z - z.z) > far) return false;
  const ahead = (p.x - z.x) * Math.sin(z.angle) + (p.z - z.z) * Math.cos(z.angle);
  const right = (p.x - z.x) * -Math.cos(z.angle) + (p.z - z.z) * Math.sin(z.angle);
  return Math.abs(ahead) < 2.4 && right > -z.left - 2.5 && right < z.right + 2.5;
});
const zebraFree = (p, room) => !onCrossing(p) && !zebraNear(p, room);
lap('red y pasos');
const roadsNear = gridOf(roads.flatMap((w) => w.line.slice(1).map((q, k) => ({ w, a: w.line[k], q }))), (s) => [s.a, s.q], 9);
/** Rayas continuas de los bordes en las carreteras de campo abierto. */
const edges = [];
(() => { for (const w of roads) {
  if (w.lanes < 2 || w.tags.junction || DECKED.has(w.id) || /residential|_link/.test(w.tags.highway)) continue;
  const inset = w.tags.highway === 'motorway' ? 1.9 : 0.25;
  for (const line of stretches(w, true)) for (const side of [-1, 1]) {
    const at = line.map((p, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const len = dist(a, b) || 1; const off = side * (w.left - inset); return { x: p.x - ((b.z - a.z) / len) * off, z: p.z + ((b.x - a.x) / len) * off }; });
    at.slice(1).forEach((q, i) => {
      const p = at[i];
      const middle = mix2(p, q);
      if (within(p, TERRAIN, -4) && within(q, TERRAIN, -4) && !underDeck(p) && !underDeck(q) && ![p, middle, q].some((m) => roadsNear(m).some((o) => o.w !== w && toSegment(m, o.a, o.q).d < o.w.left + 0.1))) edges.push([round(p.x), round(p.z), round(q.x), round(q.z)]);
    });
  }
}
console.log('rayas de borde:', edges.length); })();
(() => { for (const w of roads) {
  if (w.lanes < 2 || /roundabout|circular/.test(w.tags.junction ?? '')) continue;
  for (let i = 1; i < w.line.length; i += 1) {
    const a = w.line[i - 1];
    const b = w.line[i];
    const len = dist(a, b);
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    for (let lane = 1; lane < w.lanes; lane += 1) {
      const off = -w.left + 0.2 + (w.tags.highway === 'motorway' ? 1.8 : 0) + lane * 3.3;
      for (let s = 1.5; s + 1.5 < len; s += 5) {
        const p = { x: a.x + ux * (s + 1) - uz * off, z: a.z + uz * (s + 1) + ux * off };
        if (!within(p, TERRAIN) || !zebraFree(p, 5)) continue;
        if (roadsNear(p).some((o) => o.w !== w && toSegment(p, o.a, o.q).d < o.w.left - 0.2)) continue;
        marks.push([round(p.x), round(p.z), Math.round(Math.atan2(ux, uz) * 1e3) / 1e3]);
      }
    }
  }
} })();
const wallNear = (p, room) => blocksNear(p).some((b) => within(p, b.box, room) && toOutline(p, b.poly) < room);
/** Esquinas donde algún coche gira de verdad: quien dobla se abre, y ahí no cabe uno aparcado. */
const corners = (() => {
  const bend = (l) => { const [a, b] = laneOf(l); return Math.atan2(b.x - a.x, b.z - a.z); };
  const from = new Map();
  for (const l of net) from.set(l.from, [...(from.get(l.from) ?? []), l]);
  const list = new Map();
  // En un quiebro suave basta con menos sitio.
  for (const l of net) for (const o of from.get(l.to) ?? []) {
    const turn = Math.cos(bend(o) - bend(l));
    if (o.to !== l.from && turn < 0.985) list.set(l.to, { ...spots.get(l.to), room: Math.max(list.get(l.to)?.room ?? 0, turn < 0.94 ? 11 : 6.5) });
  }
  return gridOf([...list.values()], (p) => [p], 11);
})();
const bays = [];
const bayNear = bagOf(bays);
/** Viviendas por edificio, a ciento diez metros cada una. */
const homesNear = gridOf(blocks.map((b) => ({ at: centroid(b.poly), dwell: (Math.abs(signedArea(b.poly)) * b.floors) / 110 })), (o) => [o.at], 45);
let spared = 0;
// En los polígonos no vive nadie, pero las aceras están llenas de furgonetas y de coches de quien trabaja allí.
const workshops = ways.filter((w) => /industrial|commercial|retail/.test(w.tags.landuse ?? '') && w.line.length > 3).map((w) => w.line);
console.log('polígonos con coches a la puerta:', workshops.length);
const rowNear = gridOf(stalls, (s) => [s], 5);
const netNear = gridOf(net.map((l) => ({ l, lane: laneOf(l) })), (o) => o.lane, 5);
(() => { for (const l of net) {
  if (!l.parking && !l.across) continue;
  const [a, b] = laneOf(l);
  const len = dist(a, b);
  const ux = (b.x - a.x) / len;
  const uz = (b.z - a.z) / len;
  for (const aside of [...(l.parking ? [l.slim ? 2.85 : 2.45] : []), ...(l.across ? [l.slim ? -2.85 : -2.8] : [])]) for (let s = 3.4, last = -9; s + 3.4 < len; s += 0.8) {
    if (s - last < 6.4) continue;
    const p = { x: a.x + ux * s - uz * aside, z: a.z + uz * s + ux * aside };
    const ends = [-2.2, 0, 2.2].flatMap((t) => [-0.8, 0.8].map((v) => ({ x: p.x + ux * t - uz * v, z: p.z + uz * t + ux * v })));
    if (corners(p).some((c) => dist(c, p) < c.room)) continue;
    // Junto a la parada no se aparca: es donde se arrima el autobús.
    if (halts.some((h) => {
      const ahead = (p.x - h.x) * Math.sin(h.angle) + (p.z - h.z) * Math.cos(h.angle);
      return ahead > -25 && ahead < 16 && Math.abs((p.x - h.x) * Math.cos(h.angle) - (p.z - h.z) * Math.sin(h.angle)) < 5;
    })) continue;
    // Donde se aparca en batería no hay además fila en línea.
    if (rowNear(p).some((s) => dist(s, p) < 4.6)) continue;
    // En la carretera, ya fuera del barrio, no aparca nadie.
    if (rural(p) && !inBarrio(p)) continue;
    // Ni delante de un vado.
    if (halls.some((h) => dist(h, p) < 13 && Math.abs((p.x - h.x) * Math.cos(h.angle) - (p.z - h.z) * Math.sin(h.angle)) < 6)) continue;
    if (!ends.every((q) => onRoad(q)) || !zebraFree(p, 7) || ends.some((q) => onGreen(q) || builtAt(q) || wallNear(q, 0.4))) continue;
    // Donde se juntan dos calles, la plaza de una puede caer en el carril de la otra.
    if (netNear(p).some((o) => o.l !== l && [-1.9, 0, 1.9].some((t) => toSegment({ x: p.x + ux * t, z: p.z + uz * t }, ...o.lane).d < 2.05))) continue;
    // Al doblar la calle, la plaza de un tramo no pisa la del siguiente.
    if (bayNear(p, 5.6, (o) => (dist(o, p) < 2.4 || Math.abs((o.x - p.x) * uz - (o.z - p.z) * ux) < 2))) continue;
    last = s;
    // En calles de chalés hay más sitio que coches, y donde no vive nadie casi no aparca ninguno.
    const dwell = homesNear(p).filter((o) => dist(o.at, p) < 45).reduce((n, o) => n + o.dwell, 0);
    if (((Math.abs(Math.round(p.x * 7.3) * 31 + Math.round(p.z * 5.1) * 17) % 97) + 0.5) / 97 > Math.max(workshops.some((poly) => inside(p, poly)) ? 0.62 : 0.1, dwell / 42)) { spared += 1; continue; }
    // La raya discontinua que separa las plazas del carril.
    if (l.slim) {
      const [side, on] = [Math.sign(aside) * 1.75, s + 1.6];
      marks.push([round(a.x + ux * on - uz * side), round(a.z + uz * on + ux * side), Math.round(Math.atan2(ux, uz) * 1e3) / 1e3]);
    }
    bays.push({ ...pack(p), heading: Math.round(Math.atan2(ux, uz) * 1e4) / 1e4, out: Math.sign(aside) });
  }
} })();

console.log("plazas en línea:", bays.length, "; vacías por haber pocas casas:", spared);
// ------------------------------------------------------- arbolado y mobiliario

const LANDMARKS = {
  cruz: pack(nodes.find((n) => n.tags.name === 'Cruz de Los Caídos')),
  estatua: pack(nodes.find((n) => n.tags.name === 'Jose Gabriel Ygala')),
  busto: pack(nodes.find((n) => n.tags.name === 'Juan Muñoz Chaves')),
  jinete: pack(nodes.find((n) => /Hernán Cortés/.test(n.tags.name ?? '') && n.tags.historic)),
};
const centre = (id) => {
  const w = ways.find((o) => o.id === id);
  const b = box(w.line);
  return { x: round((b.x0 + b.x1) / 2), z: round((b.z0 + b.z1) / 2), r: round((b.x1 - b.x0 + b.z1 - b.z0) / 4) };
};
LANDMARKS.luminosa = centre(30824102);
LANDMARKS.cisnes = centre(590570798);
LANDMARKS.tritones = centre(775818076);
LANDMARKS.templete = centre(590570800);
LANDMARKS.floristeria = centre(775713222);
// Los otros dos quioscos que constan: el de Cánovas, con su huella, y el de prensa, con su punto.
LANDMARKS.quiosco = centre(775713218);
LANDMARKS.prensa = (({ x, z }) => ({ x: round(x), z: round(z), r: 1.8 }))(ground(39.468918, -6.3790778));
/** Lo que se coloca a mano en `caceres.ts`: ni bancos, ni farolas, ni árboles encima. */
const PLACED = [...MONTE.PLACED, [990, 941, 4], [1898, -2797, 5], [590.8, -526.4, 5], [516.7, -517.5, 5.5], [557.2, -480.2, 1.8], [355.5, -368, 1.8], [351.5, -356.5, 1.8], [548.4, -467.8, 2.4],
  ...[[528, -534], [531.5, -537.5], [538, -545], [541.5, -548.5], [548.5, -556.5], [552, -560], [560, -569], [563.5, -572.5], [570, -580], [573.5, -583.5], [419, -394], [430.5, -391.5], [418, -590]].map(([x, z]) => [x, z, 2.2]),
  [-396, -463.5, 3.5],
  [755.7, -374.3, 5], [647, -475.6, 1.6], [655, -396, 2], [633, -484, 3], [644, -297, 3]];
const reserved = [...halls.flatMap((h) => h.clear), ...PLACED.map(([x, z, r]) => ({ x, z, r })), ...Object.values(LANDMARKS).map((l) => ({ x: l.x, z: l.z, r: (l.r ?? 1.5) + 1.6 })), ...halts.map((h) => ({ x: h.x, z: h.z, r: 4.6 }))];
/** Semáforos que tienen los coches delante; los de los pasos van en `zebras`. */
const signals = nodes.filter((n) => n.tags.highway === 'traffic_signals' && spots.has(n.id) && within(spots.get(n.id), TERRAIN)).map((n) => pack(spots.get(n.id)));
const stopIds = new Map(halts.map((h, i) => [h.id, i]));
const buses = {
  depot: roadNet.depot,
  stops: halts.map(({ id, post, ...h }) => h),
  lines: lines.map((l) => ({
    ref: l.ref, name: l.name, color: parseInt(l.color.slice(1), 16),
    paths: l.paths.map((links) => ({ links, stops: links.flatMap((link) => halts.filter((h) => h.link === link && h.lines.includes(l.ref)).sort((a, b) => a.along - b.along).map((h) => stopIds.get(h.id))) })),
  })),
};

// ------------------------------------------------------- escaleras y pretiles

/** Plazas y explanadas de andar. */
const esplanades = ways.filter((o) => closed(o) && o.tags.area !== 'no' && (o.tags.highway === 'pedestrian' || o.tags.place === 'square')).map((o) => o.line.slice(0, -1));
const squareAt = (p) => esplanades.some((poly) => inside(p, poly));

const steps = [];
(() => { for (const w of ways.filter((o) => o.tags.highway === 'steps' && o.tags.tunnel !== 'yes')) {
  const line = simplify(w.line, 0.8);
  for (let i = 1; i < line.length; i += 1) {
    let [a, b] = [line[i - 1], line[i]];
    {
      // El trazo de OSM llega hasta el eje de la calle: los peldaños acaban en la acera.
      const long = dist(a, b);
      const [ux, uz] = [(b.x - a.x) / long, (b.z - a.z) / long];
      const dry = (d) => [-2.4, -1.2, 0, 1.2, 2.4].every((k) => !onRoad({ x: a.x + ux * d - uz * k, z: a.z + uz * d + ux * k }, 0.5));
      let [from, to] = [0, long];
      while (from < to && !dry(from)) from += 0.25;
      while (to > from && !dry(to)) to -= 0.25;
      if (to - from < 1.2) continue;
      [a, b] = [{ x: a.x + ux * from, z: a.z + uz * from }, { x: a.x + ux * to, z: a.z + uz * to }];
    }
    const len = dist(a, b);
    if (len < 1.2 || ![a, b].every((p) => within(p, TERRAIN, -6))) continue;
    let [ya, yb] = [heightAt(a), heightAt(b)];
    if (ya < yb) [a, b, ya, yb] = [b, a, yb, ya];
    // Con peldaños de metro y medio no es una escalera, es una cuesta: basta el camino.
    if (ya - yb < 0.35 || len / Math.max(2, Math.round((ya - yb) / 0.15)) > 1.5) continue;
    const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    let reach = 0.6;
    const most = Number.parseFloat(w.tags.width) / 2 || (inPark(mid) || squareAt(mid) ? 3 : 2);
    while (reach < most && [-1, 1].every((k) => [0.1, 0.5, 0.9].every((t) => !builtAt({ x: a.x + ux * len * t - uz * reach * k, z: a.z + uz * len * t + ux * reach * k })))) reach += 0.2;
    if (reach < 0.9 || onRoad(mid) || builtAt(mid)) continue;
    // El terreno, más basto, no debe asomar entre los peldaños.
    let bump = 0;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) for (const k of [-1, 0, 1]) bump = Math.max(bump, heightAt({ x: a.x + ux * len * t - uz * reach * k, z: a.z + uz * len * t + ux * reach * k }) - (ya + (yb - ya) * t));
    if (bump > 0.35) continue;
    steps.push({ x: round(mid.x), z: round(mid.z), angle: Math.round(Math.atan2(ux, uz) * 1e4) / 1e4, width: round(wild(mid) && mid.x > 700 ? Math.min(2.6, reach * 2) : reach * 2), length: round(len), yTop: round(ya + bump + 0.03), yBottom: round(yb + bump + 0.03), count: Math.max(2, Math.min(Math.round((ya - yb) / 0.15), Math.floor(len / 0.28))) });
  }
} })();
// Gradas de la ermita de la Paz: el pórtico queda cuatro peldaños por encima de la plaza.
(() => { for (const b of blocks.filter((o) => o.crown === 'porch')) {
  const front = b.poly.map((p, k) => ({ p, q: b.poly[(k + 1) % b.poly.length] })).map(({ p, q }) => ({ p, q, mid: { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 } })).sort((m, n) => heightAt(m.mid) - heightAt(n.mid))[0];
  const len = dist(front.p, front.q);
  const [ox, oz] = [(front.q.z - front.p.z) / len, -(front.q.x - front.p.x) / len];
  const floor = heightAt(front.mid);
  steps.push({ x: round(front.mid.x + ox * 0.8), z: round(front.mid.z + oz * 0.8), angle: Math.round(Math.atan2(ox, oz) * 1e4) / 1e4, width: round(len), length: 1.6, yTop: round(floor + 0.6), yBottom: round(floor), count: 4 });
} })();
const onStairs = (p, margin = 0) => steps.some((s) => {
  const [dx, dz] = [p.x - s.x, p.z - s.z];
  return Math.abs(dx * Math.sin(s.angle) + dz * Math.cos(s.angle)) < s.length / 2 + margin && Math.abs(dx * Math.cos(s.angle) - dz * Math.sin(s.angle)) < s.width / 2 + margin;
});
const walls = [];
(() => {
  // Cada grupo de pistas hundidas, a la cota que más se repite en su borde: por ahí se entra andando. Donde la calle queda más alta o más baja, muro.
  const left = new Set([...sunk].filter((c) => courts.includes(c)));
  while (left.size) {
    const group = [[...left][0]];
    left.delete(group[0]);
    for (const c of group) for (const o of left) if (rimOf(c, 0).some(([p]) => inside(p, o.poly) || toOutline(p, o.poly) < 5)) { group.push(o); left.delete(o); }
    const rim = group.flatMap((c) => rimOf(c, 0.5)).filter(([p]) => !group.some((o) => inside(p, o.poly))).map(([p]) => heightAt(p));
    const fits = (y) => rim.filter((h) => Math.abs(h - y) < 0.3).length;
    const y = rim.reduce((best, h) => (fits(h) > fits(best) || (fits(h) === fits(best) && h < best) ? h : best));
    for (const c of group) c.y = round(y);
    console.log('pista hundida:', group.map((c) => `${c.kind} ${round(c.x)} ${round(c.z)}`).join(' + '), 'a', round(y), 'borde de', round(Math.min(...rim)), 'a', round(Math.max(...rim)));
  }
  for (const c of sunk) if (c.y !== undefined) for (const [p, q] of rimOf(c, 0.18)) {
    const mid = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
    if ([...sunk].some((o) => o !== c && inside(mid, o.poly)) || onRoad(mid, 0.3) || builtAt(mid) || onStairs(mid, 0.3)) continue;
    const [hp, hq] = [heightAt(p), heightAt(q)];
    if (Math.max(Math.abs(hp - c.y), Math.abs(hq - c.y)) < 0.35) continue;
    walls.push({ a: pack(p), b: pack(q), thick: 0.3, y0: round(Math.min(hp, hq, c.y) - 0.8), topA: round(Math.max(hp, c.y) + 0.85), topB: round(Math.max(hq, c.y) + 0.85) });
  }
})();
(() => { for (const w of ways.filter((o) => /^(wall|retaining_wall)$/.test(o.tags.barrier ?? ''))) {
  for (let i = 1; i < w.line.length; i += 1) {
    const [a, b] = [w.line[i - 1], w.line[i]];
    const len = dist(a, b);
    const n = Math.max(1, Math.round(len / 3));
    for (let k = 0; k < n; k += 1) {
      const [p, q] = [k, k + 1].map((t) => ({ x: a.x + ((b.x - a.x) * t) / n, z: a.z + ((b.z - a.z) * t) / n }));
      const mid = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      if (len / n < 0.6 || !within(mid, TERRAIN, -4) || onRoad(mid, 0.4) || builtAt(mid) || onStairs(mid, 0.3) || onStairs(p) || onStairs(q)) continue;
      walls.push({ a: pack(p), b: pack(q), thick: 0.35, y0: round(Math.min(heightAt(p), heightAt(q)) - 0.8), topA: round(heightAt(p) + 0.85), topB: round(heightAt(q) + 0.85) });
    }
  }
} })();

/** Delante de una escalera, donde un murete la dejaría sin salida. */
const stairFoot = (p) => steps.some((s) => {
  const [dx, dz] = [p.x - s.x, p.z - s.z];
  return Math.abs(dx * Math.sin(s.angle) + dz * Math.cos(s.angle)) < s.length / 2 + 6 && Math.abs(dx * Math.cos(s.angle) - dz * Math.sin(s.angle)) < s.width / 2 + 1.6;
});
/** Puntos cada dos metros a lo largo del borde de una vía, de `from` a `to`. */
function edgeOf({ way, side, off, from, to }) {
  const w = roads.find((o) => o.id === way);
  const pts = [];
  for (let i = 1; i < w.line.length; i += 1) {
    const [a, b] = [w.line[i - 1], w.line[i]];
    const len = dist(a, b);
    const d = (side > 0 ? w.right : w.left) + off;
    for (let s = 0; s < len; s += 2) pts.push({ x: a.x + ((b.x - a.x) * s) / len - ((b.z - a.z) / len) * d * side, z: a.z + ((b.z - a.z) * s) / len + ((b.x - a.x) / len) * d * side });
  }
  const nearest = ([x, z]) => pts.reduce((best, p, i) => (dist(p, { x, z }) < dist(pts[best], { x, z }) ? i : best), 0);
  const [i, j] = [nearest(from), nearest(to)].sort((m, n) => m - n);
  return pts.slice(i, j + 1);
}
(() => {
  const along = REPASO.BORDES.filter((o) => o.kind === 'wall').map((o) => ({ high: o.high, line: edgeOf(o) }));
  for (const { high, line } of [...along, ...REPASO.MUROS.map((o) => ({ ...o, line: o.line.map(([x, z]) => ({ x, z })) }))]) for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const len = dist(a, b);
    const n = Math.max(1, Math.round(len / 3));
    // La ladera que sujeta: lo que hay cinco metros más allá, por el lado que sube.
    const top = (p) => {
      if (high) return heightAt(p) + high;
      const up = Math.max(...[-5, 5].map((d) => heightAt({ x: p.x - ((b.z - a.z) / len) * d, z: p.z + ((b.x - a.x) / len) * d })));
      return Math.min(heightAt(p) + 4, Math.max(heightAt(p) + 2, up + 0.5));
    };
    for (let k = 0; k < n; k += 1) {
      const [p, q] = [k, k + 1].map((t) => ({ x: a.x + ((b.x - a.x) * t) / n, z: a.z + ((b.z - a.z) * t) / n }));
      const mid = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      if (onRoad(mid, 0.2) || builtAt(mid) || onStairs(mid, 0.3) || (high && stairFoot(mid))) continue;
      walls.push({ a: pack(p), b: pack(q), thick: 0.35, y0: round(Math.min(heightAt(p), heightAt(q)) - 0.8), topA: round(top(p)), topB: round(top(q)) });
    }
  }
})();

/** Trozos de camino que se dejan sin ajardinar: `[a, b, medio ancho]`. */
const trails = walks.filter((w) => !closed(w)).flatMap((w) => w.line.slice(1).map((b, i) => [w.line[i], b, w.tags.highway === 'steps' ? 2.4 : /^(footway|path|cycleway)$/.test(w.tags.highway) ? 1.8 : 3.6]));
(() => {
  // Jardines que OSM no dibuja, o que dibuja como «parque» a secas: donde la foto enseña verde, tierra con césped y no losa.
  const keptHere = gridOf(reserved, (o) => [o], Math.max(...reserved.map((o) => o.r)) + 1);
  const trailsNear = gridOf(trails, (s) => [s[0], s[1]], 4);
  const lots = parks.filter((w) => !/paved|sett|stone/.test(w.tags.surface ?? '') && w.id !== PASEO && w.id !== 30824095).map((w) => ({ poly: w.line.slice(0, -1) })).filter(({ poly }) => {
    const b = box(poly);
    let [all, green] = [0, 0];
    for (let z = b.z0 + 0.5; z < b.z1; z += 1) for (let x = b.x0 + 0.5; x < b.x1; x += 1) if (inside({ x, z }, poly)) { all += 1; if (isVerdant({ x, z })) green += 1; }
    return all > 30 && green / all > 0.35;
  });
  const lotsNear = gridOf(lots, (l) => l.poly);
  const squaresNear = gridOf(esplanades, (poly) => poly);
  const field = new Float32Array(LAWN.w * LAWN.h);
  for (let j = 2; j < LAWN.h - 2; j += 1) for (let i = 2; i < LAWN.w - 2; i += 1) {
    const p = { x: TERRAIN.x0 + i + 0.5, z: TERRAIN.z0 + j + 0.5 };
    if (!verdant[j * LAWN.w + i] && !lotsNear(p).length) continue;
    const lot = lotsNear(p).some((l) => inside(p, l.poly));
    if (!lot && (!verdant[j * LAWN.w + i] || squaresNear(p).some((poly) => inside(p, poly)))) continue;
    if (onRoad(p, 1.7) || builtAt(p) || wallNear(p, 1.7) || onLeisure(p, 1.2) || onStairs(p, 1) || onCrossing(p) || wild(p) || inside(p, SLOPE) || onGreen(p) || keptHere(p).some((r) => dist(r, p) < r.r)) continue;
    if (trailsNear(p).some(([a, b, half]) => toSegment(p, a, b).d < half)) continue;
    if (!lot && toOutline(p, paseo.line) < 14) continue;
    field[j * LAWN.w + i] = lot ? 2 : 1;
  }
  // Una copa sobre la acera no es un jardín: fuera de los parques se pide un ancho de cinco metros.
  const wideOpen = new Uint8Array(field.length);
  const around = [-2, -1, 0, 1, 2].flatMap((v) => [-2, -1, 0, 1, 2].map((u) => v * LAWN.w + u));
  for (let c = 0; c < field.length; c += 1) if (field[c] && around.every((o) => field[c + o])) for (const o of around) wideOpen[c + o] = 1;
  for (let c = 0; c < field.length; c += 1) field[c] = field[c] === 2 || (field[c] && wideOpen[c]) ? 1 : 0;
  const rings = contours(soften(field, LAWN.w, LAWN.h, 1, 2), LAWN.w, LAWN.h, (i) => TERRAIN.x0 + i + 0.5, (j) => TERRAIN.z0 + j + 0.5).map((ring) => ({ ring, area: signedArea(ring) }));
  const sign = Math.sign(rings.reduce((m, o) => (Math.abs(o.area) > Math.abs(m.area) ? o : m)).area);
  const holes = rings.filter((o) => Math.sign(o.area) !== sign && Math.abs(o.area) > 6);
  let m2 = 0;
  let count = 0;
  for (const { ring, area } of rings.filter((o) => Math.sign(o.area) === sign && Math.abs(o.area) > 24)) {
    const poly = simplifyRing(ring, 0.22);
    if (poly.length < 4) continue;
    // Los claros se enganchan al contorno por una línea de ida y vuelta, que no encierra nada.
    const hook = poly[0];
    const all = [...poly];
    for (const hole of holes.filter((o) => inside(o.ring[0], ring))) { const inner = simplifyRing(hole.ring, 0.22); if (inner.length > 3) all.push(...(all.length === poly.length ? [hook] : []), ...inner, inner[0], hook); }
    greens.push({ id: 900000 + count, poly: all, seen: true });
    paint('soil', all);
    m2 += Math.abs(area);
    count += 1;
  }
  greensNear = gridOf(greens, (g) => g.poly);
  console.log('jardines vistos en la foto:', count, Math.round(m2), 'm2; parques que eran losa:', lots.length);
})();
(() => {
  // Segunda mirada, por toda la ciudad: jardines algo secos, olivares y solares que se quedaban en losa. Lo pavimentado
  // es liso; la tierra es parda y rugosa; y el verde apagado se ve comparando con lo que lo rodea, no a solas.
  const { w, h } = LAWN;
  const NOTHING = 0, FLOOR = 1, HOUSE = 2;
  const what = new Uint8Array(w * h);
  const stamp = (poly, value) => {
    const b = box(poly);
    for (let j = Math.max(0, Math.ceil(b.z0 - TERRAIN.z0 - 0.5)); j < Math.min(h, b.z1 - TERRAIN.z0 + 0.5); j += 1) {
      const z = TERRAIN.z0 + j + 0.5;
      const cuts = [];
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; if (p.z > z !== q.z > z) cuts.push(p.x + ((z - p.z) * (q.x - p.x)) / (q.z - p.z)); });
      cuts.sort((m, n) => m - n);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let i = Math.max(0, Math.ceil(cuts[k] - TERRAIN.x0 - 0.5)); i < Math.min(w, cuts[k + 1] - TERRAIN.x0 - 0.5); i += 1) what[j * w + i] = value;
    }
  };
  for (const s of surfaces) stamp(s.poly, s.kind === 'paving' || s.kind === 'slabs' ? FLOOR : NOTHING);
  for (const poly of [...esplanades, ...REHECHOS.LOSA, ...REPASO.LOSA, ...REPASO.ARENA, ...REPASO.GRAVA, ...REPASO.ALBERO]) stamp(poly, NOTHING);
  // Los nichos del cementerio llevan tejadillo pardo y no constan como edificio.
  for (const poly of ways.filter((o) => closed(o) && o.tags.landuse === 'cemetery')) stamp(poly.line.slice(0, -1), NOTHING);
  for (const b of blocks) stamp(b.poly, HOUSE);
  // Solo cerca de donde hay suelo que mirar se lee la foto.
  const [light, warm, leafy] = [new Uint16Array(w * h), new Int16Array(w * h), new Int16Array(w * h)];
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const c = j * w + i;
    if (what[c] === HOUSE || (what[c] !== FLOOR && ![-2, 2, -2 * w, 2 * w].some((o) => what[c + o] === FLOOR)) || !within({ x: TERRAIN.x0 + i, z: TERRAIN.z0 + j }, TERRAIN)) continue;
    let [red, green, blue] = [0, 0, 0];
    for (const v of [0.25, 0.75]) for (const u of [0.25, 0.75]) { const p = photo({ x: TERRAIN.x0 + i + u, z: TERRAIN.z0 + j + v }); red += p[0]; green += p[1]; blue += p[2]; }
    light[c] = (red + green + blue) / 4;
    warm[c] = (red - blue) / 4;
    leafy[c] = green - (red + blue) / 2;
  }
  const trailsNear = gridOf(trails, (s) => [s[0], s[1]], 4);
  const seen = new Uint8Array(w * h);
  for (let j = 3; j < h - 3; j += 1) for (let i = 3; i < w - 3; i += 1) {
    const c = j * w + i;
    if (what[c] !== FLOOR || !light[c]) continue;
    let [n, sum, squares, hot, leaf] = [0, 0, 0, 0, 0];
    for (let v = -2; v <= 2; v += 1) for (let u = -2; u <= 2; u += 1) { const d = c + v * w + u; if (!light[d]) continue; n += 1; sum += light[d]; squares += light[d] ** 2; hot += warm[d]; leaf += leafy[d]; }
    if (n < 9) continue;
    const mean = sum / n;
    const rough = Math.sqrt(Math.max(0, squares / n - mean * mean));
    const kind = leaf / n > 4 ? 1 : hot / n > mean * 0.055 && hot / n < mean * 0.15 && mean > 230 && mean < 620 && rough > 11 ? 2 : 0;
    if (!kind) continue;
    const p = { x: TERRAIN.x0 + i + 0.5, z: TERRAIN.z0 + j + 0.5 };
    if (onRoad(p, 2.2) || onLeisure(p, 1.2) || onStairs(p, 1) || onCrossing(p) || (kind === 1 ? wallNear(p, 1.2) : wallNear(p, 0.8)) || trailsNear(p).some(([a, b, half]) => toSegment(p, a, b).d < half)) continue;
    seen[c] = kind;
  }
  // Fuera lo estrecho: una copa o una jardinera sobre la acera no hacen un jardín.
  const DISC = [];
  for (let v = -2; v <= 2; v += 1) for (let u = -2; u <= 2; u += 1) if (u * u + v * v <= 5) DISC.push(v * w + u);
  const wideOpen = new Uint8Array(w * h);
  for (let c = 3 * w; c < w * h - 3 * w; c += 1) if (seen[c] && DISC.every((o) => seen[c + o])) for (const o of DISC) wideOpen[c + o] = 1;
  let count = 0;
  const m2 = { soil: 0, field: 0 };
  for (const [value, ground] of [[2, 'field'], [1, 'soil']]) {
    const field = new Float32Array(w * h);
    for (let c = 4 * w; c < w * h - 4 * w; c += 1) {
      if (!wideOpen[c]) continue;
      // Manda lo que más hay alrededor; la tierra pasa además por debajo del verde.
      let [green, brown] = [0, 0];
      for (let v = -3; v <= 3; v += 1) for (let u = -3; u <= 3; u += 1) { const k = seen[c + v * w + u]; if (k === 1) green += 1; else if (k === 2) brown += 1; }
      field[c] = value === 1 ? (green >= brown ? 1 : 0) : brown > 0 ? 1 : 0;
    }
    const rings = contours(soften(field, w, h, 1, 2), w, h, (i) => TERRAIN.x0 + i + 0.5, (j) => TERRAIN.z0 + j + 0.5).map((ring) => ({ ring, area: signedArea(ring) }));
    const sign = Math.sign(rings.reduce((m, o) => (Math.abs(o.area) > Math.abs(m.area) ? o : m)).area);
    const holes = rings.filter((o) => Math.sign(o.area) !== sign && Math.abs(o.area) > 8);
    const holesNear = gridOf(holes, (o) => [o.ring[0]], 0, 64);
    for (const { ring, area } of rings.filter((o) => Math.sign(o.area) === sign && Math.abs(o.area) > (value === 1 ? 45 : 90))) {
      const poly = simplifyRing(ring, 0.25);
      if (poly.length < 4) continue;
      const b = box(ring);
      const all = [...poly];
      const own = new Set();
      for (let z = b.z0; z <= b.z1 + 64; z += 64) for (let x = b.x0; x <= b.x1 + 64; x += 64) for (const o of holesNear({ x, z })) own.add(o);
      for (const hole of [...own].filter((o) => inside(o.ring[0], ring))) { const inner = simplifyRing(hole.ring, 0.25); if (inner.length > 3) all.push(...(all.length === poly.length ? [poly[0]] : []), ...inner, inner[0], poly[0]); }
      if (value === 1) greens.push({ id: 920000 + count, poly: all, seen: true });
      paint(ground, all);
      m2[ground] += Math.abs(area);
      count += 1;
    }
  }
  greensNear = gridOf(greens, (g) => g.poly);
  console.log('segunda mirada:', count, 'recintos;', Math.round(m2.soil), 'm2 de jardín y', Math.round(m2.field), 'm2 de tierra');
})();
/** Bordes de mediana ancha que llevan valla de tubo. */
const wideRails = [];
/** Y los que llevan quitamiedos. */
const wideGuards = [];
/** Palmeras de las medianas que las llevan en fila. */
const medianPalms = [];
/** Matas de adelfa de `REPASO.ADELFAS`. */
const oleanders = [];
(() => {
  // Medianas de las calles de dos calzadas: en la foto son seto, tierra o acera. La acera ya está puesta.
  const segs = roads.filter((w) => w.tags.oneway === 'yes' && !DECKED.has(w.id)).flatMap((w) => w.line.slice(1).map((b, i) => ({ w, a: w.line[i], b })));
  const segsNear = gridOf(segs, (s) => [s.a, s.b], 6);
  const trailsNear = gridOf(trails, (s) => [s[0], s[1]], 4);
  const STEP = 2;
  let [m2, count] = [0, 0];
  for (const w of roads) {
    if (w.tags.oneway !== 'yes' || DECKED.has(w.id) || w.tags.junction) continue;
    let [run, rail] = [null, null];
    const fenced = REPASO.VALLADAS.includes(w.id) ? wideRails : REPASO.QUITAMIEDOS.includes(w.id) ? wideGuards : null;
    const flush = () => {
      if (run && run.near.length > 2) {
        const poly = [...run.near, ...run.far.reverse()];
        paint(run.kind === 'hedge' ? 'soil' : 'field', poly);
        if (run.kind === 'hedge') greens.push({ id: 950000 + count, poly, seen: true });
        const half = poly.length / 2;
        if (/Miliarios|Avenida de la Constitución/.test(w.tags.name ?? '')) for (let k = 2; k < half; k += 4) medianPalms.push({ x: (poly[k].x + poly[poly.length - 1 - k].x) / 2, z: (poly[k].z + poly[poly.length - 1 - k].z) / 2 });
        if (REPASO.ADELFAS.includes(w.id)) for (let k = 1; k < half; k += 1) {
          const [p, q] = [poly[k], poly[poly.length - 1 - k]];
          for (const t of dist(p, q) > 4 ? [0.3, 0.7] : [0.5]) if (!oleanders.some((o) => dist(o, { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }) < 1.3)) oleanders.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
        }
        m2 += Math.abs(signedArea(poly));
        count += 1;
      }
      run = null;
    };
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 0.5) continue;
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      for (let s = 0; s < len; s += STEP) {
        const at = (d) => ({ x: a.x + ux * s + uz * d, z: a.z + uz * s - ux * d });
        let from = 0;
        while (from < 12 && onRoad(at(from), 0)) from += 0.25;
        let to = from;
        while (to < 32 && !onRoad(at(to), 0)) to += 0.25;
        const [p, q] = [at(from + 0.5), at(to - 0.5)];
        const pair = to < 32 && to - from > 0.6 && within(p, TERRAIN) && segsNear(at(to + 1)).some((o) => o.w !== w && (o.w.tags.name ?? o.w.tags.ref) === (w.tags.name ?? w.tags.ref) && toSegment(at(to + 1), o.a, o.b).d < 7 && ((o.b.x - o.a.x) * ux + (o.b.z - o.a.z) * uz) / dist(o.a, o.b) < -0.9);
        const twin = pair && to - from > 2.4;
        let kind = null;
        if (twin) {
          let [n, green, brown, shut] = [0, 0, 0, false];
          for (let d = from + 0.6; d < to - 0.5; d += 0.6) {
            const c = at(d);
            if (builtAt(c) || onCrossing(c) || onGreen(c) || trailsNear(c).some(([e, f, half]) => toSegment(c, e, f).d < half)) { shut = true; break; }
            const [red, leaf, blue] = photo(c);
            n += 1;
            if (isVerdant(c)) green += 1;
            // Bajo las copas no se ve el suelo: cuenta como tierra.
            if (red - blue > red * 0.14 || (red + leaf + blue < 290 && blue < leaf + 4)) brown += 1;
          }
          // En estas avenidas está plantada entera, aunque las sombras lo tapen.
          if (!shut && n) kind = green / n > 0.4 || /Virgen de Guadalupe|Miliarios|Avenida de la Constitución/.test(w.tags.name ?? '') || REPASO.ADELFAS.includes(w.id) ? 'hedge' : (green + brown) / n > 0.45 ? 'earth' : null;
        }
        if (pair && fenced) (rail ??= []).push(at(from + 0.35));
        else if (rail) { fenced.push(rail); rail = null; }
        if (run && kind !== run.kind) flush();
        if (!kind) continue;
        run ??= { kind, near: [], far: [] };
        run.near.push(p);
        run.far.push(q);
      }
    }
    if (rail) fenced.push(rail);
    flush();
  }
  greensNear = gridOf(greens, (g) => g.poly);
  console.log('medianas anchas:', count, Math.round(m2), 'm2');
})();
// Los caminos que cruzan un jardín van por encima de él: sin esto una escalera acababa en mitad del césped.
(() => { for (const w of walks.filter((o) => !closed(o) && /^(steps|footway|path|pedestrian)$/.test(o.tags.highway) && !wild(o.line[o.line.length >> 1]))) {
  const half = w.tags.highway === 'steps' ? (Number.parseFloat(w.tags.width) || 3) / 2 + 0.2 : w.tags.highway === 'pedestrian' ? 2 : 1.2;
  for (let i = 1; i < w.line.length; i += 1) {
    const [a, b] = [w.line[i - 1], w.line[i]];
    const n = Math.max(1, Math.ceil(dist(a, b)));
    const pts = Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }));
    if (!pts.some(onGreen)) continue;
    // Hasta el bordillo: la calzada no se toca.
    let run = [];
    for (const p of [...pts, null]) {
      if (p && !onRoad(p, half)) { run.push(p); continue; }
      if (run.length > 1) paint(floorOf(w), ribbon([run[0], run.at(-1)], half, half));
      run = [];
    }
    if (!onRoad(b, half)) paint(floorOf(w), disc(b, half, 10));
  }
} })();

// En el casco viejo el empedrado va por el centro, entre dos cintas de losa pegadas a las casas.
/** Van encima de todo: los adoquines de las calles con tráfico se dibujan los últimos. */
let bands = [];
(() => {
  const before = surfaces.length;
  let metres = 0;
  const walls = gridOf(blocks.flatMap((b) => b.poly.map((p, i) => [p, b.poly[(i + 1) % b.poly.length]])), (s) => s, 6);
  const reach = (p, dx, dz) => walls(p).reduce((best, [a, b]) => {
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const det = ex * dz - ez * dx;
    if (Math.abs(det) < 1e-6) return best;
    const t = (ex * (a.z - p.z) - ez * (a.x - p.x)) / det;
    const u = (dx * (a.z - p.z) - dz * (a.x - p.x)) / det;
    return t > 0 && t < best && u >= 0 && u <= 1 ? t : best;
  }, 99);
  for (const w of [...walks.filter((o) => !closed(o) && floorOf(o) === 'cobble' && o.tags.highway !== 'steps'), ...[...sett].filter((o) => o.lanes < 2)]) {
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 1) continue;
      const n = { x: -(b.z - a.z) / len, z: (b.x - a.x) / len };
      const steps = Math.max(1, Math.round(len / 1.5));
      const at = (k) => ({ x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps });
      for (const s of [-1, 1]) {
        const on = (o, by) => ({ x: o.x + n.x * s * by, z: o.z + n.z * s * by });
        let run = [];
        const flush = () => { if (run.length > 1) { paint('slabs', [...run.map((o) => on(o.p, o.d + 0.05)), ...run.map((o) => on(o.p, o.d - o.strip)).reverse()]); metres += (run.length - 1) * (len / steps); } run = []; };
        for (let k = 0; k <= steps; k += 1) {
          const p = at(k);
          const d = reach(p, n.x * s, n.z * s);
          const wide = d + reach(p, -n.x * s, -n.z * s);
          if (d > 5 || wide < 2.6 || wide > 9) { flush(); continue; }
          if (run.length && Math.abs(run.at(-1).d - d) > 1.2) flush();
          run.push({ p, d, strip: Math.max(0.5, Math.min(1, wide * 0.2)) });
        }
        flush();
      }
    }
  }
  bands = surfaces.splice(before);
  console.log('cintas de losa junto al empedrado:', Math.round(metres), 'm');
})();
// Arbolado de los parques: OSM no lo trae uno a uno.
const rnd = random(77);
/** En el orden de `TREE_KINDS` de `src/world/flora.ts`. */
const TREE_KINDS = ['orange', 'cypress', 'plane', 'palm', 'olive', 'sophora', 'privet', 'plum', 'cedar', 'pine', 'holm', 'fanpalm'];
const trees = [];
const treeNear = bagOf(trees);
const keptNear = gridOf(reserved, (o) => [o], Math.max(...reserved.map((o) => o.r)) + 1);
const clear = (p, room) => !treeNear(p, room) && keptNear(p).every((r) => dist(r, p) > r.r + 0.6);
const plantable = (p) => within(p, TERRAIN, -2) && !onStairs(p, 0.6) && !onCrossing(p) && !builtAt(p) && !onRoad(p, 0.7) && !onLeisure(p, 1.6) && open(p);
function plant(p, kind, size) {
  trees.push({ id: 100000 + trees.length, kind, ...pack(p), size: round(size) });
}
const mapped = [...nodes.filter((n) => n.tags.natural === 'tree').map((n) => ({ p: n, kind: n.tags.leaf_type === 'needleleaved' ? 'cypress' : 'plane' })),
  ...ways.filter((w) => w.tags.natural === 'tree_row').flatMap((w) => w.line.slice(1).flatMap((b, i) => {
    const a = w.line[i];
    const n = Math.max(1, Math.round(dist(a, b) / 8));
    return Array.from({ length: n }, (_, k) => ({ p: { x: a.x + ((b.x - a.x) * (k + 0.5)) / n, z: a.z + ((b.z - a.z) * (k + 0.5)) / n }, kind: 'street' }));
  }))];
(() => { for (const p of medianPalms) if (plantable(p) && clear(p, 5)) plant(p, 'plane', 1); })();
(() => { for (const { p, kind } of mapped) {
  if (!plantable(p) || !clear(p, 4)) continue;
  // En acera estrecha, copas pequeñas.
  const tight = wallNear(p, 4);
  if (wallNear(p, 1.6)) continue;
  plant(p, kind === 'cypress' ? 'cypress' : tight || (kind === 'street' && !inPark(p)) ? 'orange' : 'plane', kind === 'cypress' ? 0.9 + rnd() * 0.3 : tight ? 0.95 + rnd() * 0.15 : 1.5 + rnd() * 0.4);
} })();
// OSM no tiene los árboles del paseo uno a uno; la foto aérea del IGN lo muestra cubierto.
(() => { for (const g of greens) {
  const b = box(g.poly);
  if (b.x1 < -224 || b.z0 > SOUTH || g.seen) continue;
  for (let i = 0; i < Math.abs(signedArea(g.poly)) / 5; i += 1) {
    const p = { x: b.x0 + rnd() * (b.x1 - b.x0), z: b.z0 + rnd() * (b.z1 - b.z0) };
    if (!inside(p, g.poly) || toOutline(p, g.poly) < 0.9 || !clear(p, 7.2) || onRoad(p, 1.5) || builtAt(p) || wallNear(p, 1.6)) continue;
    if (g.id === 385037724 || inside(p, SLOPE)) {
      plant(p, 'olive', 1 + rnd() * 0.35);
      continue;
    }
    const pick = rnd();
    plant(p, pick < 0.24 ? 'palm' : pick < 0.32 ? 'cypress' : 'plane', pick < 0.24 ? 0.9 + rnd() * 0.35 : pick < 0.32 ? 0.8 + rnd() * 0.3 : 1.55 + rnd() * 0.5);
  }
} })();

(() => { for (const w of woods.filter((o) => box(o.poly).z0 < SOUTH && !ESTE.WOODS.includes(o.id) && !ALTO.WOODS.includes(o.id) && !PONIENTE.WOODS.includes(o.id) && !isNew(o.poly[0]))) {
  const b = box(w.poly);
  const [x0, x1, z0, z1] = [Math.max(b.x0, -224), Math.min(b.x1, TERRAIN.x1), Math.max(b.z0, TERRAIN.z0), Math.min(b.z1, TERRAIN.z1)];
  const paths = walks.filter((o) => o.line.some((p) => within(p, { x0, x1, z0, z1 }, 30)));
  for (let i = 0; i < ((x1 - x0) * (z1 - z0)) / 9; i += 1) {
    const p = { x: x0 + rnd() * (x1 - x0), z: z0 + rnd() * (z1 - z0) };
    if (!inside(p, w.poly) || !plantable(p) || wallNear(p, 2) || !clear(p, 6.4) || paths.some((o) => o.line.some((q, k) => k > 0 && toSegment(p, o.line[k - 1], q).d < 2.2))) continue;
    const pick = rnd();
    plant(p, pick < 0.2 ? 'cypress' : pick < 0.3 ? 'olive' : 'plane', pick < 0.3 ? 0.9 + rnd() * 0.4 : 1.4 + rnd() * 0.5);
  }
} })();

// Olivos y algún ciprés en la ladera de la Ribera, claros y sin orden.
(() => { for (let i = 0; i < 2600; i += 1) {
  const p = { x: 700 + rnd() * 208, z: -650 + rnd() * 960 };
  if (!inside(p, SLOPE) || !plantable(p) || wallNear(p, 2.4) || onRoad(p, 2) || !clear(p, 9) || walks.some((w) => dist(w.line[0], p) < 260 && w.line.some((q, k) => k > 0 && toSegment(p, w.line[k - 1], q).d < 3))) continue;
  plant(p, rnd() < 0.86 ? 'olive' : 'cypress', 0.95 + rnd() * 0.4);
} })();

// Cada árbol donde lo enseña la foto: la chopera del parque, los jardines y las aceras.
(() => {
  const paths = gridOf(walks.flatMap((w) => w.line.slice(1).map((b, i) => [w.line[i], b])), (s) => s, 3);
  const put = [];
  const cells = new Map();
  const roomy = (p, room) => !treeNear(p, room) && [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => (cells.get(`${Math.floor(p.x / 8) + i},${Math.floor(p.z / 8) + j}`) ?? []).every((t) => dist(t, p) > room)));
  for (let z = TERRAIN.z0 + 4; z < TERRAIN.z1 - 4; z += 3) for (let x = TERRAIN.x0 + 4; x < TERRAIN.x1 - 4; x += 3) {
    if (!within({ x, z }, TERRAIN)) continue;
    const p = { x: x + rnd() * 2.4, z: z + rnd() * 2.4 };
    const forest = wild(p);
    if (!(isVerdant(p) && dusky[lawnCell(p)]) || !plantable(p) || wallNear(p, 1.6) || !roomy(p, forest ? 6.6 : 5.6) || keptNear(p).some((r) => dist(r, p) < r.r + 0.6) || paths(p).some(([a, b]) => toSegment(p, a, b).d < 1.9)) continue;
    const key = `${Math.floor(p.x / 8)},${Math.floor(p.z / 8)}`;
    cells.set(key, [...(cells.get(key) ?? []), p]);
    put.push(p);
  }
  for (const p of put) plant(p, 'plane', 1.4 + rnd() * 0.5);
  console.log('árboles vistos en la foto:', put.length);
})();
(() => {
  // En los brazos, además, los sueltos: alcorques, medianas y olivares, que son motas más oscuras que lo que las rodea.
  const { w, h } = LAWN;
  const [light, tint] = [new Float32Array(w * h), new Uint8Array(w * h)];
  const near = { x0: CORE.x0 + 8, z0: CORE.z0 + 8, x1: CORE.x1 - 8, z1: CORE.z1 - 8 };
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const p = { x: TERRAIN.x0 + i, z: TERRAIN.z0 + j };
    if (within(p, near) || !within(p, TERRAIN)) continue;
    let [red, green, blue] = [0, 0, 0];
    for (const u of [0.25, 0.75]) for (const v of [0.25, 0.75]) { const c = photo({ x: p.x + u, z: p.z + v }); red += c[0] / 4; green += c[1] / 4; blue += c[2] / 4; }
    light[j * w + i] = red + green + blue;
    // Una copa es más verde que azul y nunca parda; las muy cerradas salen casi grises. Una sombra es azulada.
    tint[j * w + i] = (green > blue + 3 && green > red - 6) || (red + green + blue < 290 && blue < green + 4 && green > red - 13) ? 1 : 0;
  }
  const disc = (r) => { const out = []; for (let v = -r; v <= r; v += 1) for (let u = -r; u <= r; u += 1) if (Math.hypot(u, v) <= r + 0.2) out.push(v * w + u); return out; };
  const ring = (r) => [...new Set(Array.from({ length: 16 }, (_, k) => Math.round(Math.sin((k * Math.PI) / 8) * r) * w + Math.round(Math.cos((k * Math.PI) / 8) * r)))];
  const SIZES = [{ core: disc(1), rim: ring(4), gain: 0, mini: true }, { core: disc(2), rim: ring(6), gain: 25 }];
  const found = [];
  for (let j = 8; j < h - 8; j += 1) for (let i = 8; i < w - 8; i += 1) {
    const c = j * w + i;
    if (!tint[c] || light[c] > 340) continue;
    const p = { x: TERRAIN.x0 + i + 0.5, z: TERRAIN.z0 + j + 0.5 };
    if (!isNew(p)) continue;
    let best = null;
    for (const { core, rim, gain, mini } of SIZES) {
      const mean = core.reduce((n, o) => n + light[c + o], 0) / core.length;
      if (mean > 340 || core.reduce((n, o) => n + tint[c + o], 0) < core.length * 0.7) continue;
      const edge = rim.map((o) => light[c + o]).sort((a, b) => a - b)[rim.length >> 1];
      const score = edge - mean + gain;
      if (edge - mean > 78 && (!best || score > best.score)) best = { score, p, mini };
    }
    if (best) found.push(best);
  }
  found.sort((a, b) => b.score - a.score);
  let count = 0;
  for (const { p, mini } of found) {
    if (!clear(p, mini ? 4 : 5) || !plantable(p) || wallNear(p, 1.6)) continue;
    plant(p, 'plane', mini ? 1 : 1.5);
    if (mini && !wild(p)) trees.at(-1).mini = true;
    count += 1;
  }
  console.log('árboles sueltos de los brazos:', count);
})();
(() => {
  // Los de acera y de patio, que en la foto se pierden entre sombras: cada copa que levantó el láser, con su altura.
  const STEP = 2.5;
  const tops = [];
  for (let z = TERRAIN.z0 + 6; z < TERRAIN.z1 - 6; z += STEP) for (let x = TERRAIN.x0 + 6; x < TERRAIN.x1 - 6; x += STEP) {
    const p = { x, z };
    const tall = leafHeight(p);
    if (!(tall > 2.3 && tall < 32) || !within(p, TERRAIN) || wild(p)) continue;
    let top = true;
    for (let i = -1; i <= 1 && top; i += 1) for (let j = -1; j <= 1; j += 1) if ((i || j) && leafHeight({ x: x + i * STEP, z: z + j * STEP }) > tall) { top = false; break; }
    if (top) tops.push({ p, tall });
  }
  tops.sort((a, b) => b.tall - a.tall);
  const byPlace = gridOf(trees, (t) => [t], 6);
  let [put, sized, bare] = [0, 0, 0];
  const named = gridOf(walks.filter((w) => w.tags?.name && w.tags.highway !== 'footway').flatMap((w) => w.line.slice(1).map((b, i) => [w.line[i], b])), (s) => s, 3);
  // Entre dos fachadas próximas, el láser toma por hojas balcones, toldos y cornisas: ahí la foto tiene que dar verde.
  const reach = (p, a) => { for (let d = 0.5; d < 7; d += 0.5) if (builtAt({ x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d })) return d; return 99; };
  const boxed = (p) => [0, 1, 2, 3, 4, 5].some((k) => reach(p, (k * Math.PI) / 6) + reach(p, (k * Math.PI) / 6 + Math.PI) < 11);
  const leafy = (p) => {
    let n = 0;
    for (let u = -2; u <= 2; u += 0.5) for (let v = -2; v <= 2; v += 0.5) { const [red, green, blue] = photo({ x: p.x + u, z: p.z + v }); if (green > blue + 3 && green > red + 1) n += 1; }
    return n > 12;
  };
  for (const { p, tall } of tops) {
    const known = byPlace(p).filter((t) => dist(t, p) < 4.5).sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (known) { if (!known.tall) { known.tall = round(tall); sized += 1; } continue; }
    // El tronco no siempre cae bajo lo más alto de la copa: se arrima al sitio plantable más próximo.
    let at = null;
    for (const r of [0, 1, 2, 3]) {
      for (let k = 0; k < (r ? 12 : 1) && !at; k += 1) {
        const q = { x: p.x + Math.cos((k * Math.PI) / 6) * r, z: p.z + Math.sin((k * Math.PI) / 6) * r };
        if (plantable(q) && !wallNear(q, 1.6) && clear(q, tall > 5 ? 4.2 : 3)) at = q;
      }
      if (at) break;
    }
    if (!at) continue;
    // Ni en mitad de una calle de peatones: es la copa de un jardín, que asoma por encima de la tapia.
    const midway = named(at).some(([a, b]) => toSegment(at, a, b).d < 1.9);
    if (midway || (boxed(at) && !leafy(p) && !leafy(at))) { bare += 1; continue; }
    plant(at, 'plane', 1);
    trees.at(-1).tall = round(tall);
    put += 1;
  }
  console.log('copas del láser:', tops.length, 'árboles nuevos', put, 'con su altura', sized, '; que no lo eran', bare);
})();

const benches = [];
const lamps = [];
const benchNear = bagOf(benches);
const lampNear = bagOf(lamps);
/** Sitio para un mueble de `half` metros a cada lado: ni pegado a un muro ni en medio de un paso estrecho. */
const roomy = (p, half, passage) => {
  const ring = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
  if (ring.some((t) => builtAt({ x: p.x + Math.cos(t) * half, z: p.z + Math.sin(t) * half }))) return false;
  const wall = (t) => [1, 2, 3].some((d) => d * 1.0 <= passage && builtAt({ x: p.x + Math.cos(t) * d, z: p.z + Math.sin(t) * d }));
  return !ring.slice(0, 6).some((t) => wall(t) && wall(t + Math.PI));
};
const free = (p, room) => !onLeisure(p, 0.8) && !benchNear(p, room) && !lampNear(p, room) && !treeNear(p, 1.1) && keptNear(p).every((r) => dist(r, p) > r.r);
(() => { for (const g of greens.filter((o) => !o.seen && o.poly.some((p) => inPark(p)))) {
  const ring = signedArea(g.poly) > 0 ? g.poly : [...g.poly].reverse();
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = dist(a, b);
    if (len < 3) return;
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    // Hacia fuera del parterre, mirando al paseo.
    const at = (s, d) => ({ x: a.x + ux * s + uz * d, z: a.z + uz * s - ux * d });
    for (let s = 1.6; s < len - 1.4; s += 1.5) {
      const p = at(s, 0.75);
      const ahead = at(s, 3);
      if (inPark(p) && !onGreen(ahead) && !onRoad(ahead) && inPark(ahead) && !onGreen(p) && free(p, 5)) benches.push({ ...pack(p), angle: Math.round(Math.atan2(uz, -ux) * 1e4) / 1e4 });
      const post = at(s, 0.35);
      if (inPark(post) && !onGreen(post) && !lampNear(post, 17) && !benchNear(post, 1.6) && free(post, 0)) lamps.push(pack(post));
    }
  });
} })();
// Plazas: bancos y farolas a lo largo del borde, y farolas sueltas en las calles de andar.
(() => { for (const w of ways.filter((o) => closed(o) && within(o.line[0], TERRAIN) && o.id !== PASEO && (o.tags.leisure === 'park' || (o.tags.highway === 'pedestrian' && o.tags.area !== 'no') || o.tags.place === 'square'))) {
  const ring = signedArea(w.line.slice(0, -1)) > 0 ? w.line.slice(0, -1) : w.line.slice(0, -1).reverse();
  if (signedArea(ring) < 180) continue;
  const grand = w.id === 62237623;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = dist(a, b);
    if (len < 3) return;
    const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
    const at = (s, d) => ({ x: a.x + ux * s - uz * d, z: a.z + uz * s + ux * d });
    for (let s = 1.5; s < len - 1; s += 1.5) {
      const post = at(s, grand ? 7 : 2.6);
      const ok = (p) => inside(p, ring) && !onRoad(p, 0.5) && !onGreen(p) && !builtAt(p) && !wallNear(p, 1) && !onStairs(p, 1) && !onCrossing(p);
      if (ok(post) && roomy(post, 0.45, 2) && !lampNear(post, 15) && free(post, 1.6)) lamps.push(pack(post));
      const seat = at(s, grand ? 9 : 3.4);
      if (ok(seat) && roomy(seat, 1.3, 3) && free(seat, 9)) benches.push({ ...pack(seat), angle: Math.round(Math.atan2(-uz, ux) * 1e4) / 1e4 });
    }
  });
} })();
(() => { for (const w of walks.filter((o) => !closed(o) && !/^(steps|footway|track|path)$/.test(o.tags.highway) && !(o.tags.highway === 'cycleway' && inside(o.line[0], COUNTRY)))) {
  for (let i = 1; i < w.line.length; i += 1) {
    const [a, b] = [w.line[i - 1], w.line[i]];
    const len = dist(a, b);
    for (let s = 1; s < len; s += 2) {
      for (const off of [2.4, -2.4]) {
        const p = { x: a.x + ((b.x - a.x) * s) / len - ((b.z - a.z) / len) * off, z: a.z + ((b.z - a.z) * s) / len + ((b.x - a.x) / len) * off };
        if (!within(p, TERRAIN, -4) || onRoad(p, 0.5) || onGreen(p) || builtAt(p) || wallNear(p, 0.5) || onStairs(p, 0.8) || !roomy(p, 0.45, 2) || lampNear(p, 24) || !free(p, 1)) continue;
        lamps.push(pack(p));
      }
    }
  }
} })();
// Aceras: una farola cada veintitantos metros, junto al bordillo.
(() => { for (const w of roads) {
  for (let i = 1; i < w.line.length; i += 1) {
    const a = w.line[i - 1];
    const b = w.line[i];
    const len = dist(a, b);
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    for (let s = 0.5; s < len; s += 2) {
      for (const off of [w.right + 0.6, -w.left - (w.across ?? 0) - 0.6]) {
        const p = { x: a.x + ux * s - uz * off, z: a.z + uz * s + ux * off };
        if (!within(p, TERRAIN, -4) || onRoad(p, 0.35) || onGreen(p) || builtAt(p) || wallNear(p, 0.7) || !zebraFree(p, 5) || !roomy(p, 0.4, 1) || lampNear(p, 21) || !free(p, 0.9)) continue;
        lamps.push(pack(p));
      }
    }
  }
} })();

// ------------------------------------------------------------------- salida

(() => {
  // Una farola en la trazada de un carril la acaba tocando alguien.
  const lanes = roadNet.links.map((l) => {
    const [a, b] = [roadNet.nodes[l.from], roadNet.nodes[l.to]];
    const len = dist(a, b) || 1;
    const [ox, oz] = [(-(b.z - a.z) / len) * (l.side ?? 0), ((b.x - a.x) / len) * (l.side ?? 0)];
    return [{ x: a.x + ox, z: a.z + oz }, { x: b.x + ox, z: b.z + oz }];
  });
  const laneAt = gridOf(lanes, (l) => l, 2);
  const before = lamps.length;
  for (let i = before - 1; i >= 0; i -= 1) if (laneAt(lamps[i]).some(([a, b]) => toSegment(lamps[i], a, b).d < 1.45) || SUR.NO_LAMP.some(([x, z]) => dist(lamps[i], { x, z }) < 2)) lamps.splice(i, 1);
  console.log('farolas quitadas de la trazada:', before - lamps.length);
})();

// Restos de lienzo de un par de metros: parecen postes sueltos.
blocks = blocks.filter((b) => b.style !== 'bullring' && b.style !== 'hall' && (b.style !== 'rampart' || Math.abs(signedArea(b.poly)) >= 6));

const tidy = (b, i) => {
  /** Suelo a lo largo de unos lados, cada metro y medio. */
  const along = (sides) => sides.flatMap(([p, q]) => Array.from({ length: Math.ceil(dist(p, q) / 1.5) + 1 }, (_, k, all) => { const t = k / Math.max(1, Math.ceil(dist(p, q) / 1.5)); return heightAt({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }); }));
  const sides = b.poly.map((p, k) => [p, b.poly[(k + 1) % b.poly.length]]);
  const base = along(sides);
  const low = Math.min(...base);
  const high = Math.max(...base);
  // En cuesta la planta baja se mide desde arriba, para que allí quepa una puerta: calle abajo queda más alta.
  const street = along(sides.filter((_, k) => b.seen[k] === 0));
  const mid = low + (high - low) * 0.5;
  const uphill = b.style === 'tower' || b.style === 'rampart' || b.style === 'belfry' || street.length === 0 ? mid : Math.max(mid, Math.min(Math.max(...street) - 0.9, mid + 2.5));
  // El pórtico de la ermita da a la plaza, sobre sus gradas.
  const porch = b.crown === 'porch' ? Math.min(...sides.map(([p, q]) => heightAt({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }))) + 0.6 : null;
  const first = b.shopY ?? b.level ?? porch ?? uphill;
  return {
    id: 1000 + i, floors: b.floors, poly: b.poly.map(pack), seen: b.seen, y0: round(low - 0.6), base: round(first), y1: round(Math.max(high + 2.5, first + (b.high ?? (b.style === 'old' ? 3.4 + (b.floors - 1) * 3.1 : b.style === 'palace' ? 4.2 + (b.floors - 1) * 3.8 : b.style === 'manor' ? 4.4 + (b.floors - 1) * 3.9 : b.style === 'white' ? 3 + (b.floors - 1) * 2.7 : 3.7 + (b.floors - 1) * 3.05)))),
    // Suelo ante cada fachada: en cuesta, la puerta no puede quedar colgada.
    ...(b.style && b.style !== 'tower' && b.style !== 'rampart' ? { feet: b.poly.map((p, k) => { const q = b.poly[(k + 1) % b.poly.length]; return b.seen[k] === 0 ? round(heightAt({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 })) : 0; }) } : {}),
    ...(b.style ? { style: b.style } : {}), ...(b.crown ? { crown: b.crown } : {}), ...(b.trade ? { trade: true } : {}),
    ...(b.notch ? { notch: b.notch } : {}),
    ...(b.civic !== false && ways.some((w) => w.id === 38329389 && w.line.some((p) => inside(p, b.poly))) && b.floors > 5 || (b.civic !== false && !b.style && b.floors < 7 && publicOnes.some((poly) => inside(middleOf(b.poly), poly))) ? { civic: true } : {}),
  };
};
/** Colegios, centros de salud, polideportivos, emisoras, comisarías, teatros, juzgados y la estación: sin tiendas en los bajos. */
const publicOnes = ways.filter((w) => closed(w) && (/^(school|college|kindergarten|clinic|hospital|library|studio|place_of_worship|police|theatre|social_facility|courthouse|townhall|fire_station|community_centre)$/.test(w.tags.amenity ?? '') || w.tags.leisure === 'sports_centre' || w.tags.building === 'train_station')).map((w) => w.line.slice(0, -1));
// Lo nuevo, al final: así cada casa de antes conserva su número, y con él su color.
const batch = (b) => (isNew(middleOf(b.poly)) ? 6 : box(b.poly).x0 < FAR_WEST ? 5 : box(b.poly).z1 < HIGH_NORTH ? 4 : box(b.poly).z0 > DEEP_SOUTH ? 3 : box(b.poly).x0 > EAST ? 2 : box(b.poly).z0 > SOUTH ? 1 : 0);
for (const { b, next } of holes) blocks.splice(blocks.indexOf(next), 0, Object.assign(b, { seen: b.poly.map(() => -1) }));
blocks = [0, 1, 2, 3, 4, 5, 6].flatMap((n) => blocks.filter((b) => batch(b) === n));
const ready = blocks.map(tidy);
const CLOSED = new Set(['tower', 'rampart', 'belfry', 'church', 'chapel', 'theatre']);
/** Comercio a pie de calle de cada finca, en metros cuadrados por local; lo descarga `tools/bajos.mjs`. Sin entrada, no se sabe. */
async function commerce() {
  const file = join(CACHE, 'bajos.json');
  if (!existsSync(file)) throw new Error('falta tools/cache/bajos.json: node tools/bajos.mjs');
  return Object.fromEntries(Object.entries(JSON.parse(readFileSync(file, 'utf8'))).filter(([, list]) => list).map(([id, list]) => [id, list
    .filter(([floor, use]) => floor !== '-1' && /comerci|oficina|ocio|hostel|hotel|sanidad|espect/i.test(use)).map(([, , size]) => size)]));
}
{
  // Locales: del sitio que da el mapa a la fachada de calle más cercana, sin pisarse.
  const WIDE = { burger: 9, super: 9, cinema: 10, bank: 7.5, hotel: 7, restaurant: 6.5, clothes: 6.5, post: 7.5 };
  const GROUND = { old: 3.4, palace: 4.2, manor: 4.4, white: 3, townhall: 5.2 };
  const lost = [];
  let count = 0;
  let far = 0;
  const boxes = new Map(ready.map((b) => [b, box(b.poly)]));
  const around = gridOf(ready, (b) => b.poly, 1);
  /** Edificios públicos: dentro no hay más comercio que una cafetería, aunque el mapa ponga ahí la oficina de una empresa. */
  const sold = await commerce();
  const parcelOf = new Map(ready.map((b, i) => [b, blocks[i].parcel]));
  const outlineOf = (rel) => { const line = osm.find((o) => o.type === 'relation' && o.id === rel)?.members?.find((m) => m.role === 'outer' && m.geometry)?.geometry; return line && { line: line.map((g) => ground(g.lat, g.lon)) }; };
  /** El Catastro conoce la finca y no tiene ningún comercio a pie de calle. */
  const dry = (b) => sold[parcelOf.get(b)]?.length === 0;
  const official = new Set(ready.filter((b, i) => !b.style && b.floors < 7 && /publicServices/.test(uses.get(blocks[i].parcel)?.use ?? '')));
  /** Los que no están en el mapa abierto llevan su sitio en la clave. */
  const spotOf = (id) => { const [x, z] = id.slice(1).split(',').map(Number); return { x, z }; };
  for (const [id, { kind, name }] of LOCALES) {
    const e = id[0] === '@' ? spotOf(id) : id[0] === 'r' ? outlineOf(Number(id.slice(1))) : id[0] === 'n' ? nodes.find((n) => n.id === Number(id.slice(1))) : ways.find((w) => w.id === Number(id.slice(1)));
    if (!e) { lost.push(`${name}: no está`); continue; }
    const p = e.line ? centroid(e.line) : e;
    if (!within(p, TERRAIN)) continue;
    let best = null;
    for (const b of ready) {
      if (CLOSED.has(b.style) || ((b.civic || official.has(b)) && !/^(post|clinic|cafe|restaurant)$/.test(kind)) || !within(p, boxes.get(b), 24)) continue;
      const inner = inside(p, b.poly);
      b.poly.forEach((v, i) => {
        if (b.seen[i] !== 0) return;
        const arcade = b.notch?.arcade && b.notch.edge === i;
        const ring = arcade ? b.notch.poly : b.poly;
        // Como `edgeFrame`: se mide desde el segundo vértice.
        const [q, o] = [ring[i], ring[(i + 1) % ring.length]];
        const len = dist(q, o);
        const wide = Math.min(WIDE[kind] ?? 5.5, len - 0.8);
        if (wide < 2.8) return;
        const [ux, uz] = [(q.x - o.x) / len, (q.z - o.z) / len];
        const taken = (b.locals ?? []).filter((l) => l.edge === i).map((l) => [l.a, l.b]);
        if (b.notch && b.notch.edge === i && !arcade) taken.push([len - b.notch.to, len - b.notch.from]);
        for (let a = 0.4; a + wide <= len - 0.39; a += 0.4) {
          if (taken.some(([s, t]) => a < t + 0.3 && a + wide > s - 0.3)) continue;
          const c = a + wide / 2;
          const d = dist(p, { x: o.x + ux * c, z: o.z + uz * c });
          if (!within({ x: o.x + ux * c, z: o.z + uz * c }, TERRAIN, -8) || d > 26 || (best && d + (inner ? 0 : 5) >= best.score)) continue;
          // Con otra casa delante no se vería.
          if ([0.25, 1, 2.6].some((d) => [0.1, 0.5, 0.9].some((t) => { const e = { x: o.x + ux * (a + wide * t) - uz * d, z: o.z + uz * (a + wide * t) + ux * d }; return around(e).some((k) => (k !== b || d > 0.9) && within(e, boxes.get(k)) && inside(e, k.notch?.arcade ? k.notch.poly : k.poly)); }))) continue;
          const feet = [0, 0.25, 0.5, 0.75, 1].map((t) => heightAt({ x: o.x + ux * (a + wide * t) - uz * 0.4, z: o.z + uz * (a + wide * t) + ux * 0.4 }));
          const room = b.base + (arcade ? 3.2 : GROUND[b.style] ?? 3.7) - Math.max(...feet);
          if (room < 2.6) continue;
          // El punto del mapa no es exacto: en la duda, la finca que tiene comercio, y a una que no lo tiene no se le cuelga el de la acera de enfrente.
          if (dry(b) && !inner && d > 9) continue;
          const score = d + (inner ? 0 : 5) + (dry(b) ? 9 : 0) + Math.max(0, 3.1 - room) * 8 + (Math.max(...feet) - Math.min(...feet)) * 4;
          if (!best || score < best.score) best = { score, b, edge: i, a, wide, d };
        }
      });
    }
    if (!best) { lost.push(`${name} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`); continue; }
    (best.b.locals ??= []).push({ edge: best.edge, a: round(best.a), b: round(best.a + best.wide), kind, name });
    count += 1;
    far = Math.max(far, best.d);
  }
  console.log(`locales: ${count} colocados, a ${far.toFixed(0)} m como mucho; sin sitio: ${lost.join('; ') || 'ninguno'}`);
}
// ------------------------------------------------------------ aceras y calzada

/**
 * Las calles se han ido pintando a tiras y donde se cruzan quedan picos y triángulos de acera
 * que no existen. Aquí se funden en una sola calzada con las esquinas redondeadas, y cada
 * triángulo entre carriles pasa a ser lo que es en la ortofoto: jardincillo, isleta o cebreado.
 */
const TAR = 0.25;
const TILE_M = 32;
const wide = Math.round((TERRAIN.x1 - TERRAIN.x0) / TAR);
const deep = Math.round((TERRAIN.z1 - TERRAIN.z0) / TAR);
const tarX = (i) => TERRAIN.x0 + (i + 0.5) * TAR;
const tarZ = (j) => TERRAIN.z0 + (j + 0.5) * TAR;
/** Llama a cada celda cuyo centro cae dentro del recinto. */
function fillPoly(poly, put, any = false) {
  const b = box(poly);
  for (let j = Math.max(0, Math.ceil((b.z0 - TERRAIN.z0) / TAR - 0.5)); j < Math.min(deep, (b.z1 - TERRAIN.z0) / TAR + 0.5); j += 1) {
    const z = tarZ(j);
    const cuts = [];
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; if (p.z > z !== q.z > z) cuts.push([p.x + ((z - p.z) * (q.x - p.x)) / (q.z - p.z), q.z > p.z ? 1 : -1]); });
    cuts.sort((m, n) => m[0] - n[0]);
    let turns = 0;
    for (let k = 0; k + 1 < cuts.length; k += 1) {
      turns += cuts[k][1];
      if (any ? turns === 0 : k % 2 === 1) continue;
      for (let i = Math.max(0, Math.ceil((cuts[k][0] - TERRAIN.x0) / TAR - 0.5)); i < Math.min(wide, (cuts[k + 1][0] - TERRAIN.x0) / TAR - 0.5); i += 1) put(j * wide + i);
    }
  }
}
(() => { for (const poly of CALCO.PAVEMENTS) paint('paving', poly); })();
// Plazas de solado rojizo o arenoso, que por el color pasaban por tierra.
(() => { for (const poly of [...REPASO.LOSA, ...REHECHOS.LOSA]) paint('slabs', poly); })();
(() => { for (const poly of [...REPASO.ARENA, ...REPASO.GRAVA, ...REPASO.ALBERO]) paint('sand', poly); })();
const GROUNDS = [...new Set(surfaces.map((s) => s.kind))];
lap('muebles y árboles');
const floorAt = new Uint8Array(wide * deep);
for (const s of surfaces) { const k = GROUNDS.indexOf(s.kind); fillPoly(s.poly, (c) => { floorAt[c] = k; }, s.kind === 'asphalt'); }
const [ASPHALT, SETTS, PAVED] = ['asphalt', 'setts', 'paving'].map((k) => GROUNDS.indexOf(k));
(() => {
  // Entre la acera y el bordillo quedaban lenguas de tierra de un palmo: ahí la acera llega hasta la calzada.
  const FIELD = GROUNDS.indexOf('field');
  const SLIM = Math.round(3.4 / TAR);
  const slim = new Set();
  for (const [step, lines, long] of [[1, deep, wide], [wide, wide, deep]]) for (let l = 0; l < lines; l += 1) {
    const from = step === 1 ? l * wide : l;
    let since = -1;
    let left = 0;
    for (let k = 1; k < long; k += 1) {
      const [was, now] = [floorAt[from + (k - 1) * step], floorAt[from + k * step]];
      if (was !== FIELD && now === FIELD) { since = k; left = was; }
      if (was === FIELD && now !== FIELD && since > 0) {
        if (k - since <= SLIM && ((left === PAVED && now === ASPHALT) || (left === ASPHALT && now === PAVED))) for (let n = since; n < k; n += 1) slim.add(from + n * step);
        since = -1;
      }
    }
  }
  let count = 0;
  const first = surfaces.findIndex((s) => s.kind === 'asphalt');
  const patches = [];
  for (const start of [...slim]) {
    if (!slim.delete(start)) continue;
    const cells = [start];
    for (let k = 0; k < cells.length; k += 1) for (const n of [cells[k] - 1, cells[k] + 1, cells[k] - wide, cells[k] + wide]) if (slim.delete(n)) cells.push(n);
    if (cells.length * TAR * TAR < 0.6) continue;
    const [i0, i1, j0, j1] = cells.reduce(([a, b, c, d], n) => [Math.min(a, n % wide), Math.max(b, n % wide), Math.min(c, Math.floor(n / wide)), Math.max(d, Math.floor(n / wide))], [1e9, 0, 1e9, 0]);
    // Un poco más anchas que el hueco, para que no quede una raya: encima va el asfalto.
    const [w, h] = [i1 - i0 + 7, j1 - j0 + 7];
    const mask = new Float32Array(w * h);
    for (const n of cells) for (const v of [-1, 0, 1]) for (const u of [-1, 0, 1]) mask[(Math.floor(n / wide) - j0 + 3 + v) * w + (n % wide) - i0 + 3 + u] = 1;
    for (const ring of contours(mask, w, h, (i) => tarX(i + i0 - 3), (j) => tarZ(j + j0 - 3))) {
      if (ring.length < 4) continue;
      const far = ring.reduce((m, p, i) => (dist(p, ring[0]) > dist(ring[m], ring[0]) ? i : m), 0);
      const poly = [...simplify(ring.slice(0, far + 1), 0.2).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], 0.2).slice(0, -1)];
      if (poly.length > 2 && Math.abs(signedArea(poly)) > 0.5) patches.push({ kind: 'paving', poly: poly.map(pack) });
    }
    for (const n of cells) floorAt[n] = PAVED;
    count += 1;
  }
  surfaces.splice(first, 0, ...patches);
  console.log('lenguas de tierra entre acera y calzada:', count);
})();
const tar = new Uint8Array(wide * deep);
(() => { for (let c = 0; c < tar.length; c += 1) tar[c] = floorAt[c] === ASPHALT || floorAt[c] === SETTS ? 1 : 0; })();

/** Las dos bocas de un puente: los lados por los que se entra y se sale. */
const mouths = ({ slabs }) => [[slabs[0].a, slabs[0].poly], [slabs.at(-1).b, slabs.at(-1).poly]].flatMap(([e, poly]) => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]).filter(([p, q]) => dist(e, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }) < 7));
/** Bajo un puente la única calzada es la que pasa por debajo. */
const clearDecks = () => {
  for (const d of roadDecks) {
    const own = new Set();
    // En los dos extremos la calzada entra un poco bajo el tablero: si no, al redondear las esquinas se estrecharía.
    const ends = mouths(d);
    for (const { poly } of d.slabs) fillPoly(poly, (c) => {
      const at = { x: TERRAIN.x0 + ((c % wide) + 0.5) * TAR, z: tarZ(Math.floor(c / wide)) };
      if (tar[c] && ends.some(([p, q]) => toSegment(at, p, q).d < 4)) return;
      own.add(c); tar[c] = 0; if (floorAt[c] === ASPHALT) floorAt[c] = PAVED; });
    for (const w of roads) if (!DECKED.has(w.id) && w.line.some((p) => d.slabs.some((s) => s.poly.some((q) => dist(p, q) < 90)))) fillPoly(ribbon(w.line, w.left, w.right), (c) => { if (own.has(c)) { tar[c] = 1; floorAt[c] = ASPHALT; } }, true);
  }
  // La calle del tablero empieza antes que él: hasta la junta hay calzada en el suelo.
  const over = roadDecks.flatMap((d) => d.slabs.map(({ poly }) => ({ poly, ends: mouths(d) })));
  const decked = new Set(BRAZOS.BRIDGES.flatMap((b) => b.over ?? []));
  for (const w of roads) if (decked.has(w.id)) fillPoly(ribbon(w.line, w.left, w.right), (c) => {
    const at = { x: TERRAIN.x0 + ((c % wide) + 0.5) * TAR, z: tarZ(Math.floor(c / wide)) };
    if (over.some(({ poly, ends }) => inside(at, poly) && ends.every(([p, q]) => toSegment(at, p, q).d >= 4))) return;
    tar[c] = 1; floorAt[c] = ASPHALT;
  }, true);
};
clearDecks();

/** Desenfoque de caja, tres veces: redondea las esquinas sin mover los bordes rectos. */
function soften(field, w, h, r, times = 3) {
  let [from, to] = [field, new Float32Array(field.length)];
  const pass = (n, lines, step, skip) => {
    for (let l = 0; l < lines; l += 1) {
      const o = l * skip;
      let sum = 0;
      for (let k = -r; k <= r; k += 1) sum += from[o + Math.max(0, Math.min(n - 1, k)) * step];
      for (let k = 0; k < n; k += 1) {
        to[o + k * step] = sum / (2 * r + 1);
        sum += from[o + Math.min(n - 1, k + r + 1) * step] - from[o + Math.max(0, k - r) * step];
      }
    }
    [from, to] = [to, from];
  };
  // De arriba abajo se lleva la suma de todas las columnas a la vez: saltar de fila en fila por cada una tardaba el triple.
  const sums = new Float64Array(w);
  const down = () => {
    sums.fill(0);
    for (let k = -r; k <= r; k += 1) { const o = Math.max(0, Math.min(h - 1, k)) * w; for (let l = 0; l < w; l += 1) sums[l] += from[o + l]; }
    for (let k = 0; k < h; k += 1) {
      const [o, add, drop] = [k * w, Math.min(h - 1, k + r + 1) * w, Math.max(0, k - r) * w];
      for (let l = 0; l < w; l += 1) { to[o + l] = sums[l] / (2 * r + 1); sums[l] += from[add + l] - from[drop + l]; }
    }
    [from, to] = [to, from];
  };
  for (let t = 0; t < times; t += 1) { pass(w, h, 1, w); down(); }
  return from;
}
/** Contornos a la altura 0,5 (cuadrados de marcha), cerrados y con lo alto a un lado. */
function contours(field, w, h, x, z) {
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : field[j * w + i]);
  const next = new Map();
  const key = (i, j, side) => ((j + 1) * (w + 2) + i + 1) * 2 + side;
  const spot = new Map();
  const cross = (i, j, side) => {
    const k = key(i, j, side);
    if (!spot.has(k)) {
      const [a, b] = [at(i, j), side ? at(i, j + 1) : at(i + 1, j)];
      const t = (0.5 - a) / (b - a);
      spot.set(k, { x: x(i + (side ? 0 : t)), z: z(j + (side ? t : 0)) });
    }
    return k;
  };
  for (let j = -1; j < h; j += 1) for (let i = -1; i < w; i += 1) {
    if (i >= 0 && j >= 0 && i + 1 < w && j + 1 < h) {
      const o = j * w + i;
      const up = field[o] > 0.5;
      if (up === field[o + 1] > 0.5 && up === field[o + w] > 0.5 && up === field[o + w + 1] > 0.5) continue;
    }
    const [a, b, c, d] = [at(i, j) > 0.5, at(i + 1, j) > 0.5, at(i + 1, j + 1) > 0.5, at(i, j + 1) > 0.5];
    const code = a * 1 + b * 2 + c * 4 + d * 8;
    if (code === 0 || code === 15) continue;
    const [T, R, B, L] = [() => cross(i, j, 0), () => cross(i + 1, j, 1), () => cross(i, j + 1, 0), () => cross(i, j, 1)];
    const go = { 1: [[T, L]], 2: [[R, T]], 3: [[R, L]], 4: [[B, R]], 5: [[T, L], [B, R]], 6: [[B, T]], 7: [[B, L]], 8: [[L, B]], 9: [[T, B]], 10: [[R, T], [L, B]], 11: [[R, B]], 12: [[L, R]], 13: [[T, R]], 14: [[L, T]] }[code];
    for (const [p, q] of go) next.set(p(), q());
  }
  const rings = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const ring = [];
    for (let k = start; next.has(k);) { ring.push(spot.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (ring.length > 3) rings.push(ring);
  }
  return rings;
}
/** Recinto de unas celdas, con las esquinas redondeadas. */
function ringOf(cells, r) {
  const m = r * 3 + 2;
  let [i0, i1, j0, j1] = [Infinity, 0, Infinity, 0];
  for (const c of cells) { const [i, j] = [c % wide, Math.floor(c / wide)]; [i0, i1, j0, j1] = [Math.min(i0, i), Math.max(i1, i), Math.min(j0, j), Math.max(j1, j)]; }
  const [w, h] = [i1 - i0 + 1 + m * 2, j1 - j0 + 1 + m * 2];
  const field = new Float32Array(w * h);
  for (const c of cells) field[(Math.floor(c / wide) - j0 + m) * w + (c % wide) - i0 + m] = 1;
  const rings = contours(r ? soften(field, w, h, r) : field, w, h, (i) => tarX(i + i0 - m), (j) => tarZ(j + j0 - m));
  return rings.length ? simplifyRing(rings.reduce((a, b) => (Math.abs(signedArea(a)) > Math.abs(signedArea(b)) ? a : b)), 0.05) : null;
}

/** Píxeles de un recorte de 900 px y 110 m de la ortofoto del PNOA (IGN), centrado en un punto. */
const fromOrtho = (cx, cz, px) => px.map(([u, v]) => ({ x: cx + (u - 450) * (110 / 900), z: cz + (v - 450) * (110 / 900) }));
/** Isletas dibujadas sobre la ortofoto. */
const DRAWN = [
  // Junto a la fuente luminosa: dos jardincillos con palmeras y una mediana, de bordillo rojo y blanco.
  { bars: true, poly: fromOrtho(50, -150, [[437, 297], [458, 305], [474, 322], [482, 342], [478, 365], [468, 388], [455, 401], [438, 396], [425, 382], [417, 362], [418, 335], [425, 312]]), palms: [[449, 342], [462, 330]] },
  { bars: true, poly: fromOrtho(50, -150, [[372, 426], [382, 421], [398, 428], [408, 437], [407, 449], [396, 462], [384, 478], [372, 500], [356, 521], [342, 526], [334, 518], [340, 500], [352, 480], [363, 455]]), palms: [[352, 500], [382, 462]] },
];
const islets = [];
/** Rayas de las medianas pintadas. */
const medianMarks = [];
/** Ejes de las medianas plantadas. */
const medianRows = [];
/** Y los de las enlosadas o pintadas. */
const medianBare = [];
/** Las que llevan valla. */
const medianRails = [];
/** Medianas estrechas de `REPASO.MEDIANS`, a media distancia de las dos calzadas y con sitio para el carril de cada lado. */
function medians() {
  const STEP = 2;
  const PIECE = 24;
  const out = [];
  const lanes = roadNet.links.filter((l) => !l.bus).map((l) => {
    const [a, b] = [roadNet.nodes[l.from], roadNet.nodes[l.to]];
    const len = dist(a, b) || 1;
    const [ox, oz] = [(-(b.z - a.z) / len) * (l.side ?? 0), ((b.x - a.x) / len) * (l.side ?? 0)];
    return { a: { x: a.x + ox, z: a.z + oz }, b: { x: b.x + ox, z: b.z + oz } };
  });
  const lanesNear = gridOf(lanes, (s) => [s.a, s.b], 5);
  const segsNear = gridOf(roads.filter((w) => !w.both && !w.tags.junction).flatMap((w) => w.line.slice(1).map((b, i) => ({ w, a: w.line[i], b }))), (s) => [s.a, s.b], 15);
  const done = new Set();
  const cell = (p, i = 0, j = 0) => `${Math.floor(p.x / 3) + i},${Math.floor(p.z / 3) + j}`;
  const length = {};
  for (const [kind, { half, ways: ids }] of Object.entries(REPASO.MEDIANS)) for (const w of roads.filter((o) => ids.includes(o.id))) {
    let run = [];
    const mine = [];
    const flush = () => {
      if (run.length > 3) {
        length[kind] = (length[kind] ?? 0) + (run.length - 1) * STEP;
        const side = (p, s) => ({ x: p.x + p.nx * p.half * s, z: p.z + p.nz * p.half * s });
        if (kind !== 'hedge' && kind !== 'wide') medianBare.push({ row: run });
        if (REPASO.VALLADAS.includes(w.id)) medianRails.push(run);
        if (kind === 'lines') {
          for (const s of [-1, 1]) for (let i = 0; i + 1 < run.length; i += 1) { const [p, q] = [side(run[i], s), side(run[i + 1], s)]; medianMarks.push([p.x, p.z, q.x, q.z].map((v) => round(v))); }
        } else for (let i = 0; i + 2 < run.length; i += PIECE) {
          // A trozos, con el hueco del desagüe entre uno y otro; las puntas, romas.
          const part = run.slice(i, run.length - i - PIECE < 4 ? run.length : i + PIECE);
          const [first, last] = [part[0], part.at(-1)];
          const nose = (p, by) => ({ x: p.x + p.nz * by, z: p.z - p.nx * by });
          const poly = [nose(first, 0.3), ...part.map((p, k) => side(p, k && k < part.length - 1 ? 1 : 0.6)), nose(last, -0.3), ...part.map((p, k) => side(p, k && k < part.length - 1 ? -1 : -0.6)).reverse()];
          if (kind === 'hedge' || kind === 'wide') medianRows.push({ kind, row: part.slice(1, -1) });
          out.push({ poly, ...(kind === 'paved' || kind === 'broad' ? { paved: true } : {}) });
          if (part.length + i >= run.length) break;
        }
      }
      run = [];
    };
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const len = dist(a, b);
      if (len < 0.5) continue;
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      for (let s = 0; s < len; s += STEP) {
        const p = { x: a.x + ux * s, z: a.z + uz * s };
        let best = null;
        for (const o of segsNear(p)) {
          const far = dist(o.a, o.b);
          if (o.w === w || far < 1 || ((o.b.x - o.a.x) * ux + (o.b.z - o.a.z) * uz) / far > -0.94) continue;
          const t = toSegment(p, o.a, o.b);
          if (t.d < 15 && (t.x - p.x) * uz - (t.z - p.z) * ux > 0 && (!best || t.d < best.d)) best = t;
        }
        const mid = best && { x: (p.x + best.x) / 2, z: (p.z + best.z) / 2, nx: (best.x - p.x) / best.d, nz: (best.z - p.z) / best.d };
        if (!mid || run.length && dist(mid, run.at(-1)) > STEP * 2.2) flush();
        if (!mid) continue;
        const twice = [-1, 0, 1].some((x) => [-1, 0, 1].some((z) => done.has(cell(mid, x, z))));
        // Un coche mide 1,8 m de ancho: el bordillo queda a 1,2 del centro del carril.
        const room = lanesNear(mid).reduce((m, o) => Math.min(m, toSegment(mid, o.a, o.b).d), 99) - 1.2;
        const cellAt = (d) => Math.floor((mid.z + mid.nz * d - TERRAIN.z0) / TAR) * wide + Math.floor((mid.x + mid.nx * d - TERRAIN.x0) / TAR);
        // Entre las dos calzadas puede quedar ya una rendija sin asfaltar, que al redondear bordes se cierra; si es más ancha, es otra mediana.
        let bare = 0;
        for (let d = -6; d <= 6; d += 0.25) if (!tar[cellAt(d)]) bare += 0.25;
        if (twice || room < 0.3 || (!tar[cellAt(0)] && bare > 3.2) || onCrossing(mid) || islets.some((o) => dist(o.poly[0], mid) < 60 && (inside(mid, o.poly) || toOutline(mid, o.poly) < 1)) || hatches.some((o) => dist(o.poly[0], mid) < 60 && (inside(mid, o.poly) || toOutline(mid, o.poly) < 1))) { flush(); continue; }
        if (!tar[cellAt(0)]) for (let d = -1.7; d <= 1.7; d += 0.1) for (const t of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) tar[Math.floor((mid.z + mid.nz * d + uz * t - TERRAIN.z0) / TAR) * wide + Math.floor((mid.x + mid.nx * d + ux * t - TERRAIN.x0) / TAR)] = 1;
        run.push({ ...mid, half: Math.min(half, room) });
        mine.push(mid);
      }
    }
    flush();
    for (const p of mine) done.add(cell(p));
  }
  console.log('medianas estrechas:', out.length, 'trozos;', JSON.stringify(length), 'm');
  return out;
}
const hatches = [...CALCO.HATCHES, ...SUR.HATCHES].map((poly) => ({ poly }));
(() => {
  const seen = new Uint8Array(tar.length);
  const kept = [];
  for (let start = 0; start < tar.length; start += 1) {
    if (seen[start] || tar[start] || floorAt[start] !== PAVED) continue;
    const cells = [start];
    seen[start] = 1;
    let open = false;
    // En cuanto se sabe que es acera corriente se deja, y se marca con un 2 para no volver a recorrerla.
    for (let k = 0; k < cells.length && !open; k += 1) {
      const c = cells[k];
      const i = c % wide;
      if (i === 0 || i === wide - 1 || c < wide || c >= tar.length - wide || cells.length * TAR * TAR > 700) { open = true; break; }
      for (const n of [c - 1, c + 1, c - wide, c + wide]) {
        if (tar[n]) continue;
        if (floorAt[n] !== PAVED || seen[n] === 2) open = true;
        if (!seen[n]) { seen[n] = 1; cells.push(n); }
      }
    }
    const area = cells.length * TAR * TAR;
    if (open || area > 700) { for (const c of cells) seen[c] = 2; continue; }
    const own = new Set(cells);
    const has = (p) => own.has(Math.floor((p.z - TERRAIN.z0) / TAR) * wide + Math.floor((p.x - TERRAIN.x0) / TAR));
    if (ready.some((b) => b.poly.some(has)) || Object.values(LANDMARKS).some(has) || halts.some(has)) continue;
    const mid = { x: cells.reduce((s, c) => s + tarX(c % wide), 0) / cells.length, z: cells.reduce((s, c) => s + tarZ(Math.floor(c / wide)), 0) / cells.length };
    // En una plaza de adoquín, el hueco también es de adoquín.
    const rim = cells.flatMap((c) => [c - 1, c + 1, c - wide, c + wide]).filter((n) => tar[n]);
    if (rim.filter((n) => floorAt[n] === SETTS).length > rim.length * 0.6) {
      const grown = new Set(cells);
      for (let k = 0; k < 4; k += 1) for (const c of [...grown]) for (const n of [c - 1, c + 1, c - wide, c + wide]) grown.add(n);
      const ring = ringOf([...grown], 4);
      if (ring) surfaces.push({ kind: 'setts', poly: ring.map(pack) });
      for (const c of cells) tar[c] = 1;
      continue;
    }
    // En el sur, lo que queda entre calles es isleta de verdad: con jardín si la foto enseña verde.
    if ((fresh(mid) || (mid.x > 685 && mid.z > -60)) && area > 14 && !hatches.some((h) => inside(mid, h.poly))) {
      const ring = ringOf(cells, 3);
      if (ring && Math.abs(signedArea(ring)) > 8) {
        const green = cells.filter((c) => c % 7 === 0 && isVerdant({ x: tarX(c % wide), z: tarZ(Math.floor(c / wide)) })).length / Math.max(1, cells.filter((c) => c % 7 === 0).length);
        islets.push({ poly: ring, ...(green < 0.3 ? { paved: true } : {}) });
      }
      for (const c of cells) tar[c] = 1;
      continue;
    }
    kept.push({ cells, area, mid });
    for (const c of cells) tar[c] = 1;
  }
  // Lo que hay de verdad entre los carriles está calcado de la foto; lo demás son restos de juntar tiras.
  for (const k of kept) if (CALCO.GARDENS.some(([x, z]) => dist(k.mid, { x, z }) < 4)) islets.push({ poly: ringOf(k.cells, 4) });
  islets.push(...CALCO.ISLETS);
  for (const d of DRAWN) islets.push({ poly: d.poly, bars: true });
  islets.push(...medians());
  // El hueco que deja un tablero en el asfalto de abajo no es una isleta.
  for (let i = islets.length - 1; i >= 0; i -= 1) if (underDeck(centroid(islets[i].poly))) islets.splice(i, 1);
  for (const k of kept) if (k.area > 12 && !islets.some((s) => inside(k.mid, s.poly)) && !hatches.some((h) => dist(middleOf(h.poly), k.mid) < 14)) console.log('hueco entre calles sin calcar:', Math.round(k.mid.x), Math.round(k.mid.z), Math.round(k.area) + ' m2');
})();
// Por donde va un carril tiene que caber un coche, por estrecho que sea el callejón.
(() => { for (const { from, to } of roadNet.links) {
  const [a, b] = [roadNet.nodes[from], roadNet.nodes[to]];
  const len = dist(a, b) || 1;
  const [ox, oz] = [((b.z - a.z) / len) * 1.5, ((a.x - b.x) / len) * 1.5];
  fillPoly([{ x: a.x + ox, z: a.z + oz }, { x: b.x + ox, z: b.z + oz }, { x: b.x - ox, z: b.z - oz }, { x: a.x - ox, z: a.z - oz }], (c) => { if (floorAt[c] === PAVED || /^(soil|field)$/.test(GROUNDS[floorAt[c]])) tar[c] = 1; });
} })();
(() => {
  clearDecks();
  // Retales de asfalto que no llevan a ningún sitio: un trozo de vía de servicio cortado por la plaza.
  const seen = new Uint8Array(tar.length);
  const used = new Set(roadNet.nodes.map((p) => Math.floor((p.z - TERRAIN.z0) / TAR) * wide + Math.floor((p.x - TERRAIN.x0) / TAR)));
  const gone = [];
  for (let start = 0; start < tar.length; start += 1) {
    if (seen[start] || !tar[start]) continue;
    const cells = [start];
    seen[start] = 1;
    let keep = false;
    for (let k = 0; k < cells.length && !keep; k += 1) {
      const c = cells[k];
      if (used.has(c) || c % wide === 0 || c % wide === wide - 1 || c < wide || c >= tar.length - wide) { keep = true; break; }
      for (const n of [c - 1, c + 1, c - wide, c + wide]) { if (!tar[n]) continue; if (seen[n] === 2) keep = true; else if (!seen[n]) { seen[n] = 1; cells.push(n); } }
      if (cells.length * TAR * TAR > 140) keep = true;
    }
    if (keep) { for (const c of cells) seen[c] = 2; continue; }
    for (const c of cells) tar[c] = 0;
    gone.push([Math.round(tarX(start % wide)), Math.round(tarZ(Math.floor(start / wide))), Math.round(cells.length * TAR * TAR)].join(' '));
  }
  console.log('retales de asfalto quitados:', gone.join(' | '));
})();
// Una calle estrecha se quedaría sin sitio con tanto redondeo: ahí manda uno más suave.
// Se hace por hojas de medio kilómetro, con su margen: el plano entero de una vez no cabe en memoria.
const LEAF = 2048;
const RIM = 24;
const smooth = new Uint8Array(wide * deep);
const leaves = [];
(() => { for (let j0 = 0; j0 < deep; j0 += LEAF) for (let i0 = 0; i0 < wide; i0 += LEAF) {
  const own = { x0: tarX(i0) - TAR / 2, z0: tarZ(j0) - TAR / 2, x1: tarX(i0 + LEAF) - TAR / 2, z1: tarZ(j0 + LEAF) - TAR / 2 };
  if (!TERRAIN.rects.some((o) => o.x0 < own.x1 && o.x1 > own.x0 && o.z0 < own.z1 && o.z1 > own.z0)) continue;
  const [i1, j1] = [Math.max(0, i0 - RIM), Math.max(0, j0 - RIM)];
  const [w, h] = [Math.min(wide, i0 + LEAF + RIM) - i1, Math.min(deep, j0 + LEAF + RIM) - j1];
  const sheet = new Float32Array(w * h);
  let any = false;
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (tar[(j + j1) * wide + i + i1]) { sheet[j * w + i] = 1; any = true; }
  if (!any) continue;
  const narrow = soften(sheet.slice(), w, h, 2);
  const soft = soften(sheet, w, h, 5);
  for (let c = 0; c < soft.length; c += 1) soft[c] = Math.max(soft[c], narrow[c]);
  for (let j = j0 - j1; j < Math.min(h, j0 - j1 + LEAF); j += 1) for (let i = i0 - i1; i < Math.min(w, i0 - i1 + LEAF); i += 1) if (soft[j * w + i] > 0.5) smooth[(j + j1) * wide + i + i1] = 1;
  leaves.push({ ...own, rings: contours(soft, w, h, (i) => tarX(i + i1), (j) => tarZ(j + j1)) });
} })();
lap('calzada suavizada');
const onTarNow = (p) => { const i = Math.floor((p.x - TERRAIN.x0) / TAR); const j = Math.floor((p.z - TERRAIN.z0) / TAR); return i >= 0 && j >= 0 && i < wide && j < deep && smooth[j * wide + i] === 1; };
const isletNear = gridOf(islets, (s) => s.poly);
const inIslet = (p) => isletNear(p).some((s) => inside(p, s.poly));
(() => {
  const slim = (ring) => {
    // Partido por su punto más lejano al primero: con miles de vértices no se pueden mirar todas las parejas.
    const far = ring.reduce((best, p, i) => (dist(p, ring[0]) > dist(ring[best], ring[0]) ? i : best), 0);
    return [...simplify(ring.slice(0, far + 1), 0.04).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], 0.04).slice(0, -1)];
  };
  let shapes = 0;
  // Cada cuadro de ciudad lleva su trozo de calzada: así nadie mira la red entera para saber qué pisa.
  const clip = (ring, inner, cut) => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length]; const [a, b] = [inner(p), inner(q)]; return [...(a ? [p] : []), ...(a !== b ? [cut(p, q)] : [])]; });
  const alongX = (v) => (p, q) => ({ x: v, z: p.z + ((q.z - p.z) * (v - p.x)) / (q.x - p.x) });
  const alongZ = (v) => (p, q) => ({ x: p.x + ((q.x - p.x) * (v - p.z)) / (q.z - p.z), z: v });
  const plain = surfaces.filter((s) => s.kind !== 'asphalt' && s.kind !== 'setts');
  const over = surfaces.filter((s) => s.kind === 'setts');
  surfaces.length = 0;
  surfaces.push(...plain, ...halls.flatMap((h) => [h.apron, h.rect]).map((poly) => ({ kind: 'slabs', poly: poly.map(pack) })));
  let count = 0;
  for (const leaf of leaves) {
  const rings = leaf.rings.map(slim).filter((ring) => Math.abs(signedArea(ring)) > 1);
  shapes += rings.length;
  const columns = new Map();
  const spread = (list, lo, hi) => { for (const ring of list) { const b = box(ring); for (let k = Math.floor(lo(b) / TILE_M); k <= Math.floor(hi(b) / TILE_M); k += 1) columns.set(k, [...(columns.get(k) ?? []), ring]); } };
  spread(rings, (b) => b.x0, (b) => b.x1);
  for (const [cx, list] of columns) {
    const [x0, x1] = [cx * TILE_M, (cx + 1) * TILE_M];
    if (x0 < leaf.x0 || x1 > leaf.x1) continue;
    const strip = list.map((ring) => clip(clip(ring, (p) => p.x >= x0, alongX(x0)), (p) => p.x <= x1, alongX(x1))).filter((ring) => ring.length > 2);
    for (let cz = Math.floor(leaf.z0 / TILE_M); cz * TILE_M < leaf.z1; cz += 1) {
      const [z0, z1] = [cz * TILE_M, (cz + 1) * TILE_M];
      const parts = strip.map((ring) => clip(clip(ring, (p) => p.z >= z0, alongZ(z0)), (p) => p.z <= z1, alongZ(z1))).filter((ring) => ring.length > 2 && Math.abs(signedArea(ring)) > 0.02);
      if (!parts.length) continue;
      // Un solo recorrido: cada contorno se engancha al primero por una línea de ida y vuelta, que no encierra nada.
      const hook = parts[0][0];
      const poly = [...parts[0], hook];
      for (const part of parts.slice(1)) poly.push(...part, part[0], hook);
      surfaces.push({ kind: 'asphalt', poly: (parts.length > 1 ? poly : parts[0]).map(pack) });
      count += poly.length;
    }
  }
  }
  surfaces.push(...over, ...bands);
  for (const s of islets) surfaces.push({ kind: s.paved ? 'paving' : 'soil', poly: s.poly.map(pack) });
  // Los pasos, hasta el bordillo de ahora.
  let [longer, shorter] = [0, 0];
  for (let i = zebras.length - 1; i >= 0; i -= 1) if (!within(zebras[i], TERRAIN, -4)) zebras.splice(i, 1);
  for (const z of zebras) for (const [key, side] of [['left', -1], ['right', 1]]) {
    let reach = 14;
    for (const ahead of [-2, -1, 0, 1, 2]) {
      let d = 0;
      while (d < 14 && onTarNow(onZebra(z, side * d, ahead)) && !inIslet(onZebra(z, side * d, ahead))) d += 0.1;
      reach = Math.min(reach, d);
    }
    if (reach < 1 || reach >= 14) continue;
    // Al otro lado de un cebreado empieza el paso de la otra calzada: no se montan.
    const twin = Math.min(...zebras.filter((o) => o !== z && Math.abs((o.x - z.x) * Math.sin(z.angle) + (o.z - z.z) * Math.cos(z.angle)) < 4).map((o) => ((z.x - o.x) * Math.cos(z.angle) + (o.z - z.z) * Math.sin(z.angle)) * side).filter((d) => d > 0));
    const next = round(Math.min(reach - 0.3, Math.max(z[key], twin / 2 - 0.2)));
    if (next > z[key] + 0.05) longer += 1;
    else if (next < z[key] - 0.05) shorter += 1;
    z[key] = next;
  }
  console.log('pasos alargados:', longer, 'acortados:', shorter);
  console.log('calzada:', shapes, 'contornos,', count, 'vértices;', islets.length, 'isletas,', hatches.length, 'cebreados');
  // Nadie aparca en una isleta, en un cebreado ni en un paso.
  const bodyOf = (p) => [-2.1, 0, 2.1].flatMap((ahead) => [-0.9, 0.9].map((right) => ({ x: p.x + Math.sin(p.heading) * ahead + Math.cos(p.heading) * right, z: p.z + Math.cos(p.heading) * ahead - Math.sin(p.heading) * right })));
  for (let i = bays.length - 1; i >= 0; i -= 1) if (bodyOf(bays[i]).some((p) => inIslet(p) || onCrossing(p) || hatches.some((h) => inside(p, h.poly)))) bays.splice(i, 1);
  // Se aparca pegado a la acera: donde no hay bordillo al lado, es un cruce o el medio de la calle.
  {
    let [lost, moved, kept] = [0, 0, 0];
    // Las filas del medio de la calle no tienen bordillo, sino otra fila detrás.
    const twice = gridOf(roads.filter((w) => REPASO.FILA_DOBLE.includes(w.id)).flatMap((w) => w.line.slice(1).map((b, i) => [w.line[i], b])), (s) => s, 5);
    const central = (b) => b.out < 0 && twice(b).some(([p, q]) => toSegment(b, p, q).d < 4);
    // A la izquierda, contra la mediana, no se aparca.
    const rows = gridOf(medianRows.concat(medianBare).flatMap(({ row }) => row), (p) => [p], 5);
    for (let i = bays.length - 1; i >= 0; i -= 1) if (bays[i].out < 0 && !central(bays[i]) && rows(bays[i]).some((p) => dist(p, bays[i]) < 5)) bays.splice(i, 1);
    for (let i = bays.length - 1; i >= 0; i -= 1) if (CALCO.NO_PARKING.some(([x, z, r]) => dist(bays[i], { x, z }) < r)) bays.splice(i, 1);
    for (let i = bays.length - 1; i >= 0; i -= 1) if (underDeck(bays[i])) bays.splice(i, 1);
    // Ni farolas ni árboles donde el tablero les pasa por encima.
    for (const list of [lamps, benches, trees]) for (let i = list.length - 1; i >= 0; i -= 1) if (roadDecks.some((d) => d.slabs.some((s) => { const o = Array.isArray(list[i]) ? { x: list[i][1], z: list[i][2] } : list[i]; return inside(o, s.poly) || toOutline(o, s.poly) < 0.8; }))) list.splice(i, 1);
    bays.push(...CALCO.BAYS.map((b) => ({ ...b, out: 1 })));
    for (let i = bays.length - 1; i >= 0; i -= 1) {
      const b = bays[i];
      if (central(b)) { delete b.out; kept += 1; continue; }
      const right = { x: -Math.cos(b.heading) * b.out, z: Math.sin(b.heading) * b.out };
      const gaps = [-2.1, -1, 0, 1, 2.1].map((ahead) => { let d = 0; while (d < 5 && onTarNow({ x: b.x + Math.sin(b.heading) * ahead + right.x * d, z: b.z + Math.cos(b.heading) * ahead + right.z * d }) && !inIslet({ x: b.x + Math.sin(b.heading) * ahead + right.x * d, z: b.z + Math.cos(b.heading) * ahead + right.z * d })) d += 0.05; return d; });
      const push = Math.min(...gaps) - 1.02;
      const spot = pack({ x: b.x + right.x * push, z: b.z + right.z * push });
      const crossed = push > 0.2 && netNear(spot).some((o) => [-1.9, 0, 1.9].some((t) => { const p = { x: spot.x + Math.sin(b.heading) * t, z: spot.z + Math.cos(b.heading) * t }; return toSegment(p, ...o.lane).d < 1.95; }));
      if (Math.max(...gaps) >= 4.6 || Math.max(...gaps) - Math.min(...gaps) > 0.8 || push < -0.4 || crossed || [...bodyOf({ ...b, ...spot }), spot].some((p) => onCrossing(p) || inIslet(p) || courts.some((c) => inside(p, c.poly)))) { bays.splice(i, 1); lost += 1; continue; }
      if (Math.abs(push) > 0.1) moved += 1;
      Object.assign(b, spot);
      delete b.out;
    }
    console.log(`plazas: ${bays.length}, ${moved} arrimadas al bordillo, ${lost} fuera por no tener acera al lado, ${kept} en medio de la calle`);
  }
  // Las de batería no tienen el bordillo al lado, sino delante.
  // Donde la fila de coches queda pegada al carril del mapa, el carril se aparta: la calzada libre va por en medio.
  const lines = roadNet.links.map((l) => {
    const [a, b] = [roadNet.nodes[l.from], roadNet.nodes[l.to]];
    return { l, a, b, len: dist(a, b) || 1 };
  });
  const spotsOf = (s) => [-2.05, 0, 2.05].map((d) => ({ x: s.x + Math.sin(s.heading) * d, z: s.z + Math.cos(s.heading) * d }));
  /** Metros del carril a una plaza, si se corriera `side` a la derecha del eje. */
  const laneGap = ({ a, b, len }, side, s) => {
    const [ox, oz] = [(-(b.z - a.z) / len) * side, ((b.x - a.x) / len) * side];
    return Math.min(...spotsOf(s).map((p) => toSegment(p, { x: a.x + ox, z: a.z + oz }, { x: b.x + ox, z: b.z + oz }).d));
  };
  let aside = 0;
  const stallsNear = gridOf(stalls, (s) => [s], 9, 64);
  for (const o of lines) {
    const b0 = box([o.a, o.b]);
    const close = new Set();
    for (let x = b0.x0 - 32; x <= b0.x1 + 64; x += 32) for (let z = b0.z0 - 32; z <= b0.z1 + 64; z += 32) for (const s of stallsNear({ x, z })) if (toSegment(s, o.a, o.b).d < 9) close.add(s);
    const closeList = [...close];
    const now = o.l.side ?? 0;
    if (!closeList.length || closeList.every((s) => laneGap(o, now, s) > 2.1)) continue;
    const twin = lines.some((t) => t.l.from === o.l.to && t.l.to === o.l.from);
    const tries = Array.from({ length: 51 }, (_, i) => round(now + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1)).filter((s) => !twin || s >= 0.9);
    const clear = (s) => {
      const [ox, oz] = [(-(o.b.z - o.a.z) / o.len) * s, ((o.b.x - o.a.x) / o.len) * s];
      return Array.from({ length: Math.ceil(o.len) + 1 }, (_, k) => ({ x: o.a.x + ((o.b.x - o.a.x) * Math.min(k, o.len)) / o.len + ox, z: o.a.z + ((o.b.z - o.a.z) * Math.min(k, o.len)) / o.len + oz })).every((p) => onTarNow(p) && !inIslet(p));
    };
    const lost = (s) => closeList.filter((c) => laneGap(o, s, c) <= 2.05).length;
    const best = tries.filter(clear).map((s) => ({ s, n: lost(s) })).sort((p, q) => p.n - q.n || Math.abs(p.s - now) - Math.abs(q.s - now))[0];
    if (!best || best.n >= lost(now)) continue;
    if (best.s) o.l.side = best.s;
    else delete o.l.side;
    aside += 1;
  }
  const wanted = stalls.length;
  const linesNear = gridOf(lines, (o) => [o.a, o.b], 10);
  const free = stalls.filter((s) => linesNear(s).every((o) => toSegment(s, o.a, o.b).d > 9 || laneGap(o, o.l.side ?? 0, s) > 2.05));
  console.log(`carriles apartados de los aparcamientos: ${aside}; plazas que aun así estorban: ${wanted - free.length}`);
  const fit = free.filter((b) => !onCrossing(b) && !inIslet(b) && onTarNow(b));
  bays.push(...fit);
  {
    // Dos coches no caben en el mismo sitio, ni donde está el poste de una marquesina.
    const axes = (b) => [{ x: Math.sin(b.heading), z: Math.cos(b.heading) }, { x: Math.cos(b.heading), z: -Math.sin(b.heading) }];
    const reach = (b, n) => axes(b).reduce((sum, a, k) => sum + (k ? 0.95 : 2.2) * Math.abs(a.x * n.x + a.z * n.z), 0);
    const clash = (a, b) => dist(a, b) < 5 && [...axes(a), ...axes(b)].every((n) => Math.abs((a.x - b.x) * n.x + (a.z - b.z) * n.z) < reach(a, n) + reach(b, n) - 0.1);
    const shades = [...SUR.CANOPIES, ...LATE.CANOPIES, ...REHECHOS.CANOPIES].map(({ poly: [a, b, c, d] }) => [{ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, { x: (c.x + d.x) / 2, z: (c.z + d.z) / 2 }]);
    const kept = [];
    const keptBay = bagOf(kept);
    for (const b of bays) if (!keptBay(b, 5, (o) => clash(o, b)) && !shades.some(([p, q]) => [...bodyOf(b), b].some((v) => toSegment(v, p, q).d < 0.4))) kept.push(b);
    console.log('plazas encimadas o con un poste en medio:', bays.length - kept.length);
    bays.splice(0, bays.length, ...kept);
  }
  // Lo que ha quedado en mitad de la calzada se quita.
  const before = [lamps.length, trees.length, benches.length];
  for (const list of [lamps, trees, benches]) for (let i = list.length - 1; i >= 0; i -= 1) if (list === trees && inside(list[i], HONDO.SLAB) || onTarNow(list[i]) && !(list === trees && inIslet(list[i]))) list.splice(i, 1);
  // Ni en medio de una calle peatonal por la que solo pasa el autobús: ahí no hay asfalto que lo delate.
  const busWays = roadNet.links.filter((l) => l.bus).map((l) => [roadNet.nodes[l.from], roadNet.nodes[l.to]]);
  const offBus = (p, [a, b]) => {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
  };
  for (let i = benches.length - 1; i >= 0; i -= 1) if (busWays.some((way) => offBus(benches[i], way) < 2)) benches.splice(i, 1);
  for (const [x, z] of CALCO.TREES) trees.push({ id: 100000 + trees.length + 5000, kind: 'plane', ...pack({ x, z }), size: 1 });
  for (const t of trees) if (REPASO.ARENA.some((poly) => inside(t, poly))) t.kind = 'cypress';
  for (let i = trees.length - 1; i >= 0; i -= 1) if (inside(trees[i], REPASO.GRAVA[0])) trees.splice(i, 1); else if (inside(trees[i], REPASO.GRAVA[1])) trees[i].kind = 'plum';
  // Uno a uno: son demasiados para pasarlos como argumentos.
  for (let i = trees.length - 1; i >= 0; i -= 1) if (inside(trees[i], BROCENSE.ISLAND)) trees.splice(i, 1);
  for (const p of BROCENSE.PLANES) trees.push({ id: 100000 + trees.length + 5000, kind: 'plane', ...p, size: 0.85 });
  for (const [x, z] of REPASO.PALMERAS) trees.push({ id: 100000 + trees.length + 5000, kind: 'palm', ...pack({ x, z }), size: 1 });
  for (const [x, z] of REPASO.CIPRESES) if (trees.every((t) => dist(t, { x, z }) > 1.5)) trees.push({ id: 100000 + trees.length + 5000, kind: 'cypress', ...pack({ x, z }), size: 0.8 });
  for (const d of DRAWN) for (const p of fromOrtho(50, -150, d.palms)) trees.push({ id: 100000 + trees.length + 5000, kind: 'palm', ...pack(p), size: 1 });
  // En el campo la copa tapa el camino en la foto, pero el tronco está al lado: se aparta hasta la orilla.
  const tracks = gridOf(walks.filter((w) => !closed(w)).flatMap((w) => w.line.slice(1).map((b, i) => ({ a: w.line[i], b, half: w.tags.highway === 'track' ? 2.4 : 1.9 }))), (s) => [s.a, s.b], 3);
  let [shifted, felled] = [0, 0];
  for (let i = trees.length - 1; i >= 0; i -= 1) {
    const t = trees[i];
    if (!isOpen(t)) continue;
    const under = (p) => tracks(p).map((s) => ({ s, ...toSegment(p, s.a, s.b) })).filter((o) => o.d < o.s.half).sort((m, n) => m.d - n.d)[0];
    const hit = under(t);
    if (!hit) continue;
    const { a, b, half } = hit.s;
    const len = dist(a, b);
    const [ex, ez] = [-(b.z - a.z) / len, (b.x - a.x) / len];
    const off = (t.x - a.x) * ex + (t.z - a.z) * ez;
    const spot = [Math.sign(off) || 1, -(Math.sign(off) || 1)].map((side) => ({ x: t.x + ex * (side * (half + 0.2) - off), z: t.z + ez * (side * (half + 0.2) - off) })).find((p) => !under(p) && !onTarNow(p) && !builtAt(p) && !wallNear(p, 0.6));
    if (spot) { Object.assign(t, pack(spot)); shifted += 1; } else { trees.splice(i, 1); felled += 1; }
  }
  console.log('troncos apartados de los caminos:', shifted, 'y quitados', felled);
  console.log('en la calzada:', before[0] - lamps.length, 'farolas,', before[1] - trees.length + 4, 'árboles,', before[2] - benches.length, 'bancos');
})();
// ------------------------------------------------------------------- cubiertas

/** Lee un PNG de 8 bits sin más dependencias; devuelve el color de cada píxel. */
function readPng(buf) {
  let [p, w, h, type, palette] = [8, 0, 0, 0, null];
  const chunks = [];
  while (p < buf.length) {
    const n = buf.readUInt32BE(p);
    const name = buf.toString('latin1', p + 4, p + 8);
    const body = buf.subarray(p + 8, p + 8 + n);
    if (name === 'IHDR') [w, h, type] = [body.readUInt32BE(0), body.readUInt32BE(4), body[9]];
    else if (name === 'PLTE') palette = body;
    else if (name === 'IDAT') chunks.push(body);
    p += 12 + n;
  }
  const deep = { 2: 3, 3: 1, 6: 4 }[type];
  const raw = inflateSync(Buffer.concat(chunks));
  const row = w * deep;
  const out = Buffer.alloc(row * h);
  for (let y = 0; y < h; y += 1) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x += 1) {
      const a = x >= deep ? out[y * row + x - deep] : 0;
      const b = y ? out[(y - 1) * row + x] : 0;
      const c = x >= deep && y ? out[(y - 1) * row + x - deep] : 0;
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      out[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
  }
  return (x, y) => { const i = y * row + x * deep; const [from, k] = palette ? [palette, out[i] * 3] : [out, i]; return [from[k], from[k + 1], from[k + 2]]; };
}
(() => {
  // La ortofoto del PNOA dice qué edificios llevan teja y cuáles azotea: el naranja de la teja no lo tiene ninguna otra cubierta.
  const cells = SIDE / PX;
  let tiled = 0;
  /** Cubiertas planas por su color en la foto, en el orden de `FLAT_ROOFS` de `src/render/materials.ts`. */
  const FLAT = [[216, 216, 216], [188, 188, 185], [158, 151, 149], [114, 106, 107], [93, 90, 95], [173, 160, 153], [152, 140, 137], [165, 129, 126], [169, 147, 140], [132, 116, 116], [120, 138, 118], [118, 136, 158]];
  const used = FLAT.map(() => 0);
  for (const b of ready) {
    const { x0, x1, z0, z1 } = box(b.poly);
    let [seen, clay, worn] = [0, 0, 0];
    const reds = [];
    const greensOf = [];
    const blues = [];
    for (let x = x0 + PX / 2; x < x1; x += PX) for (let z = z0 + PX / 2; z < z1; z += PX) {
      if (!inside({ x, z }, b.poly)) continue;
      const [u, v] = [Math.floor((x - SHEET_X - firstX * SIDE) / PX), Math.floor((z - SHEET_Z - first * SIDE) / PX)];
      const sheet = u >= 0 && v >= 0 && u < cells * across ? sheets[Math.floor(v / cells) * across + Math.floor(u / cells)] : null;
      if (!sheet) continue;
      const [red, green, blue] = sheet(u % cells, v % cells);
      if (red + green + blue < 200) continue;
      seen += 1;
      reds.push(red);
      greensOf.push(green);
      blues.push(blue);
      if (red - blue > red * 0.3 && red > green * 1.18) clay += 1;
      // Teja con años: parda y apagada. La grava es más clara, y la baldosa y la tela asfáltica no tiran a pardo.
      else if (red + green + blue < 470 && red > green * 1.07 && green > blue * 1.03 && red - blue > red * 0.15) worn += 1;
    }
    const share = seen ? clay / seen : 0;
    // 1, teja vieja; 2, corriente; 3, nueva.
    const old = seen ? (clay + worn) / seen : 0;
    if (b.style || (!b.flat && share > 0.2 && b.floors < 9) || (!b.flat && old > 0.5 && b.floors < 6)) b.clay = share < 0.12 ? 1 : share < 0.5 ? 2 : 3;
    if (!b.style && b.clay) tiled += 1;
    if (!b.style && !b.clay && seen > 8) {
      const own = [reds, greensOf, blues].map((list) => list.sort((p, q) => p - q)[list.length >> 1]);
      const off = (c) => c.reduce((n, v, k) => n + (v - own[k]) ** 2, 0);
      // El taller de los autobuses, de chapa gris.
      b.top = inside(centroid(b.poly), COCHERAS.ASPHALT[0]) ? 3 : FLAT.reduce((best, c, k) => (off(c) < off(FLAT[best]) ? k : best), 0);
      used[b.top] += 1;
    }
  }
  console.log('bloques modernos con tejado de teja:', tiled, '; cubiertas planas por color:', used.join(' '));
})();

/** Recinto en centímetros y a saltos de un vértice al siguiente: comprimido ocupa la mitad. */
// En los bajos, lo que diga el Catastro: ni una nave ni una casa de una familia tienen escaparates.
{
  const tally = { civic: 0, shed: 0, home: 0 };

  // Lo añadido en el repaso no tiene ficha: el uso sale de cómo lo etiqueta el mapa abierto y, si no lo dice, es una vivienda.
  const extra = new Map([...REPASO.MISSING, ...FERIAL.MISSING].map(([id]) => [id, true]));
  const added = new Map(ways.filter((w) => extra.has(w.id)).map((w) => { const t = w.tags.building; return [`osm${w.id}`, { use: /industrial|warehouse/.test(t) ? 'industrial' : /school|public/.test(t) ? 'publicServices' : t === 'commercial' ? 'retail' : 'residential', homes: 1 }]; }));
  ready.forEach((b, i) => {
    if (b.style || b.civic || b.notch) return;
    const { parcel } = blocks[i];
    const { use = '', homes = 1 } = uses.get(parcel) ?? added.get(parcel) ?? {};
    // El edificio de la mina es un museo.
    const kind = [...BRAZOS.CIVIC, ...REPASO.CIVIC].some(([x, z]) => inside({ x, z }, b.poly)) || /publicServices/.test(use) && b.floors < 7 ? 'civic' : /industrial|agriculture/.test(use) || (parcel === 'foto' && b.floors < 3) ? 'shed' : /residential/.test(use) && homes > 0 && homes <= 2 && b.floors <= 3 ? 'home'
      // En los demás, donde no hay escaparate hay ventanas: grandes en un comercio o una oficina, con reja en una casa.
      : /retail/.test(use) ? 'shed' : 'home';
    tally[kind] += 1;
    if (kind === 'civic') b.civic = true;
    else b.plain = kind;
  });
  console.log('bajos sin comercio:', JSON.stringify(tally));
  await fronts();
  paintWalls();
}
/** Tapias, cancelas y mallas: los patios de las casas bajas, los colegios y las naves. */
const fences = await (async () => {
  const file = join(CACHE, 'lindes.gml');
  if (!existsSync(file)) throw new Error('falta tools/cache/lindes.gml: parcelas de Cáceres (10900) del Catastro');
  const mine = new Map();
  ready.forEach((b, i) => (mine.get(blocks[i].parcel) ?? mine.set(blocks[i].parcel, []).get(blocks[i].parcel)).push(b));
  const lots = await boundaries(file, flat, (p) => within(p, TERRAIN, -4));
  const paths = gridOf(walks.flatMap((w) => w.line.slice(1).map((b, i) => [w.line[i], b])), (s) => s, 2);
  const streets = gridOf(roads.flatMap((w) => w.line.slice(1).map((b, i) => [w.line[i], b])), (s) => s, 30);
  const schools = [...ways, ...nodes].filter((w) => /^(school|kindergarten|college)$/.test(w.tags.amenity ?? '')).map((w) => (w.line ? centroid(w.line) : w));
  // Tampoco se cierra la salida de coches de un taller o de un concesionario.
  /** Entradas que se ven en la foto y que la linde del Catastro dejaría cerradas: x, z y radio. */
  const doorways = [[878.5, -2836.3, 0.8], [1171.4, -322.4, 1.4]];
  const barred = (p) => doorways.some(([x, z, room]) => Math.hypot(p.x - x, p.z - z) < room) || !within(p, TERRAIN, -3) || halls.some((h) => dist(h, p) < 45 && inside(p, h.apron)) || onRoad(p, 0.15) || onStairs(p, 0.5) || onLeisure(p) || onCrossing(p) || paths(p).some(([a, b]) => toSegment(p, a, b).d < 1.1);
  const along = (p) => streets(p).reduce((m, [a, b]) => Math.min(m, toSegment(p, a, b).d), 40);
  /** Las fincas de rústica llevan el polígono en la referencia. */
  const countryside = (id) => id.startsWith('10900A');
  const kindOf = (id, ring) => {
    const list = mine.get(id);
    // El Catastro no parte las fincas del Ganadero: sus linderos van aparte.
    if (FERIAL.isRanch(ring[0])) return null;
    const seen = lotKind(id);
    if (seen) return seen === 'none' ? null : seen;
    if (!list || list.some((b) => b.style)) return null;
    const area = Math.abs(signedArea(ring));
    const { use = '' } = uses.get(id) ?? {};
    if (/residential/.test(use)) return area < 70 || area > 60000 || list.some((b) => b.floors > 3) ? null : area < 6000 ? 'home' : countryside(id) ? 'rural' : 'block';
    if (/industrial/.test(use)) return area > 500 && area < 40000 ? 'works' : null;
    if (countryside(id) && !/publicServices/.test(use)) return area > 300 && area < 150000 ? 'rural' : null;
    return /publicServices/.test(use) && area > 900 && area < 40000 && schools.some((s) => inside(s, ring)) ? 'school' : null;
  };
  const kinds = new Map([...lots].flatMap(([id, rings]) => rings.map((ring) => [ring, kindOf(id, ring)])));
  const lotNear = gridOf([...kinds.keys()], (ring) => ring, 0);
  const done = fenceOff(lots, {
    gridOf, inside, dist, along,
    kindOf: (id, ring) => kinds.get(ring),
    built: (p) => builtAt(p) > 0,
    street: (p) => onRoad(p, 0.15),
    barred,
  });
  done.push(...enclose(done, {
    ways, courts, pools, dist, inside, closed, along,
    barred: (p) => barred(p) || builtAt(p) > 0 || wallNear(p, 0.3),
    lotAt: (p) => kinds.get(lotNear(p).find((ring) => inside(p, ring))),
  }));
  return redraw(done, { inside, toSegment, onRoad });
})();
fences.push(...FERIAL.ranchWalls({ roads, dist, onRoad, builtAt, wallNear, within: (p) => within(p, TERRAIN, -3), seen: FERIAL.CORNERS }));
(() => { for (const [kind, run] of [
  ...[...medianRails, ...wideRails].map((o) => [5, o]), ...wideGuards.map((o) => [6, o]),
  ...REPASO.BORDES.filter((o) => o.kind !== 'wall').map((o) => [{ barrier: 5, guard: 6, striped: 7 }[o.kind], edgeOf(o)]),
]) {
  const cm = (v) => Math.round(v * 100);
  for (let i = 2; i < run.length; i += 2) {
    const [a, b] = [run[i - 2], run[i]];
    if (dist(a, b) > 5 || [a, b].some((p) => onCrossing(p) || roads.some((w) => w.tags.junction && w.line.some((q) => dist(p, q) < 8)))) continue;
    if (kind > 5 && [a, b].some((p) => onRoad(p))) continue;
    fences.push([kind, cm(a.x), cm(a.z), cm(b.x - a.x), cm(b.z - a.z)]);
  }
} })();
(() => { for (const [kind, line] of [...REPASO.LADRILLO.map((o) => [8, o]), ...REPASO.MUROS.filter((o) => o.rail).map((o) => [5, o.line])]) for (let i = 1; i < line.length; i += 1) {
  const [[x, z], [u, v]] = [line[i - 1], line[i]];
  if (!builtAt({ x: (x + u) / 2, z: (z + v) / 2 })) fences.push([kind, ...[x, z, u - x, v - z].map((n) => Math.round(n * 100))]);
} })();
/**
 * Escaparates: los metros de local que el Catastro da a cada finca, repartidos por sus fachadas a la calle más
 * cercana. Los que ya tienen rótulo propio descuentan. Donde el Catastro no da comercio no hay escaparate.
 */
async function fronts() {
  const sold = await commerce();
  const streets = gridOf(ways.filter((w) => /^(primary|secondary|tertiary|residential|living_street|pedestrian|unclassified|footway|trunk)$/.test(w.tags.highway ?? '') && w.tags.tunnel !== 'yes').flatMap((w) => w.line.slice(1).map((b, i) => ({ a: w.line[i], b, w }))), (s) => [s.a, s.b], 22);
  const byParcel = new Map();
  ready.forEach((b, i) => { const { parcel } = blocks[i]; if (sold[parcel]?.length) (byParcel.get(parcel) ?? byParcel.set(parcel, []).get(parcel)).push(b); });
  let [homes, metres] = [0, 0];
  for (const [parcel, list] of byParcel) {
    // Un local corriente tiene de fachada la mitad que de fondo.
    let left = sold[parcel].reduce((n, m2) => n + Math.max(3.6, Math.min(24, Math.sqrt(m2 / 2))), 0);
    const sides = [];
    for (const b of list) {
      if (b.civic || CLOSED.has(b.style)) continue;
      for (const l of b.locals ?? []) left -= l.b - l.a;
      b.poly.forEach((v, i) => {
        if (b.seen[i] !== 0) return;
        const arcade = b.notch?.arcade && b.notch.edge === i;
        const ring = arcade ? b.notch.poly : b.poly;
        const [q, o] = [ring[i], ring[(i + 1) % ring.length]];
        const len = dist(q, o);
        if (len < 3.4) return;
        const [ux, uz] = [(q.x - o.x) / len, (q.z - o.z) / len];
        const front = { x: (q.x + o.x) / 2 - uz * 2, z: (q.z + o.z) / 2 + ux * 2 };
        // A un patio de manzana no se abren tiendas.
        const near = streets(front).reduce((m, s) => { const d = toSegment(front, s.a, s.b).d + (/^(footway|living_street)$/.test(s.w.tags.highway) ? 5 : 0); return Math.min(m, d); }, 99);
        if (near < 20) sides.push({ b, i, len, near: near - (arcade ? 12 : 0) - Math.min(8, len / 5) });
      });
    }
    sides.sort((m, n) => m.near - n.near);
    for (const { b, i, len } of sides) {
      if (left < 2.4) break;
      const taken = [...(b.locals ?? []).filter((l) => l.edge === i).map((l) => [l.a, l.b]), ...(b.notch && b.notch.edge === i && !b.notch.arcade ? [[len - b.notch.to, len - b.notch.from]] : [])].sort((m, n) => m[0] - n[0]);
      let from = 0;
      for (const [p, q] of [...taken, [len, len]]) {
        const room = Math.min(p - from, left);
        if (room > 2.4) { (b.fronts ??= []).push(i, round(from), round(from + room)); left -= room; metres += room; }
        from = Math.max(from, q);
      }
      if (b.fronts && b.style === 'old') b.trade = true;
    }
    homes += 1;
  }
  // En el casco viejo la calle de tiendas lo es por sus comercios, no por el nombre.
  for (const b of ready) if (b.trade && !b.fronts) delete b.trade;
  console.log('fincas con comercio según el Catastro:', homes, Math.round(metres), 'm de escaparate');
}
/** Color de cada fachada, medido en la foto que el Catastro tiene de la finca; lo descarga `tools/fachadas.mjs`. */
function paintWalls() {
  const [file, bin] = [join(CACHE, 'fachadas.json'), join(CACHE, 'fachadas.bin')];
  if (!existsSync(file)) throw new Error('falta tools/cache/fachadas.json: node tools/fachadas.mjs');
  const index = JSON.parse(readFileSync(file, 'utf8'));
  const shots = readFileSync(bin);
  const SHOT = 96 * 72 * 3;
  const known = new Map();
  const tally = new Array(10).fill(0);
  let none = 0;
  ready.forEach((b, i) => {
    const { parcel } = blocks[i];
    if (!known.has(parcel)) known.set(parcel, index[parcel] >= 0 ? wallColor(shots.subarray(index[parcel] * SHOT, (index[parcel] + 1) * SHOT)) : null);
    const seen = known.get(parcel);
    if (!seen) { none += 1; return; }
    // Una casa vieja va enfoscada: el rojo de su foto es almagra, no ladrillo.
    b.paint = b.style && (seen.index === COLORES.BRICK || seen.index === COLORES.BROWN) ? COLORES.SALMON : seen.index;
    tally[seen.index] += 1;
  });
  // Lo visto a pie de calle.
  const near = gridOf(ready.map((b, i) => ({ b, parcel: blocks[i].parcel })), (o) => o.b.poly, 4);
  const mine = new Map();
  for (const [x, z, course, side, ahead, color] of COLORES.SEEN) {
    const [sin, cos] = [Math.sin((course * Math.PI) / 180), Math.cos((course * Math.PI) / 180)];
    for (let d = 3; d < 40; d += 0.5) {
      const p = { x: x + sin * ahead + cos * side * d, z: z - cos * ahead + sin * side * d };
      const hit = near(p).find((o) => inside(p, o.b.poly));
      if (hit) { mine.set(hit.parcel, color); break; }
    }
  }
  ready.forEach((b, i) => { const color = mine.get(blocks[i].parcel); if (color !== undefined && !b.civic) b.paint = color; });
  console.log('fachadas vistas a pie de calle:', mine.size, 'de', COLORES.SEEN.length);
  // Lo corriente: los pisos desde los setenta son de ladrillo, y los de antes y las casas, enfoscados en claro.
  const { WHITE, CREAM, SAND, YELLOW, OCHRE, SALMON, BRICK, BROWN, TAN } = COLORES;
  const USUAL = {
    old: [WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, WHITE, CREAM, CREAM, YELLOW, SALMON],
    house: [WHITE, WHITE, WHITE, CREAM, CREAM, CREAM, SAND, SALMON, BRICK, OCHRE],
    early: [CREAM, CREAM, SAND, SAND, WHITE, WHITE, SALMON, TAN, BRICK, YELLOW],
    late: [BRICK, BRICK, BRICK, BROWN, BROWN, SALMON, SALMON, TAN, CREAM, OCHRE],
  };
  const usual = (b, parcel) => USUAL[b.style ? 'old' : b.floors <= 2 ? 'house' : (years.get(parcel) ?? 1980) < 1972 ? 'early' : 'late'];
  // Sin foto, el color de alguna de las casas de al lado que se le parezca en altura; y si no hay ninguna, uno de los corrientes en su clase.
  const seen = ready.filter((b) => b.paint !== undefined).map((b) => ({ b, at: centroid(b.poly) }));
  const seenNear = gridOf(seen, (s) => [s.at], 90);
  const tierOf = (b) => (b.style ? 0 : b.floors <= 2 ? 1 : b.floors <= 4 ? 2 : 3);
  const picked = new Map();
  let [lent, drawn] = [0, 0];
  ready.forEach((b, i) => {
    const { parcel } = blocks[i];
    if (b.paint !== undefined || b.civic || (b.style && b.style !== 'old')) return;
    if (!picked.has(parcel)) {
      const at = centroid(b.poly);
      const roll = Math.abs(Math.imul(Math.round(at.x * 13), 73856093) ^ Math.imul(Math.round(at.z * 17), 19349663));
      const near = seenNear(at).filter((s) => dist(s.at, at) < 90 && tierOf(s.b) === tierOf(b) && s.b.paint !== COLORES.GREY).sort((m, n) => dist(m.at, at) - dist(n.at, at)).slice(0, 4);
      const pool = near.length ? near.map((s) => s.b.paint) : usual(b, parcel);
      if (near.length) lent += 1; else drawn += 1;
      picked.set(parcel, pool[roll % pool.length]);
    }
    b.paint = picked.get(parcel);
  });
  ready.forEach((b, i) => { const at = centroid(b.poly); if (FERIAL.isRanch(at) && !b.civic && known.get(blocks[i].parcel) == null) b.paint = FERIAL.SHED_PAINT[Math.abs(Math.round(at.x / 3) * 7 + Math.round(at.z / 3) * 5) % FERIAL.SHED_PAINT.length]; });
  console.log('fachadas con su color:', tally.join(' '), '; sin foto que sirva:', none, '; de los vecinos', lent, 'y al azar', drawn);
}

const hops = (poly) => { let [x, z] = [0, 0]; return poly.flatMap((p) => { const [a, b] = [Math.round(p.x * 100), Math.round(p.z * 100)]; const step = [a - x, b - z]; [x, z] = [a, b]; return step; }); };
(() => {
  // Lejos de donde se anda basta el perfil: un nudo cada 64 m y lo demás, en línea recta.
  const FAR = 16;
  const coarse = Float64Array.from(heights);
  const at = (i, j) => coarse[Math.min(nz - 1, j) * nx + Math.min(nx - 1, i)];
  for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) {
    const d = outOf({ x: TERRAIN.x0 + i * TERRAIN.cell, z: TERRAIN.z0 + j * TERRAIN.cell });
    if (d <= 24) continue;
    const [u, v] = [(i % FAR) / FAR, (j % FAR) / FAR];
    const [m, n] = [i - (i % FAR), j - (j % FAR)];
    const flat = (at(m, n) * (1 - u) + at(m + FAR, n) * u) * (1 - v) + (at(m, n + FAR) * (1 - u) + at(m + FAR, n + FAR) * u) * v;
    const t = Math.min(1, (d - 24) / 60);
    heights[j * nx + i] = heights[j * nx + i] * (1 - t) + flat * t;
  }
})();
/**
 * Cada cota, como diferencia en centímetros con lo que harían pensar sus vecinas y en una letra: son
 * casi tres millones y como números serían diez megas. Lo que no cabe en una letra va detrás de `~`.
 */
const relief = (() => {
  const all = Array.from(heights, (h) => Math.round(h * 100));
  let text = '';
  for (let k = 0; k < all.length; k += 1) {
    const [i, j] = [k % nx, Math.floor(k / nx)];
    const d = all[k] - (i && j ? all[k - 1] + all[k - nx] - all[k - nx - 1] : i ? all[k - 1] : j ? all[k - nx] : 0);
    // De la «#» a la «}», sin la barra invertida, que en JSON ocuparía dos.
    text += d >= -45 && d <= 44 && d !== 12 ? String.fromCharCode(80 + d) : `~${d};`;
  }
  return text;
})();
const banks = gridOf(streams.flatMap((s) => s.line), (q) => [q], 24);
const bankAt = (p) => banks(p).some((q) => dist(q, p) < 24);
lap('plazas y casas');
(() => {
  // En campo abierto solo hay luz junto a las casas y en las glorietas.
  const rings = roads.filter((w) => w.tags.junction).map((w) => ({ c: middleOf(w.line), r: Math.max(...w.line.map((p) => dist(p, middleOf(w.line)))) + 30 }));
  const lit = (p) => blocksNear(p).some((b) => within(p, b.box, 40)) || rings.some(({ c, r }) => dist(c, p) < r);
  for (let i = lamps.length - 1; i >= 0; i -= 1) if (isOpen(lamps[i]) && !lit(lamps[i])) lamps.splice(i, 1);
})();
const { shrubs: planted, hedges } = garden({
  geo: { inside, toOutline, toSegment, within, box, dist, signedArea, pack, round, random, gridOf },
  river: bankAt, trees, lamps, benches, blocks: ready, roads, walks, greens, woods, slope: SLOPE, far: LATE.CAMPO, open: isOpen, country: COUNTRY, ways, islets, onCrossing, onStairs, onLeisure, leafyAround: (p) => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => isVerdant({ x: p.x + Math.cos((k * Math.PI) / 4) * 2.5, z: p.z + Math.sin((k * Math.PI) / 4) * 2.5 })), paseo: paseo.line, bounds: BOUNDS,
  onRoad: (p, margin = 0) => onTarNow(p) || (margin > 0 && [0, 1, 2, 3].some((k) => onTarNow({ x: p.x + Math.sin((k * Math.PI) / 2) * margin, z: p.z + Math.cos((k * Math.PI) / 2) * margin }))),
});
// El seto de las medianas y, donde la foto enseña copa, un árbol pequeño.
(() => { for (const { kind, row } of medianRows) {
  if (row.length > 2) hedges.push([kind === 'wide' ? 0.7 : 0.6, ...row.filter((_, i) => i % 4 === 0 || i === row.length - 1).flatMap((p) => [round(p.x), round(p.z)])]);
  for (let i = 2; i < row.length - 1; i += kind === 'wide' ? 3 : 5) {
    const p = row[i];
    if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, z]) => isVerdant({ x: p.x + x, z: p.z + z })).length >= 4 && trees.every((t) => dist(t, p) > 3)) trees.push({ id: 100000 + trees.length + 5000, kind: i % 2 ? 'plum' : 'orange', ...pack(p), size: 0.7 });
  }
} })();
// Entre los raíles y en el balasto no crece nada.
const railsNear = gridOf(tracks.flatMap((t) => t.line.slice(1).map((b, i) => [t.line[i], b])), (s) => s, 3);
const onRails = (p) => railsNear(p).some(([a, b]) => toSegment(p, a, b).d < 2.6);
const shrubs = planted.filter(([, x, z]) => !inside({ x, z }, HONDO.SLAB) && !onRails({ x, z }));
(() => { for (const [i, p] of oleanders.entries()) if (!onTarNow(p) && !onCrossing(p) && lamps.every((l) => dist(l, p) > 0.8)) shrubs.push([2, round(p.x), round(p.z), round(0.95 + ((i * 7) % 5) * 0.07)]); })();
(() => {
  // Berrocales: los canchos de la ladera, donde el mapa abierto marca roca viva.
  const ROCK = 7;
  const chance = random(313);
  let n = 0;
  for (const w of ways.filter((o) => o.tags.natural === 'bare_rock' && closed(o))) {
    const poly = w.line.slice(0, -1);
    const b = box(poly);
    for (let i = 0; i < Math.abs(signedArea(poly)) / 9; i += 1) {
      const p = { x: b.x0 + chance() * (b.x1 - b.x0), z: b.z0 + chance() * (b.z1 - b.z0) };
      if (!inside(p, poly) || !within(p, TERRAIN, -8) || onTarNow(p) || builtAt(p) || treeNear(p, 1.5)) continue;
      shrubs.push([ROCK, round(p.x), round(p.z), round(0.6 + chance() ** 2 * 1.9)]);
      n += 1;
    }
  }
  for (const [x, z, size] of MONTE.ROCKS) shrubs.push([ROCK, x, z, size]);
  console.log('peñas en los berrocales:', n);
})();
(() => {
  // Trazos cruzados donde se juntan dos carriles, o encima de un cebreado o de una isleta: fuera.
  const at = marks.map(([x, z, angle]) => ({ x, z, angle }));
  const crossed = bagOf(at);
  lap('jardines');
  const spare = at.map((m) => {
    const ends = [-1.1, 0, 1.1].map((t) => ({ x: m.x + Math.sin(m.angle) * t, z: m.z + Math.cos(m.angle) * t }));
    return crossed(m, 2.6, (o) => o !== m && Math.abs(Math.sin(o.angle - m.angle)) > 0.2)
      || ends.some((p) => inIslet(p) || hatches.some((h) => inside(p, h.poly) || toOutline(p, h.poly) < 0.3));
  });
  for (let i = marks.length - 1; i >= 0; i -= 1) if (spare[i]) marks.splice(i, 1);
  console.log('trazos fuera por cruzarse o pisar un cebreado:', spare.filter(Boolean).length);
})();
/** Placas con el nombre de las calles: un poste en la acera de cada cruce, con las dos que se juntan. */
const plates = [];
(() => {
  const corners = new Map();
  const NAMED = /^(primary|secondary|tertiary|residential|unclassified|living_street|trunk)$/;
  for (const w of ways) if (w.tags.name && NAMED.test(w.tags.highway ?? '') && !DECKED.has(w.id)) w.refs.forEach((ref, i) => {
    const p = w.line[i];
    if (!within(p, TERRAIN, -10) || (isOpen(p) && w.tags.highway !== 'residential')) return;
    const [a, b] = [w.line[Math.max(0, i - 1)], w.line[Math.min(w.line.length - 1, i + 1)]];
    const at = corners.get(ref) ?? corners.set(ref, { p, names: new Map() }).get(ref);
    if (!at.names.has(w.tags.name)) at.names.set(w.tags.name, Math.atan2(b.x - a.x, b.z - a.z));
  });
  // En las rotondas las calles no se tocan: cada entrada con nombre se junta con la siguiente del anillo.
  const rings = ways.filter((w) => /roundabout|circular/.test(w.tags.junction ?? '') && w.tags.highway);
  for (const ring of rings) {
    const on = new Map(ring.refs.map((ref, i) => [ref, i]));
    const mouths = [];
    for (const w of ways) if (w !== ring && w.tags.name && NAMED.test(w.tags.highway ?? '') && !w.tags.junction && !DECKED.has(w.id)) for (const end of [0, w.refs.length - 1]) {
      const at = on.get(w.refs[end]);
      if (at === undefined) continue;
      const out = w.line[end === 0 ? 1 : w.line.length - 2];
      const p = w.line[end];
      mouths.push({ at, p: { x: p.x + ((out.x - p.x) * 6) / dist(out, p), z: p.z + ((out.z - p.z) * 6) / dist(out, p) }, name: w.tags.name, turn: Math.atan2(out.x - p.x, out.z - p.z) });
    }
    mouths.sort((a, b) => a.at - b.at);
    mouths.forEach((m, i) => {
      const other = [...mouths.slice(i + 1), ...mouths.slice(0, i)].find((o) => o.name !== m.name);
      if (other) corners.set(`${ring.id}:${i}`, { p: m.p, names: new Map([[m.name, m.turn], [other.name, other.turn]]) });
    });
  }
  const near = bagOf(plates, (o) => ({ x: o[0], z: o[1] }), 16);
  for (const { p, names } of corners.values()) {
    if (names.size < 2 || inside(p, INTRAMUROS)) continue;
    const [[one, turnOne], [two, turnTwo]] = [...names];
    let best = null;
    for (let r = 4; r < 17 && !best; r += 1) for (let k = 0; k < 16 && !best; k += 1) {
      const t = (k * Math.PI) / 8 + 0.2;
      const q = { x: p.x + Math.cos(t) * r, z: p.z + Math.sin(t) * r };
      const tarAt = (d) => [0, 1, 2, 3, 4, 5, 6, 7].some((n) => onTarNow({ x: q.x + Math.cos((n * Math.PI) / 4) * d, z: q.z + Math.sin((n * Math.PI) / 4) * d }));
      if (onTarNow(q) || tarAt(0.45) || !tarAt(1.3) || inIslet(q) || builtAt(q) || wallNear(q, 1.1) || onCrossing(q) || onStairs(q, 1) || onLeisure(q, 0.8) || lampNear(q, 1.4) || treeNear(q, 1.6) || benchNear(q, 1.8) || keptNear(q).some((o) => dist(o, q) < o.r + 0.5) || !within(q, TERRAIN, -6)) continue;
      best = q;
    }
    if (!best || near(best, 26)) continue;
    plates.push([round(best.x), round(best.z), one, round(turnOne), two, round(turnTwo)]);
  }
  console.log('placas de calle:', plates.length);
})();
// Los soportales se recortan al final: el arbusto que cayera dentro del bloque, fuera.
(() => { const cut = gridOf(ready.filter((b) => b.notch?.poly), (b) => b.notch.poly, 0); for (let i = shrubs.length - 1; i >= 0; i -= 1) { const p = { x: shrubs[i][1], z: shrubs[i][2] }; if (cut(p).some((b) => inside(p, b.notch.poly))) shrubs.splice(i, 1); } })();
// En el Ganadero no hay farolas de paseo: postes de la luz.
(() => { for (let i = lamps.length - 1; i >= 0; i -= 1) if (FERIAL.isRanch(lamps[i])) lamps.splice(i, 1); })();
const fixtures = furnish({ nodes, roads, bays, within, bounds: TERRAIN, dist, gridOf, toSegment, onRoad, builtAt, wallNear, onCrossing, inBarrio, rural, zebras });
/** Lo que solo se ve desde la calle: bolardos (5) y paneles de curva (6), en el orden de `FIXTURES`. */
for (const { every, most, ...o } of REPASO.BOLARDOS) {
  const line = edgeOf(o);
  let [left, put] = [0, 0];
  for (let i = 1; i < line.length && put < most; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const len = dist(a, b);
    for (; left < len && put < most; left += every, put += 1) fixtures.push([5, round(a.x + ((b.x - a.x) * left) / len), round(a.z + ((b.z - a.z) * left) / len), 0, 0]);
    left -= len;
  }
}
for (const { at, ...o } of REPASO.PANELES) for (const [x, z] of at) {
  const line = edgeOf({ ...o, from: [x, z - 4], to: [x, z + 4] });
  const [a, b] = [line[0], line.at(-1)];
  const mid = line.reduce((m, p) => (dist(p, { x, z }) < dist(m, { x, z }) ? p : m));
  // Mira a la calzada: la normal del borde hacia el eje de la vía.
  const len = dist(a, b);
  const [nx, nz] = [((b.z - a.z) / len) * o.side, (-(b.x - a.x) / len) * o.side];
  fixtures.push([6, round(mid.x), round(mid.z), Math.round(Math.atan2(nx, nz) * 1000), 160]);
}
fixtures.push(...FERIAL.poles({ roads, dist, onRoad, builtAt, wallNear, within: (p) => within(p, BOUNDS) }), ...FERIAL.herd({ random, onRoad, builtAt, wallNear, trees, dist }));
fixtures.push(...playgrounds({
  ways, dist, inside, toOutline,
  clear: (p, r) => within(p, TERRAIN, -r - 2) && !onRoad(p, r) && !builtAt(p) && !wallNear(p, r) && !onStairs(p, r) && !onLeisure(p, r) && !treeNear(p, r * 0.8) && !lampNear(p, r * 0.8) && !benchNear(p, r + 0.3),
}));
for (const { x, z, to: [u, v], wide, deep, tint, toy, across } of REPASO.GOMAS) {
  const turn = Math.atan2(u, v);
  fixtures.push([11, x, z, Math.round(turn * 1000), Math.round(wide * 10) * 10 + tint, Math.round(deep * 100)]);
  fixtures.push([TOYS[toy][0], x, z, Math.round((across ? turn + Math.PI / 2 : turn) * 1000), 0]);
}
const data = {
  plates,
  terrain: { x0: TERRAIN.x0, z0: TERRAIN.z0, x1: TERRAIN.x1, z1: TERRAIN.z1, cell: TERRAIN.cell, nx, nz, relief },
  bounds: spanOf(REACH), reach: REACH, settled: HECHO,
  surfaces: surfaces.map((s) => ({ kind: s.kind === 'setts' && REPASO.ALBERO.some((poly) => inside(centroid(s.poly), poly)) ? 'pavers' : s.kind, poly: hops(s.poly) })), islets: islets.map((s) => ({ ...s, poly: hops(s.poly) })), hatches: hatches.map((s) => hops(s.poly)), stripes: [...edges, ...CALCO.STRIPES, ...MONTE.STRIPES, ...COCHERAS.STRIPES, ...medianMarks, ...REPASO.uncrossed(stallMarks.filter(([x, z, u, v]) => [0.2, 0.5, 0.8].every((t) => { const p = { x: x + (u - x) * t, z: z + (v - z) * t }; return onTarNow(p) && !inIslet(p); })))].map((s) => s.map((v) => round(v))),
  blocks: ready.filter((_, i) => !blocks[i].gone).map((b) => ({ ...b, poly: hops(b.poly) })), shops, homes: homes.map((h) => h.def), halls: halls.map(({ x, z, angle, y }) => ({ x, z, angle, y })), steps, walls, fences, fixtures, roads: { nodes: roadNet.nodes, links: roadNet.links }, parking: bays, zebras: zebras.map(({ len, traced, ...z }) => z), marks, trees: trees.map((o) => [TREE_KINDS.indexOf(o.kind), o.x, o.z, o.size]), shrubs: offToys(shrubs, fixtures), hedges, benches, lamps, landmarks: LANDMARKS, courts: courts.map(({ poly, ...c }) => ({ ...c, ...floorTint(c) })), pools: pools.map((p) => ({ kind: p.kind, poly: hops(p.poly) })), bullring: { ...pack(BULLRING), r: round(BULLRING.r), gate: BULLRING.gate }, signals, buses,
  streams: streams.map((s) => ({ wide: s.wide, line: s.line.flatMap((p) => [p.x, p.z, p.y]) })),
  decks: decks.map(({ span, ...d }) => ({ ...d, ...(span ? { piers: span.flatMap(([a, b]) => { const n = Math.max(1, Math.round(dist(a, b) / 7)); return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * (k + 0.5)) / n, z: a.z + ((b.z - a.z) * (k + 0.5)) / n })); }).filter((p) => !onTarNow(p) && ![0, 1, 2, 3, 4, 5].some((k) => onTarNow({ x: p.x + Math.cos(k) * 0.7, z: p.z + Math.sin(k) * 0.7 })) && d.slabs.some((s) => inside(p, s.poly) && deckY(s, p) - heightAt(p) > 1.6)).map(pack) } : {}), slabs: d.slabs.map((s) => ({ ...s, poly: s.poly.map(pack) })), rails: d.rails.map((s) => s.map(pack)) })),
  tracks: tracks.map((t) => ({ wired: t.wired, line: t.line.flatMap((p) => [round(p.x), round(p.z)]) })), platforms: platforms.map((poly) => poly.map(pack)),
  canopies: [...SUR.CANOPIES, ...LATE.CANOPIES, ...REHECHOS.CANOPIES].map((c) => ({ ...c, poly: c.poly.map(pack) })), train: SUR.TRAIN,
};
/** Guarda y, si otro programa (el servidor de desarrollo, el antivirus) lo tiene abierto en ese momento, lo reintenta. */
function save(file, text) {
  for (let turn = 0; ; turn += 1) {
    try { writeFileSync(file, text); return; } catch (error) {
      if (turn > 20) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    }
  }
}
finishZebras(data);
save(OUT, JSON.stringify(data));
console.log(`${blocks.length} edificios, ${shops.length} comercios, ${surfaces.length} pavimentos, red ${roadNet.nodes.length}/${roadNet.links.length}, ${signals.length} semáforos, ${buses.lines.length} líneas y ${buses.stops.length} paradas, ${bays.length} plazas, ${zebras.length} pasos, ${marks.length} trazos, ${steps.length} escaleras, ${walls.length} pretiles, ${blocks.filter((b) => b.style).length} casas antiguas, ${blocks.filter((b) => b.notch?.arcade).length} soportales, ${trees.length} árboles, ${benches.length} bancos, ${lamps.length} farolas; ${Math.round(JSON.stringify(data).length / 1024)} kB; cotas ${heights.reduce((a, b) => Math.min(a, b)).toFixed(1)}…${heights.reduce((a, b) => Math.max(a, b)).toFixed(1)}`);

// ---------------------------------------------------------- mapa del juego

/** Trozos de una línea dentro del terreno. */
function clipped(line) {
  const parts = [];
  let part = [];
  for (const p of line) {
    if (within(p, TERRAIN)) part.push(p);
    else { if (part.length > 1) parts.push(part); part = []; }
  }
  if (part.length > 1) parts.push(part);
  return parts;
}
const tenth = (p) => [round(p.x, 10), round(p.z, 10)];
const PUBLIC = new Set([...DRIVABLE, 'pedestrian', 'living_street', 'service', 'steps', 'footway', 'path', 'unclassified', 'cycleway']);
const strolls = ways.filter((w) => PUBLIC.has(w.tags.highway) && w.tags.tunnel !== 'yes' && !/^(private|no)$/.test(w.tags.access ?? '') && w.tags.foot !== 'no');

const streets = new Map();
const squares = [];
(() => { for (const w of ways.filter((o) => o.tags.name && (strolls.includes(o) || o.tags.place === 'square'))) {
  if (closed(w) && (w.tags.place === 'square' || w.tags.area === 'yes' || w.tags.highway === 'pedestrian')) {
    const c = centroid(w.line);
    if (within(c, TERRAIN)) squares.push({ name: w.tags.name, ...pack(c), r: round(Math.sqrt(Math.abs(signedArea(w.line)) / Math.PI), 10) });
    continue;
  }
  if (w.tags.highway === 'service' || w.tags.highway === 'footway') continue;
  for (const line of clipped(w.line)) {
    const street = streets.get(w.tags.name) ?? streets.set(w.tags.name, { name: w.tags.name, main: false, lines: [] }).get(w.tags.name);
    street.main ||= /^(primary|secondary|tertiary)$/.test(w.tags.highway);
    street.lines.push(simplify(line, 0.8).flatMap(tenth));
  }
} })();

/** Red a pie: cruces de caminos y tramos entre ellos, sin las islas sueltas. */
const spotsOf = new Map();
const touching = new Map();
for (const w of strolls) w.refs.forEach((ref, i) => {
  if (!within(w.line[i], TERRAIN)) return;
  spotsOf.set(ref, w.line[i]);
  touching.set(ref, (touching.get(ref) ?? 0) + (i === 0 || i === w.refs.length - 1 ? 1 : 2));
});
const footLinks = [];
const refOf = new Map();
for (const w of strolls) {
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const kept = simplify(run.map((k) => ({ ...w.line[k], k })), 0.8).map(({ k }) => w.refs[k]);
      for (let i = 1; i < kept.length; i += 1) if (kept[i] !== kept[i - 1]) footLinks.push([kept[i - 1], kept[i]]);
    }
    run = [];
  };
  w.refs.forEach((ref, i) => {
    if (!spotsOf.has(ref)) { flush(); return; }
    run.push(i);
    // En un cruce se corta, para que la simplificación no lo quite.
    if (touching.get(ref) > 2) { flush(); run.push(i); }
  });
  flush();
}
// Una plaza se cruza por el medio, no bordeándola: se unen sus entradas que se ven entre sí.
(() => { for (const w of strolls.filter((o) => closed(o) && (o.tags.area === 'yes' || o.tags.highway === 'pedestrian'))) {
  const gates = [...new Set(w.refs)].filter((ref) => spotsOf.has(ref) && touching.get(ref) > 2);
  gates.forEach((a, i) => gates.slice(i + 1).forEach((b) => {
    const [p, q] = [spotsOf.get(a), spotsOf.get(b)];
    const clear = [0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.94].every((t) => { const m = { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }; return inside(m, w.line) && !blocksNear(m).some((k) => inside(m, k.poly)); });
    if (clear) footLinks.push([a, b]);
  }));
} })();
const neighbours = new Map();
(() => { for (const [a, b] of footLinks) for (const [p, q] of [[a, b], [b, a]]) neighbours.set(p, [...(neighbours.get(p) ?? []), q]); })();
let mainland = new Set();
const visited = new Set();
(() => { for (const start of neighbours.keys()) {
  if (visited.has(start)) continue;
  const island = new Set([start]);
  const queue = [start];
  while (queue.length) for (const n of neighbours.get(queue.pop())) if (!island.has(n)) { island.add(n); queue.push(n); }
  for (const n of island) visited.add(n);
  if (island.size > mainland.size) mainland = island;
} })();
const footNodes = [];
for (const ref of mainland) { refOf.set(ref, footNodes.length); footNodes.push(tenth(spotsOf.get(ref))); }

const sights = [...nodes, ...ways.filter(closed).map((w) => ({ tags: w.tags, ...centroid(w.line) }))]
  .filter((p) => p.tags.name && within(p, BOUNDS) && (p.tags.amenity === 'place_of_worship' || p.tags.tourism === 'museum' || /^(monument|castle|manor|city_gate|tower)$/.test(p.tags.historic ?? '')))
  .map((p) => ({ name: p.tags.name, kind: p.tags.amenity === 'place_of_worship' ? 'church' : p.tags.tourism === 'museum' ? 'museum' : 'palace', ...pack(p) }))
  .filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i);
const mapData = {
  streets: [...streets.values()], squares: squares.filter((p, i) => squares.findIndex((q) => q.name === p.name) === i), sights,
  foot: { nodes: footNodes.flat(), links: footLinks.filter(([a]) => mainland.has(a)).flatMap(([a, b]) => [refOf.get(a), refOf.get(b)]) },
};
save(OUT_MAP, JSON.stringify(mapData));
console.log(`mapa: ${mapData.streets.length} calles, ${mapData.squares.length} plazas, ${sights.length} sitios, a pie ${footNodes.length}/${mapData.foot.links.length / 2}`);

const svgAt = process.argv.indexOf('--svg');
if (svgAt > 0) {
  const d = (poly) => poly.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.z}`).join('') + 'Z';
  const INK = { cobble: '#b8a894', setts: '#777', sand: '#dcb', paving: '#cbbfae', slabs: '#d9cdb8', mosaic: '#d9a79a', asphalt: '#555', soil: '#7d9a55', field: '#b0a565' };
  const nw = ground(BBOX.n, BBOX.w);
  const se = ground(BBOX.s, BBOX.e);
  writeFileSync(process.argv[svgAt + 1], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${TERRAIN.x0} ${TERRAIN.z0} ${TERRAIN.x1 - TERRAIN.x0} ${TERRAIN.z1 - TERRAIN.z0}">
<image id="orto" href="orto.jpg" x="${nw.x}" y="${nw.z}" width="${se.x - nw.x}" height="${se.z - nw.z}" preserveAspectRatio="none"/><g id="map" opacity=".85">
${surfaces.map((s) => `<path d="${d(s.poly)}" fill="${INK[s.kind]}"/>`).join('')}
${ready.map((b) => `<path d="${d(b.poly)}" fill="${{ old: "#f3d9a0", palace: "#d8a860", manor: "#c98f4a", white: "#ffffff", belfry: "#802080", church: "#c070c0", chapel: "#e0a0e0", tower: "#a04040", rampart: "#a04040", townhall: "#6090e0" }[b.style] ?? `hsl(${30 - b.floors * 2} 25% ${88 - b.floors * 4}%)`}" stroke="#432" stroke-width=".3"/><text x="${b.poly[0].x}" y="${b.poly[0].z}" font-size="4">${b.floors}</text>`).join('')}
${ready.flatMap((b) => b.poly.map((p, i) => (b.seen[i] >= 0 ? `<path d="M${p.x} ${p.z}L${b.poly[(i + 1) % b.poly.length].x} ${b.poly[(i + 1) % b.poly.length].z}" stroke="#06f" stroke-width=".7"/>` : ''))).join('')}
${ready.filter((b) => b.notch).map((b) => `<path d="${d(b.notch.poly)}" fill="none" stroke="red" stroke-width=".7"/>`).join('')}
${zebras.map((z) => `<circle cx="${z.x}" cy="${z.z}" r="2" fill="#fff"/>`).join('')}
${roadNet.links.map((l) => `<path d="M${roadNet.nodes[l.from].x} ${roadNet.nodes[l.from].z}L${roadNet.nodes[l.to].x} ${roadNet.nodes[l.to].z}" stroke="#ff0" stroke-width=".6"/>`).join('')}
${roadNet.nodes.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".9" fill="#f80"/>`).join('')}
${bays.map((p) => `<rect x="-0.9" y="-2.1" width="1.8" height="4.2" transform="translate(${p.x} ${p.z}) rotate(${(-p.heading * 180) / Math.PI})" fill="#4cf"/>`).join('')}
${steps.map((s) => `<rect x="${-s.width / 2}" y="${-s.length / 2}" width="${s.width}" height="${s.length}" transform="translate(${s.x} ${s.z}) rotate(${(-s.angle * 180) / Math.PI})" fill="#e0f"/>`).join('')}${walls.map((w) => `<path d="M${w.a.x} ${w.a.z}L${w.b.x} ${w.b.z}" stroke="#000" stroke-width=".5"/>`).join('')}
${trees.map((t) => `<circle cx="${t.x}" cy="${t.z}" r="${t.kind === 'plane' ? 2.5 : 1.4}" fill="${t.kind === 'palm' ? '#0a7' : '#285'}" opacity=".7"/>`).join('')}
${benches.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".7" fill="#a50"/>`).join('')}${lamps.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".8" fill="#fd0" stroke="#000" stroke-width=".2"/>`).join('')}
${Object.entries(LANDMARKS).map(([k, p]) => `<circle cx="${p.x}" cy="${p.z}" r="${p.r ?? 1.5}" fill="#f0f"/><text x="${p.x + 3}" y="${p.z}" font-size="6" fill="#f0f">${k}</text>`).join('')}</g></svg>`);
}
