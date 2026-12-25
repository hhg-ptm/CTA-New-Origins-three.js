/**
 * Lo que hay en las aceras y no es ni banco ni farola: contenedores, buzones, fuentes y badenes. Los buzones, las fuentes,
 * los badenes y parte de los contenedores están en OpenStreetMap; el resto se reparte ocupando plazas en línea,
 * cada ochenta o noventa metros, que es como se ven en la calle.
 *
 * Cada pieza es `[clase, x, z, rumbo en milésimas, ancho en centímetros]`, en el orden de `FIXTURES` de `src/world/fixtures.ts`.
 */
export function furnish({ nodes, roads, bays, within, bounds, dist, gridOf, toSegment, onRoad, builtAt, wallNear, onCrossing, inBarrio, rural, zebras }) {
  const out = [];
  const push = (kind, p, angle, wide = 0) => out.push([kind, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, Math.round(angle * 1000), Math.round(wide * 100)]);
  const segments = gridOf(roads.flatMap((w) => w.line.slice(1).map((b, i) => ({ w, a: w.line[i], b }))), (s) => [s.a, s.b], 30);
  const street = (p) => segments(p).map((s) => ({ ...s, d: toSegment(p, s.a, s.b).d })).sort((m, n) => m.d - n.d)[0];
  const count = [0, 0, 0, 0, 0];

  const groups = [];
  const nearBay = gridOf(bays, (b) => [b], 8);
  const single = (b) => !nearBay(b).some((o) => o !== b && dist(o, b) < 3.4);
  const gone = new Set();
  const place = (b) => { groups.push(b); gone.add(b); push(0, b, b.heading); count[0] += 1; };
  const wanted = nodes.filter((n) => n.tags.amenity === 'recycling' && within(n, bounds, -4));
  for (const n of wanted) {
    const bay = nearBay(n).concat(bays.filter((b) => Math.abs(b.x - n.x) < 22 && Math.abs(b.z - n.z) < 22)).filter((b) => !gone.has(b) && single(b)).sort((a, b) => dist(a, n) - dist(b, n))[0];
    if (bay && dist(bay, n) < 22) place(bay);
  }
  for (const b of bays) {
    if (gone.has(b) || !single(b) || (rural(b) && !inBarrio(b)) || groups.some((g) => dist(g, b) < 85)) continue;
    place(b);
  }
  for (let i = bays.length - 1; i >= 0; i -= 1) if (gone.has(bays[i])) bays.splice(i, 1);

  for (const n of nodes) {
    if (!within(n, bounds, -4)) continue;
    const kind = n.tags.amenity === 'post_box' ? 1 : n.tags.amenity === 'drinking_water' ? 2 : null;
    if (kind !== null) {
      if (onRoad(n, 0.4) || builtAt(n) || wallNear(n, 0.35) || onCrossing(n)) continue;
      const s = street(n);
      push(kind, n, s ? Math.atan2(s.a.x + (s.b.x - s.a.x) / 2 - n.x, s.a.z + (s.b.z - s.a.z) / 2 - n.z) : 0);
      count[kind] += 1;
    }
    if (/^(bump|hump|table)$/.test(n.tags.traffic_calming ?? '')) {
      const s = street(n);
      if (!s || s.d > 1.5 || onCrossing(n)) continue;
      push(3, n, Math.atan2(s.b.x - s.a.x, s.b.z - s.a.z), s.w.left + s.w.right);
      count[3] += 1;
    }
  }
  // La señal de paso, a la derecha según se llega; en los de doble sentido, una a cada lado.
  for (const z of zebras) {
    if (z.lit) continue;
    const s = street(z);
    for (const side of s && !s.w.both ? [1] : [1, -1]) {
      const [ux, uz] = [Math.sin(z.angle) * side, Math.cos(z.angle) * side];
      const off = (side > 0 ? z.right : z.left) + 0.95;
      const p = { x: z.x - uz * off - ux * 2.7, z: z.z + ux * off - uz * 2.7 };
      if (!within(p, bounds, -4) || onRoad(p, 0.25) || builtAt(p) || wallNear(p, 0.6) || onCrossing(p)) continue;
      push(4, p, Math.atan2(-ux, -uz));
      count[4] += 1;
    }
  }
  console.log('señales de paso', count[4], 'contenedores', count[0], 'buzones', count[1], 'fuentes', count[2], 'badenes', count[3]);
  return out;
}
