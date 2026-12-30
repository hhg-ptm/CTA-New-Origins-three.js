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

  it('con techo no sube más de lo que cabe ni pierde de vista a quien juega', () => {
    const room = { ...open, shelterAt: () => ({ ceiling: 2.16, holds: () => true }) };
    for (const pitch of [-1.1, -0.75, -0.4]) {
      view.pitch = pitch;
      run(standing({ indoors: true }), room);
      const { x, y, z } = view.camera.position;
      expect(y).toBeLessThanOrEqual(2.161);
      expect(view.boom).toBeGreaterThan(0.45);
      // El pecho sigue en cuadro: 66 grados de alto.
      const down = Math.atan2(y - 1.2, Math.hypot(x, z));
      expect(Math.abs(-pitch - down)).toBeLessThan(0.57);
    }
  });

  it('al cruzar una puerta entra con quien juega, sin saltos', () => {
    run(standing());
    const far = view.boom;
    const crossing = { ...open, shelterAt: () => ({ ceiling: 2.16, holds: (_x: number, z: number) => z > -1 }) };
    run(standing({ indoors: true }), crossing, 1);
    expect(far - view.boom).toBeLessThan(0.7);
    run(standing({ indoors: true }), crossing, 60);
    expect(view.camera.position.z).toBeGreaterThan(-1.05);
  });

  it('con una jamba al hombro cambia de hombro en vez de pegarse a la nuca', () => {
    const jamb = { ...open, blocks: (x: number, z: number) => z < -0.3 && x < -0.1 };
    run(standing(), jamb);
    expect(view.boom).toBeGreaterThan(3);
  });

  it('sin sitio a la espalda se pega, y al haberlo se aleja poco a poco', () => {
    run(standing(), { ...open, blocks: () => true });
    expect(view.boom).toBeLessThan(0.01);
    run(standing(), open, 1);
    expect(view.boom).toBeLessThan(0.5);
  });

  it('en primera persona los ojos no pasan al otro lado de la pared', () => {
    view.mode = 'first';
    run(standing({ eyes: new THREE.Vector3(0, 1.62, 0.4) }), { ...open, blocks: (_x, z, r) => z + r > 0.3 });
    expect(view.camera.position.z).toBeLessThanOrEqual(0.2);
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
