// Hace la foto de la pantalla de carga con el juego de verdad. node tools/portada/foto.mjs [salida.webp] [ajustes en JavaScript]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { chromium } = createRequire(new URL('../medir/package.json', import.meta.url))('playwright-core');
const [, , out = `${root}public/portada.webp`, tweak = ''] = process.argv;
const PORT = 5199;
const server = spawn(process.execPath, [`${root}node_modules/vite/bin/vite.js`, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
try {
  await new Promise((ok, fail) => { server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) ok(); }); server.on('exit', () => fail(new Error('El servidor no ha arrancado'))); });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--force_high_performance_gpu', '--js-flags=--max-old-space-size=8192'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('ERROR', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
    await page.goto(`http://127.0.0.1:${PORT}/CTA-New-Origins-three.js/tools/portada/index.html`);
    await page.waitForFunction(() => document.title === 'Portada lista', null, { timeout: 600000, polling: 1000 });
    await page.waitForTimeout(3000);
    // Varias fotos de prueba en una sola carga: cada ajuste separado por `;;`.
    for (const [i, code] of tweak.split(';;').entries()) {
      const data = await page.evaluate(async (js) => {
        await new Function('p', `return (async () => { ${js} })()`)(window.portada);
        // La ciudad se sube a la gráfica por tandas.
        for (let n = 0; n < 60; n += 1) portada.shoot();
        const blob = await new Promise((done) => { portada.shoot().toBlob(done, 'image/webp', 0.82); });
        return new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result.split(',')[1]); r.readAsDataURL(blob); });
      }, code);
      const bytes = Buffer.from(data, 'base64');
      const file = i ? out.replace(/(\.\w+)$/, `-${i}$1`) : out;
      writeFileSync(file, bytes);
      console.log(`${file}: ${(bytes.length / 1024).toFixed(0)} KB`);
    }
  } finally { await browser.close(); }
} finally { server.kill(); }
