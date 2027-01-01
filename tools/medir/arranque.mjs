// En qué se va la carga: pasos de la pantalla y, qué función ocupa cada parte (en milisegundos, contando lo que llama). node arranque.mjs <compilado> <dedicada|integrada> [--perfil]
import { open } from './navegador.mjs';

const args = process.argv.slice(2);
const [root, gpu = 'dedicada'] = args.filter((a) => !a.startsWith('--'));
const game = await open(root, { gpu });
const { page } = game;
const cdp = args.includes('--perfil') ? await page.context().newCDPSession(page) : null;
if (cdp) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
}
await page.goto(game.url);
await page.waitForFunction(() => window.__marks?.at(-1)?.[0].includes('FUERA'), null, { timeout: 90000 });
const marks = await page.evaluate(() => __marks);
console.log(marks.map(([n, t]) => `${t} ${n}`).join('\n'));
if (cdp) {
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map(profile.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
  const label = (n) => `${n.callFrame.functionName || 'anónima'}:${n.callFrame.lineNumber + 1}`;
  const total = new Map();
  profile.samples.forEach((id, i) => { for (let k = id; k !== undefined; k = parent.get(k)) total.set(k, (total.get(k) ?? 0) + profile.timeDeltas[i] / 1000); });
  const tree = (id, depth) => {
    const kids = new Map();
    for (const c of nodes.get(id).children ?? []) { const l = label(nodes.get(c)); kids.set(l, [...(kids.get(l) ?? []), c]); }
    return [...kids].map(([l, ids]) => [l, ids, ids.reduce((s, k) => s + (total.get(k) ?? 0), 0)]).filter(([, , ms]) => ms > 25).sort((x, y) => y[2] - x[2])
      .flatMap(([l, ids, ms]) => [`${'  '.repeat(depth)}${ms.toFixed(0)} ${l}`, ...(depth < 9 ? ids.flatMap((k) => tree(k, depth + 1)) : [])]);
  };
  console.log(tree(profile.nodes[0].id, 1).join('\n'));
}
await game.close();
