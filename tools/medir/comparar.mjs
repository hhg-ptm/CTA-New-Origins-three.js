// Compara dos partidas guionizadas, estado e imagen. node comparar.mjs <antes> <ahora>
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';

/** Niveles de color (de 255) a partir de los cuales una diferencia se cuenta aparte. */
const NOTABLE = 8;
/**
 * Metros que puede apartarse un vecino sin contar como diferencia. El mismo juego jugado dos veces no se aparta nada: es margen para
 * un cambio que solo toque el redondeo. Todo lo demás del estado tiene que ser idéntico.
 */
const WOBBLE = 0.05;
const wobbles = (at, gap) => /^\.npcs\.\d+\.[xz]$/.test(at) && gap <= WOBBLE;

/** Lista las diferencias entre dos estados; en `slight` se apuntan las que caben en la holgura. */
export function differences(a, b, slight = [], at = '', out = []) {
  if (typeof a === 'number' && typeof b === 'number') {
    const gap = Math.abs(a - b);
    if (gap > 1e-9) (wobbles(at, gap) ? slight : out).push(`${at}: ${a} / ${b}`);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[k], b[k], slight, `${at}.${k}`, out);
  } else if (a !== b) out.push(`${at}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`);
  return out;
}

/** Canales de color distintos, el que más se aparta y cuántos se apartan de forma notable. */
export function pixels(a, b) {
  const [p, q] = [PNG.sync.read(a), PNG.sync.read(b)];
  if (p.width !== q.width || p.height !== q.height) return { changed: Infinity, most: 255, notable: Infinity, all: p.data.length };
  let [changed, most, notable] = [0, 0, 0];
  for (let i = 0; i < p.data.length; i += 1) {
    const gap = Math.abs(p.data[i] - q.data[i]);
    if (!gap) continue;
    changed += 1;
    if (gap > most) most = gap;
    if (gap > NOTABLE) notable += 1;
  }
  return { changed, most, notable, all: p.data.length };
}

/** Estados e imágenes distintos, y una línea por cada diferencia que no se explica por el propio ruido del juego. */
export function compare(before, after) {
  const files = [...new Set([...readdirSync(before), ...readdirSync(after)])].filter((f) => /\.(png|json)$/.test(f)).sort();
  const worst = { state: 0, slight: 0, images: 0, changed: 0, most: 0, notable: 0 };
  const rows = [];
  for (const file of files) {
    if (!existsSync(`${before}/${file}`) || !existsSync(`${after}/${file}`)) { rows.push(`FALTA ${file}`); continue; }
    const [a, b] = [readFileSync(`${before}/${file}`), readFileSync(`${after}/${file}`)];
    if (a.equals(b)) continue;
    if (file.endsWith('.json')) {
      const slight = [];
      const list = differences(JSON.parse(a), JSON.parse(b), slight);
      if (slight.length) worst.slight += 1;
      if (!list.length) continue;
      worst.state += 1;
      rows.push(`ESTADO ${file} (${list.length}) ${list.slice(0, 3).join(' | ')}`);
      continue;
    }
    const { changed, most, notable, all } = pixels(a, b);
    if (!changed) continue;
    worst.images += 1;
    worst.changed = Math.max(worst.changed, changed);
    worst.most = Math.max(worst.most, most);
    worst.notable = Math.max(worst.notable, notable);
    if ((changed > 1000 && most > 3) || notable > 20) rows.push(`IMAGEN ${file}: ${changed} canales (${((changed / all) * 100).toFixed(3)} %), hasta ${most} niveles, ${notable} por encima de ${NOTABLE}`);
  }
  return { files: files.length, ...worst, rows };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = compare(process.argv[2], process.argv[3]);
  console.log(`${r.files} archivos. Estados distintos: ${r.state} (y ${r.slight} con algún vecino a menos de ${WOBBLE * 100} cm). Imágenes con algún canal distinto: ${r.images}; la peor, ${r.changed} canales, hasta ${r.most} de 255, ${r.notable} por encima de ${NOTABLE}`);
  for (const row of r.rows) console.log(`  ${row}`);
  process.exitCode = r.rows.length ? 1 : 0;
}
