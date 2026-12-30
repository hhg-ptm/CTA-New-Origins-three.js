// Milisegundos de gráfica de cada pasada. node pasadas.mjs <compilado> <dedicada|integrada> [escenas] [--libre]
import { pathToFileURL } from 'node:url';
import { play } from './navegador.mjs';

export const SCENES = {
  'plaza': [566, -529, 12, 'iso'],
  'plaza-3p': [566, -529, 12, 'third'],
  'canovas-3p': [20, 20, 12, 'third'],
  'plaza-noche-3p': [566, -529, 23.5, 'third'],
};
/** De la pasada por dentro a como se la llama. */
const NAMES = { shade: 'SSAO', smooth: 'SSAO, alisado', bright: 'bloom, brillos', blur: 'bloom, desenfoque', join: 'composición' };
export const middle = (list, at = 0.5) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * at))] : 0; };

/** Deja quieta la resolución, que el juego baja solo si la gráfica no llega. */
export const pin = (page) => page.evaluate(() => { const f = __cta.finish; f.resizeReal ??= f.resize.bind(f); const s = f.scale; f.resize = () => f.resizeReal(s); });

export async function goTo(page, name, wait = 4000) {
  await page.evaluate(([x, z, hour, view]) => { __cta.sky('clear'); __cta.setHour(hour); __cta.view(view); __cta.teleport(x, z); }, SCENES[name]);
  await page.waitForTimeout(wait);
}

/** Pasadas y total por fotograma, y cada cuánto sale uno. */
export async function sample(page, secs = 3) {
  await page.evaluate(() => { Object.assign(__r, { on: true, dt: [], cpu: [], at: [], prog: [], t: 0 }); });
  await page.waitForTimeout(secs * 1000);
  const frame = await page.evaluate(() => { __r.on = false; return { dt: __r.dt, cpu: __r.cpu }; });
  const gpu = await page.evaluate((s) => __gpu(s), secs);
  if (!gpu) throw new Error('Este navegador no deja medir la gráfica');
  const total = Array.from({ length: gpu.frames }, (_, f) => Object.values(gpu.passes).reduce((n, l) => n + l[f], 0));
  return { passes: Object.fromEntries(Object.entries(gpu.passes).map(([k, l]) => [NAMES[k] ?? k, middle(l)])), total: middle(total), total95: middle(total, 0.95), dt: middle(frame.dt), dt95: middle(frame.dt, 0.95), cpu: middle(frame.cpu), frames: gpu.frames };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const game = await play(args[0], { gpu: args[1] ?? 'integrada', free: process.argv.includes('--libre') });
  console.log(game.gpu);
  await pin(game.page);
  await game.page.waitForTimeout(6000);
  for (const name of (args[2] ?? 'plaza-3p,canovas-3p').split(',')) {
    await goTo(game.page, name);
    const rounds = [await sample(game.page), await sample(game.page), await sample(game.page)];
    const pick = (f) => middle(rounds.map(f)).toFixed(2);
    console.log(`\n${name}: gráfica ${pick((r) => r.total)} ms (p95 ${pick((r) => r.total95)}), fotograma cada ${pick((r) => r.dt)} ms (p95 ${pick((r) => r.dt95)}), procesador ${pick((r) => r.cpu)} ms`);
    for (const k of new Set(rounds.flatMap((r) => Object.keys(r.passes)))) console.log(`  ${k.padEnd(18)} ${pick((r) => r.passes[k] ?? 0)}`);
  }
  await game.close();
}
