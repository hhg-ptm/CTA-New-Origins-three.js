import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { mist } from '../render/mist';
import { arcCentre, arcPlan, RING_ARCS, RING_TOP } from './bullring';
import { chunkCoordsAt, chunkKey, isHuge, middle, surfaceAt } from './chunks';
import { edgeFrame, flatTint } from './flats';
import { oldWall, pitched, pitchedRoof } from './oldtown';
import { Quads } from './quads';
import type { Terrain } from './terrain';
import type { SurfaceKind, ZoneDef } from './zone';

const TONES: Record<SurfaceKind, number> = { slabs: 0xb9ab98, paving: 0xa99f92, setts: 0x77716a, asphalt: 0x4d4d50, mosaic: 0xb59a8a, cobble: 0x8d8272, soil: 0x65793f, sand: 0xb89a6a };
const CELL = 4;

/**
 * La ciudad más allá de los trozos cargados: volúmenes lisos y un suelo de
 * colores. Se ve entre la niebla y desaparece donde está el detalle.
 */
export class Backdrop {
  readonly root = new THREE.Group();
  private readonly far = new Map<string, THREE.Object3D>();

  constructor(mats: Materials, zone: ZoneDef, terrain: Terrain) {
    this.root.name = 'backdrop';
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    material.onBeforeCompile = mist;
    this.root.add(ground(zone, terrain, material));
    const groups = new Map<string, Quads>();
    for (const def of zone.blocks) {
      if (isHuge(def.poly)) continue;
      const at = chunkCoordsAt(middle(def.poly).x, middle(def.poly).z);
      const key = chunkKey(at.cx, at.cz);
      let quads = groups.get(key);
      if (!quads) groups.set(key, quads = new Quads());
      const style = def.flats?.style;
      const wall = style ? oldWall(mats, def, style) : mats.plasterTinted(def.flats ? flatTint(def.id) : def.tint);
      def.poly.forEach((_, i) => {
        const { origin, along, out, len } = edgeFrame(def.poly, i);
        quads.frame(origin, along, out).pane(wall, 0, len, def.y0, def.y1, 0);
        const from = def.flats?.seen[i] ?? -1;
        if (from < 0 || len < 4 || (style && style !== 'old' && style !== 'palace' && style !== 'manor' && style !== 'white')) return;
        // Una banda por planta en la que el cristal dibuja sus ventanas.
        for (let y = def.flats!.base + 4.6 + Math.max(0, from - 1) * 3.05; y < def.y1 - 1.5; y += 3.05) quads.window(mats.window, 0.6, len - 0.6, y, y + 1.3, 0.04, 'band', (def.id * 0.137 + i * 0.31 + y * 0.077) % 1);
      });
    }
    const lids: { key: string; poly: readonly Vec2[]; y: number }[] = [];
    if (zone.bullring) {
      const y = terrain.baseHeightAt(zone.bullring.x, zone.bullring.z) + RING_TOP;
      const plaster = mats.plasterTinted(0xf0ece2);
      for (let i = 0; i < RING_ARCS; i += 1) {
        const at = chunkCoordsAt(arcCentre(zone.bullring, i).x, arcCentre(zone.bullring, i).z);
        const key = chunkKey(at.cx, at.cz);
        let quads = groups.get(key);
        if (!quads) groups.set(key, quads = new Quads());
        const poly = arcPlan(zone.bullring, i);
        poly.forEach((p, k) => {
          const q = poly[(k + 1) % poly.length]!;
          const len = Math.hypot(q.x - p.x, q.z - p.z);
          const along = { x: (q.x - p.x) / len, z: (q.z - p.z) / len };
          quads.frame(p, along, { x: -along.z, z: along.x }).pane(plaster, 0, len, y - RING_TOP - 1, y, 0);
        });
        lids.push({ key, poly, y });
      }
    }
    for (const [key, quads] of groups) {
      const group = new THREE.Group();
      quads.build(group, false);
      this.root.add(group);
      this.far.set(key, group);
    }
    // Tapas de todas las azoteas, en una sola malla por trozo.
    for (const def of zone.blocks) {
      if (isHuge(def.poly)) continue;
      const at = chunkCoordsAt(middle(def.poly).x, middle(def.poly).z);
      if (def.flats?.style && pitched(def.flats.style)) {
        pitchedRoof(this.far.get(chunkKey(at.cx, at.cz))!, mats, def.poly, def.poly, def.y1, oldWall(mats, def, def.flats.style));
        continue;
      }
      const shape = new THREE.Shape(def.poly.map((p) => new THREE.Vector2(p.x, -p.z)));
      const lid = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, def.y1, 0), def.id % 3 ? mats.surface('clayTile') : mats.surface('concrete'));
      this.far.get(chunkKey(at.cx, at.cz))!.add(lid);
    }
    for (const { key, poly, y } of lids) {
      const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)));
      this.far.get(key)!.add(new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), mats.surface('clayTile')));
    }
    this.finish(mats);
  }

  private finish(mats: Materials): void {
    for (const group of this.far.values()) {
      bakeAndMerge(group, mats);
      group.updateMatrixWorld(true);
      group.traverse((node) => { node.matrixAutoUpdate = false; });
    }
  }

  /** Oculta lo que ya se ve con detalle. */
  hide(keys: readonly string[]): void {
    for (const [key, group] of this.far) group.visible = !keys.includes(key);
  }
}

function bakeAndMerge(group: THREE.Object3D, mats: Materials): void {
  bakeMetricUv(group);
  mergeStatic(group, mats.paintwork);
}

/** Suelo de toda la zona, algo más bajo que el de verdad. */
function ground(zone: ZoneDef, terrain: Terrain, material: THREE.Material): THREE.Mesh {
  const { x0, z0, cell, nx, nz } = terrain.grid;
  const cols = Math.round(((nx - 1) * cell) / CELL);
  const rows = Math.round(((nz - 1) * cell) / CELL);
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const tone = new THREE.Color();
  const rnd = mulberry32(5);
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= cols; i += 1) {
      const x = x0 + i * CELL;
      const z = z0 + j * CELL;
      position.push(x, terrain.baseHeightAt(x, z) - 0.35, z);
      tone.setHex(TONES[surfaceAt(zone, x, z)]).multiplyScalar(0.92 + rnd() * 0.16);
      color.push(tone.r, tone.g, tone.b);
      if (i === cols || j === rows) continue;
      const k = j * (cols + 1) + i;
      index.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}
