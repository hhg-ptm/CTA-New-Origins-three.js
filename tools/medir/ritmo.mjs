// Qué hace el ajuste automático de resolución (Pace) con la pantalla mandando y sin fijar nada.
// node ritmo.mjs <compilado> <integrada|dedicada> <canovas-3p|plaza-3p> <si|no: máxima nitidez> [segundos] [--json f]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { open } from './navegador.mjs';
import { SCENES, middle } from './pasadas.mjs';

/** Con batería el equipo va a otra velocidad: queda apuntado en cada medida. */
const power = () => execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; [string][System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus'], { encoding: 'utf8' }).trim() === 'Online' ? 'enchufado' : 'batería';
const option = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const [, , root, gpu, scene, sharp, secs = '25'] = process.argv;
const plugged = [power()];
const game = await open(root, { gpu });
const { page } = game;
await page.addInitScript((v) => { localStorage.setItem('cta-nitidez', v); }, sharp === 'si' ? '1' : '0');
// Solo se apunta: cada fotograma y cada vez que cambia la resolución.
await page.addInitScript(() => {
  window.__ticks = []; window.__steps = [];
  const spy = () => { const f = window.__cta?.finish; if (!f) return void setTimeout(spy, 5); const was = f.resize; __steps.push([performance.now(), f.scale]); f.resize = function (s) { __steps.push([performance.now(), s]); return was.call(this, s); }; };
  spy();
  // Lo mismo que mira Pace: ventanas de 90 fotogramas con lo que dura y lo que trabaja el procesador.
  setTimeout(function on() { if (window.__r) __r.on = true; else setTimeout(on, 5); });
  let last = 0; const tick = (t) => { __ticks.push([t, t - last]); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
});
await page.goto(game.url);
await page.waitForFunction(() => window.__marks?.at(-1)?.[0].includes('FUERA'), null, { timeout: 120000 });
// Lo que tarda en compilar lo que falta, con el jugador quieto en la calle.
await page.waitForTimeout(20000);
const start = await page.evaluate(([x, z, hour, view]) => { __cta.sky('clear'); __cta.setHour(hour); __cta.view(view); __cta.travel(x, z); return performance.now(); }, SCENES[scene]);
await page.waitForFunction(() => !__cta.travelling(), null, { timeout: 60000 });
const there = await page.evaluate(() => performance.now());
await page.waitForTimeout(+secs * 1000);
const { ticks, r, steps, end, size, screen } = await page.evaluate(() => ({ ticks: __ticks, r: { at: __r.at, cpu: __r.cpu }, steps: __steps, end: performance.now(), size: [__cta.finish.frame.width, __cta.finish.frame.height], screen: devicePixelRatio }));
await game.close();
plugged.push(power());
const spans = [[start - 20000, start], [there, end]].map(([from, to]) => {
  const cuts = [from, ...steps.map(([t]) => t).filter((t) => t > from && t < to), to];
  return cuts.slice(0, -1).map((a, i) => {
    const b = cuts[i + 1]; const cpu = r.cpu.filter((_, k) => r.at[k] > a && r.at[k] <= b); const dt = ticks.filter(([t]) => t > a && t <= b).map(([, d]) => d);
    return { from: +((a - from) / 1000).toFixed(1), secs: +((b - a) / 1000).toFixed(1), scale: +(steps.filter(([t]) => t <= a + 1).at(-1)?.[1] ?? 0).toFixed(3), fps: +(dt.length / ((b - a) / 1000)).toFixed(1), median: +middle(dt).toFixed(1), busy: +middle(cpu).toFixed(1), p95: +middle(dt, 0.95).toFixed(1), smooth: +(100 * dt.filter((d) => d < 20.5).length / Math.max(1, dt.length)).toFixed(0) };
  });
});
/** Los diez segundos finales de cada sitio, ya con la escala asentada. `load`: qué parte del tiempo trabaja el procesador. */
const close = (to) => { const dt = ticks.filter(([t]) => t > to - 10000 && t <= to).map(([, d]) => d); const cpu = r.cpu.filter((_, k) => r.at[k] > to - 10000 && r.at[k] <= to); return { scale: +(steps.filter(([t]) => t <= to).at(-1)?.[1] ?? 0).toFixed(3), fps: +(dt.length / 10).toFixed(1), median: +middle(dt).toFixed(1), p95: +middle(dt, 0.95).toFixed(1), busy: +middle(cpu).toFixed(1), load: Math.round(cpu.reduce((a, c) => a + c, 0) / 100) }; };
const result = { scene, sharp, plugged, screen, size, before: spans[0], there: spans[1], street: close(start), last: close(end), all: steps.map(([t, s]) => [+((t - there) / 1000).toFixed(1), +s.toFixed(3)]) };
console.log(`${scene} nitidez ${sharp} (${plugged.join(' → ')})`);
for (const [name, s] of [['calle', result.street], ['allí', result.last]]) console.log(`  ${name}, final: ×${s.scale} ${s.fps} FPS (mediana ${s.median}, p95 ${s.p95}), procesador ${s.busy} ms, ${s.load} % del tiempo`);
for (const [name, list] of [['calle', spans[0]], ['allí', spans[1]]]) console.log('  ' + name + ': ' + list.map((s) => `${s.secs} s a ×${s.scale} ${s.fps} FPS med ${s.median} p95 ${s.p95} proc ${s.busy} (${Math.round(100 * s.busy / s.median)} %)`).join(' → '));
if (option('--json')) writeFileSync(option('--json'), JSON.stringify(result, null, 1));
