import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const templates = new Map<number, THREE.BufferGeometry>();

/**
 * Caja de cantos redondeados. Todos los vértices caen en las esquinas, así que
 * cualquier tamaño sale de estirar una misma plantilla: es mucho más barato que
 * generarla entera, y los muebles y fachadas usan miles.
 */
export function roundedBox(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  let template = templates.get(segments);
  if (!template) {
    // Geometría suelta: clonar la original volvería a generarla.
    template = new THREE.BufferGeometry().copy(new RoundedBoxGeometry(2, 2, 2, segments, 0.5));
    templates.set(segments, template);
  }
  const geometry = template.clone();
  const r = Math.min(w / 2, h / 2, d / 2, radius);
  const position = geometry.attributes.position!.array as Float32Array;
  const normal = geometry.attributes.normal!.array;
  const reach = [w / 2 - r, h / 2 - r, d / 2 - r] as const;
  for (let i = 0; i < position.length; i += 1) position[i] = Math.sign(position[i]!) * reach[i % 3]! + normal[i]! * r;
  geometry.boundingBox = null;
  geometry.boundingSphere = null;
  return geometry;
}
