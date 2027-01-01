/**
 * El campo que quedaba entre brazo y brazo del mapa: prepara en `tools/cache/` la franja «campo» de `build_ciudad.mjs`
 * con lo que no traían las demás.
 *
 *   node tools/campo.mjs carpeta
 *
 * `carpeta` lleva descomprimidos los ficheros por municipio del Catastro (INSPIRE/buildings, 10900 Cáceres). Lo demás sale
 * de OpenStreetMap (ODbL): se pide una vez el rectángulo entero, y se guarda en `entero-osm.json`.
 */
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { CAJA, ground, HECHO, ZERO } from './rectangulo.mjs';

const CACHE = new URL('cache/', import.meta.url);
const at = (name) => new URL(name, CACHE);

/** ¿Cae en el rectángulo y fuera de lo que ya estaba hecho? */
const isGap = (p) => p.x > CAJA.x0 && p.x < CAJA.x1 && p.z > CAJA.z0 && p.z < CAJA.z1 && !HECHO.some((r) => p.x > r.x0 - 40 && p.x < r.x1 + 40 && p.z > r.z0 - 40 && p.z < r.z1 + 40);

if (!existsSync(at('entero-osm.json'))) {
  const reply = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', headers: { 'user-agent': 'map-build-script/1.0' }, body: new URLSearchParams({ data: '[out:json][timeout:180];(nwr(39.4325,-6.4279,39.5258,-6.3330););out body geom;' }),
  });
  if (!reply.ok) throw new Error(`OpenStreetMap: ${reply.status}`);
  writeFileSync(at('entero-osm.json'), Buffer.from(await reply.arrayBuffer()));
}
const all = JSON.parse(readFileSync(at('entero-osm.json'), 'utf8')).elements;
const touches = (line) => line?.some((g) => g && isGap(ground(g)));
const kept = all.filter((e) => (e.type === 'node' ? isGap(ground(e)) : e.type === 'way' ? touches(e.geometry) : e.tags?.type === 'multipolygon' && e.members.some((m) => touches(m.geometry))));
writeFileSync(at('campo-osm.json'), JSON.stringify({ elements: kept }));
console.log('mapa abierto:', kept.length, 'elementos');

const [folder] = process.argv.slice(2);
for (const type of ['Building', 'BuildingPart']) {
  const file = readdirSync(folder).find((f) => f.endsWith(`.${type.toLowerCase()}.gml`));
  const [open, shut] = [`<bu-ext2d:${type} `, `</bu-ext2d:${type}>`];
  const out = [];
  let held = null;
  for await (const line of createInterface({ input: createReadStream(`${folder}/${file}`, 'latin1') })) {
    if (line.includes(open)) held = [];
    if (!held) continue;
    held.push(line.slice(line.includes(open) ? line.indexOf(open) : 0));
    if (!line.includes(shut)) continue;
    const text = held.join('\n');
    held = null;
    const p = text.match(/posList[^>]*>\s*([\d.]+) ([\d.]+)/);
    if (p && isGap({ x: +p[1] - ZERO.e, z: ZERO.n - p[2] })) out.push(text);
  }
  writeFileSync(at(`campo-${type}-00.xml`), `<gml:FeatureCollection>\n${out.join('\n')}\n</gml:FeatureCollection>`, 'latin1');
  console.log(type, out.length);
}
