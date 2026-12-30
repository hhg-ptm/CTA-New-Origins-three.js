import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import * as THREE from 'three';
import { Materials } from '../render/materials';
import { Backdrop } from './backdrop';
import { Building } from './building';
import { CHUNK_M } from './chunkSize';
import { furnishFloor } from './furniture';
import { World } from './world';
import { CACERES } from './zones/caceres';
import { PROTOTIPO } from './zones/prototipo';

describe('preparar el mundo antes de que se vea', () => {
  it('sin dibujar no se da nada por subido, y lo encendido no cambia de visible a oculto ni al revés', () => {
    const world = new World(new Materials(), PROTOTIPO);
    const inside = world as unknown as { warming: { chunk: { root: THREE.Object3D } }[]; warm: THREE.Object3D[]; active: { root: THREE.Object3D }[]; warmUp(): void; drawn: boolean };
    world.updateChunks(0, 0);
    const root = inside.active[0]!.root;
    const seen = (): boolean[] => { const list: boolean[] = []; root.traverse((o) => { list.push(o.visible); }); return list; };
    const meshes: THREE.Mesh[] = [];
    root.traverseVisible((o) => { if (o instanceof THREE.Mesh && o.frustumCulled) meshes.push(o); });
    const before = seen();
    inside.warming.splice(0, Infinity, { chunk: inside.active[0]!, next: 0 } as never);
    inside.drawn = false;
    for (let i = 0; i < 50; i += 1) inside.warmUp();
    expect(inside.warm).toHaveLength(0);
    // Un fotograma dibujado, un paso.
    const sent = new Set<THREE.Object3D>();
    for (let i = 0; i < 5000 && inside.warming.length; i += 1) {
      inside.drawn = true;
      inside.warmUp();
      for (const mesh of inside.warm) {
        expect(mesh.frustumCulled).toBe(false);
        sent.add(mesh);
      }
      expect(seen()).toEqual(before);
    }
    expect(inside.warming).toHaveLength(0);
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.every((mesh) => sent.has(mesh) && mesh.frustumCulled)).toBe(true);
  });

  it('el trozo que hace falta ya y está a medias se acaba, no se empieza otra vez, y queda igual', () => {
    const [ahead, whole] = [new World(new Materials(), CACERES), new World(new Materials(), CACERES)];
    type Inside = { making: { key: string } | null; chunks: Map<string, { root: THREE.Object3D; solids: unknown[] } | null> };
    const inside = ahead as unknown as Inside;
    const { x, z } = CACERES.spawn;
    const to = { x: x + CHUNK_M * 6, z };
    // Unos cuantos pasos hacia el destino, sin llegar a acabar el primero.
    for (let i = 0; i < 400 && !inside.making; i += 1) ahead.prefetch(to.x, to.z, 0.01);
    const key = inside.making!.key;
    const work = (inside.making as unknown as { work: { next(): unknown } }).work;
    const next = vi.spyOn(work, 'next');
    ahead.updateChunks(to.x, to.z);
    whole.updateChunks(to.x, to.z);
    expect(next).toHaveBeenCalled();
    expect(inside.making).toBeNull();
    const list = (chunk: { root: THREE.Object3D } | null | undefined): unknown[] => {
      const parts: unknown[] = [];
      chunk?.root.traverse((o) => { parts.push([o.name, o.visible, o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).getAttribute('position').count : 0]); });
      return parts;
    };
    const [a, b] = [ahead, whole].map((w) => (w as unknown as Inside).chunks.get(key));
    expect(list(a).length).toBeGreaterThan(1);
    expect(list(a)).toEqual(list(b));
    expect(a!.solids).toEqual(b!.solids);
  });

  it('repasar solo los trozos que cambian deja el fondo como repasarlos todos', () => {
    const mats = new Materials();
    const world = new World(mats, CACERES);
    const backdrop = (world as unknown as { backdrop: Backdrop }).backdrop;
    backdrop.work(0, 0, 260, Infinity);
    const inside = backdrop as unknown as { plots: Map<string, { key: string; pieces: { on: boolean }[] | null }>; bare(key: string, plot: unknown): boolean };
    const plots = [...inside.plots.values()].filter((plot) => plot.pieces?.length);
    expect(plots.length).toBeGreaterThan(20);
    const huge = [...inside.plots.keys()].filter((key) => !/^-?\d+,-?\d+$/.test(key)).slice(0, 6);
    const around = (cx: number, cz: number): string[] => Array.from({ length: 25 }, (_, i) => `${cx + (i % 5) - 2},${cz + Math.floor(i / 5) - 2}`);
    for (const [cx, cz, up] of [[0, 0, 0], [1, 0, 3], [2, 1, 1], [-4, -3, 6], [0, 0, 0]] as const) {
      backdrop.raised.clear();
      for (const key of huge.slice(0, up)) backdrop.raised.add(key);
      backdrop.hide(around(cx, cz));
      for (const plot of plots) for (const piece of plot.pieces!) expect(piece.on).toBe(inside.bare(plot.key, plot));
    }
  });

  it('montar los muebles poco a poco deja los mismos, en el mismo orden y con la misma altura', () => {
    const mats = new Materials();
    const def = PROTOTIPO.buildings.find((d) => d.kind === 'bar') ?? PROTOTIPO.buildings.find((d) => d.kind)!;
    const layout = (new Building(mats, def) as unknown as { layout(floor: number): { rooms: never[]; clear: never[] } }).layout(0);
    const furnish = (later?: (() => void)[]) => {
      const group = new THREE.Group();
      const hung: THREE.Object3D[] = [];
      const rects = furnishFloor(group, mats, { def, floor: 0, baseY: 0, ...layout, missed: [], hang: (item) => { hung.push(item); }, ...(later ? { later } : {}) });
      const left = group.children.length;
      for (const make of later ?? []) make();
      const parts: unknown[] = [];
      group.updateMatrixWorld(true);
      group.traverse((o) => { parts.push([o.name, o.matrixWorld.toArray(), o.castShadow, o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).getAttribute('position').count : 0]); });
      return { left, rects, parts, hung: hung.length };
    };
    const [once, slowly] = [furnish(), furnish([])];
    expect(slowly.left).toBe(0);
    expect(once.left).toBeGreaterThan(3);
    expect({ ...slowly, left: 0 }).toEqual({ ...once, left: 0 });
  });
});
