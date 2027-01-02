import { rectPolygon, rotate, type Vec2 } from '../../core/geom';
import type { TerrainGrid, TerrainPatch } from '../terrain';
import type { SurfaceDef, WallDef } from '../zone';
import type { GateDef } from '../gates';

/**
 * La finca de una casa de lujo: un rectángulo llano con tapia. En sus ejes, +Z mira a la calle y el origen está en el
 * centro. Todo lo que va dentro se coloca en esos ejes y aquí se pasa al mapa.
 */
export interface Estate extends Vec2 {
  /** Propiedad, como en `src/estate`. */
  site: string;
  angle: number;
  w: number;
  d: number;
  /** Cota del suelo, ya allanado. */
  y: number;
}

/** De la finca al mapa. */
export const toMap = (e: Estate, x: number, z: number): Vec2 => {
  const p = rotate(x, z, e.angle);
  return { x: e.x + p.x, z: e.z + p.z };
};
export const toPlot = (e: Estate, x: number, z: number): Vec2 => rotate(x - e.x, z - e.z, -e.angle);
export const outline = (e: Estate): Vec2[] => rectPolygon(e.x, e.z, e.w, e.d, e.angle);
/** Dentro de la finca, o a menos de `margin` metros de ella. */
export function inPlot(e: Estate, x: number, z: number, margin = 0): boolean {
  const p = toPlot(e, x, z);
  return Math.abs(p.x) < e.w / 2 + margin && Math.abs(p.z) < e.d / 2 + margin;
}

/** Terreno de la finca, allanado, con un talud alrededor que acaba en el de la ciudad justo en el borde del recuadro. */
export function levelled(grid: TerrainGrid, e: Estate, margin = 3): TerrainPatch {
  const box = outline(e);
  const { cell } = grid;
  const low = (v: number, o: number): number => o + Math.floor((v - margin - o) / cell) * cell;
  const high = (v: number, o: number): number => o + Math.ceil((v + margin - o) / cell) * cell;
  const x0 = low(Math.min(...box.map((p) => p.x)), grid.x0);
  const x1 = high(Math.max(...box.map((p) => p.x)), grid.x0);
  const z0 = low(Math.min(...box.map((p) => p.z)), grid.z0);
  const z1 = high(Math.max(...box.map((p) => p.z)), grid.z0);
  const city = (x: number, z: number): number => {
    const [u, v] = [(x - grid.x0) / cell, (z - grid.z0) / cell];
    const [i, j] = [Math.min(grid.nx - 2, Math.floor(u)), Math.min(grid.nz - 2, Math.floor(v))];
    const [fu, fv] = [u - i, v - j];
    const h = (a: number, b: number): number => grid.heights[(j + b) * grid.nx + i + a]!;
    return (h(0, 0) * (1 - fu) + h(1, 0) * fu) * (1 - fv) + (h(0, 1) * (1 - fu) + h(1, 1) * fu) * fv;
  };
  const [nx, nz] = [x1 - x0 + 1, z1 - z0 + 1];
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) {
    const [x, z] = [x0 + i, z0 + j];
    const p = toPlot(e, x, z);
    const off = Math.hypot(Math.max(0, Math.abs(p.x) - e.w / 2 - 0.3), Math.max(0, Math.abs(p.z) - e.d / 2 - 0.3));
    const edge = Math.min(i, nx - 1 - i, j, nz - 1 - j);
    const t = off === 0 && edge > 0 ? 0 : off / (off + edge);
    heights[j * nx + i] = e.y + (city(x, z) - e.y) * (Number.isNaN(t) ? 1 : t);
  }
  return { x0, z0, x1, z1, cell: 1, nx, nz, heights };
}

/** Un tramo de tapia entre dos puntos de la finca. */
export const fence = (e: Estate, ax: number, az: number, bx: number, bz: number, high = 2.1, low = 1.4): WallDef => ({
  a: toMap(e, ax, az), b: toMap(e, bx, bz), thick: 0.3, y0: e.y - low, topA: e.y + high, topB: e.y + high, lime: high + 0.05, bare: true,
});

/** La tapia entera, con huecos para las cancelas de la calle. */
export function ringWall(e: Estate, gates: readonly { x: number; w: number }[], high?: number, low?: number): WallDef[] {
  const [w, d] = [e.w / 2, e.d / 2];
  const cuts = [-w, ...gates.flatMap((g) => [g.x - g.w / 2 - 0.4, g.x + g.w / 2 + 0.4]).sort((a, b) => a - b), w];
  const front = cuts.flatMap((a, i) => (i % 2 === 0 && cuts[i + 1]! - a > 0.1 ? [fence(e, a, d, cuts[i + 1]!, d, high, low)] : []));
  return [...front, fence(e, -w, -d, w, -d, high, low), fence(e, -w, -d, -w, d, high, low), fence(e, w, -d, w, d, high, low)];
}

export const gateAt = (e: Estate, x: number, gate: Omit<GateDef, 'x' | 'z' | 'angle' | 'y' | 'site'>): GateDef => ({ ...gate, ...toMap(e, x, e.d / 2), angle: e.angle, y: e.y, site: e.site });

/** Un solado rectangular de la finca. */
export const ground = (e: Estate, kind: SurfaceDef['kind'], x0: number, z0: number, x1: number, z1: number): SurfaceDef => ({ kind, poly: [toMap(e, x0, z0), toMap(e, x1, z0), toMap(e, x1, z1), toMap(e, x0, z1)] });

/** ¿Cae en alguna de las fincas? Se pregunta por cada árbol y matorral de la ciudad: sin crear nada, y de lejos se descarta con una resta. */
export function within(list: readonly Estate[], x: number, z: number, margin = 0): boolean {
  for (const e of list) {
    const reach = e.w + e.d + margin;
    if (Math.abs(x - e.x) < reach && Math.abs(z - e.z) < reach && inPlot(e, x, z, margin)) return true;
  }
  return false;
}
