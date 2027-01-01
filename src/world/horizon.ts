import * as THREE from 'three';
import type { Materials } from '../render/materials';
import { MIST_END_M } from '../render/mist';
import type { Terrain } from './terrain';
import { distantTrees } from './vegetation';

/** Ondulación de las lomas; crece según lo que se aleja (`out`) del terreno de la zona. */
function hills(x: number, z: number, out: number): number {
  const r = Math.hypot(x, z);
  const rise = THREE.MathUtils.smoothstep(out, 0, 140);
  const a = Math.atan2(z, x);
  return rise * (13 + Math.sin(a * 3 + 0.7) * 6 + Math.sin(a * 7 + r * 0.02) * 3.5 + Math.sin(a * 13 + 2) * 1.5) + Math.sin(x * 0.07) * Math.cos(z * 0.06) * rise * 2;
}

/** Fondo no jugable: campo ondulado y encinas que se pierden en la niebla. */
export function buildHorizon(mats: Materials, terrain: Terrain, bounds: { x0: number; z0: number; x1: number; z1: number }, urban = false): THREE.Group {
  const group = new THREE.Group();
  group.name = 'horizon';
  const { x0, z0, cell, nx, nz } = terrain.grid;
  const x1 = x0 + cell * (nx - 1);
  const z1 = z0 + cell * (nz - 1);
  /** Distancia del centro al borde del terreno en la dirección (c, s). */
  const rim = (c: number, s: number): number => Math.min((c > 0 ? x1 : -x0) / Math.max(1e-6, Math.abs(c)), (s > 0 ? z1 : -z0) / Math.max(1e-6, Math.abs(s)));
  const height = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    return terrain.baseHeightAt(x, z) + hills(x, z, r - rim(x / r, z / r));
  };
  const around = 120;
  const rows = 40;
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    // Empieza justo en el borde rectangular del terreno y acaba en círculo.
    const t = (j / rows) ** 2.6;
    for (let i = 0; i <= around; i += 1) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const edge = rim(c, s) - 0.5;
      const r = edge + (urban ? MIST_END_M + 200 : Math.max(300, edge + 160) - edge) * t;
      const x = c * r;
      const z = s * r;
      position.push(x, height(x, z) - (j === 0 ? 0.06 : 0), z);
      if (i < around && j < rows) {
        const k = j * (around + 1) + i;
        index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // En ciudad, lo de fuera es campo.
  const bare = new THREE.DataTexture(new Uint8Array(urban ? [0, 255, 255, 0] : [0, 0, 0, 0]), 1, 1);
  bare.needsUpdate = true;
  const field = new THREE.Mesh(geometry, mats.terrain(bare, new THREE.Vector2(0, 0), 1));
  field.receiveShadow = true;
  group.add(field);
  if (urban) return group;
  group.add(distantTrees(mats, 420, (rnd) => {
    const a = rnd() * Math.PI * 2;
    const r = 36 + 150 * rnd() ** 1.4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // Fuera de las casas y las calles.
    if (x > bounds.x0 - 4 && x < bounds.x1 + 4 && z > bounds.z0 - 4 && z < bounds.z1 + 12) return null;
    return { x, y: height(x, z), z };
  }));
  return group;
}
