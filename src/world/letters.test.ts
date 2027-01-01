import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Materials } from '../render/materials';
import { addMonument } from './monuments';

describe('letras de la Plaza Mayor', () => {
  it('son amarillas, sea cual sea el tamaño con el que consten', () => {
    const asked: number[] = [];
    const solid = (color: number): THREE.Material => {
      asked.push(color);
      return new THREE.MeshStandardMaterial({ color });
    };
    const material = new THREE.MeshStandardMaterial();
    const mats = { solid, surface: () => material, paintwork: { of: () => material, merge: () => material } } as unknown as Materials;
    try {
      addMonument(new THREE.Group(), mats, { kind: 'letras', x: 0, z: 0, r: 5.5 }, 3);
    } catch {
      // Aquí solo importa el color que se pide, no la mezcla de materiales.
    }
    const face = new THREE.Color(asked[0]).getHSL({ h: 0, s: 0, l: 0 });
    expect(face.h).toBeGreaterThan(0.06);
    expect(face.h).toBeLessThan(0.17);
    expect(face.l).toBeGreaterThan(0.4);
  });
});
