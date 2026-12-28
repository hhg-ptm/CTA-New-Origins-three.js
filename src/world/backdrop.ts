import * as THREE from 'three';
import { mallAxes, mallQuad, within } from './mallPlan';
import { rotate, type Vec2 } from '../core/geom';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic, release } from '../render/merge';
import { mist } from '../render/mist';
import { arcCentre, arcPlan, RING_ARCS, RING_TOP } from './bullring';
import { chunkCoordsAt, chunkKey, isHuge, middle } from './chunks';
import { flatTop } from './faculties';
import { edgeFrame } from './flats';
import { hippedRoof, oldWall, pitched, pitchedRoof } from './oldtown';
import { hallPolygon } from './halls';
import { Quads } from './quads';
import { finest, type Terrain } from './terrain';
import type { BlockDef, HallDef, SurfaceKind, ZoneDef } from './zone';

const TONES: Record<SurfaceKind, number> = { slabs: 0xb9ab98, paving: 0xa99f92, setts: 0x77716a, asphalt: 0x4d4d50, mosaic: 0xb59a8a, cobble: 0x8d8272, pavers: 0x86878a, soil: 0x65793f, field: 0x8b8551, sand: 0xb89a6a };
const CELL = 4;
/** Lado de cada losa de suelo, en celdas. */
const TILE = 32;
const KINDS = Object.keys(TONES) as SurfaceKind[];

/** Trozos por lado de cada manzana lejana, que se dibuja de una vez, y hasta dónde hacen falta los trozos sueltos. */
const BLOCK = 4;
const LOOSE_M = 290;

/** Los edificios grandes van cada uno por su cuenta. */
export const hugeKey = (def: BlockDef): string => `huge-${def.id}`;
const farKey = (cx: number, cz: number): string => `lejos-${Math.floor(cx / BLOCK)},${Math.floor(cz / BLOCK)}`;

/** Lo que hay en un trozo lejano, montado o por montar. */
interface Plot {
  /** Manzana de varios trozos: solo se ve si ninguno de ellos está con detalle. */
  wide: boolean;
  /** La manzana a la que pertenece un trozo suelto. */
  part: Plot | null;
  blocks: BlockDef[];
  arcs: number[];
  halls: HallDef[];
  box: THREE.Box3;
  sphere: THREE.Sphere;
  group: THREE.Group | null;
}

/**
 * La ciudad más allá de los trozos cargados: volúmenes lisos y un suelo de
 * colores. Se ve entre la niebla y desaparece donde está el detalle.
 */
export class Backdrop {
  readonly root = new THREE.Group();
  private readonly plots = new Map<string, Plot>();
  private covered: ReadonlySet<string> = new Set();
  /** Manzanas con algún trozo ya con detalle. */
  private broken: ReadonlySet<Plot> = new Set();
  /** Edificios grandes que ya están levantados. */
  readonly raised = new Set<string>();
  /** Trozo a medio montar. */
  private making: Generator<void, void, void> | null = null;
  private left = 0;
  private readonly ground: Ground;

  constructor(private readonly mats: Materials, private readonly zone: ZoneDef, private readonly terrain: Terrain) {
    this.root.name = 'backdrop';
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    material.onBeforeCompile = mist;
    this.ground = new Ground(zone, terrain, material);
    this.root.add(this.ground.root);
    const named = (key: string, wide = false, part: Plot | null = null): Plot => {
      let plot = this.plots.get(key);
      if (!plot) this.plots.set(key, plot = { wide, part, blocks: [], arcs: [], halls: [], box: new THREE.Box3(), sphere: new THREE.Sphere(), group: null });
      return plot;
    };
    const plotAt = (p: Vec2): Plot => {
      const { cx, cz } = chunkCoordsAt(p.x, p.z);
      return named(chunkKey(cx, cz), false, named(farKey(cx, cz), true));
    };
    const point = new THREE.Vector3();
    for (const def of zone.blocks) {
      const plot = isHuge(def.poly) ? named(hugeKey(def)) : plotAt(middle(def.poly));
      for (const o of plot.part ? [plot, plot.part] : [plot]) {
        o.blocks.push(def);
        // Con sitio de sobra para la cubierta y el alero.
        for (const p of def.poly) for (const y of [def.y0, def.y1 + 4]) o.box.expandByPoint(point.set(p.x, y, p.z));
      }
    }
    for (const def of zone.halls ?? []) {
      const plot = plotAt(def);
      for (const o of [plot, plot.part!]) {
        o.halls.push(def);
        for (const p of hallPolygon(def)) for (const y of [def.y - 4, def.y + def.h]) o.box.expandByPoint(point.set(p.x, y, p.z));
      }
    }
    const { bullring } = zone;
    if (bullring) for (let i = 0; i < RING_ARCS; i += 1) {
      const plot = plotAt(arcCentre(bullring, i));
      const y = terrain.baseHeightAt(bullring.x, bullring.z);
      for (const o of [plot, plot.part!]) {
        o.arcs.push(i);
        for (const p of arcPlan(bullring, i)) for (const h of [y - 1, y + RING_TOP]) o.box.expandByPoint(point.set(p.x, h, p.z));
      }
    }
    for (const { box, sphere } of this.plots.values()) box.getBoundingSphere(sphere);
    this.left = this.plots.size;
  }

  /** ¿Hace falta ya ese trozo? Los sueltos, solo cerca: más allá los da la manzana entera. */
  private due(plot: Plot, d: number, reach: number): boolean {
    return d < (plot.part ? Math.min(reach, LOOSE_M) : reach);
  }

  /** Monta los trozos que faltan a menos de `reach` metros, del más cercano al más lejano, hasta la hora dicha. True si no falta ninguno. */
  work(x: number, z: number, reach: number, until: number): boolean {
    if (!this.ground.work(x, z, reach, until)) return false;
    while (this.left > 0 || this.making) {
      if (!this.making) {
        let best: Plot | null = null;
        let near = reach;
        for (const plot of this.plots.values()) {
          if (plot.group) continue;
          const d = Math.hypot(plot.sphere.center.x - x, plot.sphere.center.z - z) - plot.sphere.radius;
          if (d < near && this.due(plot, d, reach)) [best, near] = [plot, d];
        }
        if (!best) return true;
        this.left -= 1;
        this.making = this.build(best);
      }
      if (this.making.next().done) this.making = null;
      if (performance.now() >= until) return false;
    }
    return true;
  }

  /** Suelta lo que queda más lejos de `reach` metros: recorrer la ciudad no debe llenar la memoria. */
  forget(x: number, z: number, reach: number): void {
    this.ground.forget(x, z, reach);
    for (const plot of this.plots.values()) {
      const { group, sphere } = plot;
      // El que está a medio montar aún no cuelga de la escena.
      if (!group?.parent || Math.hypot(sphere.center.x - x, sphere.center.z - z) - sphere.radius <= (plot.part ? LOOSE_M * 1.4 : reach)) continue;
      group.removeFromParent();
      release(group);
      plot.group = null;
      this.left += 1;
    }
  }

  private *build(plot: Plot): Generator<void, void, void> {
    const { mats, zone, terrain } = this;
    const group = new THREE.Group();
    plot.group = group;
    group.visible = false;
    const quads = new Quads();
    let count = 0;
    for (const def of plot.blocks) {
      const style = def.flats?.style;
      const wall = style ? oldWall(mats, def, style) : mats.plasterTinted(def.tint);
      const { coat } = def.flats ?? {};
      def.poly.forEach((_, i) => {
        const { origin, along, out, len } = edgeFrame(def.poly, i);
        quads.frame(origin, along, out).pane(wall, 0, len, def.y0, def.y1, 0);
        const from = def.flats?.seen[i] ?? -1;
        if (from < 0 || len < 4 || (style && style !== 'old' && style !== 'palace' && style !== 'manor' && style !== 'white')) return;
        // Una banda por planta en la que el cristal dibuja sus ventanas.
        for (let y = def.flats!.base + 4.6 + Math.max(0, from - 1) * 3.05; y < def.y1 - 1.5; y += 3.05) quads.window(mats.window, 0.6, len - 0.6, y, y + 1.3, plot.wide ? 0.22 : 0.06, 'band', (def.id * 0.137 + i * 0.31 + y * 0.077) % 1);
        if (coat) for (let n = Math.max(1, from); n < def.flats!.floors; n += 1) quads.pane(mats.plasterTinted(n === 1 && coat.low !== undefined ? coat.low : coat.band), 0, len, def.flats!.base + 3.36 + (n - 1) * 3.05, def.flats!.base + 3.84 + (n - 1) * 3.05, plot.wide ? 0.2 : 0.05);
      });
      // Una manzana son decenas de casas: que no se haga de un tirón.
      if (plot.wide && (count += 1) % 6 === 0) yield;
    }
    const lid = (poly: readonly Vec2[], y: number, material: THREE.Material): void => {
      const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)));
      group.add(new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), material));
    };
    for (const i of plot.arcs) {
      const y = terrain.baseHeightAt(zone.bullring!.x, zone.bullring!.z) + RING_TOP;
      const poly = arcPlan(zone.bullring!, i);
      poly.forEach((p, k) => {
        const q = poly[(k + 1) % poly.length]!;
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const along = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
        quads.frame(p, along, { x: -along.z, z: along.x }).pane(mats.plasterTinted(0xf0ece2), 0, len, y - RING_TOP - 1, y, 0);
      });
      lid(poly, y, mats.surface('clayTile'));
    }
    for (const def of plot.halls) {
      const poly = hallPolygon(def);
      poly.forEach((_, i) => {
        const { origin, along, out, len } = edgeFrame(poly, i);
        quads.frame(origin, along, out).pane(mats.solid(def.look.wall, 0.5), 0, len, def.y - 4, def.y + def.h, 0);
      });
      lid(poly, def.y + def.h, mats.solid(def.look.roof, 0.55, 0.25));
    }
    quads.build(group, false);
    yield;
    for (const def of plot.blocks) {
      if (def.flats?.faculty?.hip) hippedRoof(group, mats, def.poly, def.y1, def.flats.clay ?? 1, def.flats.faculty.hip === 'metal');
      else if (def.flats && pitched(def.flats)) pitchedRoof(group, mats, def.poly, def.poly, def.y1, def.flats.style ? oldWall(mats, def, def.flats.style) : mats.plasterTinted(def.tint), def.id, def.flats.clay, false, def.flats.crown === 'martyrs');
      else lid(def.poly, def.y1, flatTop(mats, def.id, def.flats));
      if (plot.wide && (count += 1) % 6 === 0) yield;
    }
    yield;
    bakeMetricUv(group);
    // Tan lejos no se distinguen las sombras: iguales en todas las piezas, se funden en una sola malla más la de las ventanas.
    group.traverse((node) => { [node.castShadow, node.receiveShadow] = [false, false]; });
    mergeStatic(group, mats.paintwork);
    group.updateMatrixWorld(true);
    group.traverse((node) => { node.matrixAutoUpdate = false; });
    this.root.add(group);
  }

  /** ¿Falta por ver con detalle lo que hay en ese trozo? */
  private bare(key: string, plot: Plot): boolean {
    if (plot.wide) return !this.broken.has(plot);
    // Si su manzana ya se ve entera, sobra.
    return !this.covered.has(key) && !this.raised.has(key) && !(plot.part?.group?.parent && !this.broken.has(plot.part));
  }

  /** Oculta lo que ya se ve con detalle. */
  hide(keys: readonly string[]): void {
    this.covered = new Set(keys);
    this.broken = new Set(keys.flatMap((key) => {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      return this.plots.get(farKey(cx, cz)) ?? [];
    }));
    for (const [key, plot] of this.plots) if (plot.group) plot.group.visible = this.bare(key, plot);
  }

  /** Deja solo los trozos que entran en cámara: son miles de piezas y casi nunca se ve más que un puñado. */
  cull(frustum: THREE.Frustum): void {
    for (const [key, plot] of this.plots) if (plot.group) plot.group.visible = this.bare(key, plot) && frustum.intersectsSphere(plot.sphere);
  }
}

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
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length]!;
        if (a.z > z !== b.z > z) cuts.push(a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z));
      });
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        for (let i = Math.max(0, Math.ceil((cuts[k]! - x0) / CELL)); i <= Math.min(cols, (cuts[k + 1]! - x0) / CELL); i += 1) kinds[j * (cols + 1) + i] = value;
      }
    }
  }
  return kinds;
}

/**
 * Suelo de toda la zona, algo más bajo que el de verdad, en losas. Cada una se hace la primera vez que
 * se anda cerca: la ciudad entera son más de un millón de vértices y nunca se ve más que un rincón.
 */
class Ground {
  readonly root = new THREE.Group();
  private readonly tiles = new Map<number, THREE.Mesh>();
  private readonly cols: number;
  private readonly rows: number;
  private readonly kinds: Uint8Array;
  /** Cota más alta que puede tener el suelo en algunas celdas. */
  private readonly floors: ReadonlyMap<number, number>;
  private readonly tones = KINDS.map((kind) => new THREE.Color(TONES[kind]));
  /** Losa y distancia en las que se miró por última vez, si no faltaba ninguna. */
  private settled = '';

  constructor(zone: ZoneDef, private readonly terrain: Terrain, private readonly material: THREE.Material) {
    const { x0, z0, cell, nx, nz } = terrain.grid;
    this.cols = Math.round(((nx - 1) * cell) / CELL);
    this.rows = Math.round(((nz - 1) * cell) / CELL);
    this.kinds = kindsOf(zone, x0, z0, this.cols, this.rows);
    this.floors = floorsOf(zone, x0, z0, this.cols, this.rows);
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
      const tile = this.tile(i * TILE, j * TILE);
      this.tiles.set(j * 4096 + i, tile);
      this.root.add(tile);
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
      tile.removeFromParent();
      tile.geometry.dispose();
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

  private tile(i0: number, j0: number): THREE.Mesh {
    const { x0, z0 } = this.terrain.grid;
    const [wide, deep] = [Math.min(this.cols - i0, TILE), Math.min(this.rows - j0, TILE)];
    // Con una vuelta de más, para las pendientes del borde.
    const heights = new Float32Array((wide + 3) * (deep + 3));
    for (let j = 0; j < deep + 3; j += 1) for (let i = 0; i < wide + 3; i += 1) heights[j * (wide + 3) + i] = this.heightOf(i0 + i - 1, j0 + j - 1);
    const position: number[] = [];
    const normal: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    const up = new THREE.Vector3();
    for (let j = 0; j <= deep; j += 1) for (let i = 0; i <= wide; i += 1) {
      const k = (j0 + j) * (this.cols + 1) + i0 + i;
      const h = (j + 1) * (wide + 3) + i + 1;
      const tone = this.tones[this.kinds[k]!]!;
      const noise = Math.sin(k * 12.9898) * 43758.5453;
      const light = 0.92 + (noise - Math.floor(noise)) * 0.16;
      position.push(x0 + (i0 + i) * CELL, Math.min(this.floors.get(k) ?? Infinity, heights[h]! - 0.35), z0 + (j0 + j) * CELL);
      up.set(heights[h - 1]! - heights[h + 1]!, CELL * 2, heights[h - wide - 3]! - heights[h + wide + 3]!).normalize();
      normal.push(up.x, up.y, up.z);
      color.push(tone.r * light, tone.g * light, tone.b * light);
      if (i === wide || j === deep) continue;
      const v = j * (wide + 1) + i;
      index.push(v, v + wide + 1, v + 1, v + 1, v + wide + 1, v + wide + 2);
    }
    const geometry = new THREE.BufferGeometry().setIndex(index);
    for (const [name, list] of [['position', position], ['normal', normal], ['color', color]] as const) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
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
