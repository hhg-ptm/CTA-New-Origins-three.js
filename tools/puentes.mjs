/**
 * Puentes del campo: la autovía sobre las glorietas de sus dos salidas, los caminos que la cruzan por arriba o por abajo,
 * el ferrocarril y la carretera de Torrejón sobre el Guadiloba. El trazado es el de OpenStreetMap (ODbL) y las cotas, las
 * del MDT del IGN (CC BY 4.0), que quita los tableros y deja ver el suelo de debajo y los estribos.
 */
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

/** Lo que se cruza por arriba: vía, mitad del tablero, carril y altura libre que pide lo de debajo. */
const OVER = {
  23789363: { wide: 5.8, lane: 9 }, 23789368: { wide: 5.8, lane: 9 }, 23789365: { wide: 5.8, lane: 9 }, 23789367: { wide: 5.8, lane: 9 },
  29459120: { wide: 4.6, lane: 6.8 }, 29504847: { wide: 2.6, rail: true },
  36994686: { wide: 3.6, lane: 5 }, 225206920: { wide: 3.6, lane: 5 }, 225787702: { wide: 3.6, lane: 5 }, 318708992: { wide: 3.6, lane: 5 },
  746815563: { wide: 3, lane: 4.2 }, 799453792: { wide: 3.8, lane: 5.6 },
};
/** Caminos que pasan por debajo de lo que el mapa abierto dibuja a ras: cada vía de arriba con su tablero. */
const UNDER = [
  { path: 144907443, tops: [{ id: 23789360, wide: 5.8, lane: 9 }, { id: 23789362, wide: 5.8, lane: 9 }] },
  { path: 35895036, tops: [{ id: 145276889, wide: 2.6, rail: true }] },
];
const CLEAR = 5.4;
const THICK = 0.9;

const cross = (p, q, r, s) => {
  const d = (q.x - p.x) * (s.z - r.z) - (q.z - p.z) * (s.x - r.x);
  if (Math.abs(d) < 1e-6) return null;
  const t = ((r.x - p.x) * (s.z - r.z) - (r.z - p.z) * (s.x - r.x)) / d;
  const u = ((r.x - p.x) * (q.z - p.z) - (r.z - p.z) * (q.x - p.x)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? mix(p, q, t) : null;
};
const meet = (a, b) => { for (let i = 1; i < a.length; i += 1) for (let j = 1; j < b.length; j += 1) { const at = cross(a[i - 1], a[i], b[j - 1], b[j]); if (at) return at; } return null; };
const longOf = (line) => line.slice(1).reduce((s, p, i) => s + dist(p, line[i]), 0);
/** Punto a `s` metros del principio de una línea; más allá de las puntas, sigue recto. */
const along = (line, s) => {
  for (let i = 1; i < line.length; i += 1) {
    const len = dist(line[i - 1], line[i]);
    if (s <= len || i === line.length - 1) return mix(line[i - 1], line[i], s / len);
    s -= len;
  }
  return line.at(-1);
};
const posOf = (line, p) => {
  let [best, off, sum] = [0, Infinity, 0];
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const len = dist(a, b);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (len * len)));
    const d = dist(p, mix(a, b, t));
    if (d < off) [best, off] = [sum + len * t, d];
    sum += len;
  }
  return best;
};

export function countryBridges({ ways, ground }) {
  const byId = new Map(ways.map((w) => [w.id, w]));
  const r2 = (v) => Math.round(v * 100) / 100;
  const pt = (p) => ({ x: r2(p.x), z: r2(p.z) });
  const roadlike = ways.filter((w) => (/^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|track)/.test(w.tags.highway ?? '') && !w.tags.bridge && !w.tags.tunnel) || (w.tags.railway === 'rail' && !w.tags.bridge) || w.tags.waterway === 'river');
  /** La misma vía más allá de una punta del puente, para apoyar el terraplén: la que sigue más recta. */
  const beyond = (w, at, from) => {
    const [ux, uz] = [(at.x - from.x) / dist(at, from), (at.z - from.z) / dist(at, from)];
    let best = null;
    for (const o of roadlike) for (const line of [o.line, [...o.line].reverse()]) {
      if (o.id === w.id || dist(line[0], at) > 0.3) continue;
      const q = along(line, 12);
      const straight = ((q.x - at.x) * ux + (q.z - at.z) * uz) / 12;
      if (straight > 0.8 && (!best || straight > best.straight)) best = { straight, line };
    }
    return best?.line ?? [at, { x: at.x + ux * 60, z: at.z + uz * 60 }];
  };
  const build = ({ id, name, line, wide, lane, rail, before, after, over }) => {
    const long = longOf(line);
    const hits = roadlike.filter((o) => o.id !== id && !line.some((p) => o.line.some((q) => dist(p, q) < 0.3))).map((o) => ({ o, at: meet(line, o.line) })).filter((h) => h.at)
      .map(({ o, at }) => { const s = posOf(o.line, at); return { o, at, s: posOf(line, at), y: o.low ?? Math.min(...[-9, 0, 9].map((d) => ground(along(o.line, Math.max(0, Math.min(longOf(o.line), s + d)))))), from: s }; });
    if (hits.length === 0) return console.log('puente sin nada debajo:', id);
    // Estribos: la cota de la vía a unos metros del tablero. Si no hay sitio para pasar, sube todo.
    let [ya, yb] = [ground(along(before, 14)), ground(along(after, 14))];
    const short = Math.max(0, ...hits.map((h) => h.y + (h.o.tags.waterway ? 2 : CLEAR) + (rail ? 0.2 : THICK) - (ya + ((yb - ya) * h.s) / long)));
    // Y ningún tablero sube más de un 5 %: el estribo bajo se levanta y lo salva el terraplén.
    const steepest = long * 0.05;
    [ya, yb] = [r2(Math.max(ya, yb - steepest) + short), r2(Math.max(yb, ya - steepest) + short)];
    const reach = short > 0.5 ? 60 : 34;
    const ramp = (path, y, turn) => {
      const pts = [0, reach / 3, (reach * 2) / 3, reach].map((s) => pt(along(path, s)));
      const far = r2(ground(pts[3]));
      return { line: turn ? pts.reverse() : pts, half: wide + 1.6, y: turn ? [far, y] : [y, far] };
    };
    const [first, last] = [hits.reduce((a, h) => (h.s < a.s ? h : a)), hits.reduce((a, h) => (h.s > a.s ? h : a))];
    const floor = r2(Math.min(...hits.map((h) => h.y)));
    // El talud del estribo nace al pie del tablero: lo hondo empieza a la distancia que pide su caída.
    const drop = Math.max(ya, yb) - floor;
    const talus = 1.6;
    const inset = wide + 3 + drop / talus + 1;
    const spans = long > inset * 2 + 8;
    // Suelo bajo el tablero: de estribo a estribo, a la cota de lo que pasa. En uno corto, solo la caja de lo que cruza.
    const steep = 2.4;
    const [box] = hits.map((h) => ({ line: [-26, -13, 0, 13, 26].map((d) => pt(along(h.o.line, Math.max(0, Math.min(longOf(h.o.line), h.from + d))))).filter((p, i, all) => !i || dist(p, all[i - 1]) > 1), half: Math.max(1.6, Math.min(5.4, Math.min(h.s, long - h.s) - drop / steep - 2.6)), y: [floor, floor], slope: steep }));
    const below = spans ? { line: [pt(along(line, inset)), pt(along(line, long / 2)), pt(along(line, long - inset))], half: wide + 3, y: hits.length > 1 ? [r2(first.y), r2(last.y)] : [floor, floor], slope: talus, firm: true } : box;
    // La malla del terreno es de cuatro metros: el estribo se mete un poco bajo el tablero para que la junta no quede en el aire.
    // En los pasos cortos no hay sitio: taparía lo que cruza.
    const seat = (path, s, y) => ({ line: [pt(along(line, s)), pt(along(path, 1.5))], half: wide + 1.6, y: [r2(y - 0.05), r2(y - 0.05)], slope: 1.6 });
    const seats = long > 36 ? [seat(before, 4.5, ya), seat(after, long - 4.5, yb)] : [];
    const common = { name, level: floor, below, seats, ramps: [ramp(before, ya, true), ramp(after, yb, false)], over };
    const yAt = (s) => r2(ya + ((yb - ya) * s) / long);
    const free = (p) => hits.every((h) => { for (let i = 1; i < h.o.line.length; i += 1) { const [a, b] = [h.o.line[i - 1], h.o.line[i]]; const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (dist(a, b) ** 2 || 1))); if (dist(p, mix(a, b, t)) < (h.o.tags.waterway ? 5 : 6.4)) return false; } return true; });
    const piers = [];
    const rows = long > 34 ? Math.round(long / 24) : 0;
    for (let k = 1; k < rows; k += 1) {
      const s = (long * k) / rows;
      const [p, q] = [along(line, s), along(line, s + 1)];
      for (const side of rail || wide < 4 ? [0] : [-0.55, 0.55]) { const at = { x: p.x - (q.z - p.z) * wide * side, z: p.z + (q.x - p.x) * wide * side }; if (free(at)) piers.push(pt(at)); }
    }
    console.log('puente del campo:', name, Math.round(long), 'm, cotas', ya, yb, 'suelo', floor, 'subido', r2(short), 'pilas', piers.length);
    if (rail) return { ...common, kind: 'rail', wide, line: (long > 60 ? [0, long / 2, long] : [0, long]).map((s) => { const p = pt(along(line, s)); return [p.x, p.z, yAt(s)]; }), piers };
    const parts = Math.max(1, Math.ceil(long / 56));
    const cuts = Array.from({ length: parts + 1 }, (_, k) => (long * k) / parts);
    // Las esquinas de cada tramo, a escuadra con la vía: el siguiente empieza donde acaba este.
    const edge = cuts.map((s) => { const [p, a, b] = [along(line, s), along(line, Math.max(0, s - 2)), along(line, Math.min(long, s + 2))]; const len = dist(a, b); const [nx, nz] = [(-(b.z - a.z) / len) * wide, ((b.x - a.x) / len) * wide]; return { p: pt(p), l: pt({ x: p.x - nx, z: p.z - nz }), r: pt({ x: p.x + nx, z: p.z + nz }) }; });
    return {
      ...common, kind: 'road', wide, lanes: [[0, lane]], axis: [edge[0].p, edge.at(-1).p], y: [ya, yb], piers,
      run: edge.slice(1).map((e, k) => ({ poly: [edge[k].r, edge[k].l, e.l, e.r], axis: [edge[k].p, e.p], y: [yAt(cuts[k]), yAt(cuts[k + 1])] })),
    };
  };
  const out = [];
  for (const [id, { wide, lane, rail }] of Object.entries(OVER)) {
    const w = byId.get(Number(id));
    if (!w) { console.log('puente que ya no está en el mapa abierto:', id); continue; }
    out.push(build({ id: w.id, name: `campo-${id}`, line: w.line, wide, lane, rail, before: beyond(w, w.line[0], w.line[1]), after: beyond(w, w.line.at(-1), w.line.at(-2)), over: [w.id] }));
  }
  for (const { path, tops } of UNDER) for (const { id, wide, lane, rail } of tops) {
    const [w, under] = [byId.get(id), byId.get(path)];
    const at = w && under && meet(w.line, under.line);
    if (!at) { console.log('paso inferior que ya no está en el mapa abierto:', path); continue; }
    const s = posOf(w.line, at);
    // En esviaje el camino se acerca al estribo por un lado: el tablero se alarga lo que pide el ángulo.
    const [u, v] = [along(w.line, s + 2), along(under.line, posOf(under.line, at) + 2)];
    const lean = Math.min(1, Math.abs((u.x - at.x) * (v.x - at.x) + (u.z - at.z) * (v.z - at.z)) / (dist(u, at) * dist(v, at)));
    const half = 7 + wide * (lean / Math.sqrt(1 - Math.min(0.75, lean * lean))) + (rail ? 0 : 2);
    const cut = (from, to) => [from, (from + to) / 2, to].map((d) => along(w.line, d));
    // Las puntas del camino están fuera del terraplén: esa es la cota de abajo.
    const low = Math.min(ground(under.line[0]), ground(under.line.at(-1)));
    roadlike.push({ ...under, id: -path, low });
    out.push(build({ id, name: `paso-${path}-${id}`, line: cut(s - half, s + half), wide, lane, rail, before: [along(w.line, s - half), along(w.line, s - half - 60)], after: [along(w.line, s + half), along(w.line, s + half + 60)], over: [] }));
    if (out.at(-1)) Object.assign(out.at(-1), { level: low, below: { line: [pt(along([...under.line].reverse(), longOf(under.line) + 10)), pt(at), pt(along(under.line, longOf(under.line) + 10))], half: 2.2, y: [r2(low), r2(low)], slope: 2.4 } });
    roadlike.pop();
  }
  return out.filter(Boolean);
}
