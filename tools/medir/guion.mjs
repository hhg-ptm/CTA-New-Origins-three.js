// La partida guionizada. node guion.mjs <compilado> <carpeta de salida> <a|b|c|d>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { aqui, open } from './navegador.mjs';

const [, , root, out, part] = process.argv;
const PLACES = JSON.parse(readFileSync(aqui('sitios.json'), 'utf8'));
mkdirSync(out, { recursive: true });
const since = Date.now();
const game = await open(root, { fixed: true });
const { page } = game;
await page.goto(game.url);
await page.waitForFunction(() => window.__h);
await page.evaluate(() => __h.boot());
// Lo que se prepara en ratos libres acaba siempre antes de empezar, dure lo que dure.
await page.evaluate(async () => { const spent = await __h.quiet(); await __h.frames(Math.max(0, 900 - spent)); await __h.align(60000); __h.seed(777); });

let stops = 0;
const run = (fn, arg) => page.evaluate(fn, arg);
const frames = (n) => run((k) => __h.frames(k), n);
/** Una parada: estado de la partida e imagen del juego. */
const stop = async (name) => {
  await run(() => __h.settle(60));
  const png = await run(() => __h.frameShot());
  writeFileSync(`${out}/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
  writeFileSync(`${out}/${name}.json`, await run(() => __h.state()));
  stops += 1;
};
/** Lo que hay encima del juego: menús, tienda, móvil. Lo que parpadea por su cuenta se deja quieto. */
const screen = async (name) => writeFileSync(`${out}/${name}-ui.png`, await page.screenshot({ style: '* { animation: none !important; transition: none !important; }' }));
const go = (x, z, floor) => run(([a, b, c]) => __cta.teleport(a, b, c), [x, z, floor]);
const hour = (v) => run((h) => __cta.setHour(h), v);
const sky = (kind) => run((k) => __cta.sky(k), kind);
const view = (mode) => run((m) => __cta.view(m), mode);
const tap = (code) => run((k) => __h.tap(k), code);
const key = (code, down) => run(([k, d]) => __h.key(k, d), [code, down]);
const hold = (button, down) => run(([b, d]) => __cta.hold(b, d), [button, down]);

const PARTS = {
  /** Plaza Mayor a varias horas, lluvia, a pie, mapa y pausa. */
  async a() {
    await sky('clear');
    for (const [name, at] of [['dia', 12], ['tarde', 20.3], ['noche', 23.6]]) { await hour(at); await frames(120); await stop(`plaza-${name}`); }
    await view('third'); await frames(40); await stop('plaza-noche-3p');
    await hour(12); await sky('rain'); await frames(120); await stop('lluvia-3p');
    await view('iso'); await frames(20); await stop('lluvia');
    await sky('clear'); await frames(10); await go(20, 20); await frames(60);
    await key('KeyW', true); await key('ShiftLeft', true);
    for (let i = 0; i < 3; i += 1) { await frames(150); await stop(`apie-${i}`); }
    await key('KeyW', false); await key('ShiftLeft', false);
    await tap('KeyM'); await frames(60); await run(() => __h.settle(800)); await frames(5); await stop('mapa'); await screen('mapa'); await tap('KeyM'); await frames(5);
    await tap('Escape'); await frames(30); await stop('pausa'); await screen('pausa'); await tap('Escape'); await frames(30); await stop('tras-pausa');
  },
  /** En coche, teletransportes e isletas, con las tres cámaras. */
  async b() {
    await sky('clear'); await hour(17); await go(-100, 161); await run(() => __cta.park(-100.6, 161.4, 0)); await frames(60); await stop('junto-coche');
    await tap('KeyF'); await frames(200); await stop('en-coche');
    for (const [i, spot] of [[-100.6, 161.42, 0], [-400, 300, 90], [600, 900, 180]].entries()) {
      await run(([x, z, g]) => __cta.ferry(x, z, g), spot);
      await key('KeyW', true);
      for (let k = 0; k < 3; k += 1) { await frames(120); await stop(`coche-${i}-${k}`); }
      await key('KeyW', false); await frames(10);
    }
    await view('third'); await frames(60); await stop('coche-3p'); await view('iso');
    await key('Space', true); await frames(100); await key('Space', false); await tap('KeyF'); await frames(150); await stop('sale');
    await go(566, -529); await frames(5); await stop('tele-1'); await frames(60);
    await go(-650, 200); await frames(1); await stop('tele-2'); await frames(60); await stop('tele-3');
    await go(50, -162); await frames(60); await stop('isleta'); await go(40, -147); await frames(60); await stop('isleta-2');
    await view('third'); await frames(30); await stop('isleta-3p'); await view('first'); await frames(30); await stop('isleta-1p');
  },
  /** Interiores, discoteca, tiroteo, rueda de armas y móvil. */
  async c() {
    const { casa, tienda, nave, discoteca } = PLACES;
    await sky('clear'); await hour(12);
    await go(casa.x, casa.z); await frames(60); await stop('casa-0'); await go(casa.x, casa.z, 1); await frames(60); await stop('casa-1'); await go(casa.x, casa.z, 0); await frames(40); await stop('casa-0b');
    await go(tienda.x, tienda.z); await frames(60); await stop('tienda'); await tap('KeyF'); await frames(40); await stop('tienda-ui'); await screen('tienda-ui'); await tap('Escape'); await frames(10);
    await go(nave.x, nave.z); await frames(90); await stop('nave');
    await hour(1); await go(discoteca.x, discoteca.z); await frames(150); await stop('disco'); await view('third'); await frames(40); await stop('disco-3p'); await view('iso');
    await hour(12); await go(566, -529); await frames(60); await run(() => __cta.arm('smg')); await frames(40); await hold('right', true); await frames(20);
    for (let i = 0; i < 4; i += 1) { await hold('left', true); await frames(25); await hold('left', false); await frames(15); await stop(`tiros-${i}`); }
    await frames(300); await stop('tiros-fin'); await hold('right', false);
    await key('Tab', true); await frames(20); await stop('rueda'); await screen('rueda'); await key('Tab', false); await frames(20); await stop('rueda-fin');
    await tap('KeyQ'); await frames(60); await stop('movil'); await screen('movil'); await tap('KeyQ'); await frames(200); await stop('final');
  },
  /** Armas en el suelo, cambios de ropa y choques. */
  async d() {
    await sky('clear'); await hour(12); await go(566, -529); await frames(60);
    for (const id of ['shotgun', 'smg', 'bat', 'pistol', 'knife', 'shotgun', 'smg', 'bat']) { await run((k) => __cta.arm(k), id); await frames(20); }
    await run(() => __cta.look(45, 50, 7)); await frames(60); await stop('suelo'); await run(() => __cta.look(200, 30, 5)); await frames(40); await stop('suelo-cerca');
    const own = await run(() => JSON.stringify(__cta.player.outfit));
    const looks = [{ pattern: { kind: 'stripes', color: 0xf2efe6 }, jacket: undefined }, { jacket: 0x2f4a37, hood: true, beanie: 0x8a2f26 }, { jacket: undefined, shortSleeves: true, shorts: true, cap: 0x2c6e9c, glasses: 'sun' }, {}];
    for (const [i, look] of looks.entries()) {
      // La misma prenda dos veces: la segunda ya no estrena nada.
      for (let twice = 0; twice < 2; twice += 1) await run(([a, b]) => __cta.player.dress({ ...JSON.parse(a), ...b }), [own, look]);
      await frames(20); await stop(`ropa-${i}`);
    }
    await run(() => __cta.look(45, 42, 20));
    const [[ax, az], [bx, bz]] = PLACES.ruta.slice(1).map((to, i) => [PLACES.ruta[i], to]).reduce((a, b) => (Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) > Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) ? b : a));
    const way = (Math.atan2(bx - ax, bz - az) * 180) / Math.PI;
    await go(-100, 161); await run(() => __cta.park(-100.6, 161.4, 0)); await frames(60); await tap('KeyF'); await frames(200);
    for (const [i, turn] of [90, 0, 200].entries()) {
      await run(([x, z, g]) => __cta.ferry(x, z, g), [ax, az, way]); await frames(20);
      await key('KeyW', true); await frames(130);
      // Delante de él, ya lanzado.
      await run(([g, unit]) => { const { x, z, heading, speed } = __cta.state().vehicle; const far = 7 + speed * 0.4; __cta.unit(unit, x + Math.sin(heading) * far, z + Math.cos(heading) * far, g, false); }, [way + turn, i]);
      for (let k = 0; k < 3; k += 1) { await frames(50); await stop(`choque-${i}-${k}`); }
      await key('KeyW', false); await frames(30);
    }
  },
};
await PARTS[part]();
const broken = [...game.errors, ...await run(() => [...__h.errors, ...__h.unlinked()])];
console.log(`  parte ${part}: ${stops} paradas, ${Math.round((Date.now() - since) / 1000)} s${broken.length ? `, errores: ${broken.slice(0, 3).join(' | ')}` : ''}`);
await game.close();
if (broken.length) process.exitCode = 1;
