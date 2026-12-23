import type * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { Quads } from './quads';
import type { StopPaint } from './signalPosts';
import type { ZebraDef } from './zone';

/** Lo que se separa la pintura del asfalto para que no parpadee. */
const LIFT = 0.022;

/** Pasos de cebra y separación de carriles, pegados al relieve. */
export function addMarkings(
  parent: THREE.Object3D,
  mats: Materials,
  zebras: readonly ZebraDef[],
  marks: readonly (readonly [number, number, number])[],
  heightAt: (x: number, z: number) => number,
  stops: readonly StopPaint[] = [],
): void {
  if (zebras.length + marks.length + stops.length === 0) return;
  const paint = mats.solid(0xe9e6de, 0.75);
  const quads = new Quads();
  const y = (x: number, z: number): number => heightAt(x, z) + LIFT;
  /** `x` hacia la derecha de la marcha y `z` hacia atrás. */
  const aim = (at: Vec2, angle: number): Quads => {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    return quads.frame(at, { x: -c, z: s }, { x: -s, z: -c });
  };
  for (const zebra of zebras) {
    aim(zebra, zebra.angle);
    for (let x = -zebra.left + 0.25; x + 0.5 <= zebra.right; x += 1) {
      // En dos tramos: la calzada puede ir en cuesta.
      quads.floor(paint, x, x + 0.5, -2, 0, y);
      quads.floor(paint, x, x + 0.5, 0, 2, y);
    }
  }
  // Línea de detención, por trozos para seguir el bombeo de la calle.
  for (const stop of stops) {
    aim(stop, stop.angle);
    for (let x = -stop.left; x < stop.right; x += 1.2) quads.floor(paint, x, Math.min(stop.right, x + 1.2), -0.2, 0.2, y);
  }
  for (const [x, z, angle] of marks) aim({ x, z }, angle).floor(paint, -0.06, 0.06, -1, 1, y);
  quads.build(parent, false);
}
