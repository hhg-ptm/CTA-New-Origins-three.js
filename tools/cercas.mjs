/**
 * Vallas que no salen de una linde del Catastro: las dibujadas en OpenStreetMap (`barrier=*`) y las de pistas, piscinas de
 * comunidad, parques infantiles, parques de perros y subestaciones. Qué lleva valla y de qué clase se comprobó mirando la
 * calle; lo que no se pudo ver no está. También, las fincas que se ven cerradas en la foto de fachada del Catastro y que
 * por su uso o su altura no se cerraban solas.
 */
/** Siguen a las de `lindes.mjs`, en el orden de `FENCES` de `src/world/fences.ts`. */
export const [SLATS, CAGE, RAILS, NET, WIRE, PALE, PLINTH, KERBED, CORTEN] = [10, 11, 12, 13, 14, 15, 16, 17, 18];
const GARAGE = 3;

const run = (text) => text.trim().split(/\s+/).map((p) => { const [x, z] = p.split(',').map(Number); return { x, z }; });
/** Vallas vistas a pie de calle y puestas a mano por su linde del Catastro, con las puertas donde están. Sustituyen a las que haya encima. */
const DRAWN = [
  // Facultad de Veterinaria, a la avenida de las Ciencias: murete de ladrillo con machones y barrotes, y el paso junto a la parada.
  [PLINTH, run('2715.6,-1037 2721.7,-1034 2742.3,-1076.7 2757,-1107.3 2760,-1113.7')],
  [PLINTH, run('2763,-1120 2773.4,-1141.6 2786.2,-1168.2 2805.7,-1208.7')],
  // Facultad de Empresa, Finanzas y Turismo: murete de hormigón y verja parda, con la entrada de la nacional y la de la calle.
  [KERBED, run('1606.8,-1306.1 1611.9,-1302.5 1637.2,-1284.5 1655.1,-1282 1665.3,-1280.8 1673.9,-1274.4 1680.1,-1270.1')],
  [KERBED, run('1687.4,-1264.6 1692.6,-1257.4 1698.3,-1255.1 1705.2,-1253.3 1714.2,-1252 1717.6,-1252.2 1721.2,-1253.6 1722.2,-1250.8 1743.4,-1261.4 1781,-1280.8 1796.6,-1288.6 1801.4,-1291 1809.4,-1298.5')],
  [KERBED, run('1816,-1297.9 1828.9,-1304 1849.2,-1310.1 1891.6,-1323.1 1911.2,-1329.2 1912.6,-1335.5')],
  // Chapa de acero corten del Palacio de Congresos: la explanada y la acera de la calle Irlanda.
  [CORTEN, run('-207.6,1010.8 -189.2,1013.9 -184.7,1016.5')], [CORTEN, run('-222,977 -225.5,988 -229.3,1000')],
  // Esquina del parque de la calle Londres: la verja llega hasta el machón y sigue un portón de dos hojas.
  [GARAGE, run('-847.5,288.9 -843.4,290.63')], [RAILS, run('-843.4,290.63 -839.7,292.18')],
];
/** Donde se vio que no hay ninguna: a poniente de la entrada de Enfermería. */
const BARE = [run('2724,-1031 2716,-1019 2703,-990 2696,-993 2713,-1033')];

/** Quita las que sobran y pone las de `DRAWN`. */
export function redraw(fences, { inside, toSegment, onRoad }) {
  const near = (p) => DRAWN.some(([, line]) => line.some((b, i) => i && toSegment(p, line[i - 1], b).d < 1.6));
  const left = fences.filter(([, x, z, dx, dz]) => { const p = { x: (x + dx / 2) / 100, z: (z + dz / 2) / 100 }; return !near(p) && !BARE.some((poly) => inside(p, poly)); });
  const made = DRAWN.flatMap(([kind, line]) => line.slice(1).map((b, i) => [kind, ...[line[i].x, line[i].z, b.x - line[i].x, b.z - line[i].z].map((v) => Math.round(v * 100))]));
  const over = made.filter(([, x, z, dx, dz]) => [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => onRoad({ x: (x + dx * t) / 100, z: (z + dz * t) / 100 }, 0)));
  console.log(`vallas a mano: ${made.length} tramos por ${fences.length - left.length} que se quitan; en calzada: ${JSON.stringify(over)}`);
  return [...left, ...made];
}

const refs = (text) => text.trim().split(/\s+/);

/** Bloques de pisos y edificios públicos con tapia y verja a la calle. */
const RAILED = refs(`
  3922801QD2732B 3718801QD2731H 3616705QD2731F 3616714QD2731F 3616709QD2731F 3922805QD2732B 3922804QD2732B 3922802QD2732B
  4828101QD2742H 4828103QD2742H 4727701QD2742F 4726801QD2742F 4601509QD2740B 5326101QD2752E 5225302QD2752E 5025505QD2752E
  5025503QD2752E 5025501QD2752E 5324002QD2752C 5215703QD2751E 5621501QD2752B 5818807QD2751H 5818806QD2751H 5818803QD2751H
  5815009QD2751F 5815008QD2751F 5815007QD2751F 6356703QD2765E 6356702QD2765E 6450201QD2765A 6310007QD2761A 6310005QD2761A
  6310004QD2761A 6103802QD2760C 6199506QD2669G 6552803QD2763B 6440501QD2764A
  2645303QD2724F 3929215QD2732H 4029916QD2742G 4326102QD2742E 4805201QD2740F 4503901QD2740D 4797201QD2649N 5421013QD2752A
  5297502QD2659E 5334002QD2753C 5525206QD2752F 5724007QD2752D 5815011QD2751F 5815010QD2751F 5711204QD2751B 5711209QD2751B
  6239513QD2763G 6135401QD2763E 6216008QD2761E 6216003QD2761E 6310011QD2761A 6543102QD2764D 6543103QD2764D 6740702QD2764B
  6639101QD2763B 6635010QD2763F 6631001QD2763B 6422001QD2762A 6622010QD2762B 6622009QD2762B 6620601QD2762B 6318013QD2761G
  6318006QD2761G 6511004QD2761A 7051446QD2775A 8335801QD2783E 8335802QD2783E 8335804QD2783E 8335813QD2783E 8335808QD2783E
  9029101QD2792G 8929901QD2782H 2240018QD2724A 3840101QD2734B 4426801QD2742E 4601503QD2740B 4828507QD2742H 5724001QD2752D
  6310009QD2761A 6100303QD2760A`);
/** Recintos cerrados con malla. */
const MESHED = refs(`
  2645301QD2724F 3336634QD2733E 3431701QD2733A 4530703QD2742H 6119006QD2761G 6356706QD2765E 6524032QD2762D 7349901QD2775A
  2246008QD2724E 2037004QD2723E 5813602QD2751D`);
/** Con tapia ciega. */
const WALLED = refs('5637108QD2753F 5637996QD2753H 6239504QD2763G');
/** Ya van con la valla de OpenStreetMap, o están abiertas aunque su uso diga otra cosa. */
const OPEN = new Set(refs('5329501QD2752G 8335805QD2783E 8335803QD2783E 6318002QD2761G 6122501QD2762C'));

const KINDS = new Map([...RAILED.map((id) => [id, 'block']), ...MESHED.map((id) => [id, 'yard']), ...WALLED.map((id) => [id, 'walled'])]);
export const lotKind = (id) => (OPEN.has(id) ? 'none' : KINDS.get(id));

/** Parques infantiles con su valla baja de tablillas de colores. */
const PICKETS = new Set([383271554, 390291356, 590570799, 590570802, 590788733]);
/** Parques y jardines con reja: calle Isla de la Gomera, calle Irlanda, Aguas Vivas y El Rodeo. */
const RAILED_PARKS = new Set([590721955, 654598035, 50436948, 424142204]);

const styleOf = ({ barrier, fence_type: type = '' }) => (barrier === 'guard_rail' ? 6 : /chain/.test(type) || barrier === 'yes' ? NET : type === 'wire' ? WIRE : RAILS);

/** Contorno a `off` metros por fuera (o por dentro, en negativo), con las esquinas a inglete. */
export function grown(poly, off) {
  const area = poly.reduce((n, p, i) => { const q = poly[(i + 1) % poly.length]; return n + p.x * q.z - q.x * p.z; }, 0);
  const s = area > 0 ? 1 : -1;
  const ring = poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(p.x - q.x, p.z - q.z) > 0.05; });
  const normal = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z); return { x: ((b.z - a.z) / l) * s, z: (-(b.x - a.x) / l) * s }; };
  return ring.map((p, i) => {
    const m = normal(ring[(i - 1 + ring.length) % ring.length], p);
    const n = normal(p, ring[(i + 1) % ring.length]);
    const k = off / Math.max(0.35, 1 + m.x * n.x + m.z * n.z);
    return { x: p.x + (m.x + n.x) * k, z: p.z + (m.z + n.z) * k };
  });
}

const STEP = 0.5;
/**
 * `barred` dice si en un punto no cabe una valla y `along`, lo lejos que queda de la calle. No se dobla la que ya haya
 * a menos de 1,2 m. A un recinto que se quede sin hueco se le abre la puerta por el lado de la calle.
 */
export function enclose(done, { ways, courts, pools, dist, inside, closed, barred, along, lotAt }) {
  const cell = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  const taken = new Map();
  const mark = ([, x, z, dx, dz]) => {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 60));
    for (let i = 0; i <= n; i += 1) {
      const p = { x: (x + (dx * i) / n) / 100, z: (z + (dz * i) / n) / 100 };
      const key = cell(p.x, p.z);
      (taken.get(key) ?? taken.set(key, []).get(key)).push(p);
    }
  };
  done.forEach(mark);
  const doubled = (p) => [-4, 0, 4].some((i) => [-4, 0, 4].some((j) => (taken.get(cell(p.x + i, p.z + j)) ?? []).some((q) => dist(p, q) < 1.2)));
  const out = [];
  const tally = {};
  const put = (name, kind, line, { gate = 0, free = () => false } = {}) => {
    const spots = [];
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1], line[i]];
      const len = dist(a, b);
      const n = Math.max(1, Math.round(len / STEP));
      for (let k = 0; k < n; k += 1) {
        const at = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
        const mid = at((k + 0.5) / n);
        spots.push({ from: at(k / n), to: at((k + 1) / n), mid, side: i, ok: !free(mid) && !barred(mid) && !doubled(mid) });
      }
    }
    // Si ya hay por dónde entrar, no se abre más.
    let hole = 0;
    let widest = 0;
    for (const s of spots) { hole = s.ok || doubled(s.mid) ? 0 : hole + STEP; widest = Math.max(widest, hole); }
    if (gate && widest < 1) {
      const n = Math.ceil(gate / STEP);
      const best = spots.map((s, i) => ({ i, d: along(s.mid) })).filter(({ i }) => { const s = spots.slice(i - 1, i + n + 1); return i > 0 && s.length === n + 2 && s.every((o) => o.side === spots[i].side && o.ok); }).sort((p, q) => p.d - q.d)[0];
      if (best) for (let k = 0; k < n; k += 1) spots[best.i + k].ok = false;
    }
    const fresh = [];
    for (let i = 0; i < spots.length;) {
      if (!spots[i].ok) { i += 1; continue; }
      let e = i;
      while (e + 1 < spots.length && spots[e + 1].ok && spots[e + 1].side === spots[i].side) e += 1;
      const [a, b] = [spots[i].from, spots[e].to];
      // Un retal suelto no cierra nada.
      const joined = spots[i - 1]?.ok || spots[e + 1]?.ok;
      if (dist(a, b) > (joined ? 0.2 : 1.4)) fresh.push([kind, ...[a.x, a.z, b.x - a.x, b.z - a.z].map((n) => Math.round(n * 100))]);
      i = e + 1;
    }
    fresh.forEach(mark);
    out.push(...fresh);
    tally[name] = (tally[name] ?? 0) + fresh.reduce((n, [, , , dx, dz]) => n + Math.hypot(dx, dz) / 100, 0);
  };
  const loop = (poly) => [...poly, poly[0]];
  for (const w of ways) if (/^(fence|guard_rail|yes)$/.test(w.tags.barrier ?? '') && w.line.length > 1) put('osm', styleOf(w.tags), w.line, { gate: closed(w) ? 3 : 0 });
  for (const w of ways) {
    if (!closed(w)) continue;
    const ring = w.line.slice(0, -1);
    if (PICKETS.has(w.id)) put('infantiles', SLATS, loop(ring), { gate: 1.5 });
    else if (RAILED_PARKS.has(w.id)) put('parques', RAILS, loop(ring), { gate: 3 });
    else if (w.tags.leisure === 'dog_park') put('perros', NET, loop(ring), { gate: 1.5 });
    else if (w.tags.power === 'substation') put('subestaciones', RAILS, loop(ring), { gate: 3.5 });
  }
  const middle = (poly) => ({ x: poly.reduce((n, p) => n + p.x, 0) / poly.length, z: poly.reduce((n, p) => n + p.z, 0) / poly.length });
  const cages = courts.filter((c) => !/patines|atletismo|pista/.test(c.kind)).map((c) => ({ c, ring: grown(c.poly, c.kind === 'futbol' ? 2.5 : 1.3) }));
  for (const { c, ring } of cages) {
    // En los patios de los colegios las pistas van sueltas: lo cerrado es el colegio.
    if (lotAt(middle(c.poly)) === 'school') continue;
    // Las que van juntas comparten la jaula.
    const free = (p) => cages.some((o) => o.c !== c && Math.hypot(o.c.x - p.x, o.c.z - p.z) < 90 && inside(p, o.ring));
    put(c.kind === 'futbol' ? 'campos' : 'pistas', c.kind === 'futbol' ? 5 : CAGE, loop(ring), { gate: 1.5, free });
  }
  const baths = pools.filter((p) => p.kind === 'piscina' && !/^(home|rural)$/.test(lotAt(middle(p.poly)) ?? '')).map((p) => ({ p, ring: grown(p.poly, 2.4) }));
  for (const { p, ring } of baths) put('piscinas', PALE, loop(ring), { gate: 1.5, free: (q) => baths.some((o) => o.p !== p && dist(o.ring[0], q) < 120 && inside(q, o.ring)) });
  console.log('vallas:', Object.entries(tally).map(([k, n]) => `${k} ${Math.round(n)} m`).join(', '));
  return out;
}
