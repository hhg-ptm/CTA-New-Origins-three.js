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
export function addCoach(parent: THREE.Object3D, mats: Materials, { x, z, heading }: Bay, y: number): void {
  const parts = createBus(mats);
  parts.show('FS', 'FUERA DE SERVICIO', 0x5b6066);
  const group = new THREE.Group();
  group.add(parts.body, ...parts.wheels);
  mergeStatic(group, mats.paintwork);
  group.position.set(x, y, z);
  group.rotation.y = heading;
  parent.add(group);
}

export const coachSolid = ({ x, z, heading }: Bay, y: number): Solid => ({ poly: rectPolygon(x, z, WIDE, LONG, heading), top: y + 3 });
