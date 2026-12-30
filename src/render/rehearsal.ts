import * as THREE from 'three';

/** Cómo se dibuja: cada combinación tiene su propio sombreador. */
interface Way {
  /** En lote, como la ciudad a media distancia. */
  batched?: boolean;
  /** Repetido muchas veces; `tinted`, cada uno con su color. */
  many?: boolean;
  tinted?: boolean;
  /** Con esqueleto. */
  boned?: boolean;
}

function triangle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
  return g;
}

/**
 * Un doble de algo que aún no ha salido a escena. No se dibuja nunca: sirve para compilar su sombreador en un
 * rato libre, que la primera vez que aparece de verdad detenía el juego.
 */
export function standIn(material: THREE.Material, { batched, many, tinted, boned }: Way = {}, geometry = triangle()): THREE.Mesh {
  if (batched) {
    const page = new THREE.BatchedMesh(1, 3, 3, material);
    page.addGeometry(geometry.setIndex([0, 1, 2]));
    return page;
  }
  if (boned) return new THREE.SkinnedMesh(geometry, material);
  if (!many) return new THREE.Mesh(geometry, material);
  const mesh = new THREE.InstancedMesh(geometry, material, 1);
  if (tinted) mesh.setColorAt(0, new THREE.Color());
  return mesh;
}

/** Lo mismo para las sombras de lo que se ve por las dos caras, con dibujo, con esqueleto o que cambia de forma. */
export function shadowStandIns(morphing: THREE.BufferGeometry): THREE.Mesh[] {
  const map = new THREE.Texture();
  const depth = (side: THREE.Side, drawn = false): THREE.Material => new THREE.MeshDepthMaterial({ side, map: drawn ? map : null });
  return [
    standIn(depth(THREE.DoubleSide), { many: true }), standIn(depth(THREE.DoubleSide), { boned: true }), standIn(depth(THREE.DoubleSide)), standIn(depth(THREE.DoubleSide, true)),
    standIn(depth(THREE.BackSide, true), { boned: true }), standIn(depth(THREE.BackSide), {}, morphing),
  ];
}
