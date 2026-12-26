import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Materials } from '../render/materials';
import { Sculpture } from './sculpture';
import { STATUE_BULK, STATUES, type StatueKind } from './statues';

const material = new THREE.MeshStandardMaterial();
const mats = { solid: () => material, surface: () => material } as unknown as Materials;

describe('estatuas', () => {
  for (const kind of Object.keys(STATUES) as StatueKind[]) {
    it(`${kind}: sin vértices rotos, apoyada en el suelo y dentro de un tamaño razonable`, () => {
      const s = new Sculpture();
      STATUES[kind](s, mats, kind === 'manos' ? 12.5 : 2);
      s.group.updateMatrixWorld(true);
      const box = new THREE.Box3();
      let triangles = 0;
      s.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const position = (o.geometry as THREE.BufferGeometry).getAttribute('position');
        for (const n of position.array) if (!Number.isFinite(n)) throw new Error('vértice roto');
        triangles += (o.geometry.index?.count ?? position.count) / 3;
        box.expandByObject(o);
      });
      expect(box.min.y).toBeGreaterThan(-2);
      expect(box.min.y).toBeLessThan(0.2);
      expect(box.max.y).toBeGreaterThan(1.4);
      expect(box.max.y).toBeLessThan(14);
      // Una estatua no puede costar más que una manzana de casas.
      expect(triangles).toBeLessThan(70000);
      expect(STATUE_BULK[kind].every((n) => n > 0)).toBe(true);
    });
  }
});
