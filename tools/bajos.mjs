/**
 * Qué hay en la planta baja de cada finca, según la consulta pública de datos no protegidos del Catastro.
 * De cada parcela se guardan los locales de bajo o sótano a la calle: uso y metros. Lo descargado queda en
 * `tools/cache/bajos.json` y se retoma donde se dejó: node tools/bajos.mjs
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const CACHE = new URL('./cache/', import.meta.url);
const FILE = new URL('bajos.json', CACHE);
const SERVICE = 'https://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc/json/Consulta_DNPRC?RefCat=';
const AT_ONCE = 3;

const parcels = new Set();
const listed = new Set();
for (const name of readdirSync(CACHE).filter((n) => /Building-|edificios/.test(n) || /Building\.xml/.test(n))) {
  for (const it of readFileSync(new URL(name, CACHE), 'latin1').split('<bu-ext2d:Building ').slice(1)) {
    const id = it.match(/gml:id="ES\.SDGC\.BU\.([^_"]+)/)?.[1];
    const use = it.match(/currentUse>([^<]+)/)?.[1] ?? '';
    const homes = Number(it.match(/numberOfDwellings>(\d+)/)?.[1] ?? 0);
    if (id) listed.add(id);
    if (id && !/industrial|agriculture|publicServices/.test(use) && !(/residential/.test(use) && homes > 0 && homes <= 2)) parcels.add(id);
  }
}
// De las que solo hay la huella no se sabe ni el uso: también se preguntan.
for (const name of readdirSync(CACHE).filter((n) => /BuildingPart|partes/.test(n))) for (const [, id] of readFileSync(new URL(name, CACHE), 'latin1').matchAll(/gml:id="ES\.SDGC\.BU\.([^_"]+)_part/g)) if (!listed.has(id)) parcels.add(id);
const known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const todo = [...parcels].filter((id) => !(id in known));
console.log('parcelas', parcels.size, 'por pedir', todo.length);
if (process.argv.includes('--cuenta')) process.exit(0);

const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
/** [planta, uso, metros] de lo que no es vivienda a pie de calle; `null` si la ficha no existe. */
function read(reply) {
  const r = reply.consulta_dnprcResult;
  const code = list(r.lerr)[0]?.cod;
  if (code) { if (code === '5') return null; throw new Error(list(r.lerr)[0].des); }
  const low = (pt) => /^(00|0|BJ|B|BA|LO|LC|EN|-1|SS|SM|OD|TO|)$/.test(pt ?? '');
  const units = list(r.lrcdnp?.rcdnp).map((u) => [u.dt?.locs?.lous?.lourb?.loint?.pt ?? '', u.debi?.luso ?? '', Number(u.debi?.sfc ?? 0)]);
  // Una finca sin dividir trae sus construcciones una a una.
  if (r.bico) for (const c of list(r.bico.lcons)) units.push([c.dt?.lourb?.loint?.pt ?? '', c.lcd ?? '', Number(c.dfcons?.stl ?? 0)]);
  return units.filter(([pt, use]) => low(pt) && !/almacen|estacionamiento|aparcamiento|elementos comunes/i.test(use));
}
let done = 0;
let stop = false;
const save = () => writeFileSync(FILE, JSON.stringify(known));
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let id = todo.shift(); id && !stop; id = todo.shift()) {
    for (let tries = 0; ; tries += 1) {
      try {
        const reply = await fetch(SERVICE + id, { headers: { 'user-agent': 'map-build-script/1.0' }, signal: AbortSignal.timeout(60000) });
        if (!reply.ok) throw new Error(`respuesta ${reply.status}`);
        known[id] = read(await reply.json());
        break;
      } catch (error) {
        if (tries < 3) { await new Promise((go) => setTimeout(go, 4000 * (tries + 1))); continue; }
        console.log(id, error.message);
        if (/l[ií]mite|403|429|peticiones/i.test(error.message)) stop = true;
        break;
      }
    }
    done += 1;
    if (done % 50 === 0) { save(); console.log(done, 'quedan', todo.length, new Date().toLocaleTimeString()); }
  }
}));
save();
console.log('fichas', Object.keys(known).length, stop ? 'CORTADO por el servicio' : '');
