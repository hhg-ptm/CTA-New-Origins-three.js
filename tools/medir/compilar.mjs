// Compila un commit en su propia copia. `.` es lo que hay ahora en la carpeta, con lo que esté sin guardar.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { aqui } from './navegador.mjs';

// Aviso de Vite sobre una versión futura: aquí solo estorba.
process.env.VITE_CONFIG_NATIVE_IGNORE_WARNING = 'true';

export const REPO = resolve(aqui('../..'));
export const CACHE = join(REPO, 'tools/cache/medir');
const git = (...args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).trim();

/** Llama a `use` con una copia limpia de ese commit, y la quita al acabar. */
export function withCopy(ref, use) {
  if (ref === '.') return use(REPO, 'ahora');
  const sha = git('rev-parse', '--short=9', `${ref}^{commit}`);
  const tree = join(CACHE, `copia-${sha}`);
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(tree)) git('worktree', 'add', '--quiet', '--detach', tree, sha);
  const modules = join(tree, 'node_modules');
  if (!existsSync(modules)) symlinkSync(join(REPO, 'node_modules'), modules, 'junction');
  try {
    return use(tree, sha);
  } finally {
    // Primero el enlace: borrar la copia con él dentro vaciaría las dependencias de verdad.
    unlinkSync(modules);
    git('worktree', 'remove', '--force', tree);
  }
}

/** Carpeta con ese commit compilado. Los commits no cambian: solo se compila una vez. */
export function build(ref) {
  const known = ref === '.' ? null : join(CACHE, `web-${git('rev-parse', '--short=9', `${ref}^{commit}`)}`);
  if (known && existsSync(join(known, 'index.html'))) return known;
  return withCopy(ref, (tree, name) => {
    const out = join(CACHE, `web-${name}`);
    rmSync(out, { recursive: true, force: true });
    execFileSync(process.execPath, [join(REPO, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: tree, stdio: ['ignore', 'ignore', 'inherit'] });
    return out;
  });
}
