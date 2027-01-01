/**
 * Último repaso de los pasos de peatones, con la calzada ya terminada. El mapa abierto trae un punto por paso, y muchos
 * caen en la boca del cruce o hay uno por cada calzada de la avenida. Aquí:
 *  - dos mitades seguidas, sin isleta en medio, se hacen un solo paso de acera a acera;
 *  - los sesgados se giran o se corren por su calle, unos metros, hasta quedar a escuadra con los bordillos;
 *  - los que se pisan dejan de hacerlo;
 *  - donde el paso acababa en la hierba hay un trozo de acera.
 * Trabaja sobre los datos ya escritos: lo llama `build_ciudad.mjs` y también se puede lanzar solo (`node tools/pasos.mjs`).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROAD = new Set(['asphalt', 'setts', 'pavers']);
const BARE = new Set(['soil', 'field']);
const EDGE = [-2, -1, 0, 1, 2];
/** Medio lado de lo que se mira alrededor de un paso. */
const VIEW = 34;
const FAR = 24;
const CELL = 32;
const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(Math.atan2(Math.sin(v), Math.cos(v)) * 1e4) / 1e4;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const walked = (hops) => { const out = []; let [x, z] = [0, 0]; for (let i = 0; i < hops.length; i += 2) { x += hops[i]; z += hops[i + 1]; out.push({ x: x / 100, z: z / 100 }); } return out; };
const hopped = (poly) => { let [x, z] = [0, 0]; return poly.flatMap((p) => { const [a, b] = [Math.round(p.x * 100), Math.round(p.z * 100)]; const step = [a - x, b - z]; [x, z] = [a, b]; return step; }); };
const inside = (p, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [a, b] = [poly[i], poly[j]];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
};
/** Recorte de un polígono a un cuadro: un barrio entero se queda en los lados que pasan por él. */
const clip = (poly, x0, x1, z0, z1) => {
  let out = poly;
  for (const [key, edge, sign] of [['x', x0, 1], ['x', x1, -1], ['z', z0, 1], ['z', z1, -1]]) {
    const next = [];
    for (let i = 0; i < out.length; i += 1) {
      const [a, b] = [out[i], out[(i + 1) % out.length]];
      const [da, db] = [(a[key] - edge) * sign, (b[key] - edge) * sign];
      if (da >= 0) next.push(a);
      if (da >= 0 !== db >= 0) { const t = da / (da - db); next.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); }
    }
    out = next;
    if (!out.length) return out;
  }
  return out;
};
/** Rejilla por la caja de cada pieza. */
const gridOf = (list, pointsOf) => {
  const cells = new Map();
  list.forEach((item, n) => {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of pointsOf(item)) [x0, x1, z0, z1] = [Math.min(x0, p.x), Math.max(x1, p.x), Math.min(z0, p.z), Math.max(z1, p.z)];
    for (let i = Math.floor(x0 / CELL); i <= x1 / CELL; i += 1) for (let j = Math.floor(z0 / CELL); j <= z1 / CELL; j += 1) {
      const key = `${i},${j}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(n);
    }
  });
  return (p, reach) => {
    const seen = new Set();
    for (let i = Math.floor((p.x - reach) / CELL); i <= (p.x + reach) / CELL; i += 1) for (let j = Math.floor((p.z - reach) / CELL); j <= (p.z + reach) / CELL; j += 1) for (const n of cells.get(`${i},${j}`) ?? []) seen.add(n);
    return [...seen].sort((a, b) => a - b).map((n) => list[n]);
  };
};

/** Punto de un paso: `right` metros a la derecha de la marcha y `ahead` hacia delante. */
const on = (z, right, ahead = 0) => ({ x: z.x - Math.cos(z.angle) * right + Math.sin(z.angle) * ahead, z: z.z + Math.sin(z.angle) * right + Math.cos(z.angle) * ahead });
const local = (z, p) => ({ right: (z.x - p.x) * Math.cos(z.angle) + (p.z - z.z) * Math.sin(z.angle), ahead: (p.x - z.x) * Math.sin(z.angle) + (p.z - z.z) * Math.cos(z.angle) });
const covers = (z, p, wide = 0, long = wide) => { const q = local(z, p); return Math.abs(q.ahead) < 2 + long && q.right > -z.left - wide && q.right < z.right + wide; };
const overlap = (a, b, room = 0.3) => {
  if (dist(a, b) > a.left + a.right + b.left + b.right + 6) return false;
  const hits = (m, n) => { for (let r = -n.left; r <= n.right; r += 0.5) for (const k of [-2, 0, 2]) if (covers(m, on(n, r, k), room)) return true; return false; };
  return hits(a, b) || hits(b, a);
};

/** ¿Van uno al lado del otro por la misma calle? */
const parallel = (a, b) => Math.abs(Math.cos(a.angle - b.angle)) > 0.8 && Math.abs(local(a, b).right) < 4;

export function finishZebras(data) {
  const surfaces = data.surfaces.map((s) => ({ kind: s.kind, poly: walked(s.poly) }));
  const groundNear = gridOf(surfaces, (s) => s.poly);
  const cars = gridOf(data.parking, (p) => [p]);
  const posts = gridOf([...data.trees.map(([, x, z]) => ({ x, z })), ...data.lamps], (p) => [p]);
  const houses = gridOf(data.blocks.map((b) => walked(b.poly)), (poly) => poly);
  /** Suelo que hay alrededor de un punto, recortado: se le pregunta miles de veces. */
  const around = (c) => {
    const box = [c.x - VIEW, c.x + VIEW, c.z - VIEW, c.z + VIEW];
    const list = groundNear(c, VIEW).map((s) => ({ kind: s.kind, poly: clip(s.poly, ...box) })).filter((s) => s.poly.length > 2).map((s) => {
      let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of s.poly) [x0, x1, z0, z1] = [Math.min(x0, p.x), Math.max(x1, p.x), Math.min(z0, p.z), Math.max(z1, p.z)];
      return { ...s, x0, x1, z0, z1 };
    });
    const kind = (p) => {
      for (let i = list.length - 1; i >= 0; i -= 1) { const s = list[i]; if (p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1 && inside(p, s.poly)) return s.kind; }
      return 'soil';
    };
    return { kind, road: (p) => ROAD.has(kind(p)) };
  };
  const toKerb = (ground, z, side, ahead = 0, step = 0.1) => {
    let d = 0;
    while (d < FAR && ground.road(on(z, side * d, ahead))) d += step;
    return d;
  };
  const kerbs = (ground, z, step) => [-1, 1].map((side) => EDGE.map((ahead) => toKerb(ground, z, side, ahead, step)));
  const leanOf = (k) => Math.min(6, Math.max(...k) - Math.min(...k));

  // Cada señal, con el paso y el lado que le tocan.
  const zebras = data.zebras.map((z) => ({ ...z, signs: [], was: z }));
  const signAt = (z, side) => { const [ux, uz] = [Math.sin(z.angle) * side, Math.cos(z.angle) * side]; const off = (side > 0 ? z.right : z.left) + 0.95; return { x: z.x - uz * off - ux * 2.7, z: z.z + ux * off - uz * 2.7, angle: Math.atan2(-ux, -uz) }; };
  const fixed = data.fixtures.filter((f) => {
    if (f[0] !== 4) return true;
    for (const z of zebras) for (const side of [1, -1]) {
      if (Math.abs(z.x - f[1]) > 20 || Math.abs(z.z - f[2]) > 20) continue;
      const p = signAt(z, side);
      if (Math.hypot(p.x - f[1], p.z - f[2]) < 3 && Math.cos(p.angle - f[3] / 1000) > 0.99) { z.signs.push(side); return false; }
    }
    return true;
  });

  const count = { unidos: 0, encuadrados: 0, corridos: 0, solapados: 0, aceras: 0 };
  const gone = new Set();
  for (let i = 0; i < zebras.length; i += 1) for (let again = true; again && !gone.has(zebras[i]);) {
    again = false;
    const z = zebras[i];
    const ground = around(z);
    for (const o of zebras) {
      if (o === z || gone.has(o) || Math.abs(o.x - z.x) > 24 || Math.abs(o.z - z.z) > 24 || Math.abs(Math.cos(o.angle - z.angle)) < 0.93) continue;
      const at = local(z, o);
      if (Math.abs(at.ahead) > 3.6 || Math.abs(at.right) < 3) continue;
      const steps = Math.ceil(dist(o, z) / 0.25);
      if (!Array.from({ length: steps + 1 }, (_, k) => ({ x: z.x + ((o.x - z.x) * k) / steps, z: z.z + ((o.z - z.z) * k) / steps })).every((p) => ground.road(p))) continue;
      const flip = Math.cos(o.angle - z.angle) < 0 ? Math.PI : 0;
      const mean = z.angle + Math.atan2(Math.sin(o.angle + flip - z.angle), Math.cos(o.angle + flip - z.angle)) / 2;
      const join = { ...z, ...on({ ...z, angle: mean }, local({ ...z, angle: mean }, o).right / 2, local({ ...z, angle: mean }, o).ahead / 2), angle: mean };
      const [l, r] = kerbs(ground, join).map((k) => Math.min(...k));
      if (l < 1 || r < 1 || l + r > 27 || l >= FAR || r >= FAR) continue;
      const side = (r - l) / 2;
      Object.assign(z, on(join, side), { angle: mean, left: (l + r) / 2 - 0.3, right: (l + r) / 2 - 0.3, signs: z.signs.length + o.signs.length ? [1, -1] : [], moved: true });
      if (o.lit) z.lit = true;
      gone.add(o);
      count.unidos += 1;
      again = true;
      break;
    }
  }
  const alive = () => zebras.filter((z) => !gone.has(z));

  for (const z of alive()) {
    const ground = around(z);
    const start = kerbs(ground, z);
    const lean = start.map(leanOf);
    if (Math.max(...lean) <= 0.6) continue;
    const others = alive().filter((o) => o !== z && dist(o, z) < 45);
    const [nearCars, nearPosts] = [cars(z, 24), posts(z, 24)];
    const wide = Math.min(...start[0]) + Math.min(...start[1]);
    const bareBefore = [-1, 1].filter((side) => BARE.has(ground.kind(on(z, side * (toKerb(ground, z, side) + 0.7))))).length;
    let best = { score: lean[0] + lean[1], z: null };
    for (let shift = -18; shift <= 18; shift += 1) for (let turn = -8; turn <= 8; turn += 1) {
      const price = Math.abs(shift) * 0.06 + Math.abs(turn) * 0.05;
      if (price >= best.score) continue;
      const p = { ...z, ...on(z, 0, shift * 0.5), angle: z.angle + turn * 0.05 };
      if (!ground.road(p)) continue;
      const k = kerbs(ground, p, 0.2);
      const score = price + leanOf(k[0]) + leanOf(k[1]);
      if (score >= best.score - 0.15) continue;
      const [l, r] = k.map((v) => Math.min(...v));
      if (l < 0.8 || r < 0.8 || l + r > Math.max(wide + 2.5, 9) || l + r < 3) continue;
      const q = { ...p, left: l - 0.3, right: r - 0.3 };
      if ([-1, 1].filter((side) => BARE.has(ground.kind(on(q, side * ((side < 0 ? l : r) + 0.7))))).length > bareBefore) continue;
      if (others.some((o) => overlap(o, q, 1.2) || (parallel(o, q) && dist(o, q) < Math.min(8, dist(o, z))))) continue;
      if (nearCars.some((c) => [-2.2, 0, 2.2].some((s) => covers(q, { x: c.x + Math.sin(c.heading) * s, z: c.z + Math.cos(c.heading) * s }, 0.9)))) continue;
      if (nearPosts.some((c) => covers(q, c, 2, -0.5))) continue;
      best = { score, z: q, shift };
    }
    if (!best.z) continue;
    count[Math.abs(best.shift) > 1 ? 'corridos' : 'encuadrados'] += 1;
    Object.assign(z, { x: best.z.x, z: best.z.z, angle: best.z.angle, moved: true });
  }

  for (const z of alive()) {
    if (!z.moved) continue;
    // Centrado y hasta 30 cm de los dos bordillos.
    const [l, r] = kerbs(around(z), z).map((k) => Math.min(...k));
    if (l >= FAR || r >= FAR) Object.assign(z, { left: z.was.left, right: z.was.right });
    else Object.assign(z, on(z, (r - l) / 2), { left: (l + r) / 2 - 0.3, right: (l + r) / 2 - 0.3 });
  }

  // De cada pareja que se pisa, o que va pegada a la otra por la misma calle, sobra el más torcido.
  const left = alive();
  for (const [i, z] of left.entries()) for (const o of left.slice(i + 1)) {
    if (gone.has(z) || gone.has(o) || !(overlap(z, o, 0) || (parallel(z, o) && Math.abs(local(z, o).ahead) < 6.5))) continue;
    const [a, b] = [z, o].map((q) => kerbs(around(q), q).reduce((n, k) => n + leanOf(k), 0) - (q.lit ? 20 : 0));
    gone.add(a > b ? z : o);
    count.solapados += 1;
  }

  const pads = [];
  const done = alive();
  for (const z of done) {
    const ground = around(z);
    for (const side of [-1, 1]) {
      const edge = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((ahead) => [ahead, toKerb(ground, z, side, ahead, 0.02)]);
      const mid = edge[4][1];
      if (mid >= FAR || !BARE.has(ground.kind(on(z, side * (mid + 0.7))))) continue;
      const kept = edge.filter(([, d]) => Math.abs(d - mid) < 1.6);
      const poly = [...kept.map(([a, d]) => on(z, side * (d + 0.01), a)), on(z, side * (kept.at(-1)[1] + 1.8), kept.at(-1)[0]), on(z, side * (kept[0][1] + 1.8), kept[0][0])];
      if (kept.length < 5 || houses(z, 20).some((h) => poly.some((p) => inside(p, h)))) continue;
      pads.push({ kind: 'paving', poly: hopped(poly) });
      count.aceras += 1;
    }
  }
  data.surfaces.push(...pads);

  for (const z of done) for (const side of z.signs) {
    const p = signAt(z, side);
    const ground = around(p);
    const ring = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([x, y]) => ({ x: p.x + x, z: p.z + y }));
    if (ring.some((q) => ground.road(q)) || houses(p, 2).some((h) => ring.some((q) => inside(q, h))) || done.some((o) => o !== z && covers(o, p, 2.5, 0.4))) continue;
    fixed.push([4, r2(p.x), r2(p.z), Math.round(p.angle * 1000), 0]);
  }
  data.fixtures = fixed;
  data.zebras = done.map(({ signs, was, moved, ...z }) => ({ ...z, x: r2(z.x), z: r2(z.z), angle: r4(z.angle), left: r2(z.left), right: r2(z.right) }));
  const zebraNear = gridOf(data.zebras, (z) => [z]);
  data.marks = data.marks.filter(([x, z, a]) => !zebraNear({ x, z }, 18).some((q) => [-1, 0, 1].some((s) => covers(q, { x: x + Math.sin(a) * s, z: z + Math.cos(a) * s }, 0.2, 0.4))));
  console.log(`pasos: ${data.zebras.length}; ${Object.entries(count).map(([k, n]) => `${n} ${k}`).join(', ')}; señales ${data.fixtures.filter((f) => f[0] === 4).length}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = fileURLToPath(new URL('../src/world/zones/caceres.json', import.meta.url));
  const data = JSON.parse(readFileSync(file, 'utf8'));
  finishZebras(data);
  writeFileSync(file, JSON.stringify(data));
}
