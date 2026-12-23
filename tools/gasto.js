// Dice qué funciones gastan más procesador, las del juego y las de Three.js. En la consola, en desarrollo:
//   const { gasto } = await import('/CTA-New-Origins-three.js/tools/gasto.js'); await gasto()
// `alone` es lo que gasta cada función por sí misma; `total`, con lo que llama. En milisegundos por fotograma.
export async function gasto(seconds = 6, top = 30) {
  const profiler = new Profiler({ sampleInterval: 1, maxBufferSize: 100000 });
  let frames = 0;
  const until = performance.now() + seconds * 1000;
  while (performance.now() < until) { await new Promise(requestAnimationFrame); frames += 1; }
  const { samples, stacks, frames: names, resources } = await profiler.stop();
  const step = (samples.at(-1).timestamp - samples[0].timestamp) / samples.length;
  const alone = new Map();
  const total = new Map();
  const label = (i) => { const f = names[i]; return `${f.name || 'anónima'} ${(resources[f.resourceId] ?? '').split('/').pop().split('?')[0]}:${f.line ?? ''}`; };
  const add = (map, key) => map.set(key, (map.get(key) ?? 0) + step / frames);
  for (const { stackId } of samples) {
    if (stackId === undefined) continue;
    const seen = new Set();
    for (let s = stacks[stackId], first = true; s; s = s.parentId === undefined ? null : stacks[s.parentId], first = false) {
      const name = label(s.frameId);
      if (first) add(alone, name);
      if (!seen.has(name)) add(total, name);
      seen.add(name);
    }
  }
  const show = (map) => [...map].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `${v.toFixed(2)} ${k}`);
  return { frames, step: +step.toFixed(2), alone: show(alone), total: show(total) };
}
