/**
 * Ajardina la ciudad ya montada: qué especie es cada árbol según dónde está, los arbustos,
 * los setos y el modelo de cada farola. No mueve ni quita ningún árbol, para no alterar
 * bancos, corros ni caminos. Las especies salen de fotos del paseo de Cánovas, los parques
 * de Gloria Fuertes y del Príncipe, San Juan, la avenida de la Montaña y la Ruta de la Plata.
 */

/** Radio de la copa de un ejemplar normal, en metros. */
const SPREAD = { plane: 3.5, sophora: 2.9, orange: 1.3, privet: 1.3, plum: 1.6, cypress: 0.9, cedar: 3.3, pine: 3.2, olive: 2, holm: 2.5, palm: 3.4, fanpalm: 1.9 };
/** Orden de los arbustos en los datos; el mismo que `SHRUBS` en `src/world/garden.ts`. */
const [BALL, BUSH, OLEANDER, LAVENDER, ROSES, FLOWERS, BROOM] = [0, 1, 2, 3, 4, 5, 6];

const hashOf = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

export function garden({ geo, river, trees, lamps, benches, blocks, roads, walks, greens, woods, slope, far, open, country, ways, islets, onRoad, onCrossing, onStairs, onLeisure, leafyAround, paseo, bounds }) {
  const { inside, toOutline, toSegment, within, box, dist, signedArea, pack, round, random, gridOf } = geo;
  const furniture = gridOf([...benches, ...lamps], (o) => [o], 2);
  const rnd = random(991);
  const rural = (p) => inside(p, slope) || far.some((poly) => inside(p, poly));
  const near = gridOf(blocks, (b) => b.poly, 14);
  const wallAt = (p) => near(p).reduce((best, b) => (within(p, b.box ?? box(b.poly), 14) ? Math.min(best, inside(p, b.poly) ? 0 : toOutline(p, b.poly)) : best), 14);
  const pieces = (list) => list.flatMap((w) => w.line.slice(1).map((b, i) => ({ a: w.line[i], b, w })));
  const streets = gridOf(pieces(roads), (s) => [s.a, s.b], 24);
  const paths = gridOf(pieces(walks), (s) => [s.a, s.b], 6);
  const closest = (p, list) => list.reduce((best, s) => { const at = toSegment(p, s.a, s.b); return at.d < best.d ? { ...at, w: s.w } : best; }, { d: 24, w: null });
  const offPath = (p, room) => closest(p, paths(p)).d > room;
  const greenNear = gridOf(greens, (g) => g.poly);
  const green = (p) => greenNear(p).find((g) => within(p, g.box) && inside(p, g.poly));
  const woodNear = gridOf(woods, (w) => w.poly, 0, 64);
  for (const g of greens) {
    g.box = box(g.poly);
    g.area = Math.abs(signedArea(g.poly));
    // Cada jardín tiene su carácter, no una mezcla de todo.
    g.theme = g.seen ? 'barrio' : g.poly.some((p) => inside(p, paseo)) ? 'paseo' : ['sombra', 'palmeras', 'pinar', 'seco', 'flores'][hashOf(String(g.id)) % 5];
  }
  const choose = (table) => {
    let pick = rnd() * table.reduce((sum, [, w]) => sum + w, 0);
    return table.find(([, w]) => (pick -= w) < 0)?.[0] ?? table[0][0];
  };
  const PLANTING = {
    paseo: [['plane', 50], ['sophora', 22], ['palm', 10], ['cedar', 8], ['plum', 6], ['cypress', 4]],
    sombra: [['plane', 50], ['sophora', 34], ['plum', 16]],
    palmeras: [['palm', 44], ['privet', 28], ['plum', 18], ['fanpalm', 10]],
    pinar: [['pine', 46], ['cypress', 26], ['holm', 18], ['cedar', 10]],
    seco: [['olive', 52], ['cypress', 26], ['holm', 22]],
    flores: [['plum', 34], ['fanpalm', 22], ['orange', 24], ['sophora', 20]],
    barrio: [['plane', 44], ['sophora', 26], ['pine', 12], ['holm', 8], ['cypress', 5], ['palm', 5]],
    parque: [['pine', 28], ['holm', 18], ['plane', 24], ['sophora', 16], ['cypress', 8], ['cedar', 6]],
    ribera: [['plane', 46], ['sophora', 36], ['privet', 12], ['cypress', 6]],
    ladera: [['olive', 58], ['holm', 26], ['cypress', 8], ['pine', 8]],
  };
  /** Una calle, una especie: así se plantan. */
  const alongStreet = (name) => {
    if (/Ruta de la Plata/.test(name)) return ['plane', 'sophora'];
    // Las del campus van entre dos filas de plátanos.
    if (/de las (Letras|Ciencias)|de la Universidad/.test(name)) return ['plane', 'plane'];
    if (/Avenida|Ronda|Paseo/.test(name)) return [['plane', 'plane'], ['plane', 'sophora'], ['sophora', 'sophora']][hashOf(name) % 3];
    return [['orange', 'orange'], ['privet', 'privet'], ['sophora', 'sophora'], ['plane', 'plane'], ['sophora', 'sophora'], ['orange', 'privet'], ['plum', 'privet']][hashOf(name) % 7];
  };
  /** Entre las dos calzadas de una avenida. */
  const median = (p) => {
    const sides = streets(p).filter((s) => s.w.tags.oneway === 'yes').map((s) => ({ s, at: toSegment(p, s.a, s.b) })).filter((o) => o.at.d < 10).map(({ s }) => {
      const len = dist(s.a, s.b) || 1;
      const [ux, uz] = [(s.b.x - s.a.x) / len, (s.b.z - s.a.z) / len];
      return { name: s.w.tags.name, ux, uz, off: (p.x - s.a.x) * uz - (p.z - s.a.z) * ux };
    });
    // Se circula por la derecha: la mediana queda a la izquierda de las dos.
    return sides.some((m) => m.off > 0 && sides.some((n) => n.off > 0 && n.name === m.name && m.ux * n.ux + m.uz * n.uz < -0.8));
  };
  /** Calle con acera, aunque a un lado tenga campo: lleva árboles de calle, no los del monte. */
  const kerbside = ({ w, d }) => w && /^(residential|living_street|tertiary|secondary|primary|unclassified)$/.test(w.tags.highway) && w.tags.name && !/Montaña|Camino|Carretera|Cordel|Ronda (Norte|Sur|Este)|Sierrilla|Olivar|Arroyo/.test(w.tags.name) && d < Math.max(w.left, w.right) + 3.6;
  const old = (p) => near(p).some((b) => b.style && within(p, b.box ?? box(b.poly), 12));

  /** Altura de cada especie a tamaño 1. */
  const TALL = { plane: 8, sophora: 6.1, orange: 3.5, privet: 4.1, plum: 4.1, cypress: 9.2, cedar: 9.9, pine: 7.2, olive: 3.6, holm: 5, palm: 9, fanpalm: 4 };

  for (const t of trees) {
    const g = green(t);
    const wood = woodNear(t).some((w) => inside(t, w.poly));
    const field = rural(t) || inside(t, country);
    const street = closest(t, streets(t));
    if (t.size !== 1 || t.kind !== 'palm') {
      // Las avenidas del campus llevan plátanos altos, también en la mediana.
      if (street.w && street.d < 9 && /Avenida de las (Letras|Ciencias)/.test(street.w.tags.name ?? '')) t.kind = 'plane';
      // La mediana de Virgen de Guadalupe es de cedros y palmeras, sobre arbustos.
      else if (g?.id >= 950000 && /Virgen de Guadalupe/.test(street.w?.tags.name ?? '')) t.kind = choose([['cedar', 60], ['fanpalm', 15], ['palm', 10], ['cypress', 15]]);
      // Entre los pabellones de la Politécnica, palmeras y arbustos altos.
      else if (t.x > 2905 && t.x < 3075 && t.z > -1108 && t.z < -985) t.kind = choose([['palm', 34], ['fanpalm', 36], ['privet', 30]]);
      // En los paseos arbolados que bordean estas calles, plátanos altos.
      else if (/Islas Cíes|Osa Mayor|Avenida de Dulcinea|Floriano Cumbreño/.test(street.w?.tags.name ?? '') && street.d < 14) t.kind = 'plane';
      // Medianas de palmeras.
      else if (/Miliarios|Avenida de la Constitución/.test(street.w?.tags.name ?? '') && median(t)) t.kind = choose([['fanpalm', 65], ['palm', 35]]);
      else if (kerbside(street) && !inside(t, paseo)) t.kind = t.mini ? choose([['orange', 44], ['privet', 46], ['plum', 10]]) : alongStreet(street.w.tags.name)[Math.floor(rnd() * 2)];
      else if (river(t)) t.kind = choose(PLANTING.ribera);
      else if (wood) t.kind = choose(PLANTING.parque);
      else if (field) t.kind = choose(PLANTING.ladera);
      else if (g) t.kind = t.kind === 'cypress' && g.theme !== 'paseo' ? (rnd() < 0.7 ? 'cypress' : 'cedar') : choose(PLANTING[g.theme]);
      else if (t.kind === 'cypress') t.kind = rnd() < 0.75 ? 'cypress' : 'cedar';
      else if (inside(t, paseo)) t.kind = choose([['plane', 70], ['sophora', 30]]);
      else if (t.mini) t.kind = choose([['orange', 42], ['privet', 44], ['plum', 14]]);
      else if (leafyAround(t)) t.kind = choose(PLANTING.barrio);
      else if (old(t)) t.kind = 'orange';
      else if (street.w) t.kind = alongStreet(street.w.tags.name ?? 'calle')[Math.floor(rnd() * 2)];
      else t.kind = choose([['plane', 40], ['sophora', 30], ['privet', 30]]);
      // La altura medida manda: ni naranjos de nueve metros ni plátanos de tres.
      if (t.tall > 6 && TALL[t.kind] < 5) t.kind = hashOf(street.w?.tags.name ?? 'calle') % 3 ? 'plane' : 'sophora';
      else if (t.tall < 4 && TALL[t.kind] > 6) t.kind = ['orange', 'privet', 'plum'][hashOf(street.w?.tags.name ?? 'calle') % 3];
    }
    // Lo que deje la fachada: un plátano pegado a una casa acabaría dentro del salón.
    delete t.mini;
    const room = wallAt(t) + 0.5;
    if (SPREAD[t.kind] * 0.62 > room) t.kind = room < 1.7 || rnd() < 0.5 ? 'orange' : 'privet';
    const best = (t.kind === 'plane' && inside(t, paseo) ? 1.2 : 0.88) + rnd() * 0.28;
    t.size = round(Math.max(0.6, Math.min(t.tall ? Math.min(1.7, Math.max(0.65, t.tall / TALL[t.kind])) : best, room / SPREAD[t.kind])));
    delete t.tall;
  }

  // ------------------------------------------------------------------ arbustos
  /** Explanadas de losa dentro de los parques. */
  const squares = gridOf([...walks, ...ways.filter((w) => w.tags.leisure === 'playground')].filter((w) => w.line.length > 3 && dist(w.line[0], w.line.at(-1)) < 0.1 && w.tags.area !== 'no' && (w.tags.area === 'yes' || w.tags.highway === 'pedestrian') || w.tags.leisure === 'playground').map((w) => w.line), (l) => l, 1);
  const shrubs = [];
  const spots = gridOf(trees, (t) => [t], 3);
  const taken = new Set();
  const plant = (kind, p, size, room = 0.7) => {
    const cell = `${Math.round(p.x / room)},${Math.round(p.z / room)}`;
    if (taken.has(cell) || !within(p, bounds, 30) || spots(p).some((t) => dist(t, p) < 0.75) || onRoad(p, 0.7) || onLeisure(p, 1.4) || squares(p).some((poly) => inside(p, poly)) || onCrossing(p) || onStairs(p, 0.8) || wallAt(p) < size * 0.6 + 0.2 || !offPath(p, 1.5)) return false;
    if (furniture(p).some((o) => Math.abs(o.x - p.x) < 1.3 && Math.abs(o.z - p.z) < 1.3)) return false;
    taken.add(cell);
    shrubs.push([kind, round(p.x), round(p.z), round(size)]);
    return true;
  };
  const MIX = {
    paseo: [[BALL, 34], [BUSH, 24], [FLOWERS, 24], [ROSES, 18]], sombra: [[BUSH, 50], [BALL, 30], [FLOWERS, 20]], palmeras: [[OLEANDER, 34], [BALL, 34], [FLOWERS, 32]],
    barrio: [[BUSH, 44], [BALL, 24], [OLEANDER, 20], [FLOWERS, 12]],
    pinar: [[BUSH, 46], [LAVENDER, 34], [BROOM, 20]], seco: [[LAVENDER, 60], [BUSH, 40]], flores: [[ROSES, 34], [OLEANDER, 30], [FLOWERS, 36]],
  };
  const SIZE = [[0.7, 0.5], [0.8, 0.6], [1, 0.5], [0.8, 0.3], [0.8, 0.3], [0.8, 0.3], [0.8, 0.6]];
  const barred = islets.filter((s) => s.bars);
  for (const g of greens) {
    if (rural(g.poly[0])) continue;
    const groups = Math.min(90, Math.ceil(g.area / 26));
    for (let i = 0; i < groups; i += 1) {
      const c = { x: g.box.x0 + rnd() * (g.box.x1 - g.box.x0), z: g.box.z0 + rnd() * (g.box.z1 - g.box.z0) };
      const kind = choose(MIX[g.theme]);
      // Se plantan a corros de lo mismo.
      const n = kind === BALL || kind === OLEANDER ? 1 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 5);
      for (let k = 0; k < n; k += 1) {
        const p = { x: c.x + (rnd() - 0.5) * n * 0.7, z: c.z + (rnd() - 0.5) * n * 0.7 };
        const size = SIZE[kind][0] + rnd() * SIZE[kind][1];
        if (inside(p, g.poly) && toOutline(p, g.poly) > size * 0.5 + 0.25 && !barred.some((s) => inside(p, s.poly))) plant(kind, p, size);
      }
    }
  }
  // Corro de flores al pie de las palmeras, como en el paseo.
  for (const t of trees) {
    if (t.kind !== 'palm' || !green(t) || rnd() < 0.35) continue;
    const kind = rnd() < 0.6 ? FLOWERS : ROSES;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + rnd() * 0.3;
      const p = { x: t.x + Math.cos(a) * 1.05, z: t.z + Math.sin(a) * 1.05 };
      if (green(p)) plant(kind, p, 0.75 + rnd() * 0.2, 0.5);
    }
  }
  // Retamas y matas de la ladera y de los parques grandes.
  for (const w of [{ poly: slope }, { poly: country }, ...far.map((poly) => ({ poly, sparse: poly.sparse })), ...woods]) {
    const b = box(w.poly);
    const [x0, x1, z0, z1] = [Math.max(b.x0, bounds.x0 - 20), Math.min(b.x1, bounds.x1 + 60), Math.max(b.z0, bounds.z0 - 20), Math.min(b.z1, bounds.z1 + 20)];
    if (x1 <= x0 || z1 <= z0) continue;
    for (let i = 0; i < ((x1 - x0) * (z1 - z0)) / (w.sparse ? 170 : 70); i += 1) {
      const p = { x: x0 + rnd() * (x1 - x0), z: z0 + rnd() * (z1 - z0) };
      // En campo abierto bastan la mitad.
      if (inside(p, w.poly) && !(w.sparse && i % 2 && open(p))) plant(choose([[BUSH, 50], [BROOM, 34], [LAVENDER, 16]]), p, 0.8 + rnd() * 0.7, 1.2);
    }
  }

  // --------------------------------------------------------------------- setos
  const hedges = [];
  const line = (h, pts) => { if (pts.length > 1) hedges.push([h, ...pts.flatMap((p) => [round(p.x), round(p.z)])]); };
  const clear = (p) => !onRoad(p, 0.5) && !onLeisure(p, 1) && !onCrossing(p) && !onStairs(p, 0.8) && wallAt(p) > 0.5 && offPath(p, 1.7) && within(p, bounds, 30);
  for (const w of ways.filter((o) => o.tags.barrier === 'hedge')) {
    for (let i = 1; i < w.line.length; i += 1) {
      const [a, b] = [w.line[i - 1], w.line[i]];
      const n = Math.max(1, Math.ceil(dist(a, b) / 4));
      for (let k = 0; k < n; k += 1) {
        const at = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
        if ([0.05, 0.5, 0.95].every((t) => clear(at((k + t) / n)))) line(1.15, [at(k / n), at((k + 1) / n)]);
      }
    }
  }
  // Setos bajos recortados al borde de los parterres, con huecos para pasar.
  for (const g of greens) {
    if (g.area < 40 || rural(g.poly[0]) || (g.theme !== 'paseo' && hashOf(`seto${g.id}`) % 10 > 3)) continue;
    const ring = signedArea(g.poly) > 0 ? g.poly : [...g.poly].reverse();
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const len = dist(a, b);
      if (len < 4) return;
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      const at = (s) => ({ x: a.x + ux * s - uz * 0.5, z: a.z + uz * s + ux * 0.5 });
      for (let s = 1.2; s < len - 2.4; s += 7.6) {
        const e = Math.min(len - 1.2, s + 5.8);
        const probe = Array.from({ length: 7 }, (_, k) => at(s + ((e - s) * k) / 6));
        if (probe.every((p) => inside(p, g.poly) && clear(p) && spots(p).every((t) => dist(t, p) > 0.8))) line(0.5, [probe[0], probe[6]]);
      }
    });
  }

  // ------------------------------------------------------------------- farolas
  const busy = /^(primary|secondary|tertiary)(_link)?$/;
  const parks = [paseo, ...greens.map((g) => g.poly), ...woods.map((w) => w.poly)];
  for (const l of lamps) {
    const street = closest(l, streets(l));
    const toward = street.w ? round(Math.atan2(street.x - l.x, street.z - l.z), 1000) : 0;
    if (old(l)) {
      // En las calles estrechas del casco viejo el farol cuelga de la fachada, en la esquina.
      let best = null;
      for (const b of near(l)) {
        if (!b.style || b.style === 'rampart' || b.style === 'church') continue;
        b.poly.forEach((p, i) => {
          const q = b.poly[(i + 1) % b.poly.length];
          const at = toSegment(l, p, q);
          if (at.d < (best?.d ?? 2.6) && (b.seen?.[i] ?? 0) === 0 && dist(p, q) > 2.4) best = { ...at, p, q, b, i };
        });
      }
      if (best) {
        const { p, q, b, i } = best;
        const len = dist(p, q);
        const along = best.t * len;
        let s = along < 6 && along <= len - along ? 0.4 : len - along < 6 ? len - 0.4 : along;
        // Delante de una tienda, a un lado de su portada.
        const { notch } = b;
        if (notch?.edge === i && !notch.arcade && s > notch.from - 0.3 && s < notch.to + 0.3) s = notch.from > 0.8 ? notch.from - 0.4 : notch.to + 0.4;
        const spot = { x: p.x + ((q.x - p.x) * s) / len, z: p.z + ((q.z - p.z) * s) / len };
        const out = { x: (q.z - p.z) / len, z: (p.x - q.x) / len };
        const probe = { x: spot.x + out.x * 0.7, z: spot.z + out.z * 0.7 };
        if (!blocks.some((o) => o !== b && within(probe, o.box ?? box(o.poly)) && inside(probe, o.poly)) && !inside(probe, b.poly)) {
          Object.assign(l, pack(spot), { kind: 'mural', angle: round(Math.atan2(out.x, out.z), 1000) });
          continue;
        }
      }
      continue;
    }
    if (inside(l, paseo)) {
      if (hashOf(`${l.x}${l.z}`) % 5 < 3) Object.assign(l, { kind: 'doble', angle: round(-0.488, 1000) });
      continue;
    }
    if (parks.some((poly) => inside(l, poly) || toOutline(l, poly) < 2)) l.kind = 'globo';
    else if (street.w && street.d < 13 && (busy.test(street.w.tags.highway) || /Avenida|Ronda/.test(street.w.tags.name ?? ''))) Object.assign(l, { kind: 'avenida', angle: toward });
    else if (street.w) {
      const pick = hashOf(street.w.tags.name ?? 'calle') % 10;
      // El farol de fundición es del centro: en los barrios hay báculos y columnas de acero.
      if (Math.hypot(l.x - 330, l.z + 260) > 680) Object.assign(l, { kind: pick < 4 ? 'moderna' : 'avenida', angle: toward });
      else if (pick < 5) Object.assign(l, { kind: 'moderna', angle: toward });
      else if (pick < 7) l.kind = 'globo';
    } else l.kind = 'globo';
  }
  const count = (list, of) => Object.entries(list.reduce((n, o) => ({ ...n, [of(o)]: (n[of(o)] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`).join(', ');
  console.log(`árboles: ${count(trees, (t) => t.kind)}`);
  console.log(`farolas: ${count(lamps, (l) => l.kind ?? 'farol')}`);
  console.log(`${shrubs.length} arbustos y ${hedges.length} tramos de seto`);
  return { shrubs, hedges };
}
