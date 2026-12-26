import * as THREE from 'three';
import { mallAxes, mallQuad, within } from './mallPlan';
import { rotate, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { mist } from '../render/mist';
import { arcCentre, arcPlan, RING_ARCS, RING_TOP } from './bullring';
import { chunkCoordsAt, chunkKey, isHuge, middle } from './chunks';
import { flatTop } from './faculties';
import { edgeFrame } from './flats';
import { hippedRoof, oldWall, pitched, pitchedRoof } from './oldtown';
import { hallPolygon } from './halls';
import { Quads } from './quads';
import type { Terrain } from './terrain';
import type { BlockDef, HallDef, SurfaceKind, ZoneDef } from './zone';

const TONES: Record<SurfaceKind, number> = { slabs: 0xb9ab98, paving: 0xa99f92, setts: 0x77716a, asphalt: 0x4d4d50, mosaic: 0xb59a8a, cobble: 0x8d8272, pavers: 0x86878a, soil: 0x65793f, field: 0x8b8551, sand: 0xb89a6a };
const CELL = 4;
/** Lado de cada losa de suelo, en celdas. */
const TILE = 32;
const KINDS = Object.keys(TONES) as SurfaceKind[];

/** Lo que hay en un trozo lejano, montado o por montar. */
interface Plot {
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
  /** Trozo a medio montar. */
  private making: Generator<void, void, void> | null = null;
  private left = 0;

  constructor(private readonly mats: Materials, private readonly zone: ZoneDef, private readonly terrain: Terrain) {
    this.root.name = 'backdrop';
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    material.onBeforeCompile = mist;
    this.root.add(ground(zone, terrain, material));
    const plotAt = (p: Vec2): Plot => {
      const { cx, cz } = chunkCoordsAt(p.x, p.z);
      const key = chunkKey(cx, cz);
      let plot = this.plots.get(key);
      if (!plot) this.plots.set(key, plot = { blocks: [], arcs: [], halls: [], box: new THREE.Box3(), sphere: new THREE.Sphere(), group: null });
      return plot;
    };
    const point = new THREE.Vector3();
    for (const def of zone.blocks) {
      if (isHuge(def.poly)) continue;
      const plot = plotAt(middle(def.poly));
      plot.blocks.push(def);
      // Con sitio de sobra para la cubierta y el alero.
      for (const p of def.poly) for (const y of [def.y0, def.y1 + 4]) plot.box.expandByPoint(point.set(p.x, y, p.z));
    }
    for (const def of zone.halls ?? []) {
      const plot = plotAt(def);
      plot.halls.push(def);
      for (const p of hallPolygon(def)) for (const y of [def.y - 0.5, def.y + def.h]) plot.box.expandByPoint(point.set(p.x, y, p.z));
    }
    const { bullring } = zone;
    if (bullring) for (let i = 0; i < RING_ARCS; i += 1) {
      const plot = plotAt(arcCentre(bullring, i));
      plot.arcs.push(i);
      const y = terrain.baseHeightAt(bullring.x, bullring.z);
      for (const p of arcPlan(bullring, i)) for (const h of [y - 1, y + RING_TOP]) plot.box.expandByPoint(point.set(p.x, h, p.z));
    }
    for (const { box, sphere } of this.plots.values()) box.getBoundingSphere(sphere);
    this.left = this.plots.size;
  }

  /** Monta los trozos que faltan a menos de `reach` metros, del más cercano al más lejano, hasta la hora dicha. True si no falta ninguno. */
  work(x: number, z: number, reach: number, until: number): boolean {
    while (this.left > 0 || this.making) {
      if (!this.making) {
        let best: Plot | null = null;
        let near = reach;
        for (const plot of this.plots.values()) {
          if (plot.group) continue;
          const d = Math.hypot(plot.sphere.center.x - x, plot.sphere.center.z - z) - plot.sphere.radius;
          if (d < near) [best, near] = [plot, d];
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

  private *build(plot: Plot): Generator<void, void, void> {
    const { mats, zone, terrain } = this;
    const group = new THREE.Group();
    plot.group = group;
    group.visible = false;
    const quads = new Quads();
    for (const def of plot.blocks) {
      const style = def.flats?.style;
      const wall = style ? oldWall(mats, def, style) : mats.plasterTinted(def.tint);
      def.poly.forEach((_, i) => {
        const { origin, along, out, len } = edgeFrame(def.poly, i);
        quads.frame(origin, along, out).pane(wall, 0, len, def.y0, def.y1, 0);
        const from = def.flats?.seen[i] ?? -1;
        if (from < 0 || len < 4 || (style && style !== 'old' && style !== 'palace' && style !== 'manor' && style !== 'white')) return;
        // Una banda por planta en la que el cristal dibuja sus ventanas.
        for (let y = def.flats!.base + 4.6 + Math.max(0, from - 1) * 3.05; y < def.y1 - 1.5; y += 3.05) quads.window(mats.window, 0.6, len - 0.6, y, y + 1.3, 0.04, 'band', (def.id * 0.137 + i * 0.31 + y * 0.077) % 1);
      });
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
        quads.frame(origin, along, out).pane(mats.solid(def.look.wall, 0.5), 0, len, def.y - 0.5, def.y + def.h, 0);
      });
      lid(poly, def.y + def.h, mats.solid(def.look.roof, 0.55, 0.25));
    }
    quads.build(group, false);
    yield;
    for (const def of plot.blocks) {
      if (def.flats?.faculty?.hip) hippedRoof(group, mats, def.poly, def.y1, def.flats.clay ?? 1, def.flats.faculty.hip === 'metal');
      else if (def.flats && pitched(def.flats)) pitchedRoof(group, mats, def.poly, def.poly, def.y1, def.flats.style ? oldWall(mats, def, def.flats.style) : mats.plasterTinted(def.tint), def.id, def.flats.clay, false, def.flats.crown === 'martyrs');
      else lid(def.poly, def.y1, flatTop(mats, def.id, def.flats));
    }
    yield;
    bakeMetricUv(group);
    mergeStatic(group, mats.paintwork);
    group.updateMatrixWorld(true);
    group.traverse((node) => { node.matrixAutoUpdate = false; });
    this.root.add(group);
  }

  /** Oculta lo que ya se ve con detalle. */
  hide(keys: readonly string[]): void {
    this.covered = new Set(keys);
    for (const [key, { group }] of this.plots) if (group) group.visible = !this.covered.has(key);
  }

  /** Deja solo los trozos que entran en cámara: son miles de piezas y casi nunca se ve más que un puñado. */
  cull(frustum: THREE.Frustum): void {
    for (const [key, { group, sphere }] of this.plots) if (group) group.visible = !this.covered.has(key) && frustum.intersectsSphere(sphere);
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

/** Suelo de toda la zona, algo más bajo que el de verdad. En losas, para no dibujar la ciudad entera cada vez. */
function ground(zone: ZoneDef, terrain: Terrain, material: THREE.Material): THREE.Group {
  const shops = zone.buildings.filter((b) => b.under);
  const { x0, z0, cell, nx, nz } = terrain.grid;
  const cols = Math.round(((nx - 1) * cell) / CELL);
  const rows = Math.round(((nz - 1) * cell) / CELL);
  const wide = cols + 1;
  const position = new Float32Array(wide * (rows + 1) * 3);
  const normal = new Float32Array(position.length);
  const color = new Float32Array(position.length);
  const kinds = kindsOf(zone, x0, z0, cols, rows);
  const tones = KINDS.map((kind) => new THREE.Color(TONES[kind]));
  const rnd = mulberry32(5);
  const up = new THREE.Vector3();
  const heights = new Float32Array(wide * (rows + 1));
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) heights[j * wide + i] = Math.min(terrain.baseHeightAt(x0 + i * CELL, z0 + j * CELL), terrain.gridHeightAt(x0 + i * CELL, z0 + j * CELL));
  const heightOf = (i: number, j: number): number => heights[Math.min(rows, Math.max(0, j)) * wide + Math.min(cols, Math.max(0, i))]!;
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
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1) {
      const k = j * wide + i;
      const [x, z] = [x0 + i * CELL, z0 + j * CELL];
      const tone = tones[kinds[k]!]!;
      const light = 0.92 + rnd() * 0.16;
      position.set([x, Math.min(floors.get(k) ?? Infinity, heights[k]! - 0.35), z], k * 3);
      up.set(heightOf(i - 1, j) - heightOf(i + 1, j), CELL * 2, heightOf(i, j - 1) - heightOf(i, j + 1)).normalize();
      normal.set([up.x, up.y, up.z], k * 3);
      color.set([tone.r * light, tone.g * light, tone.b * light], k * 3);
    }
  }
  const [positions, normals, colors] = [position, normal, color].map((list) => new THREE.BufferAttribute(list, 3)) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  const group = new THREE.Group();
  for (let j0 = 0; j0 < rows; j0 += TILE) {
    for (let i0 = 0; i0 < cols; i0 += TILE) {
      const index: number[] = [];
      const box = new THREE.Box3();
      const point = new THREE.Vector3();
      for (let j = j0; j < Math.min(rows, j0 + TILE); j += 1) {
        for (let i = i0; i < Math.min(cols, i0 + TILE); i += 1) {
          const k = j * wide + i;
          index.push(k, k + wide, k + 1, k + 1, k + wide, k + wide + 1);
          box.expandByPoint(point.fromArray(position, k * 3)).expandByPoint(point.fromArray(position, (k + wide + 1) * 3));
        }
      }
      // Todas comparten vértices; cada una, sus triángulos.
      const geometry = new THREE.BufferGeometry().setIndex(index).setAttribute('position', positions).setAttribute('normal', normals).setAttribute('color', colors);
      geometry.boundingBox = box;
      geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  return group;
}
