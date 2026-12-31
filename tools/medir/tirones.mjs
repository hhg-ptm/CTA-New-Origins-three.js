// ¿Baja la resolución por culpa de la carga o de los viajes en un equipo que va bien?
// node tirones.mjs <compilado> <integrada|dedicada> [--meter] [--nitidez no] [--json f]
// Viajes, cámaras y coche nada más cargar. Con --meter, los fotogramas de la carga y de cada viaje duran 45 ms a propósito, con el procesador libre.
import { readFileSync, writeFileSync } from 'node:fs';
import { aqui, open } from './navegador.mjs';

const option = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const [, , root, gpu = 'dedicada'] = process.argv;
const forced = process.argv.includes('--meter');
const { ruta } = JSON.parse(readFileSync(aqui('sitios.json'), 'utf8'));
const game = await open(root, { gpu });
const { page } = game;
await page.addInitScript(([forced, sharp]) => {
  localStorage.setItem('cta-nitidez', sharp);
  window.__steps = []; window.__drag = forced; window.__dragged = 0;
  const raf = window.requestAnimationFrame;
  let last = 0;
  window.requestAnimationFrame = (f) => raf(function late(t) {
    if (window.__drag && document.querySelector('#loading')?.classList.contains('gone') && performance.now() - last < 45) return void raf(late);
    if (window.__drag) window.__dragged += 1;
    last = performance.now();
    f(t);
  });
  const spy = () => { const f = window.__cta?.finish; if (!f) return void setTimeout(spy, 5); const was = f.resize; __steps.push([performance.now(), f.scale]); f.resize = function (s) { __steps.push([performance.now(), s]); return was.call(this, s); }; };
  spy();
}, [forced, option('--nitidez') === 'no' ? '0' : '1']);
await page.goto(game.url);
await page.waitForFunction(() => window.__marks?.at(-1)?.[0].includes('FUERA'), null, { timeout: 120000 });
const loaded = await page.evaluate(() => { __r.on = true; return performance.now(); });
const drag = (on) => page.evaluate((v) => { window.__drag = v; }, on && forced);
// Tres segundos de tirones mientras se compila lo que falta.
await page.waitForTimeout(3000);
await drag(false);
for (const [x, z] of [[566, -529], [-600, 900], [20, 20]]) {
  await drag(true);
  await page.evaluate(([a, b]) => __cta.travel(a, b), [x, z]);
  await page.waitForTimeout(200);
  await page.waitForFunction(() => !__cta.travelling(), null, { timeout: 60000 });
  await drag(false);
  for (const view of ['third', 'iso']) { await page.evaluate((v) => __cta.view(v), view); await page.waitForTimeout(2500); }
}
const heading = Math.atan2(ruta[1][0] - ruta[0][0], ruta[1][1] - ruta[0][1]);
await page.evaluate(([x, z]) => __cta.travel(x, z), [-100, 161]);
await page.waitForTimeout(200);
await page.waitForFunction(() => !__cta.travelling(), null, { timeout: 60000 });
await page.evaluate(([p, h]) => { __cta.park(p[0], p[1], h * 180 / Math.PI); __cta.teleport(p[0] + 1.6 * Math.cos(h), p[1] - 1.6 * Math.sin(h)); }, [ruta[0], heading]);
await page.waitForTimeout(800);
for (const type of ['keydown', 'keyup']) await page.evaluate((k) => window.dispatchEvent(new KeyboardEvent(k, { code: 'KeyF', bubbles: true })), type);
await page.waitForFunction(() => __cta.state().vehicle.occupied && !__cta.state().ride, null, { timeout: 9000 });
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })));
await page.waitForTimeout(12000);
const { steps, dt, dragged, scale } = await page.evaluate(() => ({ steps: __steps, dt: __r.dt, dragged: __dragged, scale: __cta.finish.scale }));
await game.close();
const changes = steps.filter(([t], i) => i && t > loaded && steps[i][1] !== steps[i - 1][1]).map(([t, s]) => [+((t - loaded) / 1000).toFixed(1), +s.toFixed(3)]);
const first = steps.filter(([t]) => t <= loaded).at(-1)[1];
const last = dt.slice(-300);
const result = { gpu, forced, first, final: steps.at(-1)[1], scale, changes, dragged, over34: dt.filter((d) => d > 34).length, fps: +(1000 * last.length / last.reduce((a, b) => a + b, 0)).toFixed(1) };
console.log(`${root.split(/[\\/]/).at(-1)} ${gpu}${forced ? ` con ${dragged} fotogramas de 45 ms` : ''}: empieza ×${first.toFixed(2)}, acaba ×${result.final.toFixed(2)}, ${result.fps} FPS al final, ${result.over34} de más de 34 ms${changes.length ? '; cambios ' + changes.map((c) => c.join(' s → ×')).join(', ') : ''}`);
if (option('--json')) writeFileSync(option('--json'), JSON.stringify(result, null, 1));
