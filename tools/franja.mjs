/**
 * Saca de los ficheros oficiales por municipio del Catastro (INSPIRE/buildings, 10900 Cáceres, descomprimidos en
 * `tools/cache/`) los edificios de una franja, con el mismo formato que da el servicio, para `build_ciudad.mjs`.
 *
 *   node tools/franja.mjs carpeta nombre este0 norte0 este1 norte1
 */
import { createReadStream, readdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const [folder, name, ...box] = process.argv.slice(2);
const [e0, n0, e1, n1] = box.map(Number);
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
    const at = text.match(/posList[^>]*>\s*([\d.]+) ([\d.]+)/);
    if (at && +at[1] >= e0 && +at[1] <= e1 && +at[2] >= n0 && +at[2] <= n1) out.push(text);
  }
  writeFileSync(new URL(`cache/${name}-${type}-00.xml`, import.meta.url), `<gml:FeatureCollection>\n${out.join('\n')}\n</gml:FeatureCollection>`, 'latin1');
  console.log(type, out.length);
}
