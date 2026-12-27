/**
 * Quita los escalones de la calzada sin tocar su cuesta.
 *
 * `part` dice qué es cada nudo: 2, calzada; 1, acera y lo que hay hasta la
 * fachada; 0, no se toca. Un nudo solo se mueve hacia la media de los dos que
 * tiene enfrentados, así que una pendiente seguida, por fuerte que sea, se queda igual.
 */
export function smoothRoads(heights, nx, part) {
  const own = [[], [], []];
  part.forEach((kind, n) => { if (kind) own[kind].push(n); });
  const bends = (n, kind) => [1, nx].flatMap((k) => (part[n - k] >= kind && part[n + k] >= kind ? [(heights[n - k] + heights[n + k]) / 2 - heights[n]] : []));
  const count = () => own[2].reduce((sum, n) => sum + (bends(n, 0).some((d) => Math.abs(d) > 0.3) ? 1 : 0), 0);
  const before = count();
  const pass = (kind, least, most, turns) => {
    let live = own[kind];
    for (let turn = 0; turn < turns && live.length; turn += 1) {
      const next = new Set();
      for (const n of live) {
        const off = bends(n, least).filter((d) => Math.abs(d) > most);
        if (!off.length) continue;
        // Lo justo para que el quiebro baje del límite, y no más.
        heights[n] += off.reduce((sum, d) => sum + Math.sign(d) * (Math.abs(d) - most * 0.8), 0) / off.length * 0.6;
        for (const k of [0, 1, -1, nx, -nx]) if (part[n + k] === kind) next.add(n + k);
      }
      live = [...next];
    }
  };
  const old = Float64Array.from(heights);
  pass(2, 2, 0.1, 400);
  // La acera sube o baja con la calle que tiene al lado; dos nudos más allá ya no se nota.
  const moved = heights.map((h, n) => h - old[n]);
  for (const fade of [1, 0.6]) {
    const add = [];
    for (const n of own[1]) {
      if (moved[n]) continue;
      const near = [1, -1, nx, -nx, nx + 1, nx - 1, 1 - nx, -nx - 1].map((k) => n + k).filter((k) => fade === 1 ? part[k] === 2 : moved[k]);
      if (near.length) add.push([n, (near.reduce((sum, k) => sum + moved[k], 0) / near.length) * fade]);
    }
    for (const [n, by] of add) { moved[n] = by; heights[n] += by; }
  }
  // Con la calle ya llana, el bordillo que siga dando un salto se arrima a ella.
  for (let turn = 0; turn < 30; turn += 1) for (const n of own[2]) for (const k of [1, nx]) {
    const off = (heights[n - k] + heights[n + k]) / 2 - heights[n];
    if (Math.abs(off) <= 0.28) continue;
    const sides = [n - k, n + k].filter((o) => part[o] === 1);
    for (const o of sides) heights[o] -= Math.sign(off) * (Math.abs(off) - 0.24) * 2 / sides.length * 0.5;
  }
  return [before, count()];
}
