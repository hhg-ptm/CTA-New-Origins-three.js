/** Vuelca la huella de cada malla de 24 trozos de ciudad y de cada parte del mapa. Lo lanza `mallas.mjs`. */
import { it, vi } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error -- el proyecto no lleva los tipos de Node.
import { createHash } from 'node:crypto';
// @ts-expect-error -- ídem.
import { writeFileSync } from 'node:fs';

const masks: string[] = [];
const sha = (...parts: (string | Uint8Array)[]): string => { const h = createHash('sha1'); for (const p of parts) h.update(p); return h.digest('hex') as string; };

vi.mock('/src/render/textures', async () => {
  const three = await import('three');
  const one = (): THREE.Texture => new three.DataTexture(new Uint8Array(4), 1, 1);
  const names = ['lime', 'granite', 'ashlar', 'rubble', 'brick', 'block', 'slabs', 'paving', 'setts', 'soil', 'planks', 'clayTile', 'roof', 'teja', 'grain', 'cloth', 'timber', 'tar', 'marking', 'buttons', 'kerbstone'];
  return {
    createSurfaces: () => Object.fromEntries(names.map((k) => [k, { map: one(), normalMap: one(), tile: 2 }])),
    leafTexture: () => new three.Texture(),
    dataTexture: (data: Uint8Array) => { masks.push(`máscara del suelo ${sha(data)}`); return new three.Texture(); },
  };
});

const SPOTS = [[566, -529], [530, -500], [20, 20], [-60, 20], [45, -155], [900, -800], [-1000, -1100], [2280, 790], [-286, 1298], [560, -590], [100, 200], [-200, 380]] as const;
const bytes = (a: ArrayBufferView): Uint8Array => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

it('vuelca las mallas y el mapa', async () => {
  const { Materials } = await import('/src/render/materials');
  const { Terrain } = await import('/src/world/terrain');
  const { hallPlot } = await import('/src/world/halls');
  const { mallPlots } = await import('/src/world/mallPlan');
  const { buildChunk, chunkCoordsAt } = await import('/src/world/chunks');
  const { CACERES } = await import('/src/world/zones/caceres');
  const mats = new Materials();
  const terrain = new Terrain(CACERES.terrain, CACERES.steps, [...(CACERES.terraces ?? []), ...(CACERES.halls ?? []).map(hallPlot), ...(CACERES.courts ?? []).flatMap((c: { y?: number }) => (c.y === undefined ? [] : [{ ...c, y: c.y }])), ...(CACERES.mall ? mallPlots(CACERES.mall) : [])]);
  const plain = (_k: string, v: unknown): unknown => (ArrayBuffer.isView(v) ? sha(bytes(v)) : typeof v === 'function' ? 'función' : v);
  const lines = Object.entries(CACERES).map(([k, v]) => `mapa ${k} ${sha(JSON.stringify(v, plain) ?? '')}`);
  for (const [x, z] of SPOTS) for (const d of [0, 1]) {
    const { cx, cz } = chunkCoordsAt(x, z);
    const chunk = buildChunk(cx + d, cz, CACERES, terrain, mats);
    if (!chunk) { lines.push(`${cx + d},${cz} vacío`); continue; }
    let n = 0;
    chunk.root.traverse((o: THREE.Object3D) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry as THREE.BufferGeometry;
      const parts: (string | Uint8Array)[] = [];
      for (const name of Object.keys(g.attributes).sort()) { const a = g.attributes[name] as THREE.BufferAttribute; parts.push(`${name}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`, bytes(a.array)); }
      if (g.index) parts.push(g.index.array.constructor.name, bytes(g.index.array));
      n += 1;
      lines.push(`${chunk.key} malla ${n} ${o.name} sombras ${o.castShadow}/${o.receiveShadow} ${(o.material as THREE.Material).type} ${sha(JSON.stringify(o.userData.runs ?? 0))} ${sha(...parts)}`);
    });
    lines.push(`${chunk.key} obstáculos ${sha(JSON.stringify(chunk.solids))}`);
  }
  writeFileSync((globalThis as unknown as { process: { env: Record<string, string> } }).process.env.VOLCADO!, [...lines, ...masks].join('\n'));
}, 240000);
