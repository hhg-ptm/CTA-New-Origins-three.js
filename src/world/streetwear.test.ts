import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Materials } from '../render/materials';
import { clearOf } from './marking';
import { addStreetWear } from './streetwear';
import type { ZoneDef } from './zone';

/** Calle recta de 120 m hacia el sur, de 8 m de calzada, con un paso en medio. */
const zone = {
  roads: { nodes: [{ x: 0, z: 0 }, { x: 0, z: 120 }], links: [{ from: 0, to: 1 }] },
  zebras: [{ x: 0, z: 60, angle: 0, left: 4, right: 4 }],
} as unknown as ZoneDef;
const box = { x0: -16, z0: 0, x1: 16, z1: 120 };
const onRoad = (x: number): boolean => Math.abs(x) < 4;

function lay(): { points: THREE.Vector3[]; up: boolean } {
  const parent = new THREE.Group();
  addStreetWear({ parent, mats: new Materials(), zone, box, heightAt: () => 0, onRoad, onPavement: (x) => !onRoad(x) });
  const points: THREE.Vector3[] = [];
  let up = true;
  parent.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const { position, normal } = node.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      points.push(new THREE.Vector3().fromBufferAttribute(position, i));
      if (normal.getY(i) < -0.5) up = false;
    }
  });
  return { points, up };
}

describe('desgaste de la calle', () => {
  it('sale igual cada vez, a ras de suelo y mirando arriba', () => {
    const [one, two] = [lay(), lay()];
    expect(one.points.length).toBeGreaterThan(50);
    expect(one.points).toEqual(two.points);
    expect(one.up).toBe(true);
    for (const p of one.points) expect(p.y).toBeLessThan(0.06);
  });

  it('los pasos llevan botones en las dos aceras', () => {
    const { points } = lay();
    for (const side of [-1, 1]) expect(points.some((p) => p.x * side > 4 && p.x * side < 6 && Math.abs(p.z - 60) < 3), `acera ${side}`).toBe(true);
  });

  it('la línea de detención se aparta del paso, y solo si le cae encima', () => {
    const zebras = zone.zebras!;
    // Se va hacia z crecientes: la línea queda antes del paso.
    expect(clearOf({ x: 1, z: 59, angle: 0 }, zebras).z).toBeCloseTo(57.1);
    expect(clearOf({ x: 1, z: 61, angle: 0 }, zebras).z).toBeCloseTo(57.1);
    expect(clearOf({ x: 1, z: 50, angle: 0 }, zebras).z).toBeCloseTo(50);
    expect(clearOf({ x: 12, z: 60, angle: 0 }, zebras).z).toBeCloseTo(60);
  });
});
