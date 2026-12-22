import * as THREE from 'three';

/**
 * Colores de una figura. La ropa y el pelo de `person.glb` van horneados en
 * gris claro (pliegues, costuras y tejido): aquí se les da el tinte.
 */
export interface Outfit {
  top: number;
  shirt: number;
  pants: number;
  hair: number;
  /** Multiplica la piel pintada. */
  skin: number;
  shoes?: number;
  beard?: boolean;
}

export const PLAYER_OUTFIT: Outfit = {
  top: 0x7a7a4e, shirt: 0xc9c5bb, pants: 0x46607f, hair: 0x6a452b, skin: 0xffffff, beard: true,
};

/** Tiñe un clon del modelo; cada figura tiene sus propios materiales. */
export function dressFigure(root: THREE.Object3D, look: Outfit): void {
  const color: Record<string, number> = {
    Jacket: look.top,
    Shirt: look.shirt,
    Pants: look.pants,
    Hair: look.hair,
    Beard: look.hair,
    Head: look.skin,
    Hand: look.skin,
    Shoes: look.shoes ?? 0xffffff,
  };
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const tint = color[node.name];
    if (tint === undefined) return;
    if (node.name === 'Beard') node.visible = look.beard === true;
    const material = (node.material as THREE.MeshStandardMaterial).clone();
    material.color.set(tint);
    for (const map of [material.map, material.normalMap]) if (map) map.anisotropy = 8;
    node.material = material;
  });
}
