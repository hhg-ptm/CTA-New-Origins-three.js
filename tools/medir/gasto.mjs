// En qué función se va el procesador, de media por fotograma. node gasto.mjs <compilado> <dedicada|integrada> [plaza-3p,canovas-3p…] [segundos] [segundos de asentar]
// Con nombres legibles si se compila con `CLARO=1` (ver LEEME.md).
import { play } from './navegador.mjs';
import { middle, pin } from './pasadas.mjs';

const [root, gpu = 'dedicada', only = 'plaza-3p,canovas-3p', secs = '6', settle = '6'] = process.argv.slice(2);
const SPOTS = {
  'plaza-dia': [566, -529, 12, 'iso'],
  'plaza-3p': [566, -529, 12, 'third'],
  'canovas-dia': [20, 20, 12, 'iso'],
  'canovas-3p': [20, 20, 12, 'third'],
  'canovas-noche-3p': [20, 20, 22, 'third'],
};

const game = await play(root, { gpu });
const { page } = game;
await pin(page);
await page.waitForTimeout(6000);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
for (const name of only.split(',')) {
  await page.evaluate(([x, z, h, v]) => { __cta.sky('clear'); __cta.setHour(h); __cta.view(v); __cta.teleport(x, z); }, SPOTS[name]);
  await page.waitForTimeout(Number(settle) * 1000);
  await page.evaluate(() => { Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 }); });
  await page.waitForTimeout(2500);
  const calm = await page.evaluate(() => { __r.on = false; return { cpu: __r.cpu, dt: __r.dt, calls: __cta.renderer.info.render.calls }; });
  await cdp.send('Profiler.start');
  await page.evaluate(() => { Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 }); });
  await page.waitForTimeout(Number(secs) * 1000);
  const frames = await page.evaluate(() => { __r.on = false; return __r.cpu.length; });
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map(profile.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
  const label = (n) => `${n.callFrame.functionName || 'anónima'}:${n.callFrame.lineNumber + 1}`;
  const own = new Map();
  profile.samples.forEach((id, i) => {
    const ms = profile.timeDeltas[i] / 1000;
    const mine = label(nodes.get(id));
    own.set(mine, (own.get(mine) ?? 0) + ms);
  });
  const total = new Map();
  profile.samples.forEach((id, i) => { for (let k = id; k !== undefined; k = parent.get(k)) total.set(k, (total.get(k) ?? 0) + profile.timeDeltas[i] / 1000 / frames); });
  const tree = (id, depth) => {
    const kids = new Map();
    for (const c of nodes.get(id).children ?? []) { const l = label(nodes.get(c)); kids.set(l, [...(kids.get(l) ?? []), c]); }
    return [...kids].map(([l, ids]) => [l, ids, ids.reduce((s, k) => s + (total.get(k) ?? 0), 0)]).filter(([, , ms]) => ms > 0.08).sort((x, y) => y[2] - x[2])
      .flatMap(([l, ids, ms]) => [`${'  '.repeat(depth)}${ms.toFixed(2)} ${l}`, ...(depth < 14 ? ids.flatMap((k) => tree(k, depth + 1)) : [])]);
  };
  const top = [...own].sort((x, y) => y[1] - x[1]).slice(0, 30).map(([l, v]) => `${(v / frames).toFixed(2)} ${l}`).join(' · ');
  console.log(`${name}: procesador ${middle(calm.cpu).toFixed(1)} ms (p95 ${middle(calm.cpu, 0.95).toFixed(1)}), fotograma ${middle(calm.dt).toFixed(1)}, ${calm.calls} llamadas; ${frames} fotogramas perfilados\n  propio: ${top}\n${tree(profile.nodes[0].id, 1).join('\n')}`);
}
await game.close();
