import * as THREE from 'three';
import { Batch, type Batched } from '../render/batch';
import { rotate } from '../core/geom';
import { mallAxes, mallQuad, within } from './mallPlan';
import { finest, type Terrain } from './terrain';
import type { SurfaceKind, ZoneDef } from './zone';

const TONES: Record<SurfaceKind, number> = { slabs: 0xb9ab98, paving: 0xa99f92, setts: 0x77716a, asphalt: 0x4d4d50, mosaic: 0xb59a8a, cobble: 0x8d8272, pavers: 0x86878a, soil: 0x65793f, field: 0x8b8551, sand: 0xb89a6a };
const CELL = 4;
/** Lado de cada losa de suelo, en celdas. */
const TILE = 32;
const KINDS = Object.keys(TONES) as SurfaceKind[];
/** Las losas del fondo tienen las mismas celdas, pero cada una mide lo que varias de las de cerca. */
const COARSE = 4;

/** Pavimento de cada nudo del suelo lejano. Se pinta recinto a recinto: preguntar punto por punto tardaba más de un segundo. */
export function kindsOf(zone: ZoneDef, x0: number, z0: number, cols: number, rows: number): Uint8Array {
  const kinds = new Uint8Array((cols + 1) * (rows + 1)).fill(KINDS.indexOf('field'));
  for (const { kind, poly } of zone.surfaces) {
    const value = KINDS.indexOf(kind);
    let [low, high] = [Infinity, -Infinity];
    for (const p of poly) [low, high] = [Math.min(low, p.z), Math.max(high, p.z)];
    for (let j = Math.max(0, Math.ceil((low - z0) / CELL)); j <= Math.min(rows, (high - z0) / CELL); j += 1) {
      const z = z0 + j * CELL;
      const cuts: number[] = [];
      let a = poly[0]!;
      for (let i = 1; i <= poly.length; i += 1) {
        const b = poly[i === poly.length ? 0 : i]!;
        if (a.z > z !== b.z > z) cuts.push(a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z));
        a = b;
      }
      if (cuts.length > 2 || cuts[0]! > cuts[1]!) cuts.sort((p, q) => p - q);
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        const [from, to] = [Math.max(0, Math.ceil((cuts[k]! - x0) / CELL)), Math.min(cols, Math.floor((cuts[k + 1]! - x0) / CELL))];
        if (to >= from) kinds.fill(value, j * (cols + 1) + from, j * (cols + 1) + to + 1);
      }
    }
  }
  return kinds;
}

/**
 * Suelo de toda la zona, algo más bajo que el de verdad, en losas. Las finas se hacen la primera vez que
 * se anda cerca: la ciudad entera son más de un millón de vértices y nunca se ve más que un rincón. Más
 * allá van otras de celdas cuatro veces mayores, que sí cubren toda la ciudad.
 */
export class FarGround {
  readonly root = new THREE.Group();
  private readonly tiles = new Map<number, Batched>();
  /** Losas grandes, y cuántas finas de las que tapan cada una están hechas. */
  private readonly slabs = new Map<number, Batched>();
  private readonly over = new Map<number, number>();
  private readonly fine: Batch;
  private readonly coarse: Batch;
  /** Losas grandes por hacer. */
  private readonly due: { i: number; j: number }[] = [];
  private readonly cols: number;
  private readonly rows: number;
  private readonly kinds: Uint8Array;
  /** Cota más alta que puede tener el suelo en algunas celdas. */
  private readonly floors: ReadonlyMap<number, number>;
  private readonly tones = KINDS.map((kind) => new THREE.Color(TONES[kind]));
  /** Losa y distancia en las que se miró por última vez, si no faltaba ninguna. */
  private settled = '';

  constructor(zone: ZoneDef, private readonly terrain: Terrain, material: THREE.Material) {
    const { x0, z0, cell, nx, nz } = terrain.grid;
    this.cols = Math.round(((nx - 1) * cell) / CELL);
    this.rows = Math.round(((nz - 1) * cell) / CELL);
    this.kinds = kindsOf(zone, x0, z0, this.cols, this.rows);
    this.floors = floorsOf(zone, x0, z0, this.cols, this.rows);
    const slot = { vertices: (TILE + 1) ** 2, index: TILE ** 2 * 6 };
    const page = { vertices: slot.vertices * 128, index: slot.index * 128, items: 128 };
    this.fine = new Batch(this.root, material, page, slot);
    this.coarse = new Batch(this.root, material, page, slot);
    for (let j = 0; j * TILE * COARSE < this.rows; j += 1) for (let i = 0; i * TILE * COARSE < this.cols; i += 1) this.due.push({ i, j });
  }

  cull(frustum: THREE.Frustum): void {
    this.fine.cull(frustum);
    this.coarse.cull(frustum);
  }

  warm(): boolean {
    return this.coarse.warm() || this.fine.warm();
  }

  /** Apunta que hay una losa fina más, o una menos: la grande solo se ve si le falta alguna encima. */
  private cover(i: number, j: number, more: 1 | -1): void {
    const [a, b] = [Math.floor(i / COARSE), Math.floor(j / COARSE)];
    const key = b * 4096 + a;
    const now = (this.over.get(key) ?? 0) + more;
    this.over.set(key, now);
    const slab = this.slabs.get(key);
    if (slab) slab.on = now < this.whole(a, b);
  }

  /** Cuántas losas finas caben sobre una grande: en la orilla, menos. */
  private whole(a: number, b: number): number {
    return Math.min(COARSE, Math.ceil(this.cols / TILE) - a * COARSE) * Math.min(COARSE, Math.ceil(this.rows / TILE) - b * COARSE);
  }

  /** Hace las losas grandes que faltan, de la más cercana a la más lejana, hasta la hora dicha. True si ya están todas. */
  spread(x: number, z: number, until: number): boolean {
    const { x0, z0 } = this.terrain.grid;
    const side = TILE * COARSE * CELL;
    while (this.due.length > 0) {
      let [best, near] = [0, Infinity];
      this.due.forEach(({ i, j }, k) => {
        const d = Math.hypot(x0 + (i + 0.5) * side - x, z0 + (j + 0.5) * side - z);
        if (d < near) [best, near] = [k, d];
      });
      const { i, j } = this.due.splice(best, 1)[0]!;
      const slab = this.coarse.add(this.slab(i * TILE * COARSE, j * TILE * COARSE));
      this.slabs.set(j * 4096 + i, slab);
      slab.on = (this.over.get(j * 4096 + i) ?? 0) < this.whole(i, j);
      if (performance.now() >= until) return this.due.length === 0;
    }
    return true;
  }

  /** Hace las losas que faltan a menos de `reach` metros, de la más cercana a la más lejana, hasta la hora dicha. True si no falta ninguna. */
  work(x: number, z: number, reach: number, until: number): boolean {
    const { x0, z0 } = this.terrain.grid;
    const side = TILE * CELL;
    const [ci, cj, n] = [Math.floor((x - x0) / side), Math.floor((z - z0) / side), Math.ceil(reach / side)];
    const here = `${ci},${cj},${n}`;
    if (here === this.settled) return true;
    const missing: { i: number; j: number; d: number }[] = [];
    for (let j = Math.max(0, cj - n); j <= cj + n && j * TILE < this.rows; j += 1) for (let i = Math.max(0, ci - n); i <= ci + n && i * TILE < this.cols; i += 1) {
      if (!this.tiles.has(j * 4096 + i)) missing.push({ i, j, d: Math.hypot(i - ci, j - cj) });
    }
    missing.sort((a, b) => a.d - b.d);
    for (const { i, j } of missing) {
      this.tiles.set(j * 4096 + i, this.fine.add(this.tile(i * TILE, j * TILE)));
      this.cover(i, j, 1);
      if (performance.now() >= until) return false;
    }
    this.settled = here;
    return true;
  }

  forget(x: number, z: number, reach: number): void {
    const { x0, z0 } = this.terrain.grid;
    const side = TILE * CELL;
    for (const [key, tile] of this.tiles) {
      const [i, j] = [key % 4096, Math.floor(key / 4096)];
      if (Math.hypot(x0 + (i + 0.5) * side - x, z0 + (j + 0.5) * side - z) <= reach + side * 1.5) continue;
      this.fine.drop(tile);
      this.cover(i, j, -1);
      this.tiles.delete(key);
      this.settled = '';
    }
  }

  private heightOf(i: number, j: number): number {
    const { terrain, cols, rows } = this;
    const [x, z] = [terrain.grid.x0 + Math.min(cols, Math.max(0, i)) * CELL, terrain.grid.z0 + Math.min(rows, Math.max(0, j)) * CELL];
    const y = Math.min(terrain.baseHeightAt(x, z), terrain.gridHeightAt(x, z));
    if (finest(terrain.grid, x, z) === terrain.grid) return y;
    // Al pie de un muro de contención, el triángulo grande asomaría: se queda con lo más bajo de alrededor.
    let low = y;
    for (let v = -1; v <= 1; v += 0.25) for (let u = -1; u <= 1; u += 0.25) low = Math.min(low, terrain.gridHeightAt(x + u * CELL, z + v * CELL));
    return low;
  }

  /**
   * Losa grande. Cada vértice baja hasta lo más hondo que tiene alrededor, así que nunca asoma por encima de las finas
   * ni del terreno; el color es la media de lo que abarca.
   */
  private slab(i0: number, j0: number): THREE.BufferGeometry {
    const { grid } = this.terrain;
    const [wide, deep] = [Math.min(Math.ceil((this.cols - i0) / COARSE), TILE), Math.min(Math.ceil((this.rows - j0) / COARSE), TILE)];
    // Cotas cada media celda grande, con una celda de margen.
    const half = (COARSE / 2) * CELL;
    const [w, h] = [(wide + 2) * 2 + 1, (deep + 2) * 2 + 1];
    const heights = new Float32Array(w * h);
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
      const u = Math.max(0, Math.min(grid.nx - 1, Math.round((i0 * CELL + (i - 2) * half) / grid.cell)));
      const v = Math.max(0, Math.min(grid.nz - 1, Math.round((j0 * CELL + (j - 2) * half) / grid.cell)));
      heights[j * w + i] = grid.heights[v * grid.nx + u]!;
    }
    return sheet(wide, deep, CELL * COARSE, grid.x0 + i0 * CELL, grid.z0 + j0 * CELL, (i, j) => {
      let low = Infinity;
      for (let b = 0; b <= 4; b += 1) for (let a = 0; a <= 4; a += 1) low = Math.min(low, heights[(j * 2 + b) * w + i * 2 + a]!);
      return low - 0.8;
    }, (i, j) => heights[(j + 1) * 2 * w + (i + 1) * 2]!, (i, j, out) => {
      let n = 0;
      out.setRGB(0, 0, 0);
      for (let b = -2; b < 2; b += 1) for (let a = -2; a < 2; a += 1) {
        const [u, v] = [i0 + i * COARSE + a, j0 + j * COARSE + b];
        if (u < 0 || v < 0 || u > this.cols || v > this.rows) continue;
        out.add(this.tones[this.kinds[v * (this.cols + 1) + u]!]!);
        n += 1;
      }
      out.multiplyScalar(1 / n);
    });
  }

  private tile(i0: number, j0: number): THREE.BufferGeometry {
    const { x0, z0 } = this.terrain.grid;
    const [wide, deep] = [Math.min(this.cols - i0, TILE), Math.min(this.rows - j0, TILE)];
    // Con una vuelta de más, para las pendientes del borde.
    const heights = new Float32Array((wide + 3) * (deep + 3));
    for (let j = 0; j < deep + 3; j += 1) for (let i = 0; i < wide + 3; i += 1) heights[j * (wide + 3) + i] = this.heightOf(i0 + i - 1, j0 + j - 1);
    const over = (i: number, j: number): number => heights[(j + 1) * (wide + 3) + i + 1]!;
    return sheet(wide, deep, CELL, x0 + i0 * CELL, z0 + j0 * CELL, (i, j) => Math.min(this.floors.get((j0 + j) * (this.cols + 1) + i0 + i) ?? Infinity, over(i, j) - 0.35), over, (i, j, out) => {
      const k = (j0 + j) * (this.cols + 1) + i0 + i;
      const noise = Math.sin(k * 12.9898) * 43758.5453;
      out.copy(this.tones[this.kinds[k]!]!).multiplyScalar(0.92 + (noise - Math.floor(noise)) * 0.16);
    });
  }
}

/** Malla de celdas cuadradas: `y` da la cota que se dibuja, `over` la del terreno (para las pendientes, también un paso fuera) y `tone` el color. */
function sheet(wide: number, deep: number, cell: number, x0: number, z0: number, y: (i: number, j: number) => number, over: (i: number, j: number) => number, tone: (i: number, j: number, out: THREE.Color) => void): THREE.BufferGeometry {
  const count = (wide + 1) * (deep + 1);
  const position = new Float32Array(count * 3);
  const normal = new Int8Array(count * 4);
  const color = new Uint16Array(count * 3);
  const index = count > 65535 ? new Uint32Array(wide * deep * 6) : new Uint16Array(wide * deep * 6);
  let corner = 0;
  const up = new THREE.Vector3();
  const paint = new THREE.Color();
  for (let j = 0; j <= deep; j += 1) for (let i = 0; i <= wide; i += 1) {
    const v = j * (wide + 1) + i;
    position[v * 3] = x0 + i * cell;
    position[v * 3 + 1] = y(i, j);
    position[v * 3 + 2] = z0 + j * cell;
    up.set(over(i - 1, j) - over(i + 1, j), cell * 2, over(i, j - 1) - over(i, j + 1)).normalize().multiplyScalar(127);
    normal[v * 4] = up.x;
    normal[v * 4 + 1] = up.y;
    normal[v * 4 + 2] = up.z;
    tone(i, j, paint);
    color[v * 3] = paint.r * 65535;
    color[v * 3 + 1] = paint.g * 65535;
    color[v * 3 + 2] = paint.b * 65535;
    if (i === wide || j === deep) continue;
    index[corner] = v;
    index[corner + 1] = index[corner + 4] = v + wide + 1;
    index[corner + 2] = index[corner + 3] = v + 1;
    index[corner + 5] = v + wide + 2;
    corner += 6;
  }
  const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1));
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
  return geometry;
}

/** Dónde tiene que quedar más bajo que el terreno: bajo los comercios, el centro comercial y las pistas hundidas. */
function floorsOf(zone: ZoneDef, x0: number, z0: number, cols: number, rows: number): Map<number, number> {
  const shops = zone.buildings.filter((b) => b.under);
  const wide = cols + 1;
  // Los comercios no tienen acera debajo: que tampoco asome esto por su suelo.
  const floors = new Map<number, number>();
  for (const b of shops) {
    const [x, z, reach] = [b.x0 + b.w / 2, b.z0 + b.d / 2, CELL * 1.5 + Math.hypot(b.w, b.d) / 2];
    for (let j = Math.max(0, Math.ceil((z - reach - z0) / CELL)); j <= Math.min(rows, (z + reach - z0) / CELL); j += 1) for (let i = Math.max(0, Math.ceil((x - reach - x0) / CELL)); i <= Math.min(cols, (x + reach - x0) / CELL); i += 1) {
      if (Math.hypot(x - x0 - i * CELL, z - z0 - j * CELL) < reach) floors.set(j * wide + i, Math.min(floors.get(j * wide + i) ?? Infinity, (b.y ?? 0) - 0.3));
    }
  }
  // Ni por el aparcamiento del centro comercial.
  for (const pit of zone.mall?.pits ?? []) {
    const mall = zone.mall!;
    const quad = mallQuad(mall, pit);
    const [xs, zs, reach] = [quad.map((p) => p.x), quad.map((p) => p.z), CELL * 1.5];
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - reach - z0) / CELL)); j <= Math.min(rows, (Math.max(...zs) + reach - z0) / CELL); j += 1) for (let i = Math.max(0, Math.ceil((Math.min(...xs) - reach - x0) / CELL)); i <= Math.min(cols, (Math.max(...xs) + reach - x0) / CELL); i += 1) {
      const p = mallAxes(mall, x0 + i * CELL, z0 + j * CELL);
      if (within(pit, p.x, p.z, reach)) floors.set(j * wide + i, Math.min(floors.get(j * wide + i) ?? Infinity, mall.cellar - 0.4));
    }
  }
  // Ni por el de las pistas hundidas.
  for (const c of zone.courts ?? []) {
    if (c.y === undefined) continue;
    const reach = Math.hypot(c.w, c.d) / 2 + CELL * 1.5;
    for (let j = Math.max(0, Math.ceil((c.z - reach - z0) / CELL)); j <= Math.min(rows, (c.z + reach - z0) / CELL); j += 1) for (let i = Math.max(0, Math.ceil((c.x - reach - x0) / CELL)); i <= Math.min(cols, (c.x + reach - x0) / CELL); i += 1) {
      const p = rotate(x0 + i * CELL - c.x, z0 + j * CELL - c.z, -c.angle);
      if (Math.hypot(Math.max(0, Math.abs(p.x) - c.w / 2), Math.max(0, Math.abs(p.z) - c.d / 2)) < CELL * 1.5) floors.set(j * wide + i, Math.min(floors.get(j * wide + i) ?? Infinity, c.y - 0.3));
    }
  }
  return floors;
}
