import { rotate } from '../core/geom';

/** Malla regular de alturas. Es el formato al que se convertirá el MDT del IGN. */
export interface TerrainGrid {
  x0: number;
  z0: number;
  cell: number;
  nx: number;
  nz: number;
  heights: Float32Array;
  /** Recuadros con más detalle; casan con los nudos de la malla y en la orilla dan su misma cota. */
  patches?: readonly TerrainPatch[];
}

export interface TerrainPatch extends Omit<TerrainGrid, 'patches'> {
  x1: number;
  z1: number;
}

/** La malla que manda en un punto. */
export function finest(grid: TerrainGrid, x: number, z: number): TerrainGrid {
  if (grid.patches) for (const p of grid.patches) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p;
  return grid;
}

/** Escalinata: rectángulo girado que baja hacia +Z local, de `yTop` a `yBottom`. */
/** Lo que vuela cada huella sobre la siguiente. */
export const NOSING = 0.035;

export interface StepsDef {
  x: number;
  z: number;
  angle: number;
  width: number;
  length: number;
  yTop: number;
  yBottom: number;
  count: number;
}

/** Explanada girada con el suelo a su propia cota. */
export interface Plot {
  x: number;
  z: number;
  w: number;
  d: number;
  angle: number;
  y: number;
}

export function gridFromFunction(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  cell: number,
  height: (x: number, z: number) => number,
): TerrainGrid {
  const nx = Math.round((x1 - x0) / cell) + 1;
  const nz = Math.round((z1 - z0) / cell) + 1;
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) heights[j * nx + i] = height(x0 + i * cell, z0 + j * cell);
  }
  return { x0, z0, cell, nx, nz, heights };
}

/** Lado de los cuadros del índice de escalinatas y holgura con la que se buscan. */
const PATCH = 8;
const PATCH_MARGIN = 3;

/** Altura del suelo: malla del terreno más escalinatas exactas encima. */
export class Terrain {
  readonly grid: TerrainGrid;
  readonly steps: readonly StepsDef[];

  /** Explanadas con su propia cota, por los cuadros que tocan. */
  private readonly plots = new Map<number, Plot[]>();

  constructor(grid: TerrainGrid, steps: readonly StepsDef[] = [], plots: readonly Plot[] = []) {
    this.grid = grid;
    this.steps = steps;
    for (const p of plots) {
      const r = Math.hypot(p.w, p.d) / 2;
      for (let i = Math.floor((p.x - r) / PATCH); i <= Math.floor((p.x + r) / PATCH); i += 1) for (let j = Math.floor((p.z - r) / PATCH); j <= Math.floor((p.z + r) / PATCH); j += 1) {
        const key = i * 65536 + j;
        this.plots.set(key, [...(this.plots.get(key) ?? []), p]);
      }
    }
  }

  /** Cota de la explanada que hay en un punto, o `null`. */
  private plotAt(x: number, z: number): number | null {
    if (this.plots.size === 0) return null;
    for (const p of this.plots.get(Math.floor(x / PATCH) * 65536 + Math.floor(z / PATCH)) ?? []) {
      const q = rotate(x - p.x, z - p.z, -p.angle);
      if (Math.abs(q.x) <= p.w / 2 && Math.abs(q.z) <= p.d / 2) return p.y;
    }
    return null;
  }

  /** Altura sin escalinatas. */
  baseHeightAt(x: number, z: number): number {
    return this.plotAt(x, z) ?? this.gridHeightAt(x, z);
  }

  /** Altura de la malla a secas: la usa la malla visible del terreno. */
  gridHeightAt(x: number, z: number): number {
    const { x0, z0, cell, nx, nz, heights } = finest(this.grid, x, z);
    const u = Math.max(0, Math.min(nx - 1.0001, (x - x0) / cell));
    const v = Math.max(0, Math.min(nz - 1.0001, (z - z0) / cell));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const k = j * nx + i;
    const near = heights[k]! * (1 - fu) + heights[k + 1]! * fu;
    const far = heights[k + nx]! * (1 - fu) + heights[k + nx + 1]! * fu;
    return near * (1 - fv) + far * fv;
  }

  /**
   * Altura del suelo tal como se dibuja, en dos triángulos por celda. En una cuesta torcida
   * se separa varios centímetros de la suavizada: la pintura de la calle se apoya en esta.
   */
  drawnHeightAt(x: number, z: number): number {
    const plot = this.plotAt(x, z);
    if (plot !== null) return plot;
    const { x0, z0, cell, nx, nz, heights } = finest(this.grid, x, z);
    const u = Math.max(0, Math.min(nx - 1.0001, (x - x0) / cell));
    const v = Math.max(0, Math.min(nz - 1.0001, (z - z0) / cell));
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [fu, fv] = [u - i, v - j];
    const k = j * nx + i;
    const [right, below] = [heights[k + 1]!, heights[k + nx]!];
    if (fu + fv <= 1) return heights[k]! + (right - heights[k]!) * fu + (below - heights[k]!) * fv;
    const corner = heights[k + nx + 1]!;
    return corner + (below - corner) * (1 - fu) + (right - corner) * (1 - fv);
  }

  /** Escalinatas que pueden tocar cada cuadro: se pregunta por ellas miles de veces por fotograma. */
  private readonly near = new Map<number, readonly StepsDef[]>();

  private stepsNear(x: number, z: number): readonly StepsDef[] {
    const i = Math.floor(x / PATCH);
    const j = Math.floor(z / PATCH);
    const key = i * 65536 + j;
    let list = this.near.get(key);
    if (!list) {
      const reach = PATCH * Math.SQRT1_2 + PATCH_MARGIN;
      list = this.steps.filter((s) => Math.hypot(s.x - (i + 0.5) * PATCH, s.z - (j + 0.5) * PATCH) < reach + Math.hypot(s.width, s.length) / 2);
      this.near.set(key, list);
    }
    return list;
  }

  /** `margin` no pasa de un par de metros. */
  stepsAt(x: number, z: number, margin = 0): StepsDef | null {
    for (const s of this.stepsNear(x, z)) {
      const p = rotate(x - s.x, z - s.z, -s.angle);
      if (Math.abs(p.x) <= s.width / 2 + margin && Math.abs(p.z) <= s.length / 2 + margin) return s;
    }
    return null;
  }

  /** Huella del peldaño (con su vuelo), o el terreno fuera de la escalinata. */
  treadAt(x: number, z: number): number {
    const s = this.stepsAt(x, z);
    if (!s) return this.baseHeightAt(x, z);
    const along = rotate(x - s.x, z - s.z, -s.angle).z + s.length / 2 - NOSING;
    const i = Math.max(0, Math.min(s.count - 1, Math.floor((along / s.length) * s.count)));
    return s.yTop - ((s.yTop - s.yBottom) / s.count) * i;
  }

  heightAt(x: number, z: number): number {
    const s = this.stepsAt(x, z);
    if (!s) return this.baseHeightAt(x, z);
    const t = rotate(x - s.x, z - s.z, -s.angle).z / s.length + 0.5;
    return s.yTop + (s.yBottom - s.yTop) * t;
  }
}
