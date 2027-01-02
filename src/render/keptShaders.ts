import * as THREE from 'three';

/**
 * Three.js destruye un sombreador en cuanto se libera el último material que lo usa. Al rehacer una figura, los suyos se
 * volvían a compilar iguales en pleno juego. Esto guarda el último material de cada clase para que el sombreador siga vivo.
 */
export class KeptShaders {
  private readonly kept = new Map<string, THREE.Material>();

  /** En lugar de liberarlo: guarda este y libera el que ocupaba su sitio. `name` es la pieza que vestía. */
  retire(name: string, material: THREE.Material): void {
    const key = `${name}:${material.customProgramCacheKey()}`;
    // Lo que ajusta el sombreador recuerda la figura entera: aquí ya no hace falta.
    material.onBeforeCompile = THREE.Material.prototype.onBeforeCompile;
    material.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
    const before = this.kept.get(key);
    if (before !== material) before?.dispose();
    this.kept.set(key, material);
  }

  get size(): number {
    return this.kept.size;
  }
}
