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

/** Solo cambian los dos archivos que deciden si hay cuentas de prueba: los modelos y lo demás se cargan como en la web. */
const TRIAL = `
import { build } from 'vite';
const open = { name: 'cuentas-de-prueba', enforce: 'pre', transform: (code, id) => (/src\\/(account\\/project|save\\/entry)\\.ts$/.test(id) ? { code: code.replaceAll('import.meta.env.DEV', 'true'), map: null } : null) };
await build({ logLevel: 'error', plugins: [open], build: { outDir: process.argv[1], emptyOutDir: true, minify: false } });
`;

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

/**
 * Carpeta con ese commit compilado. Los commits no cambian: solo se compila una vez.
 * `trial`: lo mismo que se publica, pero con las cuentas de prueba abiertas y los nombres sin comprimir. Solo para medir el guardado.
 */
export function build(ref, { trial = false } = {}) {
  const kind = trial ? 'prueba' : 'web';
  const known = ref === '.' ? null : join(CACHE, `${kind}-${git('rev-parse', '--short=9', `${ref}^{commit}`)}`);
  if (known && existsSync(join(known, 'index.html'))) return known;
  return withCopy(ref, (tree, name) => {
    const out = join(CACHE, `${kind}-${name}`);
    rmSync(out, { recursive: true, force: true });
    const run = trial ? ['--input-type=module', '-e', TRIAL, out] : [join(REPO, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'];
    execFileSync(process.execPath, run, { cwd: tree, stdio: ['ignore', 'ignore', 'inherit'] });
    return out;
  });
}
