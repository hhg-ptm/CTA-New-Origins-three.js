/**
 * Foto de la fachada de cada finca, del servicio público del Catastro, reducida a 96 × 72. Solo sirve para medir
 * colores y para mirarla al comparar: ninguna foto entra en el juego. Se guarda en `tools/cache/fachadas.bin`
 * (una tras otra) con su índice, y se retoma donde se dejó.
 *
 *   npm i --no-save jpeg-js && node tools/fachadas.mjs
 */
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const jpeg = (await import(process.env.JPEG ?? 'jpeg-js')).default;
export const [W, H] = [96, 72];
const CACHE = new URL('./cache/', import.meta.url);
const [BIN, INDEX] = [new URL('fachadas.bin', CACHE), new URL('fachadas.json', CACHE)];
const SERVICE = 'http://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral=';
const AT_ONCE = 6;

const parcels = new Set();
for (const name of readdirSync(CACHE).filter((n) => /BuildingPart|partes/.test(n))) for (const [, id] of readFileSync(new URL(name, CACHE), 'latin1').matchAll(/gml:id="ES\.SDGC\.BU\.([^_"]+)_part/g)) parcels.add(id);
/** Por finca, su turno en el fichero, o −1 si no hay foto. */
const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};
let next = existsSync(BIN) ? Math.floor(statSync(BIN).size / (W * H * 3)) : 0;
const todo = [...parcels].filter((id) => !(id in index));
console.log('fincas', parcels.size, 'por pedir', todo.length);

function small({ width, height, data }) {
  const out = Buffer.alloc(W * H * 3);
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    const [x0, x1, y0, y1] = [Math.floor((i * width) / W), Math.floor(((i + 1) * width) / W), Math.floor((j * height) / H), Math.floor(((j + 1) * height) / H)];
    let [r, g, b, n] = [0, 0, 0, 0];
    for (let y = y0; y < Math.max(y1, y0 + 1); y += 1) for (let x = x0; x < Math.max(x1, x0 + 1); x += 1) { const k = (y * width + x) * 4; r += data[k]; g += data[k + 1]; b += data[k + 2]; n += 1; }
    out.set([r / n, g / n, b / n], (j * W + i) * 3);
  }
  return out;
}
let done = 0;
let bad = 0;
const same = new Map();
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let id = todo.shift(); id; id = todo.shift()) {
    for (let tries = 0; ; tries += 1) {
      try {
        const reply = await fetch(SERVICE + id, { headers: { 'user-agent': 'map-build-script/1.0' }, signal: AbortSignal.timeout(40000) });
        const bytes = Buffer.from(await reply.arrayBuffer());
        if (!reply.ok) throw new Error(`respuesta ${reply.status}`);
        if (bytes[0] !== 0xff || bytes.length < 9000) { index[id] = -1; break; }
        const key = createHash('md5').update(bytes).digest('hex');
        same.set(key, (same.get(key) ?? 0) + 1);
        appendFileSync(BIN, small(jpeg.decode(bytes, { useTArray: true })));
        index[id] = next;
        next += 1;
        break;
      } catch (error) {
        if (tries < 3) { await new Promise((go) => setTimeout(go, 3000 * (tries + 1))); continue; }
        console.log(id, error.message);
        // Una foto estropeada no es un fallo del servicio.
        if (/marker|SOI|JPEG/i.test(error.message)) index[id] = -1;
        else bad += 1;
        break;
      }
    }
    done += 1;
    if (done % 200 === 0) { writeFileSync(INDEX, JSON.stringify(index)); console.log(done, 'quedan', todo.length, new Date().toLocaleTimeString()); }
    if (bad > 40) { console.log('demasiados fallos: se deja aquí'); todo.length = 0; }
  }
}));
writeFileSync(INDEX, JSON.stringify(index));
console.log('con foto', next, 'sin foto', Object.values(index).filter((n) => n < 0).length, 'repetidas', [...same.values()].filter((n) => n > 3).join(' '));
