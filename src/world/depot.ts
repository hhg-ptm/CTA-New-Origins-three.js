import * as THREE from 'three';
import { rectPolygon } from '../core/geom';
import { createBus } from '../render/busModel';
import type { Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import type { Solid } from './structures';
import type { Bay } from './zone';

/** Largo y ancho de lo que ocupa un autobús aparcado. */
const LONG = 12;
const WIDE = 2.55;

/** Autobús aparcado en las cocheras: cerrado, a oscuras y fuera de servicio. */
export function addCoach(parent: THREE.Object3D, mats: Materials, { x, z, heading }: Bay, ground: (x: number, z: number) => number): void {
  const parts = createBus(mats);
  parts.show('FS', 'FUERA DE SERVICIO', 0x5b6066);
  const group = new THREE.Group();
  group.add(parts.body, ...parts.wheels);
  mergeStatic(group, mats.paintwork);
  // Apoyado en los dos ejes, por si el suelo tiene caída.
  const [ux, uz] = [Math.sin(heading) * 3, Math.cos(heading) * 3];
  const [front, back] = [ground(x + ux, z + uz), ground(x - ux, z - uz)];
  group.position.set(x, (front + back) / 2, z);
  group.rotation.set(Math.atan2(back - front, 6), heading, 0, 'YXZ');
  parent.add(group);
}

export const coachSolid = ({ x, z, heading }: Bay, y: number): Solid => ({ poly: rectPolygon(x, z, WIDE, LONG, heading), top: y + 3 });
