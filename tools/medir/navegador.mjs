// Sirve una copia compilada como GitHub Pages y la abre en Chrome, con la gráfica que se pida.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const aqui = (file) => fileURLToPath(new URL(file, import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };

/** `fixed`: a Three.js se le da su propio azar, para que crear un objeto más no cambie la partida. */
function serve(root, fixed) {
  const cache = new Map();
  const server = createServer((request, response) => {
    let path = decodeURIComponent(request.url.split('?')[0]).replace('/CTA-New-Origins-three.js/', '/');
    if (path === '/') path = '/index.html';
    if (path.endsWith('favicon.ico')) return void response.writeHead(204).end();
    const file = join(root, path);
    if (!existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404).end();
    const type = extname(file);
    const zipped = ['.html', '.js', '.css'].includes(type);
    if (!cache.has(file)) {
      let body = readFileSync(file);
      if (fixed && /three-.*\.js$/.test(file)) {
        const text = body.toString();
        if (!text.includes('Math.random()')) console.log('AVISO: el azar de Three.js no está donde se esperaba');
        body = Buffer.from(text.replaceAll('Math.random()', '(globalThis.__rnd3||Math.random)()'));
      }
      cache.set(file, zipped ? gzipSync(body) : body);
    }
    response.writeHead(200, { 'content-type': TYPES[type] ?? 'application/octet-stream', 'cache-control': 'no-store', 'document-policy': 'js-profiling', ...(zipped ? { 'content-encoding': 'gzip' } : {}) });
    response.end(cache.get(file));
  });
  return new Promise((ok) => { server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}/CTA-New-Origins-three.js/`, close: () => server.close() })); });
}

/** `gpu`: 'dedicada' o 'integrada'. `fixed`: con el reloj y el azar bajo control. `free`: sin esperar a la pantalla. `manual`: la pantalla de inicio la contesta quien llama. */
export async function open(root, { fixed = false, gpu = 'dedicada', width = 1920, height = 1080, free = false, manual = false } = {}) {
  if (!existsSync(join(root, 'index.html'))) throw new Error(`No hay nada compilado en ${root}`);
  const served = await serve(root, fixed);
  const browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: [
      '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', gpu === 'dedicada' ? '--force_high_performance_gpu' : '--force_low_power_gpu',
      '--enable-webgl-developer-extensions', '--js-flags=--expose-gc', '--enable-precise-memory-info', '--autoplay-policy=user-gesture-required',
      ...(free ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    ],
  });
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${m.text().slice(0, 200)} ${m.location().url}`); });
  page.on('pageerror', (e) => errors.push(e.message));
  if (manual) await page.addInitScript(() => { window.__manual = true; });
  await page.addInitScript({ path: aqui(fixed ? 'reloj.js' : 'testigo.js') });
  return { page, errors, url: served.url, close: async () => { await browser.close(); served.close(); } };
}

/** Abre el juego y espera a que se vaya la pantalla de carga. */
export async function play(root, options) {
  const game = await open(root, options);
  await game.page.goto(game.url);
  await game.page.waitForFunction(() => window.__marks?.at(-1)?.[0].includes('FUERA'), null, { timeout: 120000 });
  game.gpu = await game.page.evaluate(() => { const g = __cta.renderer.getContext(); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); });
  return game;
}
