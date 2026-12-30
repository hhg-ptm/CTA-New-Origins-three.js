// Compara las mallas y el mapa de dos commits, byte a byte. node mallas.mjs <antes> [ahora]
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { aqui } from './navegador.mjs';
import { CACHE, REPO, withCopy } from './compilar.mjs';

function dump(ref) {
  return withCopy(ref, (tree, name) => {
    // Una prueba suelta y pasajera: así se monta con el código de ese commit.
    const probe = join(tree, 'src/zz-volcado.test.ts');
    const out = join(CACHE, `mallas-${name}.txt`);
    rmSync(out, { force: true });
    copyFileSync(aqui('mallas.volcado.ts'), probe);
    try {
      execFileSync(process.execPath, [join(REPO, 'node_modules/vitest/vitest.mjs'), 'run', 'src/zz-volcado.test.ts'], { cwd: tree, env: { ...process.env, VOLCADO: out }, stdio: ['ignore', 'pipe', 'inherit'] });
    } catch (error) {
      console.log(String(error.stdout).slice(-2000));
      throw error;
    } finally {
      rmSync(probe, { force: true });
    }
    return readFileSync(out, 'utf8').split('\n');
  });
}

export function meshes(before, after) {
  const [a, b] = [dump(before), dump(after)];
  const rows = [];
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) if (a[i] !== b[i]) rows.push(`${a[i] ?? '(nada)'}  →  ${b[i] ?? '(nada)'}`);
  return { lines: a.length, rows };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { lines, rows } = meshes(process.argv[2] ?? 'HEAD', process.argv[3] ?? '.');
  console.log(`Mallas y mapa: ${lines} huellas, ${rows.length} distintas`);
  for (const row of rows.slice(0, 10)) console.log(`  ${row}`);
  process.exitCode = rows.length ? 1 : 0;
}
