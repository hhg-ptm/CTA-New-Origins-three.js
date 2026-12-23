import type * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { Quads } from './quads';
import type { StopPaint } from './signalPosts';
import type { ZebraDef } from './zone';

/** Lo que se separa la pintura del asfalto para que no parpadee. */
const LIFT = 0.022;

/** Letras de la calzada, por trozos: desde la izquierda y desde los pies, de 0 a 1. */
const LETTERS: Readonly<Record<string, readonly (readonly [number, number, number, number])[]>> = {
  B: [[0, 0.26, 0, 1], [0.26, 0.8, 0, 0.14], [0.26, 0.8, 0.43, 0.57], [0.26, 0.8, 0.86, 1], [0.74, 1, 0.08, 0.46], [0.74, 1, 0.54, 0.92]],
  U: [[0, 0.26, 0.08, 1], [0.74, 1, 0.08, 1], [0.14, 0.86, 0, 0.14]],
  S: [[0.1, 0.9, 0, 0.14], [0.1, 0.9, 0.43, 0.57], [0.1, 0.9, 0.86, 1], [0.74, 1, 0.08, 0.48], [0, 0.26, 0.52, 0.92], [0, 0.26, 0.06, 0.2], [0.74, 1, 0.8, 0.94]],
};
/** Lo que ocupa un autobús parado: desde el poste hacia atrás y un poco por delante. */
const BAY = { front: 1.6, back: 12.4, wide: 2.7, line: 0.12 } as const;
/** Del poste al borde de la calzada. */
const KERB_M = 0.75;

/** Pasos de cebra y separación de carriles, pegados al relieve. */
export function addMarkings(
  parent: THREE.Object3D,
  mats: Materials,
  zebras: readonly ZebraDef[],
  marks: readonly (readonly [number, number, number])[],
  heightAt: (x: number, z: number) => number,
  stops: readonly StopPaint[] = [],
  halts: readonly (Vec2 & { angle: number })[] = [],
  onRoad: (x: number, z: number) => boolean = () => true,
): void {
  if (zebras.length + marks.length + stops.length + halts.length === 0) return;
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
    // Rayas de medio metro, con el mismo hueco a los dos bordillos.
    const wide = zebra.left + zebra.right;
    const bars = Math.max(1, Math.floor(wide + 0.5));
    for (let i = 0; i < bars; i += 1) {
      const x = -zebra.left + (wide - bars + 0.5) / 2 + i;
      // Por trozos: la calzada puede ir en cuesta, y la raya se acaba donde empieza la acera.
      const [s, c] = [Math.sin(zebra.angle), Math.cos(zebra.angle)];
      const dry = (z: number): boolean => [0.05, 0.45].every((d) => onRoad(zebra.x - c * (x + d) - s * z, zebra.z + s * (x + d) - c * z));
      for (let z = -2; z < 2; z += 0.5) if (dry(z + 0.05) && dry(z + 0.45)) quads.floor(paint, x, x + 0.5, z, z + 0.5, y);
    }
  }
  // Línea de detención, por trozos para seguir el bombeo de la calle.
  for (const stop of stops) {
    aim(stop, stop.angle);
    for (let x = -stop.left; x < stop.right; x += 1.2) quads.floor(paint, x, Math.min(stop.right, x + 1.2), -0.2, 0.2, y);
  }
  // Parada: recuadro amarillo pegado al bordillo, con su letrero para quien llega.
  const yellow = mats.solid(0xd9a92c, 0.75);
  for (const halt of halts) {
    const frame = aim(halt, halt.angle);
    const [s, c] = [Math.sin(halt.angle), Math.cos(halt.angle)];
    const patch = (x0: number, x1: number, z0: number, z1: number): void => {
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      if (onRoad(halt.x - c * x - s * z, halt.z + s * x - c * z)) frame.floor(yellow, x0, x1, z0, z1, y);
    };
    const [near, far] = [-KERB_M, -KERB_M - BAY.wide];
    for (let z = -BAY.front; z < BAY.back; z += 1) {
      patch(far, far + BAY.line, z, z + 1);
      patch(near - BAY.line, near, z, z + 1);
    }
    for (const z of [-BAY.front, BAY.back]) for (let x = far; x < near - 0.05; x += 0.675) patch(x, x + 0.675, z - BAY.line / 2, z + BAY.line / 2);
    [...'BUS'].forEach((letter, i) => {
      const [left, foot] = [far + 0.33 + i * 0.72, 7.2];
      for (const [a, b, low, high] of LETTERS[letter]!) patch(left + a * 0.56, left + b * 0.56, foot - high * 2.2, foot - low * 2.2);
    });
  }
  for (const [x, z, angle] of marks) aim({ x, z }, angle).floor(paint, -0.06, 0.06, -1, 1, y);
  quads.build(parent, false);
}
