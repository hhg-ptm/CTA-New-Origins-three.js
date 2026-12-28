import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import * as THREE from 'three';
import { Materials } from '../render/materials';
import { Thinner } from '../render/thinner';
import { World } from './world';
import { CACERES } from './zones/caceres';

describe('la ciudad a lo lejos', () => {
  it('monta toda la ciudad del fondo y un anillo de trozos a media distancia', () => {
    const world = new World(new Materials(), CACERES);
    world.view = 4;
    world.updateChunks(0, 0);
    const until = performance.now() + 50000;
    while (!world.survey(0, 0, 200) && performance.now() < until);
    expect(world.survey(0, 0, 1)).toBe(true);
    expect(world.detailed(110, 0)).toBe(false);
    while (!world.detailed(110, 0) && performance.now() < until) world.prefetch(0, 0, 100);
    // Con detalle o a media distancia, sus árboles ya son los de verdad.
    expect(world.detailed(110, 0)).toBe(true);
    // Muy lejos sigue siendo fondo.
    expect(world.detailed(1500, 0)).toBe(false);
  });
});

describe('aligerar mallas', () => {
  const part = (w: number, h: number, d: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
    mesh.position.set(100, 0, 0);
    mesh.updateMatrixWorld();
    return mesh;
  };
  const corners = (mesh: THREE.Mesh): number => {
    const thinner = new Thinner(new Materials().paintwork, 0.3, 0.07);
    thinner.add(mesh);
    return [...thinner.pieces()].reduce((sum, { geometry }) => sum + geometry.index!.count, 0);
  };

  it('conserva una pared entera y la deja en metros del mundo', () => {
    const thinner = new Thinner(new Materials().paintwork, 0.3, 0.07);
    thinner.add(part(4, 3, 1));
    const [piece] = [...thinner.pieces()];
    piece!.geometry.computeBoundingBox();
    expect(piece!.geometry.index!.count).toBe(36);
    expect(piece!.geometry.boundingBox!.min.x).toBeCloseTo(98, 3);
  });

  it('tira lo pequeño y los cantos finos', () => {
    expect(corners(part(0.1, 0.1, 0.1))).toBe(0);
    // De una lámina quedan las dos caras.
    expect(corners(part(2, 2, 0.02))).toBe(12);
  });

  it('no coge lo que está escondido', () => {
    const mesh = part(4, 3, 1);
    mesh.visible = false;
    expect(corners(mesh)).toBe(0);
  });
});
