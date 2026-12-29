import * as THREE from 'three';
import type { CarModel } from './carModels';

/** Alto de las caderas de la figura en reposo. */
const HIP = 0.69;
/** Forro, travesaño y curva del techo a la altura del asiento. */
const LINING = 0.12;
/** Lo que cede el asiento. */
const SINK = 0.06;

/** Cómo se acomoda alguien bajo un techo: su talla en el asiento y lo que baja la figura. */
export interface Fit {
  scale: number;
  drop: number;
}
const FREE: Fit = { scale: 1, drop: 0 };

/**
 * Bajo un techo bajo se hunde en el asiento y encoge lo que falte, con las
 * caderas en el cojín. `crown` es lo que mide de pie, con pelo y gorra, y
 * `tall` su escala.
 */
export function fitSeat(model: Pick<CarModel, 'cabin' | 'bike' | 'bulk' | 'open'>, seatY: number, crown: number, tall = 1): Fit {
  if (model.bike || model.open) return FREE;
  const over = seatY + crown - (model.cabin.top - LINING);
  if (over <= 0) return FREE;
  const sink = Math.min(SINK, over);
  const hip = HIP * tall;
  const scale = Math.max(0.78, 1 - (over - sink) / (crown - hip));
  return { scale, drop: hip * (1 - scale) - sink };
}

/** Punto más alto de una figura vestida, en sus propios ejes y en reposo. */
export function crownOf(body: THREE.Object3D): number {
  let top = 0;
  body.traverseVisible((node) => {
    if (!(node instanceof THREE.SkinnedMesh)) return;
    const at = node.geometry.attributes.position!;
    for (let i = 0; i < at.count; i += 1) top = Math.max(top, at.getY(i));
  });
  return top || 1.77;
}
