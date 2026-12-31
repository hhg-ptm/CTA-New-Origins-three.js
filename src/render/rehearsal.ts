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

/** La cara que mira al sol cuando se dibuja una sombra: la misma tabla que usa Three. */
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as const;

/**
 * Un doble por cada clase de sombra que echa lo que hay en `root`. Three no las compila con lo demás: esperaban al
 * primer fotograma, de una en una.
 */
export function shadowDoubles(root: THREE.Object3D): THREE.Mesh[] {
  const found = new Map<string, THREE.Mesh>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.castShadow || node.customDepthMaterial) return;
    const many = node instanceof THREE.InstancedMesh;
    const way = { many, tinted: many && node.instanceColor !== null, boned: node instanceof THREE.SkinnedMesh, batched: node instanceof THREE.BatchedMesh };
    const morphs = Object.entries(node.geometry.morphAttributes as Record<string, unknown[]>).map(([name, list]) => `${name}${list.length}`);
    for (const material of [node.material].flat() as THREE.MeshStandardMaterial[]) {
      const side = material.shadowSide ?? SHADOW_SIDE[material.side];
      const { map = null, alphaMap = null, alphaTest } = material;
      const key = [...Object.values(way), ...morphs, side, map?.channel, alphaMap?.channel, alphaTest > 0].join();
      if (found.has(key)) continue;
      const depth = new THREE.MeshDepthMaterial({ side, map, alphaMap, alphaTest });
      found.set(key, morphs.length ? standIn(depth, way, node.geometry) : standIn(depth, way));
    }
  });
  return [...found.values()];
}

/** Como el mapa de sombras a la hora de elegir sombreador; no se pinta en él. */
const shadowTarget = new THREE.WebGLRenderTarget(1, 1);

/** Compila algo como se dibuja en el mapa de sombras: sin niebla ni color. */
export function compileShadow(renderer: THREE.WebGLRenderer, piece: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene): Promise<unknown> {
  const { fog } = scene;
  const target = renderer.getRenderTarget();
  // Aquí solo se elige el sombreador: todo vuelve a su sitio antes de dibujar nada.
  scene.fog = null;
  renderer.setRenderTarget(shadowTarget);
  const compiled = renderer.compileAsync(piece, camera, scene);
  scene.fog = fog;
  renderer.setRenderTarget(target);
  return compiled;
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
