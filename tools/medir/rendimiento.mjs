// Fotogramas en un recorrido con el reloj de verdad. node rendimiento.mjs <compilado> <dedicada|integrada> [escenas] [--perfil] [--ya] [--json salida]
import { readFileSync, writeFileSync } from 'node:fs';
import { aqui, play } from './navegador.mjs';
import { news } from './novedades.mjs';
import { middle, pin } from './pasadas.mjs';
import { profile } from './perfil.mjs';

const args = process.argv.slice(2);
const json = args.includes('--json') ? args.splice(args.indexOf('--json'), 2)[1] : null;
const profiled = args.includes('--perfil');
const [root, gpu = 'dedicada', only = ''] = args.filter((a) => !a.startsWith('--'));
const { ruta, discoteca } = JSON.parse(readFileSync(aqui('sitios.json'), 'utf8'));

const game = await play(root, { gpu });
const { page } = game;
const start = await page.evaluate(() => __marks.at(-1)[1]);
console.log(`${game.gpu}\narranque ${start} ms`);
await pin(page);
// Tras la carga aún se compilan materiales en segundo plano. Se deja acabar, tarde lo que tarde; con --ya, se juega a medias.
if (args.includes('--ya')) await page.waitForTimeout(1000);
else for (let [seen, calm, waited] = [0, 0, 0]; (calm < 6 || waited < 8) && waited < 120; waited += 1) {
  await page.waitForTimeout(1000);
  const now = await page.evaluate(() => __cta.renderer.info.programs.length);
  calm = now === seen ? calm + 1 : 0;
  seen = now;
}
const cpu = profiled ? await profile(page) : null;
const run = (fn, arg) => page.evaluate(fn, arg);
const key = (code, down) => run(([c, d]) => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true, cancelable: true })), [code, down]);
const tap = async (code) => { await key(code, true); await key(code, false); };
const spot = (x, z, hour, view = 'iso', sky = 'clear') => () => run(([a, b, h, v, w]) => { __cta.sky(w); __cta.setHour(h); __cta.view(v); __cta.teleport(a, b); }, [x, z, hour, view, sky]);
const wait = (ms) => page.waitForTimeout(ms);

/** Sigue las calles de la ruta con el teclado, como un jugador; si se atasca, se le devuelve a la calzada. */
const drive = (secs) => () => run(async ([way, time]) => {
  const press = (c, d) => window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true }));
  const held = {};
  const set = (c, d) => { if (!!held[c] !== d) { held[c] = d; press(c, d); } };
  let [leg, stuck] = [1, 0];
  for (const t = performance.now(); performance.now() - t < time * 1000;) {
    const v = __cta.state().vehicle;
    while (leg < way.length - 1 && Math.hypot(way[leg][0] - v.x, way[leg][1] - v.z) < 14) leg += 1;
    const turn = Math.atan2(way[leg][0] - v.x, way[leg][1] - v.z) - v.heading;
    const e = Math.atan2(Math.sin(turn), Math.cos(turn));
    set('KeyW', !(Math.abs(e) > 0.5 && v.speed > 9)); set('KeyS', Math.abs(e) > 0.5 && v.speed > 12); set('KeyA', e > 0.05); set('KeyD', e < -0.05);
    stuck = Math.abs(v.speed) < 1.5 ? stuck + 1 : 0;
    if (stuck > 90) { stuck = 0; const [a, b] = [way[leg], way[Math.min(way.length - 1, leg + 1)]]; __cta.ferry(a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI); }
    await new Promise(requestAnimationFrame);
  }
  for (const c in held) set(c, false);
}, [ruta, secs]);
const seat = (view) => async () => {
  await spot(-100, 161, 12, view)();
  const heading = Math.atan2(ruta[1][0] - ruta[0][0], ruta[1][1] - ruta[0][1]);
  await run(([p, h]) => { __cta.park(p[0], p[1], h * 180 / Math.PI); __cta.teleport(p[0] + 1.6 * Math.cos(h), p[1] - 1.6 * Math.sin(h)); }, [ruta[0], heading]);
  await wait(800); await tap('KeyF');
  await page.waitForFunction(() => __cta.state().vehicle.occupied && !__cta.state().ride, null, { timeout: 9000 });
  await wait(500);
};
const leave = async () => { await tap('KeyF'); await wait(2500); };
const teleports = async () => { for (const [x, z] of [[-600, 900], [900, -800], [1500, 1000]]) { await run(([a, b]) => __cta.teleport(a, b), [x, z]); await wait(3000); } };
/** Lo que hace un jugador desde el mapa: con fundido, y hasta que la pantalla se aclara. */
const trips = async () => {
  for (const [x, z] of [[-600, 900], [900, -800], [1500, 1000]]) {
    await run(([a, b]) => __cta.travel(a, b), [x, z]);
    await wait(300);
    await page.waitForFunction(() => !__cta.travelling(), null, { timeout: 12000 });
    await wait(1500);
  }
};

/** nombre: [segundos, preparar, durante, recoger] */
const SCENES = {
  'plaza-dia': [5, spot(566, -529, 12)],
  'plaza-noche': [5, spot(566, -529, 23.6)],
  'plaza-3p': [5, spot(566, -529, 12, 'third')],
  'canovas-3p': [5, spot(20, 20, 18, 'third')],
  'lluvia-3p': [5, spot(20, 20, 22, 'third', 'rain')],
  // De arriba a tercera persona, ida y vuelta, con la calle ya montada.
  'camara': [0, spot(566, -529, 12), async () => { for (let i = 0; i < 4; i += 1) { await wait(700); await run((v) => __cta.view(v), i % 2 ? 'iso' : 'third'); } await wait(900); }],
  'andando': [0, spot(20, 20, 12), async () => { await key('KeyW', true); await key('ShiftLeft', true); await wait(12000); await key('KeyW', false); await key('ShiftLeft', false); }],
  'isletas': [0, spot(-60, -160, 12), () => run(async () => { const t = performance.now(); for (let k; (k = (performance.now() - t) / 6000) < 1;) { __cta.teleport(-60 + 170 * k, -160 + 20 * k); await new Promise(requestAnimationFrame); } })],
  // En frío: se llega de lejos, así que nada de lo que se cruza está montado.
  'isletas-frio': [0, async () => { await spot(-600, 300, 12)(); await wait(18000); await spot(-60, -160, 12)(); await wait(1500); }, () => SCENES.isletas[2]()],
  'coche': [0, seat('iso'), drive(25), leave],
  'coche-3p': [0, seat('third'), drive(25), leave],
  'teletransportes': [0, spot(-650, 200, 12), teleports],
  'teletransportes-3p': [0, spot(-650, 200, 12, 'third'), teleports],
  'viajes': [0, spot(-650, 200, 12), trips],
  'viajes-3p': [0, spot(-650, 200, 12, 'third'), trips],
  'discoteca': [5, spot(discoteca.x, discoteca.z, 1)],
  'tiros': [0, async () => { await spot(566, -529, 12)(); await run(() => __cta.arm('smg')); }, async () => { await run(() => { __cta.hold('right', true); __cta.hold('left', true); }); await wait(7000); await run(() => { __cta.hold('left', false); __cta.hold('right', false); }); }],
};
Object.assign(SCENES, news({ page, run, key, tap, spot, wait, seat, ruta }));

const results = {};
const round = (v) => Math.round(v * 10) / 10;
for (const name of only ? only.split(',') : Object.keys(SCENES)) {
  const [secs, before, during, after] = SCENES[name];
  await before();
  if (!/coche|tele|viajes|isletas/.test(name)) await wait(3000);
  else if (/tele|viajes|isletas/.test(name)) await wait(1500);
  await cpu?.start();
  await run(() => { Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 }); });
  if (during) await during();
  await wait(during ? 300 : secs * 1000);
  const r = await run(() => { __r.on = false; const i = __cta.renderer.info; return { dt: __r.dt, cpu: __r.cpu, at: __r.at, calls: i.render.calls, triangles: i.render.triangles, programs: i.programs.length, fresh: __r.prog.at(-1) - __r.prog[0], memory: Math.round(performance.memory.usedJSHeapSize / 1e6) }; });
  const over = (ms) => r.dt.filter((v) => v > ms).length;
  results[name] = { frames: r.dt.length, p50: round(middle(r.dt)), p95: round(middle(r.dt, 0.95)), p99: round(middle(r.dt, 0.99)), worst: round(Math.max(...r.dt)), over17: over(17.5), over34: over(34), over51: over(51), cpu: round(middle(r.cpu)), cpu95: round(middle(r.cpu, 0.95)), cpuWorst: round(Math.max(...r.cpu)), calls: r.calls, triangles: r.triangles, programs: r.programs, freshPrograms: r.fresh, memory: r.memory, long: r.dt.map((v, i) => [v, r.cpu[i], i]).filter(([v]) => v > 34).map(([v, c, i]) => `#${i} ${round(v)} (procesador ${round(c)})`) };
  const { long, ...line } = results[name];
  console.log(`${name.padEnd(18)} ${Object.entries(line).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (long.length) console.log(`    largos: ${long.slice(0, 12).join('; ')}`);
  await cpu?.stop(r);
  if (after) await after();
}
if (json) writeFileSync(json, JSON.stringify({ gpu: game.gpu, start, scenes: results }, null, 1));
if (game.errors.length) console.log('errores:', [...new Set(game.errors)].slice(0, 5).join(' | '));
await game.close();
