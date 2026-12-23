/**
 * Genera `src/world/zones/canovas.json` con datos abiertos:
 *  - Calles, jardines, pasos de cebra y árboles: OpenStreetMap (ODbL).
 *  - Huella y plantas de cada edificio: Dirección General del Catastro (INSPIRE).
 *  - Relieve: MDT05 del IGN (CC BY 4.0).
 *
 *   node tools/build_canovas.mjs [--svg salida.svg]
 *
 * La primera vez descarga los datos a `tools/cache/` (no se versiona); para
 * actualizarlos basta con borrar esa carpeta.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, 'cache');
const OUT = join(HERE, '../src/world/zones/canovas.json');

/** Centro del mapa (0, 0): paseo de Cánovas. */
const ORIGIN = { lat: 39.47035, lon: -6.378 };
/** Terreno que se dibuja y zona por la que se puede andar. */
const TERRAIN = { x0: -224, z0: -320, x1: 192, z1: 320, cell: 4 };
const BOUNDS = { x0: -188, z0: -288, x1: 156, z1: 276 };
const BBOX = { s: 39.4672, w: -6.3812, n: 39.4736, e: -6.3748 };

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
function utm(lat, lon) {
  const a = 6378137;
  const f = 1 / 298.257222101;
  const e2 = f * (2 - f);
  const rad = Math.PI / 180;
  const p = lat * rad;
  const l = (lon + 9) * rad;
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

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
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
const toOutline = (p, poly) => Math.min(...poly.map((a, i) => toSegment(p, a, poly[(i + 1) % poly.length]).d));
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
const round = (v, k = 100) => Math.round(v * k) / k;
const pack = (p) => ({ x: round(p.x), z: round(p.z) });
const box = (poly) => ({ x0: Math.min(...poly.map((p) => p.x)), x1: Math.max(...poly.map((p) => p.x)), z0: Math.min(...poly.map((p) => p.z)), z1: Math.max(...poly.map((p) => p.z)) });
const within = (p, b, margin = 0) => p.x > b.x0 - margin && p.x < b.x1 + margin && p.z > b.z0 - margin && p.z < b.z1 + margin;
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

const mdt = await cached('canovas-mdt.asc', `https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=2.0.1&request=GetCoverage&CoverageId=Elevacion4258_5&subset=Lat(${BBOX.s - 0.0004},${BBOX.n + 0.0004})&subset=Long(${BBOX.w - 0.0006},${BBOX.e + 0.0006})&format=application/asc`);
const head = (key) => Number(mdt.match(new RegExp(`${key}\\s+([-\\d.]+)`))[1]);
const raster = { nx: head('ncols'), nz: head('nrows'), lon: head('xllcorner'), lat: head('yllcorner'), cell: head('cellsize') };
const samples = mdt.slice(mdt.indexOf('cellsize')).split('\n').slice(1).join(' ').trim().split(/\s+/).map(Number).filter(Number.isFinite).slice(0, raster.nx * raster.nz);
const east = utm(ORIGIN.lat, ORIGIN.lon + 0.001);
const north = utm(ORIGIN.lat + 0.001, ORIGIN.lon);
/** Inversa local de la proyección, de sobra para esta distancia. */
function geographic(p) {
  const [a, b, c, d] = [east.e - ZERO.e, north.e - ZERO.e, east.n - ZERO.n, north.n - ZERO.n];
  const det = a * d - b * c;
  return { lon: ORIGIN.lon + ((p.x * d + p.z * b) / det) * 0.001, lat: ORIGIN.lat + ((-p.z * a - p.x * c) / det) * 0.001 };
}
function rawHeight(p) {
  const g = geographic(p);
  const u = Math.max(0, Math.min(raster.nx - 1.001, (g.lon - raster.lon) / raster.cell - 0.5));
  const v = Math.max(0, Math.min(raster.nz - 1.001, raster.nz - 0.5 - (g.lat - raster.lat) / raster.cell));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const at = (x, z) => samples[z * raster.nx + x];
  return (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
}
const nx = (TERRAIN.x1 - TERRAIN.x0) / TERRAIN.cell + 1;
const nz = (TERRAIN.z1 - TERRAIN.z0) / TERRAIN.cell + 1;
const BASE = Math.round(rawHeight({ x: 0, z: 0 }));
// El MDT viene en metros enteros: se alisa para que las calles no hagan escalones.
let heights = Array.from({ length: nx * nz }, (_, k) => rawHeight({ x: TERRAIN.x0 + (k % nx) * TERRAIN.cell, z: TERRAIN.z0 + Math.floor(k / nx) * TERRAIN.cell }) - BASE);
for (let pass = 0; pass < 10; pass += 1) {
  const at = (i, j) => heights[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  heights = heights.map((_, k) => {
    const i = k % nx;
    const j = Math.floor(k / nx);
    return (4 * at(i, j) + 2 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) + at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 16;
  });
}
function heightAt(p) {
  const u = Math.max(0, Math.min(nx - 1.001, (p.x - TERRAIN.x0) / TERRAIN.cell));
  const v = Math.max(0, Math.min(nz - 1.001, (p.z - TERRAIN.z0) / TERRAIN.cell));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const at = (x, z) => heights[z * nx + x];
  return (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
}

// ----------------------------------------------------------------------- OSM

const osm = JSON.parse(Buffer.from(await cached('canovas-osm.json', 'https://overpass-api.de/api/interpreter',
  new URLSearchParams({ data: `[out:json][timeout:90];(nwr(${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e}););out body geom;` })), 'latin1').toString('utf8')).elements;
const nodes = osm.filter((e) => e.type === 'node' && e.tags).map((e) => ({ id: e.id, tags: e.tags, ...ground(e.lat, e.lon) }));
const ways = osm.filter((e) => e.type === 'way' && e.tags && e.geometry).map((e) => ({ id: e.id, tags: e.tags, refs: e.nodes, line: e.geometry.map((g) => ground(g.lat, g.lon)) }));

const DRIVABLE = new Set(['primary', 'secondary', 'residential', 'secondary_link']);
const roads = ways.filter((w) => DRIVABLE.has(w.tags.highway)).map((w) => {
  const lanes = Number(w.tags.lanes) || (w.tags.highway === 'residential' ? 1 : 2);
  const avenue = /Avenida (de España|de Clara Campoamor|Virgen)/.test(w.tags.name ?? '');
  const parking = avenue && lanes <= 2 && w.tags.highway !== 'residential';
  const half = lanes === 1 ? 2.6 : (lanes * 3.3) / 2 + 0.2;
  return { ...w, lanes, parking, left: half, right: half + (parking ? 2.1 : 0) };
});

/** Franja a los dos lados de una línea; `left` y `right` según el sentido. */
function ribbon(line, left, right) {
  const a = [];
  const b = [];
  line.forEach((p, i) => {
    const prev = line[Math.max(0, i - 1)];
    const next = line[Math.min(line.length - 1, i + 1)];
    const len = dist(prev, next) || 1;
    // Derecha del que avanza: con x al este y z al sur, (−dz, dx).
    const nxr = -(next.z - prev.z) / len;
    const nzr = (next.x - prev.x) / len;
    a.push({ x: p.x + nxr * right, z: p.z + nzr * right });
    b.push({ x: p.x - nxr * left, z: p.z - nzr * left });
  });
  return [...a, ...b.reverse()];
}
const disc = (c, r, n = 14) => Array.from({ length: n }, (_, i) => ({ x: c.x + Math.cos((i / n) * Math.PI * 2) * r, z: c.z + Math.sin((i / n) * Math.PI * 2) * r }));

const surfaces = [];
const paint = (kind, poly) => {
  const b = box(poly);
  if (b.x1 > TERRAIN.x0 && b.x0 < TERRAIN.x1 && b.z1 > TERRAIN.z0 && b.z0 < TERRAIN.z1) surfaces.push({ kind, poly: poly.map(pack) });
};
paint('paving', [{ x: TERRAIN.x0, z: TERRAIN.z0 }, { x: TERRAIN.x1, z: TERRAIN.z0 }, { x: TERRAIN.x1, z: TERRAIN.z1 }, { x: TERRAIN.x0, z: TERRAIN.z1 }]);
for (const w of ways.filter((o) => ['pedestrian', 'living_street'].includes(o.tags.highway))) paint('slabs', dist(w.line[0], w.line.at(-1)) < 0.1 ? w.line.slice(0, -1) : ribbon(w.line, 3.4, 3.4));
const closed = (w) => dist(w.line[0], w.line.at(-1)) < 0.1;
const parks = ways.filter((w) => w.tags.leisure === 'park' && closed(w));
for (const w of parks) paint('mosaic', w.line.slice(0, -1));
const asphalt = [];
for (const w of ways.filter((o) => o.tags.highway === 'service' && !/parking_aisle/.test(o.tags.service ?? '') && o.tags.tunnel !== 'yes' && !/Parking/.test(o.tags.name ?? ''))) asphalt.push(ribbon(simplify(w.line, 0.3), 1.8, 1.8));
for (const w of roads) {
  asphalt.push(ribbon(w.line, w.left, w.right));
  // Las esquinas se redondean donde acaba cada tramo.
  for (const p of [w.line[0], w.line.at(-1)]) asphalt.push(disc(p, w.left));
}
for (const poly of asphalt) paint('asphalt', poly);
// Isletas y rotondas, por encima de la calzada.
const greens = ways.filter((w) => closed(w) && (w.tags.landuse === 'grass' || w.tags.landuse === 'village_green' && !w.tags.name || w.tags.leisure === 'garden')).map((w) => ({ id: w.id, poly: simplifyRing(w.line.slice(0, -1), 0.15) }));
for (const g of greens) paint('soil', g.poly);

const onRoad = (p, margin = 0) => asphalt.some((poly) => inside(p, poly) || (margin > 0 && toOutline(p, poly) < margin));
const inPark = (p) => parks.some((w) => inside(p, w.line));
const onGreen = (p) => greens.some((g) => inside(p, g.poly));

// ---------------------------------------------------------------- edificios

const xml = await cached('canovas-partes.xml', (() => {
  const a = utm(BBOX.s, BBOX.w);
  const b = utm(BBOX.n, BBOX.e);
  return `https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2&request=getfeature&typenames=bu:BuildingPart&srsname=EPSG::25829&bbox=${[a.e - 20, a.n - 20, b.e + 20, b.n + 20].map(Math.round).join()}`;
})());
const parcels = new Map();
for (const part of xml.split('<bu-ext2d:BuildingPart ').slice(1)) {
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
function union(polys) {
  const key = (p) => `${Math.round(p.x * 50)},${Math.round(p.z * 50)}`;
  const all = polys.flat();
  const edges = new Map();
  for (const poly of polys) {
    const ring = signedArea(poly) > 0 ? poly : [...poly].reverse();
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
    if (ring.length > 2 && signedArea(ring) > 0) rings.push(ring);
  }
  return rings;
}

const TALL = 3;
let blocks = [];
for (const [parcel, parts] of parcels) {
  for (const tall of [true, false]) {
    const group = parts.filter((p) => p.floors >= TALL === tall);
    if (group.length === 0) continue;
    for (const ring of union(group.map((p) => p.rings[0]))) {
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
}
// Lo bajo que queda dentro de un bloque alto no se ve.
blocks = blocks.filter((b) => !blocks.some((o) => o !== b && o.floors > b.floors && b.poly.every((p) => inside(p, o.poly) || toOutline(p, o.poly) < 0.4)));
// Ni quioscos ni templetes: esos van modelados a mano.
blocks = blocks.filter((b) => !b.poly.every((p) => inPark(p)));
// Lo que pisa la calzada son vuelos o pasos subterráneos.
blocks = blocks.filter((b) => {
  const c = { x: b.poly.reduce((s, q) => s + q.x, 0) / b.poly.length, z: b.poly.reduce((s, q) => s + q.z, 0) / b.poly.length };
  return !(onRoad(c) && signedArea(b.poly) < 120);
});
for (const b of blocks) b.box = box(b.poly);
const builtAt = (p, except) => blocks.reduce((most, b) => (b !== except && within(p, b.box) && inside(p, b.poly) ? Math.max(most, b.floors) : most), 0);

/** Calle abierta: lo que se alcanza desde el paseo sin atravesar edificios. */
const open = (() => {
  const w = TERRAIN.x1 - TERRAIN.x0;
  const h = TERRAIN.z1 - TERRAIN.z0;
  const solid = new Uint8Array(w * h);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (builtAt({ x: TERRAIN.x0 + i + 0.5, z: TERRAIN.z0 + j + 0.5 })) solid[j * w + i] = 1;
  const seen = new Uint8Array(w * h);
  const queue = [(0 - TERRAIN.z0) * w - TERRAIN.x0 - 20];
  seen[queue[0]] = 1;
  for (let k = 0; k < queue.length; k += 1) {
    const i = queue[k] % w;
    const j = Math.floor(queue[k] / w);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = (j + dj) * w + i + di;
      if (i + di < 0 || j + dj < 0 || i + di >= w || j + dj >= h || seen[c] || solid[c]) continue;
      seen[c] = 1;
      queue.push(c);
    }
  }
  return (p) => within(p, TERRAIN) && seen[Math.floor(p.z - TERRAIN.z0) * w + Math.floor(p.x - TERRAIN.x0)] === 1;
})();

/** Primera planta visible de cada lado; −1 si es medianera o da a un patio. */
for (const b of blocks) {
  b.seen = b.poly.map((p, i) => {
    const q = b.poly[(i + 1) % b.poly.length];
    const len = dist(p, q);
    if (len < 1.6) return -1;
    let lowest = 99;
    let street = false;
    for (const t of [0.2, 0.5, 0.8]) {
      const at = { x: p.x + (q.x - p.x) * t + ((q.z - p.z) / len) * 1.6, z: p.z + (q.z - p.z) * t - ((q.x - p.x) / len) * 1.6 };
      const next = builtAt(at, b);
      if (next < b.floors) lowest = Math.min(lowest, next);
      if (open(at)) street = true;
    }
    if (lowest === 99) return -1;
    return street || lowest > 0 ? lowest : -1;
  });
}

// ------------------------------------------------------------------ comercios

const SHOPS = [
  { kind: 'gunshop', name: 'ARMERÍA', w: 5.5, d: 6.5, near: { x: -70, z: -20 } },
  { kind: 'store', name: 'ULTRAMARINOS', w: 6, d: 6.5, near: { x: 60, z: -30 } },
  { kind: 'bar', name: 'BAR LA CIGÜEÑA', w: 6.5, d: 6.5, near: { x: -30, z: -90 } },
  { kind: 'clothes', name: 'TIENDA DE ROPA', w: 7, d: 6.5, near: { x: 0, z: 70 } },
  { kind: 'barber', name: 'PELUQUERÍA', w: 6.4, d: 6.5, near: { x: -60, z: 140 } },
];
const FACE = 0.27;
const shops = [];
SHOPS.forEach((shop, n) => {
  let best = null;
  for (const b of blocks) {
    if (b.floors < TALL || b.notch) continue;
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
        if (!open(front) || onRoad(front) || !open(at(s + shop.w / 2, -3.4))) continue;
        const slope = Math.abs(heightAt(at(s, -0.5)) - heightAt(at(s + shop.w, -0.5)));
        const score = dist(front, shop.near) + slope * 60;
        if (!best || score < best.score) best = { score, b, i, s, at, ux, uz, len };
      }
    });
  }
  if (!best) throw new Error(`Sin sitio para ${shop.name}`);
  const { b, i, s, at, ux, uz } = best;
  const cut = [at(s - 0.3, 0), at(s - 0.3, shop.d + 0.35), at(s + shop.w + 0.3, shop.d + 0.35), at(s + shop.w + 0.3, 0)];
  b.notch = { edge: i, from: round(s - 0.3), to: round(s + shop.w + 0.3), poly: [...b.poly.slice(0, i + 1), ...cut, ...b.poly.slice(i + 1)].map(pack) };
  // La fachada del local queda enrasada con la del bloque.
  const middle = at(s + shop.w / 2, FACE + shop.d / 2);
  const door = at(s + shop.w / 2, -0.8);
  shops.push({ id: 10 + n, kind: shop.kind, name: shop.name, x0: round(middle.x - shop.w / 2), z0: round(middle.z - shop.d / 2), w: shop.w, d: shop.d, angle: Math.round(Math.atan2(uz, -ux) * 1e4) / 1e4, y: round(heightAt(door) + 0.06) });
  b.shopY = heightAt(door) + 0.06;
});

// ---------------------------------------------------------- red de circulación

/** Los coches pueden seguir un poco más allá de donde llega el jugador. */
const RUN = { x0: TERRAIN.x0 + 5, z0: TERRAIN.z0 + 5, x1: TERRAIN.x1 - 5, z1: TERRAIN.z1 - 5 };
const spots = new Map();
const links = [];
for (const w of roads) {
  // Con dos carriles se circula por el derecho.
  const shift = w.lanes === 2 ? 1.65 : 0;
  const lane = ribbon(w.line, 0, shift).slice(0, w.line.length);
  w.refs.forEach((ref, i) => {
    const spot = spots.get(ref) ?? { x: 0, z: 0, n: 0 };
    spots.set(ref, { x: spot.x + lane[i].x, z: spot.z + lane[i].z, n: spot.n + 1 });
    if (i > 0) links.push({ from: w.refs[i - 1], to: ref, speed: w.tags.highway === 'residential' ? 5 : 7.5, parking: w.parking });
    if (i > 0 && w.tags.oneway === 'no') links.push({ from: ref, to: w.refs[i - 1], speed: 5, parking: false });
  });
}
for (const s of spots.values()) Object.assign(s, { x: s.x / s.n, z: s.z / s.n });
let net = links.filter((l) => within(spots.get(l.from), RUN) && within(spots.get(l.to), RUN));

/**
 * Líneas de autobús: las relaciones `route=bus` de OSM, trozo a trozo mientras no
 * se salgan del mapa. Cada trozo es la lista de nodos por los que pasa.
 */
const lines = osm.filter((e) => e.type === 'relation' && e.tags?.type === 'route' && e.tags.route === 'bus' && e.tags.colour).map((rel) => {
  const runs = [];
  let run = [];
  const flush = () => {
    if (run.length > 1) runs.push(run);
    run = [];
  };
  /** Llega hasta el borde mismo del mapa, donde nadie lo ve aparecer. */
  const edgeOf = (inner, outer) => {
    const [a, b] = [spots.get(inner), spots.get(outer)];
    const cut = Math.min(...[[a.x, b.x, RUN.x0, RUN.x1], [a.z, b.z, RUN.z0, RUN.z1]].map(([p, q, low, high]) => (q > high ? (high - p) / (q - p) : q < low ? (low - p) / (q - p) : 1)));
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
    if (w.tags.oneway !== 'yes' && !w.tags.junction) {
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
  return { ref: rel.tags.ref, name: rel.tags.name.replace(/^L\w+\s*\((.*)\)$/, '$1'), color: rel.tags.colour, halts: rel.members.filter((m) => m.type === 'node').map((m) => m.ref), runs: runs.filter((list) => reach(list) > 60) };
}).filter((l) => l.runs.length > 0);
{
  // Solo lo que se puede recorrer sin acabar en un callejón: la mayor parte fuertemente conexa.
  const reach = (start, list, a, b) => {
    const seen = new Set([start]);
    const queue = [start];
    for (const at of queue) for (const l of list) if (l[a] === at && !seen.has(l[b])) { seen.add(l[b]); queue.push(l[b]); }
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
  net = net.filter((l) => best.has(l.from) && best.has(l.to));
}
// Lo que recorre el autobús y no los coches: tramos que solo usa él.
for (const run of lines.flatMap((l) => l.runs)) {
  run.slice(1).forEach((to, i) => {
    if (!net.some((l) => l.from === run[i] && l.to === to)) net.push({ from: run[i], to, speed: 6, bus: true });
  });
}
{
  // Los puntos intermedios de una calle se quitan mientras la curva lo permita.
  for (let changed = true; changed;) {
    changed = false;
    for (const id of new Set(net.map((l) => l.from))) {
      const into = net.filter((l) => l.to === id);
      const out = net.filter((l) => l.from === id);
      if (into.length !== 1 || out.length !== 1 || into[0].from === out[0].to) continue;
      const [a, b] = [spots.get(into[0].from), spots.get(out[0].to)];
      const through = [...(into[0].via ?? []), spots.get(id), ...(out[0].via ?? [])];
      if (Math.max(...through.map((p) => toSegment(p, a, b).d)) > 0.9) continue;
      net = net.filter((l) => l !== into[0] && l !== out[0]);
      net.push({ from: into[0].from, to: out[0].to, speed: into[0].speed, parking: into[0].parking && out[0].parking, via: through, refs: [...(into[0].refs ?? []), id, ...(out[0].refs ?? [])], ...(into[0].bus ? { bus: true } : {}) });
      changed = true;
      break;
    }
  }
}
const ids = [...new Set(net.flatMap((l) => [l.from, l.to]))];
const roadNet = { nodes: ids.map((id) => pack(spots.get(id))), links: net.map((l) => ({ from: ids.indexOf(l.from), to: ids.indexOf(l.to), speed: l.speed, ...(l.bus ? { bus: true } : {}) })) };

// ------------------------------------------------------------------ autobuses

const edge = new Map();
net.forEach((l, i) => [l.from, ...(l.refs ?? []), l.to].reduce((a, b) => (edge.set(`${a}>${b}`, i), b)));
for (const line of lines) line.paths = line.runs.map((run) => run.slice(1).map((to, i) => edge.get(`${run[i]}>${to}`)).filter((l, i, list) => l !== list[i - 1]));
/** Paradas: el poste va en la acera, a la derecha del carril por el que llega el autobús. */
const here = new Set(nodes.filter((n) => n.tags.highway === 'bus_stop' && within(n, RUN)).map((n) => n.id));
const halts = nodes.filter((n) => n.tags.highway === 'bus_stop' && within(n, RUN)).flatMap((n) => {
  let best = null;
  for (const link of new Set(lines.flatMap((l) => l.paths.flat()))) {
    const [a, b] = [spots.get(net[link].from), spots.get(net[link].to)];
    const s = toSegment(n, a, b);
    const len = dist(a, b);
    const right = (-(b.z - a.z) * (n.x - s.x) + (b.x - a.x) * (n.z - s.z)) / len;
    const score = s.d + (right > 0 ? 0 : 20);
    if (score < 22 && (!best || score < best.score)) best = { score, link, s, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len, along: s.t * len, len };
  }
  if (!best) return [];
  const { link, ux, uz, len } = best;
  const along = Math.min(best.along, len - 3);
  const a = spots.get(net[link].from);
  const at = (off, s = along) => ({ x: a.x + ux * s - uz * off, z: a.z + uz * s + ux * off });
  let kerb = 1;
  while (kerb < 9 && onRoad(at(kerb))) kerb += 0.1;
  const names = lines.filter((l) => l.paths.flat().includes(link) && (l.halts.includes(n.id) || !l.halts.some((id) => here.has(id))));
  if (names.length === 0 || kerb >= 9) return [];
  const room = [0.4, 1.4, 2.6].every((d) => [-2, 0, 2].every((s) => {
    const p = at(kerb + d, along - 2.6 + s);
    return !onRoad(p) && !builtAt(p) && !onGreen(p);
  }));
  return [{ id: n.id, name: (n.tags.name ?? 'Avenida de España').replace('(parada taxis)', '').trim(), ...pack(at(kerb + 0.5)), angle: Math.round(Math.atan2(ux, uz) * 1e4) / 1e4, link, along: round(along), kerb: round(kerb), shelter: room && n.tags.shelter !== 'no', lines: names.map((l) => l.ref) }];
});

// ------------------------------------------------------ marcas y aparcamiento

const marks = [];
const crossings = nodes.filter((n) => n.tags.highway === 'crossing' && within(n, TERRAIN));
const zebras = [];
for (const c of crossings) {
  for (const w of roads) {
    const k = w.line.findIndex((p) => dist(p, c) < 0.2);
    if (k < 0) continue;
    const a = w.line[Math.max(0, k - 1)];
    const b = w.line[Math.min(w.line.length - 1, k + 1)];
    const len = dist(a, b);
    zebras.push({ ...pack(c), angle: Math.round(Math.atan2(b.x - a.x, b.z - a.z) * 1e4) / 1e4, left: round(w.left - 0.3), right: round(w.right - 0.3), ...(c.tags.crossing === 'traffic_signals' || c.tags['crossing:signals'] === 'yes' ? { lit: true } : {}), len });
    break;
  }
}
/** Punto de un paso: `right` metros a la derecha de la marcha y `ahead` hacia delante. */
const onZebra = (z, right, ahead = 0) => ({ x: z.x - Math.cos(z.angle) * right + Math.sin(z.angle) * ahead, z: z.z + Math.sin(z.angle) * right + Math.cos(z.angle) * ahead });
/** Del centro de un paso al bordillo de un lado (−1 izquierda, 1 derecha), hasta 14 m. */
const toKerb = (z, side, ahead = 0) => {
  let d = 0;
  while (d < 14 && onRoad(onZebra(z, side * d, ahead))) d += 0.1;
  return d;
};
/** ¿Llega de bordillo a bordillo en todo su ancho? */
const fits = (z) => [-1, 1].every((side) => [-1.8, 0, 1.8].every((ahead) => toKerb(z, side, ahead) < (side < 0 ? z.left : z.right) + 1.1));
/** Lado del paso `a` que queda de espaldas a `b`. */
const away = (a, b) => ((b.x - a.x) * -Math.cos(a.angle) + (b.z - a.z) * Math.sin(a.angle) > 0 ? -1 : 1);
// Donde la calle se abre en dos, el mapa trae un paso por calzada: es uno solo, de acera a acera.
for (let i = 0; i < zebras.length; i += 1) {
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
}
for (const z of zebras) {
  if (fits(z)) continue;
  // En la boca de una bocacalle: se mete en ella hasta que haya acera a los dos lados.
  const moved = Array.from({ length: 48 }, (_, i) => ({ ...z, ...onZebra(z, 0, (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2) * 0.5) })).find((at) => onRoad(at) && fits(at));
  if (moved) Object.assign(z, pack(moved));
}
for (const z of zebras) {
  if (fits(z)) continue;
  // Calzada partida con un solo carril en el mapa: el paso llega hasta la otra acera.
  const [left, right] = [toKerb(z, -1), toKerb(z, 1)];
  if (left < 13 && right < 13) Object.assign(z, { left: round(left - 0.3), right: round(right - 0.3) });
}
/** ¿Cae en un paso o en la acera por la que se entra en él? */
const onCrossing = (p) => zebras.some((z) => {
  const ahead = (p.x - z.x) * Math.sin(z.angle) + (p.z - z.z) * Math.cos(z.angle);
  const right = (p.x - z.x) * -Math.cos(z.angle) + (p.z - z.z) * Math.sin(z.angle);
  return Math.abs(ahead) < 2.4 && right > -z.left - 2.5 && right < z.right + 2.5;
});
const zebraFree = (p, room) => !onCrossing(p) && zebras.every((z) => dist(p, z) > room);
for (const w of roads) {
  if (w.lanes < 2 || /roundabout|circular/.test(w.tags.junction ?? '')) continue;
  for (let i = 1; i < w.line.length; i += 1) {
    const a = w.line[i - 1];
    const b = w.line[i];
    const len = dist(a, b);
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    for (let lane = 1; lane < w.lanes; lane += 1) {
      const off = -w.left + 0.2 + lane * 3.3;
      for (let s = 1.5; s + 1.5 < len; s += 5) {
        const p = { x: a.x + ux * (s + 1) - uz * off, z: a.z + uz * (s + 1) + ux * off };
        if (!within(p, TERRAIN) || !zebraFree(p, 5)) continue;
        if (roads.some((o) => o !== w && o.line.some((q, k) => k > 0 && toSegment(p, o.line[k - 1], q).d < o.left - 0.2))) continue;
        marks.push([round(p.x), round(p.z), Math.round(Math.atan2(ux, uz) * 1e3) / 1e3]);
      }
    }
  }
}
const bays = [];
for (const l of net) {
  if (!l.parking) continue;
  const a = spots.get(l.from);
  const b = spots.get(l.to);
  const len = dist(a, b);
  const ux = (b.x - a.x) / len;
  const uz = (b.z - a.z) / len;
  for (let s = 9; s + 11 < len; s += 6.4) {
    const p = { x: a.x + ux * s - uz * 2.45, z: a.z + uz * s + ux * 2.45 };
    const ends = [-2.2, 0, 2.2].flatMap((t) => [-0.8, 0.8].map((v) => ({ x: p.x + ux * t - uz * v, z: p.z + uz * t + ux * v })));
    // Junto a la parada no se aparca: es donde se arrima el autobús.
    if (halts.some((h) => {
      const ahead = (p.x - h.x) * Math.sin(h.angle) + (p.z - h.z) * Math.cos(h.angle);
      return ahead > -25 && ahead < 16 && Math.abs((p.x - h.x) * Math.cos(h.angle) - (p.z - h.z) * Math.sin(h.angle)) < 5;
    })) continue;
    if (!ends.every((q) => onRoad(q)) || !zebraFree(p, 7) || ends.some((q) => onGreen(q))) continue;
    // Donde se juntan dos calles, la plaza de una puede caer en el carril de la otra.
    if (net.some((o) => o !== l && [-1.9, 0, 1.9].some((t) => toSegment({ x: p.x + ux * t, z: p.z + uz * t }, spots.get(o.from), spots.get(o.to)).d < 2.05))) continue;
    bays.push({ ...pack(p), heading: Math.round(Math.atan2(ux, uz) * 1e4) / 1e4 });
  }
}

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
const reserved = [...Object.values(LANDMARKS).map((l) => ({ x: l.x, z: l.z, r: (l.r ?? 1.5) + 1.6 })), ...halts.map((h) => ({ x: h.x, z: h.z, r: 4.6 }))];
/** Semáforos que tienen los coches delante; los de los pasos van en `zebras`. */
const signals = nodes.filter((n) => n.tags.highway === 'traffic_signals' && spots.has(n.id) && within(spots.get(n.id), TERRAIN)).map((n) => pack(spots.get(n.id)));
const stopIds = new Map(halts.map((h, i) => [h.id, i]));
const buses = {
  stops: halts.map(({ id, ...h }) => h),
  lines: lines.map((l) => ({
    ref: l.ref, name: l.name, color: parseInt(l.color.slice(1), 16),
    paths: l.paths.map((links) => ({ links, stops: links.flatMap((link) => halts.filter((h) => h.link === link && h.lines.includes(l.ref)).sort((a, b) => a.along - b.along).map((h) => stopIds.get(h.id))) })),
  })),
};

const rnd = random(77);
const trees = [];
const clear = (p, room) => trees.every((t) => dist(t, p) > room) && reserved.every((r) => dist(r, p) > r.r + 0.6);
const plantable = (p) => within(p, TERRAIN, -2) && !onCrossing(p) && !builtAt(p) && !onRoad(p, 0.7) && open(p);
const wallNear = (p, room) => blocks.some((b) => within(p, b.box, room) && toOutline(p, b.poly) < room);
function plant(p, kind, size) {
  trees.push({ id: 3000 + trees.length, kind, ...pack(p), size: round(size) });
}
const mapped = [...nodes.filter((n) => n.tags.natural === 'tree').map((n) => ({ p: n, kind: n.tags.leaf_type === 'needleleaved' ? 'cypress' : 'plane' })),
  ...ways.filter((w) => w.tags.natural === 'tree_row').flatMap((w) => w.line.slice(1).flatMap((b, i) => {
    const a = w.line[i];
    const n = Math.max(1, Math.round(dist(a, b) / 8));
    return Array.from({ length: n }, (_, k) => ({ p: { x: a.x + ((b.x - a.x) * (k + 0.5)) / n, z: a.z + ((b.z - a.z) * (k + 0.5)) / n }, kind: 'street' }));
  }))];
for (const { p, kind } of mapped) {
  if (!plantable(p) || !clear(p, 4)) continue;
  // En acera estrecha, copas pequeñas.
  const tight = wallNear(p, 4);
  if (wallNear(p, 1.6)) continue;
  plant(p, kind === 'cypress' ? 'cypress' : tight || (kind === 'street' && !inPark(p)) ? 'orange' : 'plane', kind === 'cypress' ? 0.9 + rnd() * 0.3 : tight ? 0.95 + rnd() * 0.15 : 1.5 + rnd() * 0.4);
}
// OSM no tiene los árboles del paseo uno a uno; la foto aérea del IGN lo muestra cubierto.
for (const g of greens.filter((o) => o.poly.some((p) => inPark(p)) || o.poly.some((p) => p.z < -165 && p.x > 70))) {
  const b = box(g.poly);
  for (let i = 0; i < Math.abs(signedArea(g.poly)) / 5; i += 1) {
    const p = { x: b.x0 + rnd() * (b.x1 - b.x0), z: b.z0 + rnd() * (b.z1 - b.z0) };
    if (!inside(p, g.poly) || toOutline(p, g.poly) < 0.9 || !clear(p, 7.2) || onRoad(p, 1.5)) continue;
    const pick = rnd();
    plant(p, pick < 0.24 ? 'palm' : pick < 0.32 ? 'cypress' : 'plane', pick < 0.24 ? 0.9 + rnd() * 0.35 : pick < 0.32 ? 0.8 + rnd() * 0.3 : 1.55 + rnd() * 0.5);
  }
}

const benches = [];
const lamps = [];
const free = (p, room) => [...benches, ...lamps].every((o) => dist(o, p) > room) && trees.every((t) => dist(t, p) > 1.1) && reserved.every((r) => dist(r, p) > r.r);
for (const g of greens.filter((o) => o.poly.some((p) => inPark(p)))) {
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
      if (inPark(post) && !onGreen(post) && lamps.every((o) => dist(o, post) > 17) && benches.every((o) => dist(o, post) > 1.6) && free(post, 0)) lamps.push(pack(post));
    }
  });
}
// Aceras: una farola cada veintitantos metros, junto al bordillo.
for (const w of roads) {
  for (let i = 1; i < w.line.length; i += 1) {
    const a = w.line[i - 1];
    const b = w.line[i];
    const len = dist(a, b);
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    for (let s = 0.5; s < len; s += 2) {
      for (const off of [w.right + 0.6, -w.left - 0.6]) {
        const p = { x: a.x + ux * s - uz * off, z: a.z + uz * s + ux * off };
        if (!within(p, TERRAIN, -4) || onRoad(p, 0.35) || onGreen(p) || builtAt(p) || wallNear(p, 0.7) || !zebraFree(p, 5) || lamps.some((o) => dist(o, p) < 21) || !free(p, 0.9)) continue;
        lamps.push(pack(p));
      }
    }
  }
}

// ------------------------------------------------------------------- salida

const tidy = (b, i) => {
  const base = b.poly.map(heightAt);
  const low = Math.min(...base);
  const high = Math.max(...base);
  const first = b.shopY ?? low + (high - low) * 0.5;
  return {
    id: 1000 + i, floors: b.floors, poly: b.poly.map(pack), seen: b.seen, y0: round(low - 0.6), base: round(first), y1: round(first + 3.7 + (b.floors - 1) * 3.05),
    ...(b.notch ? { notch: b.notch } : {}),
    ...(ways.some((w) => w.id === 38329389 && w.line.some((p) => inside(p, b.poly))) && b.floors > 5 ? { civic: true } : {}),
  };
};
const data = {
  terrain: { ...TERRAIN, nx, nz, heights: heights.map((h) => Math.round(h * 100)) },
  bounds: BOUNDS,
  surfaces, blocks: blocks.map(tidy), shops, roads: roadNet, parking: bays, zebras: zebras.map(({ len, ...z }) => z), marks, trees, benches, lamps, landmarks: LANDMARKS, signals, buses,
};
writeFileSync(OUT, JSON.stringify(data));
console.log(`${blocks.length} edificios, ${shops.length} comercios, ${surfaces.length} pavimentos, red ${roadNet.nodes.length}/${roadNet.links.length}, ${signals.length} semáforos, ${buses.lines.length} líneas y ${buses.stops.length} paradas, ${bays.length} plazas, ${zebras.length} pasos, ${marks.length} trazos, ${trees.length} árboles, ${benches.length} bancos, ${lamps.length} farolas; ${Math.round(JSON.stringify(data).length / 1024)} kB; cotas ${Math.min(...heights).toFixed(1)}…${Math.max(...heights).toFixed(1)}`);

const svgAt = process.argv.indexOf('--svg');
if (svgAt > 0) {
  const d = (poly) => poly.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.z}`).join('') + 'Z';
  const INK = { paving: '#cbbfae', slabs: '#d9cdb8', mosaic: '#d9a79a', asphalt: '#555', soil: '#7d9a55' };
  const nw = ground(BBOX.n, BBOX.w);
  const se = ground(BBOX.s, BBOX.e);
  writeFileSync(process.argv[svgAt + 1], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${TERRAIN.x0} ${TERRAIN.z0} ${TERRAIN.x1 - TERRAIN.x0} ${TERRAIN.z1 - TERRAIN.z0}">
<image id="orto" href="orto.jpg" x="${nw.x}" y="${nw.z}" width="${se.x - nw.x}" height="${se.z - nw.z}" preserveAspectRatio="none"/><g id="map" opacity=".85">
${surfaces.map((s) => `<path d="${d(s.poly)}" fill="${INK[s.kind]}"/>`).join('')}
${data.blocks.map((b) => `<path d="${d(b.poly)}" fill="hsl(${30 - b.floors * 2} 55% ${88 - b.floors * 4}%)" stroke="#432" stroke-width=".3"/><text x="${b.poly[0].x}" y="${b.poly[0].z}" font-size="4">${b.floors}</text>`).join('')}
${data.blocks.flatMap((b) => b.poly.map((p, i) => (b.seen[i] >= 0 ? `<path d="M${p.x} ${p.z}L${b.poly[(i + 1) % b.poly.length].x} ${b.poly[(i + 1) % b.poly.length].z}" stroke="#06f" stroke-width=".7"/>` : ''))).join('')}
${data.blocks.filter((b) => b.notch).map((b) => `<path d="${d(b.notch.poly)}" fill="none" stroke="red" stroke-width=".7"/>`).join('')}
${zebras.map((z) => `<circle cx="${z.x}" cy="${z.z}" r="2" fill="#fff"/>`).join('')}
${roadNet.links.map((l) => `<path d="M${roadNet.nodes[l.from].x} ${roadNet.nodes[l.from].z}L${roadNet.nodes[l.to].x} ${roadNet.nodes[l.to].z}" stroke="#ff0" stroke-width=".6"/>`).join('')}
${roadNet.nodes.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".9" fill="#f80"/>`).join('')}
${bays.map((p) => `<rect x="-0.9" y="-2.1" width="1.8" height="4.2" transform="translate(${p.x} ${p.z}) rotate(${(-p.heading * 180) / Math.PI})" fill="#4cf"/>`).join('')}
${trees.map((t) => `<circle cx="${t.x}" cy="${t.z}" r="${t.kind === 'plane' ? 2.5 : 1.4}" fill="${t.kind === 'palm' ? '#0a7' : '#285'}" opacity=".7"/>`).join('')}
${benches.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".7" fill="#a50"/>`).join('')}${lamps.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".8" fill="#fd0" stroke="#000" stroke-width=".2"/>`).join('')}
${Object.entries(LANDMARKS).map(([k, p]) => `<circle cx="${p.x}" cy="${p.z}" r="${p.r ?? 1.5}" fill="#f0f"/><text x="${p.x + 3}" y="${p.z}" font-size="6" fill="#f0f">${k}</text>`).join('')}</g></svg>`);
}
