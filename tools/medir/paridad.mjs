// ¿Sigue siendo el mismo juego? node paridad.mjs <antes> [ahora]
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { aqui } from './navegador.mjs';
import { build, CACHE } from './compilar.mjs';
import { compare } from './comparar.mjs';
import { meshes } from './mallas.mjs';

const [before = 'HEAD', after = '.'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const again = process.argv.includes('--repetir');

const part = (web, out, name) => new Promise((ok, fail) => {
  spawn(process.execPath, [aqui('guion.mjs'), web, out, name], { stdio: 'inherit' }).on('exit', (code) => (code ? fail(new Error(`La parte ${name} ha fallado`)) : ok()));
});

/** Cambia con el guion: una partida guardada que se jugó de otra manera no vale para comparar. */
const rules = createHash('md5').update(['guion.mjs', 'reloj.js', 'navegador.mjs', 'sitios.json'].map((file) => readFileSync(aqui(file), 'utf8').replaceAll('\r\n', '\n')).join('\n')).digest('hex').slice(0, 6);

/** Juega las 64 paradas. Lo de un commit se guarda para la próxima vez. */
async function played(ref, web, tag = '') {
  const out = join(CACHE, `partida-${basename(web).replace('web-', '')}-${rules}${tag}`);
  if (ref !== '.' && !again && existsSync(out) && readdirSync(out).filter((f) => f.endsWith('.json')).length === 64) return out;
  rmSync(out, { recursive: true, force: true });
  console.log(`Jugando ${ref}${tag}…`);
  await Promise.all(['a', 'b', 'c', 'd'].map((name) => part(web, out, name)));
  return out;
}

const webs = [build(before), build(after)];
const [a, b] = [await played(before, webs[0]), await played(after, webs[1], before === after ? '-otra' : '')];
const result = compare(a, b);
console.log(`Estado: ${result.state} paradas distintas (y ${result.slight} con algún vecino movido menos de 5 cm). Imagen: ${result.images} con algún canal distinto; la peor, ${result.changed} canales, hasta ${result.most} de 255 y ${result.notable} por encima de 8`);
for (const row of result.rows) console.log(`  ${row}`);
const shapes = before === after ? { lines: 0, rows: [] } : meshes(before, after);
console.log(`Mallas y mapa: ${shapes.lines} huellas, ${shapes.rows.length} distintas`);
for (const row of shapes.rows.slice(0, 10)) console.log(`  ${row}`);
process.exitCode = result.rows.length || shapes.rows.length ? 1 : 0;
