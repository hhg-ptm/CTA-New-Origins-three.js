import { pointInPolygon, type Vec2 } from '../../core/geom';
import type { TerrainGrid, TerrainPatch } from '../terrain';
import type { ShrubDef, SurfaceDef, TreeDef, WallDef } from '../zone';

/**
 * La cumbre de la Montaña a medio metro de detalle. La malla de la ciudad va de 4 en 4 m y convertía cada muro de
 * contención en una rampa. Las plantas son las del mapa; las cotas de la carretera y de la explanada, las del modelo del
 * IGN; los muros, la rampa y el paseo, lo que se ve a pie de calle.
 */
const at = (list: readonly (readonly [number, number])[]): Vec2[] => list.map(([x, z]) => ({ x, z }));

/** Explanada: un plano que sube hacia el santuario. */
export const ESPLANADE = at([[2302.7, 776.8], [2287.8, 770.2], [2279.2, 769], [2270.4, 769], [2259.9, 785.4], [2258, 789.2], [2260.6, 793.6], [2267, 795.2], [2266.9, 803], [2269.1, 809.4], [2280.6, 803.8], [2286.6, 797], [2292, 803], [2296, 799], [2291.5, 790.5], [2292.5, 789], [2297, 786.3], [2301.4, 786.7], [2304, 783.3], [2306.3, 779.6], [2304, 777.7]]);
/** Su muro de poniente, del templete a la rampa. */
const WEST = at([[2270.4, 769], [2259.9, 785.4], [2258, 789.2], [2260.6, 793.6]]);
/** Murete del norte, hasta donde llega el camino. */
const NORTH = at([[2304.1, 777.8], [2302.7, 776.8], [2287.8, 770.2], [2279.2, 769], [2277.4, 769]]);
const plane = (x: number, z: number): number => 139.2 + 0.075 * (x - 2276) + 0.115 * (z - 782);

/** Lado de levante de la explanada: no lleva muro, cae en talud hacia el arbolado y la peña. */
const EAST = at([[2304, 777.7], [2306.3, 779.6], [2304, 783.3], [2301.4, 786.7], [2297, 786.3], [2292.5, 789], [2291.5, 790.5], [2296, 799]]);
/** Camino de losas que sube del monte a la esquina de la explanada, con su cota. */
const PATH: readonly (readonly [number, number, number])[] = [[2304.9, 778.4, 140.9], [2304.6, 773, 138.2], [2302.4, 770.2, 136.6], [2300.3, 768.6, 135.6], [2296, 763, 134.4]];
export const PATH_LINE = PATH.map(([x, z]) => ({ x, z }));
const pathAt = (p: Vec2): number => {
  const { i, t } = nearest(p, PATH_LINE);
  return PATH[i]![2] + (PATH[i + 1]![2] - PATH[i]![2]) * t;
};
/** Nudos de la malla de la ciudad que recogían el canto de la explanada y dejaban una joroba en la ladera. */
const LEVELLED: ReadonlyMap<string, number> = new Map([['2300,772', 137.6], ['2304,772', 137.4], ['2304,776', 139.2], ['2308,776', 136.8], ['2308,772', 135.2]]);

/** Rampa de adoquín que baja de la explanada a la carretera: borde de fuera, borde de dentro y cota. */
const RAMP: readonly (readonly [number, number, number, number, number])[] = [
  [2260.6, 793.6, 2267, 795.2, 139.5], [2262, 803, 2266.3, 803, 139.1], [2262.8, 810, 2266.4, 810, 138.1], [2264.2, 816.5, 2267.3, 816, 137.2],
  [2266, 823, 2268.8, 822.6, 136.3], [2269.7, 829.5, 2272.4, 828, 135.6], [2273.7, 835.2, 2276.6, 833.3, 135.1], [2277.3, 839.7, 2281, 837.5, 134.8],
];
const OUTER = RAMP.map(([x, z]) => ({ x, z }));
const INNER = RAMP.map(([, , x, z]) => ({ x, z }));
export const RAMP_POLY = [...OUTER, ...[...INNER].reverse()];
/** Paseo de losas pegado a la fachada de poniente, hasta el arco. */
export const WALK = at([[2267, 798], [2266.3, 803], [2266.4, 810], [2267.3, 816], [2268.8, 822.6], [2272.2, 818.8], [2270, 814.3], [2269.1, 809.4], [2269, 798]]);
/** Borde de la calzada por el lado del monte, y su acera. */
const KERB = at([[2242, 760], [2245, 768], [2248, 774], [2251, 781], [2253, 786], [2257, 800], [2259, 810], [2261, 816], [2264, 825], [2267, 831], [2270, 834], [2274, 839], [2281, 845]]);
/** Lo que queda del lado del monte. */
const MOUNTAIN = [...KERB, ...at([[2330, 860], [2330, 740], [2242, 740]])];
const PAVEMENT_M = 2.2;

/** Peñas de cuarcita: la del Sagrado Corazón y la que asoma junto a la portada. Contorno y alto. */
export const CRAGS: readonly { poly: Vec2[]; high: number }[] = [
  { poly: at([[2293.8, 791], [2295, 794], [2298.2, 799.4], [2300, 804], [2303, 808.6], [2305.2, 807.4], [2302.4, 804.8], [2306.4, 799.6], [2305, 793], [2303, 789.4], [2297.6, 788.4]]), high: 3 },
  { poly: at([[2281.3, 805], [2284.2, 802.4], [2286.3, 803.9], [2290.3, 809.3], [2293.4, 813.8], [2292.6, 814.8], [2287.6, 810.6], [2286.2, 812], [2282, 808.4]]), high: 2.8 },
];

const AREA = { x0: 2236, z0: 744, x1: 2316, z1: 860 };
const FINE = 0.5;

/** Distancia a una línea, y el punto más cercano. */
function nearest(p: Vec2, line: readonly Vec2[]): { d: number; q: Vec2; i: number; t: number } {
  const best = { d: Infinity, q: { x: line[0]!.x, z: line[0]!.z }, i: 0, t: 0 };
  for (let i = 0; i + 1 < line.length; i += 1) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const ux = b.x - a.x;
    const uz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ux + (p.z - a.z) * uz) / (ux * ux + uz * uz)));
    const x = a.x + ux * t;
    const z = a.z + uz * t;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d >= best.d) continue;
    best.d = d;
    best.q.x = x;
    best.q.z = z;
    best.i = i;
    best.t = t;
  }
  return best;
}
const ring = (poly: readonly Vec2[]): Vec2[] => [...poly, poly[0]!];
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Relieve de la roca: lajas inclinadas y grietas. */
function crust(x: number, z: number): number {
  const lie = x * 0.82 + z * 0.57;
  const across = z * 0.82 - x * 0.57;
  const slab = Math.abs((((lie * 0.32 + Math.sin(across * 0.5) * 0.35) % 1) + 1) % 1 - 0.5);
  return slab * 1.3 + Math.sin(x * 1.9 + Math.sin(z * 1.3)) * 0.16 + Math.sin(z * 2.3 + x * 0.7) * 0.14;
}

const RAMP_LINE = RAMP.map(([x0, z0, x1, z1]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }));
const rampAt = (p: Vec2): number => {
  const { i, t } = nearest(p, RAMP_LINE);
  return RAMP[i]![4] + (RAMP[i + 1]![4] - RAMP[i]![4]) * t;
};
const walkAt = (p: Vec2): number => (p.z < 809 ? plane(p.x, p.z) : plane(p.x, 809) + (p.z - 809) * 0.055);

/** Malla fina de la cumbre sobre la de la ciudad. */
export function summitPatch(grid: TerrainGrid): TerrainPatch {
  const city = (x: number, z: number): number => {
    const [u, v] = [(x - grid.x0) / grid.cell, (z - grid.z0) / grid.cell];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [fu, fv] = [u - i, v - j];
    const h = (a: number, b: number): number => LEVELLED.get(`${grid.x0 + (i + a) * grid.cell},${grid.z0 + (j + b) * grid.cell}`) ?? grid.heights[(j + b) * grid.nx + i + a]!;
    return (h(0, 0) * (1 - fu) + h(1, 0) * fu) * (1 - fv) + (h(0, 1) * (1 - fu) + h(1, 1) * fu) * fv;
  };
  /** Con el talud de levante y el camino. */
  const coarse = (x: number, z: number): number => {
    const p = { x, z };
    let y = city(x, z);
    if (x < 2288) return y;
    const edge = nearest(p, EAST);
    if (edge.d < 6) y += (plane(edge.q.x, edge.q.z) - y) * (1 - smooth((edge.d - 0.8) / 5));
    const way = nearest(p, PATH_LINE);
    if (way.d < 4.5) y += (pathAt(p) - y) * (1 - smooth((way.d - 1.9) / 2.4)) * smooth((p.z - 763) / 4);
    return y;
  };
  const highs = [ESPLANADE, RAMP_POLY, WALK].map(ring);
  /** Ladera sin el escalón del muro, que la malla de la ciudad reparte por los dos lados. */
  const hill = (p: Vec2): number => {
    let q = p;
    for (const poly of highs) {
      const n = nearest(q, poly);
      if (n.d < 4.5 && n.d > 0.01) q = { x: q.x + ((q.x - n.q.x) / n.d) * (4.5 - n.d), z: q.z + ((q.z - n.q.z) / n.d) * (4.5 - n.d) };
    }
    return coarse(q.x, q.z);
  };
  const height = (x: number, z: number): number => {
    const p = { x, z };
    const outer = nearest(p, OUTER);
    // El salto cabe dentro del muro: el escalón va de un nudo a otro y, sin ese margen, asomaría por fuera.
    if (pointInPolygon(x, z, ESPLANADE) && nearest(p, WEST).d > 0.2 && nearest(p, NORTH).d > 0.2) return plane(x, z);
    if (pointInPolygon(x, z, WALK)) return walkAt(p);
    if (pointInPolygon(x, z, RAMP_POLY) && outer.d > 0.2) return rampAt(p);
    for (const { poly, high } of CRAGS) if (pointInPolygon(x, z, poly)) return coarse(x, z) + (high + crust(x, z)) * smooth(nearest(p, ring(poly)).d / 1.5);
    const road = nearest(p, KERB);
    const off = pointInPolygon(x, z, MOUNTAIN) ? road.d : -road.d;
    if (off < -3) return coarse(x, z);
    // Entre la rampa y la casa, un ribazo; al norte y a levante de la explanada, la ladera tal cual.
    if (z > 818 && nearest(p, INNER).d < outer.d) return Math.max(coarse(x, z), rampAt(p) + 0.5 * smooth(nearest(p, INNER).d));
    if (x > 2268 && z > 794) return coarse(x, z);
    // La calzada, llana de lado a lado: la cota de tres metros adentro.
    const [a, b] = [KERB[road.i]!, KERB[road.i + 1]!];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const deck = off < 14 ? coarse(road.q.x - ((b.z - a.z) / len) * 3, road.q.z + ((b.x - a.x) / len) * 3) : null;
    // Entre la acera y el muro de la rampa, a la altura de la acera.
    if (deck !== null && z > 794) return deck;
    if (deck === null) return hill(p) + crust(x, z) * smooth((nearest(p, ring(ESPLANADE)).d - 0.4) / 1.5) * 0.5;
    if (off < PAVEMENT_M + 0.2) return deck;
    const up = off - PAVEMENT_M - 0.2;
    const slope = Math.min(hill(p), deck + up * 1.7);
    const wild = smooth(up / 1.5) * smooth((nearest(p, ring(ESPLANADE)).d - 0.4) / 1.5);
    return Math.max(slope, Math.min(deck, coarse(x, z))) + crust(x, z) * wild * (x < 2262 ? 1.5 : 0.5);
  };
  const nx = Math.round((AREA.x1 - AREA.x0) / FINE) + 1;
  const nz = Math.round((AREA.z1 - AREA.z0) / FINE) + 1;
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) {
    const [x, z] = [AREA.x0 + i * FINE, AREA.z0 + j * FINE];
    // En la orilla empalma con la malla de la ciudad.
    const k = smooth(Math.min(x - AREA.x0, AREA.x1 - x, z - AREA.z0, AREA.z1 - z) / 5);
    heights[j * nx + i] = k > 0 ? coarse(x, z) * (1 - k) + height(x, z) * k : coarse(x, z);
  }
  return { ...AREA, cell: FINE, nx, nz, heights };
}

/** Suelo de la cumbre: monte, y encima lo que de verdad está enlosado. Va debajo del asfalto. */
export const SUMMIT_GROUND: readonly SurfaceDef[] = [
  // Alrededor del bar no hay acera: es monte.
  { kind: 'field', poly: at([[2300, 806], [2318, 789], [2334, 806], [2322, 830], [2311, 821]]) },
  { kind: 'field', poly: [...KERB.map((p) => ({ x: p.x - 1, z: p.z })), ...at([[2289, 846], [2300, 836], [2300, 826], [2318, 830], [2330, 812], [2320, 790], [2306.5, 779], [2303, 779], [2300, 772], [2293, 764], [2281, 746], [2275, 738], [2262, 740]])] },
  { kind: 'paving', poly: [...KERB, ...KERB.map((p, i) => {
    const [a, b] = [KERB[Math.max(0, i - 1)]!, KERB[Math.min(KERB.length - 1, i + 1)]!];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: p.x + ((b.z - a.z) / len) * PAVEMENT_M, z: p.z - ((b.x - a.x) / len) * PAVEMENT_M };
  }).reverse()] },
  { kind: 'slabs', poly: at([[2263, 726], [2265, 728], [2270, 733], [2275, 738], [2278, 741], [2281, 746], [2290, 759], [2293, 764], [2298, 770], [2301, 772], [2302, 773], [2303, 776], [2303, 779], [2307, 778], [2307, 775], [2305, 770], [2303, 769], [2301, 767], [2296, 761], [2293, 757], [2284, 744], [2281, 739], [2277, 736], [2272, 731], [2268, 725], [2265, 724]]) },
  { kind: 'cobble', poly: [...RAMP_POLY.slice(0, 8), { x: 2280, z: 843 }, { x: 2283.5, z: 841 }, ...RAMP_POLY.slice(8)] },
  { kind: 'slabs', poly: WALK },
];

/** Tapias que el mapa trae sin distinguir lo alto de lo bajo: las sustituyen las de abajo. La escalinata del monte conserva las suyas. */
export const oldWall = ({ a }: WallDef): boolean => a.x > 2256 && a.x < 2303.8 && a.z > 768 && a.z < 846;

/** Muros de contención: de mampostería por fuera, con pretil encalado. */
export function summitWalls(grid: TerrainGrid): WallDef[] {
  const patch = summitPatch(grid);
  const ground = (x: number, z: number): number => patch.heights[Math.round((z - patch.z0) / FINE) * patch.nx + Math.round((x - patch.x0) / FINE)]!;
  const walls: WallDef[] = [];
  const run = (line: readonly Vec2[], inside: (p: Vec2) => number, up: number, extra: Partial<WallDef>): void => {
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(len / 2.5));
      const [nx, nz] = [(b.z - a.z) / len, -(b.x - a.x) / len];
      for (let k = 0; k < n; k += 1) {
        const [p, q] = [k, k + 1].map((t) => ({ x: a.x + ((b.x - a.x) * t) / n, z: a.z + ((b.z - a.z) * t) / n })) as [Vec2, Vec2];
        const low = Math.min(...[p, q].flatMap((o) => [-1.2, 1.2].map((d) => ground(o.x + nx * d, o.z + nz * d))));
        walls.push({ a: p, b: q, thick: 0.8, y0: low - 0.8, topA: inside(p) + up, topB: inside(q) + up, bare: true, ...extra });
      }
    }
  };
  const level = (p: Vec2): number => plane(p.x, p.z);
  // Poniente: del templete a la rampa, y la rampa hasta la carretera.
  run(WEST, level, 0.95, { lime: 0.95, thick: 1.05 });
  run(OUTER, rampAt, 0.95, { lime: 0.95, thick: 1.05 });
  // El paseo sobre la rampa, con pasamanos.
  run([{ x: 2267, z: 798 }, ...INNER.slice(1, 5)], walkAt, 0.85, { lime: 0.85, rail: true });
  run(INNER.slice(4), rampAt, 0.9, { lime: 0.9 });
  // Norte: murete de piedra.
  run(NORTH, level, 0.7, { thick: 1.05 });
  // Pretil del camino, donde remata arriba.
  run(at([[2306.5, 775], [2304.5, 770.3], [2303.1, 769.3], [2300.02, 767.52]]), pathAt, 0.6, { thick: 0.35 });
  return walls;
}

/** Recuadro de la cumbre: el resto de la ciudad se descarta sin medir nada. */
const TOP = [ESPLANADE, RAMP_POLY, WALK, ...CRAGS.map((c) => c.poly), PATH_LINE].flat().reduce((b, p) => ({ x0: Math.min(b.x0, p.x - 3), x1: Math.max(b.x1, p.x + 3), z0: Math.min(b.z0, p.z - 3), z1: Math.max(b.z1, p.z + 3) }), { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity });

/** ¿Está en una rampa, un paseo o una peña de la cumbre? Ahí sobran árboles y piedras sueltas. */
export const onSummit = ({ x, z }: Vec2): boolean => x > TOP.x0 && x < TOP.x1 && z > TOP.z0 && z < TOP.z1 && ([ESPLANADE, RAMP_POLY, WALK, ...CRAGS.map((c) => c.poly)].some((poly) => pointInPolygon(x, z, poly) || (x > 2255 && x < 2310 && z > 765 && z < 846 && nearest({ x, z }, ring(poly)).d < 0.8)) || nearest({ x, z }, PATH_LINE).d < 2.6);

/** Al pie del muro no hay más árboles que los cipreses. */
export const underWall = ({ x, z }: Vec2): boolean => x > 2254 && x < 2263 && z > 784 && z < 808;

/** Los tres cipreses al pie del muro. */
export const SUMMIT_TREES: readonly TreeDef[] = [[2256.8, 792.4, 0.8], [2258.4, 796.6, 0.85], [2259.8, 801, 0.78]].map(([x, z, size], i) => ({ id: 199000 + i, kind: 'cypress', x: x!, z: z!, size: size! }));

/** Bloques de cuarcita de la ladera que mira a la ciudad. */
export const SUMMIT_ROCKS: readonly ShrubDef[] = [
  [2250.5, 764, 2.6], [2253.4, 768.6, 3], [2256.6, 771.4, 2.4], [2254.8, 775.2, 3.1], [2257, 780.4, 2.6], [2261.8, 776.6, 2.2], [2255.6, 785.2, 2.5], [2262.4, 769.4, 2.8], [2258.6, 764.8, 2.4], [2266.8, 765.4, 2.6], [2247.6, 757.4, 2.4], [2254, 758.6, 2.7],
].map(([x, z, size]) => ({ kind: 'rock', x: x!, z: z!, size: size! }));
