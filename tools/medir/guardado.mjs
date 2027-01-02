// Lo que cuesta guardar y continuar. Se juega con una cuenta de mentira que solo existe en el navegador, o con los emuladores.
// node guardado.mjs <compilado de pruebas> <dedicada|integrada> [--emuladores]
// El compilado sale de `build(ref, { trial: true })` en compilar.mjs: sin comprimir los nombres y con las cuentas de prueba.
import { open } from './navegador.mjs';
import { middle } from './pasadas.mjs';

const args = process.argv.slice(2);
const cloud = args.includes('--emuladores');
const [root, gpu = 'dedicada'] = args.filter((a) => !a.startsWith('--'));
const game = await open(root, { gpu, manual: true });
const { page } = game;
const url = `${game.url}?${cloud ? 'emuladores' : 'cuenta=medir'}`;
const enter = async (...ids) => {
  for (const id of ids) {
    await page.waitForSelector(`[data-enter="${id}"]`, { timeout: 40000 });
    if (id !== 'google') { await page.click(`[data-enter="${id}"]`); continue; }
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('[data-enter="google"]')]);
    await popup.waitForLoadState();
    await popup.click('#add-account-button');
    await popup.fill('#email-input', `medir-${Date.now()}@example.com`);
    await popup.fill('#display-name-input', 'Medir');
    await popup.click('#sign-in');
  }
  const clicked = await page.evaluate(() => performance.now());
  await page.waitForFunction(() => window.__cta && !document.querySelector('#loading:not(.gone)'), null, { timeout: 90000 });
  return page.evaluate((t) => performance.now() - t, clicked);
};
/** Lo que suman, por vez que se guarda, las funciones del guardado. */
const STEPS = ['keep', 'capture', 'sameGame', 'writeSave', 'put', 'offer', 'look', 'marks', 'sheet'];
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
const watch = async (name, during) => {
  await page.evaluate(() => {
    window.__writes = 0;
    if (!window.__spied) {
      window.__spied = true;
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (/^cta-partida-[^ ]*$/.test(k) && !/-(nube|sesion|anterior|rota)$/.test(k)) { window.__writes += 1; window.__size = v.length; } return set.call(this, k, v); };
    }
    Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 });
  });
  await cdp.send('Profiler.start');
  await during();
  const { profile } = await cdp.send('Profiler.stop');
  const r = await page.evaluate(() => { __r.on = false; return { dt: __r.dt, cpu: __r.cpu, writes: window.__writes, size: window.__size }; });
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map(profile.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
  const spent = {};
  profile.samples.forEach((id, i) => {
    const seen = new Set();
    for (let k = id; k !== undefined; k = parent.get(k)) { const f = nodes.get(k).callFrame.functionName; if (STEPS.includes(f)) seen.add(f); }
    if (seen.has('keep')) for (const f of seen) spent[f] = (spent[f] ?? 0) + profile.timeDeltas[i] / 1000;
  });
  const per = Object.entries(spent).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / Math.max(1, r.writes)).toFixed(2)}`).join(', ');
  console.log(`${name.padEnd(12)} guardados ${r.writes} (${r.size ?? 0} letras); ms por guardado: ${per || 'nada'}; fotogramas ${r.dt.length}, p95 ${middle(r.dt, 0.95).toFixed(1)}, peor ${Math.max(...r.dt).toFixed(1)}, procesador ${middle(r.cpu).toFixed(1)}, peor ${Math.max(...r.cpu).toFixed(1)}`);
};
const buy = (times, every) => async () => { for (let i = 0; i < times; i += 1) { await page.evaluate((n) => __cta.money(5000 + n * 7), i); await page.waitForTimeout(every); } };

await page.goto(url);
if (!cloud) await page.evaluate(() => localStorage.clear());
await page.reload();
console.log(`empezar: ${(await enter(...(cloud ? ['google', 'new'] : ['new']))).toFixed(0)} ms desde el clic`);
await page.waitForTimeout(15000);
await watch('quieto', () => page.waitForTimeout(16000));
await watch('comprando', buy(20, 400));
await watch('al irse', async () => { for (let i = 0; i < 10; i += 1) { await page.evaluate((n) => { __cta.money(9000 + n); window.dispatchEvent(new Event('pagehide')); }, i); await page.waitForTimeout(100); } });
await page.evaluate(() => { for (let i = 0; i < 40; i += 1) __cta.arm(['shotgun', 'smg', 'bat'][i % 3]); });
await watch('muy llena', buy(20, 400));
await page.evaluate(() => __cta.teleport(-600, 900));
await page.waitForTimeout(6000);
await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
await page.reload();
console.log(`continuar: ${(await enter('continue')).toFixed(0)} ms desde el clic, si se pulsa nada más salir`);
await page.reload();
await page.waitForSelector('[data-enter="continue"]');
await page.waitForTimeout(25000);
console.log(`continuar: ${(await enter('continue')).toFixed(0)} ms desde el clic, tras pensárselo 25 s`);
if (game.errors.length) console.log('errores:', [...new Set(game.errors)].slice(0, 5).join(' | '));
await game.close();
