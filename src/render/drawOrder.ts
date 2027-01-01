import type * as THREE from 'three';

/** Lo que Three da a ordenar. Sus tipos no cuentan `materialVariant`. */
export interface Drawn {
  id: number;
  object: THREE.Object3D;
  material: THREE.Material;
  materialVariant?: number;
  groupOrder: number;
  renderOrder: number;
  z: number;
}

const batched = (item: Drawn): number => ((item.object as THREE.BatchedMesh).isBatchedMesh ? 1 : 0);

/**
 * El orden de Three para lo opaco, con los lotes detrás de las mallas sueltas de su material. Un lote usa otro programa: mezclados por
 * distancia, cada cambio de uno a otro rehacía los parámetros del material, hasta 47 veces por fotograma en la Plaza Mayor.
 */
export function drawOrder(a: Drawn, b: Drawn): number {
  return a.groupOrder - b.groupOrder
    || a.renderOrder - b.renderOrder
    || a.material.id - b.material.id
    || (a.materialVariant ?? 0) - (b.materialVariant ?? 0)
    || batched(a) - batched(b)
    || a.z - b.z
    || a.id - b.id;
}
