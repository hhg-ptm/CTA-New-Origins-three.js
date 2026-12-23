/**
 * Datos de las vistas desde el mirador de la Montaña, para la foto de portada:
 *  - Huellas de los edificios de Cáceres: OpenStreetMap (ODbL).
 *  - Relieve: MDT25 del IGN (CC BY 4.0).
 * Las alturas de los edificios son estimadas: OSM no las tiene.
 *
 *   node tools/portada/datos.mjs
 *
 * Escribe `tools/cache/mirador.json` (no se versiona). Metros desde el mirador, `e` al este y `n` al norte.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE = join(dirname(fileURLToPath(import.meta.url)), '../cache');
/** «Mirador de La Montaña» en OSM. */
const EYE = { lat: 39.46275, lon: -6.35199 };
const KN = 111020;
const KE = 111320 * Math.cos((EYE.lat * Math.PI) / 180);
const flat = (p) => [(p.lon - EYE.lon) * KE, (p.lat - EYE.lat) * KN];

async function cached(name, url, body) {
  const file = join(CACHE, name);
  if (!existsSync(file)) {
    mkdirSync(CACHE, { recursive: true });
    const reply = await fetch(url, { headers: { 'user-agent': 'map-build-script/1.0' }, ...(body ? { method: 'POST', body } : {}) });
    if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
    writeFileSync(file, Buffer.from(await reply.arrayBuffer()));
  }
  return readFileSync(file);
}

const area = '(39.445,-6.405,39.492,-6.335)';
const osm = JSON.parse((await cached('mirador-osm.json', 'https://overpass-api.de/api/interpreter',
  new URLSearchParams({ data: `[out:json][timeout:120];(way["building"]${area};relation["building"]${area};);out geom qt;` }))).toString('utf8'));
const asc = (await cached('mirador-mdt.asc', 'https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=2.0.1&request=GetCoverage&CoverageId=Elevacion4258_25&subset=Lat(39.435,39.505)&subset=Long(-6.44,-6.325)&format=application/asc')).toString('latin1');

const head = (key) => Number(new RegExp(`${key}\\s+(-?[\\d.]+)`).exec(asc)[1]);
const cols = head('ncols');
const rows = head('nrows');
const cell = head('cellsize');
const [e0, n0] = flat({ lon: head('xllcorner'), lat: head('yllcorner') });
const from = asc.indexOf('\n', asc.indexOf('cellsize')) + 1;
const values = asc.slice(from).split(/\s+/).filter((v) => /^-?\d/.test(v)).map(Number);
// Puede quedar suelta la línea de NODATA.
const heights = values.slice(values.length - cols * rows);
const grid = { cols, rows, e0, n0, de: cell * KE, dn: cell * KN };
/** De norte a sur en el fichero. */
const ground = (e, n) => {
  const i = Math.max(0, Math.min(cols - 1, Math.round((e - e0) / grid.de)));
  const j = Math.max(0, Math.min(rows - 1, Math.round((n - n0) / grid.dn)));
  return heights[(rows - 1 - j) * cols + i];
};

const OLD = flat({ lat: 39.4735, lon: -6.3712 });
const NEW = flat({ lat: 39.4705, lon: -6.3795 });
const buildings = [];
for (const o of osm.elements) {
  const ring = o.geometry ?? o.members?.find((m) => m.role === 'outer')?.geometry;
  if (!ring || ring.length < 4) continue;
  const poly = ring.slice(0, -1).map(flat);
  const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
  // El santuario queda a la espalda.
  if (Math.hypot(...c) < 250) continue;
  const size = Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const t = o.tags ?? {};
  const luck = ((o.id * 7919) % 1000) / 1000;
  const old = Math.hypot(c[0] - OLD[0], c[1] - OLD[1]) < 420;
  const middle = Math.hypot(c[0] - NEW[0], c[1] - NEW[1]) < 800;
  const church = /church|chapel/.test(t.building) || /^(Iglesia|Ermita|Concatedral)/.test(t.name ?? '');
  const tower = t.man_made === 'tower' || /^Torre/.test(t.name ?? '');
  const h = t.height ? parseFloat(t.height)
    : t['building:levels'] ? Number(t['building:levels']) * 3.1 + 1.5
      : tower ? 21 : church ? 11 + Math.min(6, size / 150)
        : /industrial|warehouse|farm|service|roof|shed|supermarket|retail/.test(t.building) ? 6 + luck * 3
          : old ? 7.5 + luck * 4 : t.building === 'apartments' ? 17 + luck * 8 : middle ? 12 + luck * 13 : size < 160 ? 6 + luck * 3 : 8 + luck * 10;
  buildings.push({ p: poly.map((q) => q.map((v) => Math.round(v * 10) / 10)), y: Math.min(...poly.map((q) => ground(...q))), h: Math.round(h * 10) / 10, s: Math.round(size), id: o.id % 9973, ...(old ? { old: 1 } : {}), ...(church ? { church: 1 } : {}), ...(tower ? { tower: 1 } : {}), ...(t.name && (church || tower) ? { name: t.name } : {}) });
}
writeFileSync(join(CACHE, 'mirador.json'), JSON.stringify({ grid, heights: heights.map((v) => Math.round(v * 10) / 10), eye: ground(0, 0), buildings }));
console.log(`${buildings.length} edificios, relieve ${cols}×${rows}, mirador a ${ground(0, 0)} m, casco antiguo a ${ground(...OLD)} m`);
