import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { Batches, type Batched } from '../render/batch';
import { bakeMetricUv, type Materials } from '../render/materials';
import { paintedPieces } from '../render/merge';
import { mist } from '../render/mist';
import { windowMaterial } from '../render/windows';
import { arcCentre, arcPlan, RING_ARCS, RING_TOP } from './bullring';
import { chunkCoordsAt, chunkKey, isHuge, middle } from './chunks';
import { flatTop } from './faculties';
import { FarGround } from './farGround';
import { edgeFrame } from './flats';
import { hippedRoof, oldWall, pitched, pitchedRoof } from './oldtown';
import { hallPolygon } from './halls';
import { Quads } from './quads';
import type { Terrain } from './terrain';
import type { BlockDef, HallDef, ZoneDef } from './zone';

/** Trozos por lado de cada manzana lejana, que se dibuja de una vez, y hasta dónde hacen falta los trozos sueltos. */
const BLOCK = 4;
const LOOSE_M = 480;

/** Los edificios grandes van cada uno por su cuenta. */
export const hugeKey = (def: BlockDef): string => `huge-${def.id}`;
const farKey = (cx: number, cz: number): string => `lejos-${Math.floor(cx / BLOCK)},${Math.floor(cz / BLOCK)}`;

/** Lo que hay en un trozo lejano, montado o por montar. */
interface Plot {
  key: string;
  /** Manzana de varios trozos: solo se ve si ninguno de ellos está con detalle. */
  wide: boolean;
  /** La manzana a la que pertenece un trozo suelto. */
  part: Plot | null;
  /** Los trozos sueltos de una manzana. */
  parts: Plot[];
  /** Ya está montado del todo. */
  ready: boolean;
  blocks: BlockDef[];
  arcs: number[];
  halls: HallDef[];
  box: THREE.Box3;
  sphere: THREE.Sphere;
  /** Sus piezas en los lotes. */
  pieces: Batched[] | null;
}

/** Una hoja de cada lote: unas decenas de manzanas. */
const PAGE = { vertices: 120000, index: 200000, items: 512 };
/** Lo que hay que moverse para volver a mirar si falta algo por montar. */
const STEP_M = 12;

/**
 * La ciudad más allá de los trozos cargados: volúmenes lisos y un suelo de
 * colores. Se ve entre la niebla y desaparece donde está el detalle.
 */
/** Metros de un punto al borde del trozo. */
const gap = (plot: Plot, x: number, z: number): number => Math.hypot(plot.sphere.center.x - x, plot.sphere.center.z - z) - plot.sphere.radius;

/** Lo que está en uno de los dos conjuntos y no en el otro. */
function changed<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): T[] {
  return [...[...a].filter((o) => !b.has(o)), ...[...b].filter((o) => !a.has(o))];
}

export class Backdrop {
  readonly root = new THREE.Group();
  private readonly plots = new Map<string, Plot>();
  private covered: ReadonlySet<string> = new Set();
  /** Manzanas con algún trozo ya con detalle. */
  private broken: ReadonlySet<Plot> = new Set();
  /** Edificios grandes que ya están levantados. */
  readonly raised = new Set<string>();
  /** Los que lo estaban la última vez que se repartió. */
  private settled: ReadonlySet<string> = new Set();
  /** Trozo a medio montar. */
  private making: Generator<void, void, void> | null = null;
  /** Lo que falta de la ciudad entera, puesto en orden una sola vez: el más cercano, al final. */
  private queue: { x: number; z: number; plots: Plot[] } | null = null;
  /** Desde dónde se buscó la última vez. */
  private readonly asked = { x: Infinity, z: Infinity };
  private readonly ground: FarGround;
  private readonly batches: Batches;
  /** De lejos el muro y su cristal caen en la misma profundidad: este siempre gana. */
  readonly glass = windowMaterial();
  /** Dónde se comprobó por última vez que no faltaba nada, y hasta qué distancia. */
  private readonly done = { x: Infinity, z: Infinity, reach: 0 };

  constructor(private readonly mats: Materials, private readonly zone: ZoneDef, private readonly terrain: Terrain) {
    this.root.name = 'backdrop';
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    material.onBeforeCompile = mist;
    this.ground = new FarGround(zone, terrain, material);
    this.root.add(this.ground.root);
    Object.assign(this.glass, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    this.batches = new Batches(this.root, PAGE, new Map([[mats.window as THREE.Material, this.glass]]));
    const named = (key: string, wide = false, part: Plot | null = null): Plot => {
      let plot = this.plots.get(key);
      if (!plot) {
        this.plots.set(key, plot = { key, wide, part, parts: [], ready: false, blocks: [], arcs: [], halls: [], box: new THREE.Box3(), sphere: new THREE.Sphere(), pieces: null });
        part?.parts.push(plot);
      }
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
  }

  /** ¿Hace falta ya ese trozo? Los sueltos, solo cerca: más allá los da la manzana entera. */
  private due(plot: Plot, d: number, reach: number): boolean {
    return d < (plot.part ? Math.min(reach, LOOSE_M) : reach);
  }

  /** Monta lo que falta de toda la ciudad, de lo más cercano a lo más lejano, hasta la hora dicha. True si ya está entera. */
  finish(x: number, z: number, until: number): boolean {
    return this.ground.spread(x, z, until) && this.work(x, z, Infinity, until);
  }

  /** Monta los trozos que faltan a menos de `reach` metros, del más cercano al más lejano, hasta la hora dicha. True si no falta ninguno. */
  work(x: number, z: number, reach: number, until: number): boolean {
    if (reach < Infinity && !this.ground.work(x, z, reach, until)) return false;
    const { done } = this;
    if (!this.making && done.reach >= reach && Math.hypot(done.x - x, done.z - z) < STEP_M) return true;
    for (;;) {
      if (!this.making) {
        const best = reach < Infinity ? this.nearest(x, z, reach) : this.next(x, z);
        if (!best) {
          Object.assign(done, { x, z, reach });
          return true;
        }
        this.making = this.build(best);
      }
      if (this.making.next().done) this.making = null;
      if (performance.now() >= until) return false;
    }
  }

  private nearest(x: number, z: number, reach: number): Plot | null {
    // Sin moverse, como durante la carga, vale el orden de toda la ciudad en vez de repasarla por cada trozo.
    const { asked } = this;
    if (asked.x === x && asked.z === z) {
      const first = this.next(x, z);
      if (!first) return null;
      const d = gap(first, x, z);
      if (d < reach && this.due(first, d, reach)) return first;
      this.queue!.plots.push(first);
      return null;
    }
    Object.assign(asked, { x, z });
    let best: Plot | null = null;
    let near = reach;
    for (const plot of this.plots.values()) {
      if (plot.pieces) continue;
      const d = gap(plot, x, z);
      if (d < near && this.due(plot, d, reach)) [best, near] = [plot, d];
    }
    return best;
  }

  /** Lo mismo que `nearest` sin límite de distancia, para montar miles de trozos seguidos desde el mismo sitio. */
  private next(x: number, z: number): Plot | null {
    if (this.queue?.x !== x || this.queue.z !== z) {
      const far = [...this.plots.values()].filter((plot) => !plot.pieces).map((plot) => ({ plot, d: gap(plot, x, z) })).filter(({ plot, d }) => this.due(plot, d, Infinity));
      this.queue = { x, z, plots: far.sort((a, b) => a.d - b.d).map(({ plot }) => plot).reverse() };
    }
    const { plots } = this.queue!;
    while (plots.length) {
      const plot = plots.pop()!;
      if (!plot.pieces) return plot;
    }
    return null;
  }

  /** Suelta el suelo fino que queda más lejos de `reach` metros. Los edificios, una vez montados, se quedan: la ciudad entera cabe en unas pocas hojas. */
  forget(x: number, z: number, reach: number): void {
    this.ground.forget(x, z, reach);
  }

  private *build(plot: Plot): Generator<void, void, void> {
    const { mats, zone, terrain } = this;
    const group = new THREE.Group();
    plot.pieces = [];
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
    // Iguales en todas las piezas, se funden en una sola malla más la de las ventanas.
    group.traverse((node) => { [node.castShadow, node.receiveShadow] = [false, false]; });
    const shown = this.bare(plot.key, plot);
    for (const { geometry, material } of paintedPieces(group, mats.paintwork)) {
      const piece = this.batches.add(geometry, material as THREE.Material);
      piece.on = shown;
      plot.pieces.push(piece);
    }
    plot.ready = true;
    if (plot.wide) for (const other of plot.parts) this.show(other);
  }

  private show(plot: Plot): void {
    if (!plot.pieces) return;
    const on = this.bare(plot.key, plot);
    for (const piece of plot.pieces) piece.on = on;
  }

  /** ¿Falta por ver con detalle lo que hay en ese trozo? */
  private bare(key: string, plot: Plot): boolean {
    if (plot.wide) return !this.broken.has(plot);
    // Si su manzana ya se ve entera, sobra.
    return !this.covered.has(key) && !this.raised.has(key) && !(plot.part?.ready && !this.broken.has(plot.part));
  }

  /** Oculta lo que ya se ve con detalle. Son miles de trozos y al cruzar de uno a otro cambian unos pocos: solo se repasan esos. */
  hide(keys: readonly string[]): void {
    const { covered, broken, settled } = this;
    this.covered = new Set(keys);
    this.broken = new Set(keys.flatMap((key) => {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      return this.plots.get(farKey(cx, cz)) ?? [];
    }));
    this.settled = new Set(this.raised);
    const touched = new Set<Plot | undefined>();
    for (const key of [...changed(covered, this.covered), ...changed(settled, this.settled)]) touched.add(this.plots.get(key));
    for (const plot of changed(broken, this.broken)) for (const o of [plot, ...plot.parts]) touched.add(o);
    for (const plot of touched) if (plot) this.show(plot);
  }

  /** Deja solo lo que entra en cámara: son miles de piezas y casi nunca se ve más que una parte. */
  cull(frustum: THREE.Frustum): void {
    this.ground.cull(frustum);
    this.batches.cull(frustum);
  }

  /** Sube a la gráfica, de una en una, las hojas que aún no se han visto. True si quedaba alguna. */
  warm(): boolean {
    return this.ground.warm() || this.batches.warm();
  }
}
