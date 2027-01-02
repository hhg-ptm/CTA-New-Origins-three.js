// Un tiroteo de verdad con la policía, a máxima alerta. node tiroteo.mjs <compilado> [dedicada|integrada] [iso|third|first] [--perfil] [--noche] [--foto salida.png]
import { open } from './navegador.mjs';
import { middle, pin } from './pasadas.mjs';
import { profile } from './perfil.mjs';

const args = process.argv.slice(2);
const photo = args.includes('--foto') ? args.splice(args.indexOf('--foto'), 2)[1] : null;
const [root, gpu = 'dedicada', view = 'third'] = args.filter((a) => !a.startsWith('--'));
const SECS = 24;
/** La misma vuelta sin policía ni disparos, para saber qué pone el tiroteo. */
const calm = args.includes('--calma');

const game = await open(root, { gpu });
const { page } = game;
await page.goto(game.url);
await page.waitForFunction(() => window.__marks?.at(-1)?.[0].includes('FUERA'), null, { timeout: 120000 });
await pin(page);
// Invencible: si no, a los pocos segundos ya no hay tiroteo que medir.
await page.keyboard.press('Escape');
await page.getByRole('button', { name: /creativo/i }).first().click();
await page.keyboard.type('NANDO');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
for (let i = 0; i < 3 && await page.locator('.menu-word, .menu').first().isVisible().catch(() => false); i += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
const run = (fn, arg) => page.evaluate(fn, arg);
await run(([v, h]) => { __cta.sky('clear'); __cta.setHour(h); __cta.view(v); __cta.teleport(-100, 161); for (const w of ['shotgun', 'smg']) __cta.arm(w); }, [view, args.includes('--noche') ? 23.5 : 12]);
for (let [seen, still, waited] = [0, 0, 0]; (still < 5 || waited < 8) && waited < 60; waited += 1) {
  await page.waitForTimeout(1000);
  const now = await run(() => __cta.renderer.info.programs.length);
  still = now === seen ? still + 1 : 0;
  seen = now;
}
// La policía ya está encima cuando se empieza a contar.
if (!calm) await run(() => { __cta.squad(-96, 170, 6, true); __cta.heat(100); });
await page.keyboard.press('KeyU');
await page.waitForTimeout(3000);
const cpu = args.includes('--perfil') ? await profile(page) : null;
await cpu?.start();
await run(() => { Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 }); });
if (!calm) await run(() => __cta.hold('right', true));
if (photo) setTimeout(() => void page.screenshot({ path: photo }), SECS * 300);
const fired = await run(async ([secs, v, calm]) => {
  const t0 = performance.now(), before = { ...__cta.sound().played };
  let [beat, n] = [0, 0];
  for (let t; (t = (performance.now() - t0) / 1000) < secs;) {
    // Barre la calle de lado a lado: paredes, coches y gente.
    if (v === 'iso') window.dispatchEvent(new PointerEvent('pointermove', { clientX: 960 + Math.cos(t * 0.8) * 420, clientY: 540 + Math.sin(t * 0.8) * 300, bubbles: true }));
    else __cta.gaze(t * 40, 2);
    if (!calm && t > beat) {
      beat += 0.5;
      if (n % 8 === 0) { __cta.arm(n % 16 ? 'shotgun' : 'smg'); __cta.heat(100); }
      n += 1;
      __cta.hold('left', false); __cta.hold('left', true);
    }
    await new Promise(requestAnimationFrame);
  }
  const now = __cta.sound().played;
  return Object.fromEntries(Object.entries(now).map(([k, c]) => [k, c - (before[k] ?? 0)]).filter(([, c]) => c > 0));
}, [SECS, view, calm]);
const r = await run(() => { __r.on = false; __cta.hold('left', false); __cta.hold('right', false); const i = __cta.renderer.info; return { dt: __r.dt, cpu: __r.cpu, at: __r.at, calls: i.render.calls, triangles: i.render.triangles, fresh: __r.prog.at(-1) - __r.prog[0] }; });
const f = (v) => Math.round(v * 10) / 10;
const over = (list, ms) => list.filter((v) => v > ms).length;
console.log(`${view} · fotograma: mediana ${f(middle(r.dt))}, p95 ${f(middle(r.dt, 0.95))}, p99 ${f(middle(r.dt, 0.99))}, peor ${f(Math.max(...r.dt))}; de ${r.dt.length}, más de 17,5: ${over(r.dt, 17.5)}, de 34: ${over(r.dt, 34)}, de 51: ${over(r.dt, 51)}`);
console.log(`  procesador: mediana ${f(middle(r.cpu))}, p95 ${f(middle(r.cpu, 0.95))}, p99 ${f(middle(r.cpu, 0.99))}, peor ${f(Math.max(...r.cpu))}; llamadas ${r.calls}, triángulos ${r.triangles}, materiales estrenados ${r.fresh}`);
const long = r.dt.map((v, i) => [v, r.cpu[i], i]).filter(([v]) => v > 34);
if (long.length) console.log(`  largos: ${long.slice(0, 30).map(([v, c, i]) => `#${i} ${f(v)}/${f(c)}`).join(' ')}`);
console.log(`  sonidos: ${Object.entries(fired).map(([k, c]) => `${k} ${c}`).join(', ')}`);
await cpu?.stop(r, Number(process.env.FILAS ?? 70), 9);
if (game.errors.length) console.log('errores:', [...new Set(game.errors)].slice(0, 5).join(' | '));
await game.close();
