// De qué se compone cada fotograma largo: el perfilador del navegador, repartido fotograma a fotograma.
const SPLIT = 25;

export async function profile(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  let zero = 0;
  return {
    async start() {
      await cdp.send('Profiler.start');
      zero = await page.evaluate(() => performance.now());
    },
    /** Los tres fotogramas que más han trabajado: lo que tarda cada función contando lo que llama, y ella sola. */
    async stop({ at, dt, cpu }) {
      const { profile: p } = await cdp.send('Profiler.stop');
      const nodes = new Map(p.nodes.map((n) => [n.id, n]));
      const parent = new Map(p.nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
      const label = (n) => `${n.callFrame.functionName || 'anónima'}:${n.callFrame.lineNumber + 1}`;
      const slow = at.map((t, i) => ({ t, i, dt: dt[i], cpu: cpu[i], spent: new Map(), own: new Map() })).filter((f) => f.cpu > SPLIT).sort((a, b) => b.cpu - a.cpu).slice(0, 3);
      let t = p.startTime;
      p.samples.forEach((id, i) => {
        t += p.timeDeltas[i];
        const ms = zero + (t - p.startTime) / 1000;
        const frame = slow.find((f) => ms >= f.t && ms <= f.t + f.dt + 4);
        if (!frame) return;
        const mine = label(nodes.get(id));
        frame.own.set(mine, (frame.own.get(mine) ?? 0) + p.timeDeltas[i] / 1000);
        const seen = new Set();
        for (let k = id; k !== undefined; k = parent.get(k)) {
          const l = label(nodes.get(k));
          if (seen.has(l)) continue;
          seen.add(l);
          frame.spent.set(l, (frame.spent.get(l) ?? 0) + p.timeDeltas[i] / 1000);
        }
      });
      const top = (list, n) => [...list].sort((a, b) => b[1] - a[1]).slice(0, n).map(([l, v]) => `${v.toFixed(1)} ${l}`).join(' · ');
      for (const f of slow) console.log(`    fotograma ${f.i}, ${f.dt.toFixed(0)} ms: ${top([...f.spent].filter(([l]) => !/^\((root|program|idle)\)|^anónima/.test(l)), 26)}\n      tiempo propio: ${top(f.own, 16)}`);
    },
  };
}
