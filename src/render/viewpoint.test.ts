import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Viewpoint, type Surroundings, type ViewTarget } from './viewpoint';

const open: Surroundings = { blocks: () => false, groundAt: () => 0 };
const standing = (over: Partial<ViewTarget> = {}): ViewTarget => ({
  position: new THREE.Vector3(), eyes: new THREE.Vector3(0, 1.62, 0.1), floor: 0, indoors: false, aiming: false, down: false, carriage: null, ...over,
});

describe('cámaras a ras de suelo', () => {
  let view: Viewpoint;
  const run = (target: ViewTarget, around = open, frames = 120): void => { for (let i = 0; i < frames; i += 1) view.update(1 / 60, target, around); };
  beforeEach(() => {
    view = new Viewpoint();
    view.mode = 'third';
    view.face(0);
  });

  it('se pasa de una a otra y se vuelve a la primera', () => {
    view.mode = 'iso';
    const seen = [0, 1, 2].map(() => (view.mode = view.next));
    expect(seen).toEqual(['third', 'first', 'iso']);
  });

  it('en tercera persona se queda detrás, y una pared la acerca', () => {
    run(standing());
    expect(view.camera.position.z).toBeLessThan(-3);
    run(standing(), { ...open, blocks: (_x, z) => z < -1.5 }, 1);
    expect(view.camera.position.z).toBeGreaterThan(-1.5);
    expect(view.boom).toBeGreaterThan(0.5);
  });

  it('no se mete bajo el suelo al mirar hacia arriba', () => {
    view.look(0, -400);
    run(standing());
    expect(view.pitch).toBeGreaterThan(0.6);
    expect(view.camera.position.y).toBeGreaterThanOrEqual(0.3);
  });

  it('en primera persona está en los ojos, salvo derribado', () => {
    view.mode = 'first';
    run(standing());
    expect(view.close).toBe(true);
    expect(view.camera.position.distanceTo(new THREE.Vector3(0, 1.62, 0.1))).toBeLessThan(0.01);
    run(standing({ down: true }));
    expect(view.close).toBe(false);
    expect(view.boom).toBeGreaterThan(1);
  });

  it('desde los ojos gira con el coche, y recién subido se coloca detrás', () => {
    const carriage = { heading: 1, slope: 0, nose: 2, speed: 0 };
    run(standing({ carriage }));
    expect(view.yaw).toBeCloseTo(1, 1);
    view.mode = 'first';
    run(standing({ carriage }), open, 1);
    const before = view.yaw;
    view.look(-200, 0);
    const turned = view.yaw - before;
    run(standing({ carriage: { ...carriage, heading: 1.3 } }), open, 1);
    expect(view.yaw).toBeCloseTo(before + turned + 0.3, 3);
  });

  it('la puntería sale del centro, sin contar lo que queda a la espalda', () => {
    run(standing());
    const ray = view.ray(new THREE.Ray(), new THREE.Vector3(0, 1.2, 0));
    expect(ray.origin.z).toBeGreaterThan(-0.6);
    expect(ray.direction.z).toBeGreaterThan(0.95);
  });
});
