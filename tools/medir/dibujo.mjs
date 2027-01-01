// Procesador que cuesta dibujar la escena y mover el juego, alternando compilados: node dibujo.mjs <dedicada|integrada> <vueltas> <compilado> <compilado>…
// Un minuto por vuelta de dos compilados: mejor varias órdenes de una vuelta que una larga.
import { play } from './navegador.mjs';
import { middle, pin } from './pasadas.mjs';

const [gpu, rounds, ...roots] = process.argv.slice(2);
const SPOTS = [['plaza', 566, -529, 'third'], ['canovas', 20, 20, 'third'], ['plaza-iso', 566, -529, 'iso']];
const kept = new Map();
for (let i = 0; i < Number(rounds); i += 1) {
  for (const root of i % 2 ? [...roots].reverse() : roots) {
    const game = await play(root, { gpu });
    const { page } = game;
    await pin(page);
    await page.waitForTimeout(3500);
    await page.evaluate(() => {
      const t = window.__d = { on: false, draw: [], game: [] };
      const f = __cta.finish, real = f.render;
      f.render = function (...a) { const s = performance.now(); real.apply(this, a); if (t.on) t.draw.push(performance.now() - s); };
    });
    for (const [name, x, z, view] of SPOTS) {
      await page.evaluate(([a, b, v]) => { __cta.sky('clear'); __cta.setHour(12); __cta.view(v); __cta.teleport(a, b); }, [x, z, view]);
      await page.waitForTimeout(3500);
      const got = await page.evaluate(async () => {
        Object.assign(__d, { on: true, draw: [] }); Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 });
        await new Promise((ok) => setTimeout(ok, 2500));
        __d.on = __r.on = false;
        return { draw: __d.draw, cpu: __r.cpu, calls: __cta.renderer.info.render.calls };
      });
      const key = `${name.padEnd(10)} ${root.split(/[\\/]/).at(-1)}`;
      if (!kept.has(key)) kept.set(key, []);
      kept.get(key).push(`${middle(got.draw).toFixed(2)} / ${middle(got.cpu).toFixed(1)} (${got.calls})`);
    }
    if (game.errors.length) console.log(root, game.errors.slice(0, 2));
    await game.close();
  }
}
console.log('dibujar / todo, ms de mediana (llamadas)');
for (const [key, list] of [...kept].sort()) console.log(`${key}: ${list.join('  ')}`);
