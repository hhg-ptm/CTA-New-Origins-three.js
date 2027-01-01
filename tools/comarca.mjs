/**
 * Alrededores de Cáceres para el mapa del juego (`src/world/zones/caceres-comarca.json`): hasta dónde alcanza el encuadre más
 * lejano, con sus carreteras, caminos, vías, ríos, embalses, pueblos y casas. No se anda por ahí; solo se ve en el plano.
 * Todo es de OpenStreetMap (© colaboradores, ODbL).
 *
 *   node tools/comarca.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { CAJA, ground } from './rectangulo.mjs';

const CACHE = new URL('cache/comarca-osm.json', import.meta.url);
const [S, W, N, E] = [39.37, -6.56, 39.58, -6.2];
/** Lo que se guarda, en metros del mapa: algo menos que lo descargado, que no es un rectángulo exacto. */
const AREA = { x0: -14900, z0: -12300, x1: 14900, z1: 11300 };

if (!existsSync(CACHE)) {
  const area = `(${S},${W},${N},${E})`;
  const data = `[out:json][timeout:180];(way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|track|motorway_link|trunk_link|primary_link)$"]${area};way[railway=rail]${area};nwr[natural~"^(water|wood|scrub|bare_rock|heath|grassland)$"]${area};nwr[landuse]${area};way[waterway~"^(river|stream|canal)$"]${area};node[place]${area};way[building]${area};);out body geom;`;
  const reply = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'user-agent': 'map-build-script/1.0' }, body: new URLSearchParams({ data }) });
  if (!reply.ok) throw new Error(`OpenStreetMap: ${reply.status}`);
  writeFileSync(CACHE, Buffer.from(await reply.arrayBuffer()));
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isIn = (p, r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1;
/** Quita los puntos que se apartan menos de `most` metros de la cuerda. */
function simplify(line, most) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)];
  const len = dist(a, b);
  let [far, at] = [0, 0];
  line.forEach((p, i) => { const d = len < 0.1 ? dist(p, a) : Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / len; if (d > far) [far, at] = [d, i]; });
  return far <= most ? [a, b] : [...simplify(line.slice(0, at + 1), most).slice(0, -1), ...simplify(line.slice(at), most)];
}
/** Trozos de una línea que caen en `AREA` y fuera de lo que se anda, cortados en la misma raya. */
function outside(line) {
  const ok = (p) => isIn(p, AREA) && !isIn(p, CAJA);
  const out = [];
  let run = [];
  line.forEach((p, i) => {
    const was = i > 0 && ok(line[i - 1]);
    if (i > 0 && ok(p) !== was) {
      let [low, high] = [0, 1];
      const q = line[i - 1];
      for (let k = 0; k < 20; k += 1) { const t = (low + high) / 2; if (ok({ x: q.x + (p.x - q.x) * t, z: q.z + (p.z - q.z) * t }) === was) low = t; else high = t; }
      run.push({ x: q.x + (p.x - q.x) * low, z: q.z + (p.z - q.z) * low });
      if (was) { out.push(run); run = []; }
    }
    if (ok(p)) run.push(p);
  });
  if (run.length > 1) out.push(run);
  return out.filter((l) => l.length > 1);
}
const flat = (line) => line.flatMap((p) => [Math.round(p.x), Math.round(p.z)]);
const areaOf = (poly) => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;

const out = { bounds: AREA, main: [], lane: [], trail: [], rail: [], river: [], water: [], town: [], block: [], places: [] };
const all = JSON.parse(readFileSync(CACHE, 'utf8')).elements;
/** Contornos de un recinto; en los de varias piezas se cosen los tramos. */
function rings(e) {
  if (e.type === 'way') return e.geometry && dist(ground(e.geometry[0]), ground(e.geometry.at(-1))) < 1 ? [e.geometry.map(ground)] : [];
  const loose = (e.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry.filter(Boolean).map(ground));
  const done = [];
  while (loose.length) {
    let ring = loose.pop();
    for (let again = true; again && dist(ring[0], ring.at(-1)) > 1;) {
      again = false;
      for (let i = 0; i < loose.length; i += 1) {
        const l = loose[i];
        const next = dist(l[0], ring.at(-1)) < 1 ? l : dist(l.at(-1), ring.at(-1)) < 1 ? [...l].reverse() : null;
        if (!next) continue;
        ring = [...ring, ...next.slice(1)];
        loose.splice(i, 1);
        again = true;
        break;
      }
    }
    if (dist(ring[0], ring.at(-1)) < 1) done.push(ring);
  }
  return done;
}
for (const e of all) {
  const { tags = {} } = e;
  if (e.type === 'node') {
    if (!/^(town|village|hamlet)$/.test(tags.place ?? '')) continue;
    const p = ground(e);
    if (isIn(p, AREA) && !isIn(p, CAJA)) out.places.push({ name: tags.name, x: Math.round(p.x), z: Math.round(p.z), r: tags.place === 'hamlet' ? 160 : 520 });
    continue;
  }
  const hw = tags.highway;
  const line = hw || tags.railway || (tags.waterway && tags.waterway !== 'canal');
  if (line && e.geometry) {
    const list = tags.waterway ? out.river : tags.railway ? out.rail : hw === 'track' ? out.trail : /^(motorway|trunk|primary|secondary)/.test(hw) ? out.main : out.lane;
    for (const part of outside(e.geometry.map(ground))) list.push(flat(simplify(part, hw === 'track' || tags.waterway ? 5 : 2.5)));
    continue;
  }
  const town = /^(residential|industrial|retail|commercial|farmyard|cemetery|military|construction|quarry)$/.test(tags.landuse ?? '');
  if (!town && tags.natural !== 'water' && !tags.building) continue;
  for (const ring of rings(e)) {
    if (!ring.some((p) => isIn(p, AREA)) || ring.every((p) => isIn(p, CAJA)) || areaOf(ring) < (tags.building ? 40 : 250)) continue;
    const slim = simplify(ring, tags.building ? 0.8 : 4).slice(0, -1);
    if (slim.length > 2) (tags.building ? out.block : town ? out.town : out.water).push(flat(slim));
  }
}
const OUT = new URL('../src/world/zones/caceres-comarca.json', import.meta.url);
writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(Object.entries(out).map(([k, v]) => (Array.isArray(v) ? `${k} ${v.length}` : '')).join(' '), readFileSync(OUT).length, 'bytes');
