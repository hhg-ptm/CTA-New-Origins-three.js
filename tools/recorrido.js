// Mide tirones recorriendo calles. En la consola del juego en desarrollo:
//   const { recorrido } = await import('/CTA-New-Origins-three.js/tools/recorrido.js'); await recorrido()
// Lleva al jugador por la calzada a velocidad de coche y, de cada fotograma lento, dice qué lo alargó.
const WATCH = [
  ['world/world', 'World', ['updateChunks', 'prefetch', 'updateCutaway', 'updateDoors', 'localRooms']],
  ['core/path', 'PathGrid', ['work', 'forget', 'find', 'refuge']],
  ['game/npcView', 'NpcView', ['sync', 'dress']], ['game/npc', 'NpcManager', ['update', 'partFrom']], ['game/mind', 'Crowd', ['update', 'populate', 'setPlaces']],
  ['game/traffic', 'Traffic', ['update']], ['game/buses', 'Buses', ['update']], ['game/shopLife', 'ShopLife', ['update']], ['game/dogs', 'Dogs', ['update']],
  ['game/police', 'PoliceForce', ['update']], ['game/patrol', 'Patrols', ['update']], ['game/bubbles', 'Bubbles', ['sync']],
];
let timed = null;

async function watch(cta) {
  if (timed) return timed;
  timed = {};
  const wrap = (owner, name, label) => {
    const real = owner[name];
    if (typeof real !== 'function') return;
    timed[label] = 0;
    owner[name] = function (...args) {
      const since = performance.now();
      try { return real.apply(this, args); } finally { timed[label] += performance.now() - since; }
    };
  };
  const loaded = performance.getEntriesByType('resource').map((r) => r.name);
  for (const [file, type, methods] of WATCH) {
    const url = loaded.find((u) => u.includes(`/src/${file}.ts`));
    if (!url) continue;
    const proto = (await import(url))[type]?.prototype;
    for (const m of proto ? methods : []) wrap(proto, m, `${type}.${m}`);
  }
  wrap(cta.renderer, 'render', 'render');
  return timed;
}

const quantile = (list, q) => +([...list].sort((a, b) => a - b)[Math.floor(list.length * q)] ?? 0).toFixed(1);

export async function recorrido({ from = [0, 0], to = [566, -529], speed = 16, seconds = 40, slow = 24 } = {}) {
  const cta = window.__cta;
  const { CACERES } = await import('../src/world/zones/caceres.ts');
  const spent = await watch(cta);
  const { nodes, links } = CACERES.roads;
  const closest = ([x, z]) => nodes.reduce((best, n, i) => (Math.hypot(n.x - x, n.z - z) < Math.hypot(nodes[best].x - x, nodes[best].z - z) ? i : best), 0);
  const [a, b] = [closest(from), closest(to)];
  // El camino más corto, sin mirar sentidos.
  const next = nodes.map(() => []);
  for (const l of links) { next[l.from].push(l.to); next[l.to].push(l.from); }
  const cost = nodes.map(() => Infinity);
  const back = nodes.map(() => -1);
  const open = new Set([a]);
  cost[a] = 0;
  while (open.size) {
    const at = [...open].reduce((m, i) => (cost[i] < cost[m] ? i : m));
    open.delete(at);
    if (at === b) break;
    for (const i of next[at]) {
      const c = cost[at] + Math.hypot(nodes[i].x - nodes[at].x, nodes[i].z - nodes[at].z);
      if (c < cost[i]) { cost[i] = c; back[i] = at; open.add(i); }
    }
  }
  const way = [];
  for (let i = b; i >= 0; i = back[i]) way.unshift(nodes[i]);
  cta.teleport(way[0].x, way[0].z);
  await new Promise((r) => { setTimeout(r, 3000); });
  const { info } = cta.renderer;
  const times = [];
  const work = [];
  const spikes = [];
  let [leg, along, last] = [0, 0, performance.now()];
  const start = last;
  const clear = () => { for (const k in spent) spent[k] = 0; };
  clear();
  let programs = info.programs.length;
  let geometries = info.memory.geometries;
  let textures = info.memory.textures;
  const total = Object.fromEntries(Object.keys(spent).map((k) => [k, 0]));
  while (leg < way.length - 1 && performance.now() - start < seconds * 1000) {
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    const dt = now - last;
    last = now;
    times.push(dt);
    const parts = Object.entries(spent).filter(([, v]) => v > 1.5).sort((p, q) => q[1] - p[1]).slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(1)}`);
    work.push(Object.entries(spent).filter(([k]) => !/dress|find|refuge|localRooms/.test(k)).reduce((n, [, v]) => n + v, 0));
    for (const k in spent) total[k] += spent[k];
    if (dt > slow) spikes.push({ s: +((now - start) / 1000).toFixed(1), ms: +dt.toFixed(0), at: `${way[leg].x.toFixed(0)},${way[leg].z.toFixed(0)}`, parts: parts.join(' · '), new: `prog ${info.programs.length - programs} geo ${info.memory.geometries - geometries} tex ${info.memory.textures - textures}` });
    programs = info.programs.length;
    geometries = info.memory.geometries;
    textures = info.memory.textures;
    clear();
    along += speed * Math.min(dt, 60) / 1000;
    let length = Math.hypot(way[leg + 1].x - way[leg].x, way[leg + 1].z - way[leg].z);
    while (along > length && leg < way.length - 2) {
      along -= length;
      leg += 1;
      length = Math.hypot(way[leg + 1].x - way[leg].x, way[leg + 1].z - way[leg].z);
    }
    if (along > length) break;
    const k = along / (length || 1);
    cta.teleport(way[leg].x + (way[leg + 1].x - way[leg].x) * k, way[leg].z + (way[leg + 1].z - way[leg].z) * k);
  }
  const n = times.length;
  return {
    size: `${innerWidth}x${innerHeight}`, frames: n, median: quantile(times, 0.5), p95: quantile(times, 0.95), p99: quantile(times, 0.99), worst: quantile(times, 0.9999),
    over24: times.filter((t) => t > 24).length, over50: times.filter((t) => t > 50).length,
    mean: Object.fromEntries(Object.entries(total).map(([k, v]) => [k, +(v / n).toFixed(2)]).filter(([, v]) => v > 0.03).sort((p, q) => q[1] - p[1])),
    spikes: spikes.sort((p, q) => q.ms - p.ms).slice(0, 14),
  };
}
