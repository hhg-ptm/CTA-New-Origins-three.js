import type * as THREE from 'three';

/**
 * Antes de dibujar, Three.js recorre la escena entera para rehacer matrices, se vean o no
 * los objetos: con miles de piezas de edificio era lo más caro del fotograma.
 */

/** Raíz de cosas fijas: quien cambie algo dentro llama a `updateMatrixWorld(true)` en lo que ha movido. */
export function settled(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.updateMatrixWorld = () => {};
}

/** Mientras no se ve, no se pone al día. Al volver a verse lo hace antes de dibujarse. */
export function restful<T extends THREE.Object3D>(root: T): T {
  const update = root.updateMatrixWorld.bind(root);
  root.updateMatrixWorld = (force) => { if (root.visible) update(force); };
  return root;
}
