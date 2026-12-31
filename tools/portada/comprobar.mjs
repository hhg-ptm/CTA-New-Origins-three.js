// Captura la pantalla de carga en cuatro tamaños, sin que llegue a arrancar el juego. node tools/portada/comprobar.mjs <carpeta de salida>
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { chromium } = createRequire(new URL('../medir/package.json', import.meta.url))('playwright-core');
const out = process.argv[2];
if (!out) throw new Error('Falta la carpeta de salida');
mkdirSync(out, { recursive: true });
const PORT = 5198;
const SIZES = { ordenador: [1920, 1080], ancha: [2560, 1080], movil: [390, 844], tumbado: [844, 390] };
const server = spawn(process.execPath, [`${root}node_modules/vite/bin/vite.js`, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
try {
  await new Promise((ok, fail) => { server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) ok(); }); server.on('exit', () => fail(new Error('El servidor no ha arrancado'))); });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.route('**/src/boot.ts*', (route) => route.abort());
      await page.goto(`http://127.0.0.1:${PORT}/CTA-New-Origins-three.js/`);
      const loaded = await page.evaluate(async () => {
        document.querySelector('#loading .bar b').style.transform = 'scaleX(0.6)';
        const img = document.querySelector('#loading img');
        await img.decode().catch(() => {});
        return img.naturalWidth;
      });
      if (!loaded) { process.exitCode = 1; console.log(`${name}: la foto no carga`); }
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 });
      console.log(`${out}/${name}.jpg`);
      await page.close();
    }
  } finally { await browser.close(); }
} finally { server.kill(); }
