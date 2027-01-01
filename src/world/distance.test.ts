import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHUNK_M } from './chunkSize';
import { Distance } from './distance';
import type { TreeDef, TreeKind } from './zone';

const KINDS: readonly TreeKind[] = ['orange', 'cypress', 'plane', 'olive'];
const TREES = Array.from({ length: 900 }, (_, id): TreeDef => ({ id, x: ((id * 137) % 1400) - 700, z: ((id * 311) % 1400) - 700, size: 0.8 + (id % 5) / 10, kind: KINDS[id % 4]! }) as TreeDef);
const hill = (x: number, z: number): number => x * 0.01 + z * 0.02;
const make = (): Distance => new Distance(TREES, [], hill, new THREE.Texture());
const near = (cx: number, cz: number) => (x: number, z: number): boolean => Math.abs(Math.floor(x / CHUNK_M) - cx) < 3 && Math.abs(Math.floor(z / CHUNK_M) - cz) < 3;

/** Matriz y color de cada copa que se dibuja, a media distancia y lejos. */
function drawn(distance: Distance): number[][] {
  return distance.root.children.slice(0, 2).map((o) => {
    const mesh = o as THREE.InstancedMesh;
    return [...mesh.instanceMatrix.array.slice(0, mesh.count * 16), ...mesh.instanceColor!.array.slice(0, mesh.count * 3)];
  });
}

describe('los árboles del fondo', () => {
  it('planta cada uno en su sitio, sobre el suelo, y deja fuera los que ya salen de cerca', () => {
    const distance = make();
    const hidden = near(0, 0);
    distance.update(0, 0, true, hidden);
    const wanted = TREES.filter((t) => Math.hypot(t.x, t.z) <= 560 && !hidden(t.x, t.z));
    const at = new THREE.Matrix4();
    const spots = distance.root.children.slice(0, 2).flatMap((o) => Array.from({ length: (o as THREE.InstancedMesh).count }, (_, i) => {
      (o as THREE.InstancedMesh).getMatrixAt(i, at);
      return `${at.elements[12]},${at.elements[14]}`;
    }));
    expect(spots.sort()).toEqual(wanted.map((t) => `${t.x},${t.z}`).sort());
  });

  it('dar un paseo y volver deja lo mismo que llegar de nuevas', () => {
    const walked = make();
    for (const [x, z] of [[0, 0], [90, 30], [200, -80], [40, 40]] as const) walked.update(x, z, true, near(Math.floor(x / CHUNK_M), Math.floor(z / CHUNK_M)));
    const fresh = make();
    fresh.update(40, 40, true, near(Math.floor(40 / CHUNK_M), Math.floor(40 / CHUNK_M)));
    expect(drawn(walked)).toEqual(drawn(fresh));
  });

  it('pregunta una sola vez por cada trozo', () => {
    const asked = new Map<string, number>();
    make().update(0, 0, true, (x, z) => {
      const key = `${Math.floor(x / CHUNK_M)},${Math.floor(z / CHUNK_M)}`;
      asked.set(key, (asked.get(key) ?? 0) + 1);
      return false;
    });
    expect(Math.max(...asked.values())).toBe(1);
  });
});
