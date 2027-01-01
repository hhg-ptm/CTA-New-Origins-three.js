import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Bolsos y correas, en coordenadas del modelo en reposo (mira a −Z). Cada pieza
 * lleva en `color` cuánto oscurece el tono de la tela.
 */

type V3 = readonly [number, number, number];

/** Tinte uniforme de una pieza: multiplica el color de la tela. */
export function shaded(geometry: THREE.BufferGeometry, shade: number): THREE.BufferGeometry {
  const { count } = geometry.attributes.position!;
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(shade), 3));
  return geometry;
}

/**
 * Cinta que pasa por `points` tumbada sobre el cuerpo: la cara mira siempre
 * hacia fuera del tronco. `spine` es la distancia al centro del eje del que se aparta.
 */
export function ribbon(points: readonly V3[], width: number, thick: number, spine = 0, steps = 26): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const position: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  const along = new THREE.Vector3();
  const out = new THREE.Vector3();
  const across = new THREE.Vector3();
  const corner = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    curve.getPointAt(i / steps, p);
    curve.getTangentAt(i / steps, along);
    // Por encima del pecho la cara mira hacia arriba; más abajo, en horizontal.
    out.set(p.x - spine, p.y - Math.min(p.y, 1.27), p.z);
    out.addScaledVector(along, -out.dot(along)).normalize();
    across.crossVectors(along, out);
    for (const [a, o] of [[-0.5, 0], [-0.42, 1], [0.42, 1], [0.5, 0]] as const) {
      corner.copy(p).addScaledVector(across, a * width).addScaledVector(out, o * thick);
      position.push(corner.x, corner.y, corner.z);
    }
    if (i === 0) continue;
    for (let k = 0; k < 4; k += 1) {
      const a = (i - 1) * 4 + k;
      const b = (i - 1) * 4 + ((k + 1) % 4);
      index.push(a, b, a + 4, b, b + 4, a + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  // Sin compartir vértices: los cantos quedan marcados.
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Bolsa acolchada: caja redondeada que se afina arriba y se abomba en el centro. */
function pouch(w: number, h: number, d: number, x: number, y: number, z: number, taper: number, bulge: number, lean = 0): THREE.BufferGeometry {
  const box = new RoundedBoxGeometry(w, h, d, 5, Math.min(w, h, d) * 0.42);
  const at = box.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i += 1) {
    const v = at.getY(i) / h + 0.5;
    const u = at.getX(i) / w;
    const back = Math.max(0, at.getZ(i) / d + 0.5);
    at.setX(i, at.getX(i) * (1 - taper * v * v));
    at.setZ(i, at.getZ(i) * (1 - taper * 1.2 * v * v * back) + back * bulge * Math.cos(u * Math.PI) * Math.sin(Math.min(1, v * 1.1) * Math.PI) - lean * v);
  }
  box.computeVertexNormals();
  box.deleteAttribute('uv');
  const flat = box.index ? box.toNonIndexed() : box;
  return flat.translate(x, y, z);
}

const bar = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0): THREE.BufferGeometry => {
  const box = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  box.deleteAttribute('uv');
  return box.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z));
};
const bend = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  return flat;
};
const sides = [-1, 1] as const;

/** Asa de la mochila: por ahí se coge al quitársela. */
export const PACK_HANDLE: V3 = [0, 1.425, 0.15];
/** Base de la mochila, que es lo que toca el suelo. */
export const PACK_FOOT: V3 = [0, 0.955, 0.195];

/** Saco, bolsillo y asa: lo que sigue siendo mochila cuando está en el suelo. */
const packBody = (): THREE.BufferGeometry[] => [
  shaded(pouch(0.29, 0.43, 0.145, 0, 1.17, 0.187, 0.16, 0.022), 1),
  // Bolsillo delantero y su tapeta.
  shaded(pouch(0.225, 0.2, 0.06, 0, 1.075, 0.272, 0.05, 0.014), 0.84),
  shaded(bar(0.19, 0.007, 0.012, 0, 1.158, 0.301), 0.2),
  // Cremallera del saco, en arco.
  shaded(bend(new THREE.TorusGeometry(0.113, 0.0045, 4, 20, Math.PI).applyMatrix4(new THREE.Matrix4().makeScale(1, 0.85, 1).setPosition(0, 1.235, 0.253))), 0.2),
  ...sides.map((s) => shaded(bar(0.007, 0.05, 0.012, s * 0.113, 1.212, 0.258), 0.2)),
  // Fondo reforzado, bolsillos de red y tirador.
  shaded(pouch(0.296, 0.075, 0.152, 0, 0.99, 0.188, 0, 0.012), 0.5),
  ...sides.map((s) => shaded(pouch(0.035, 0.15, 0.1, s * 0.143, 1.05, 0.185, 0, 0), 0.6)),
  shaded(bar(0.01, 0.034, 0.008, 0.082, 1.142, 0.306, 0, 0.12), 0.35),
  shaded(bend(new THREE.TorusGeometry(0.034, 0.0075, 5, 12, Math.PI).translate(0, 1.378, 0.15)), 0.45),
];

/** Puesta: los tirantes rodean el hombro y vuelven bajo el brazo. */
export const backpackWorn = (): THREE.BufferGeometry => mergeGeometries([
  ...packBody(),
  ...sides.flatMap((s) => [
    shaded(ribbon([
      [s * 0.062, 1.345, 0.125], [s * 0.076, 1.405, 0.092], [s * 0.092, 1.424, 0.03], [s * 0.1, 1.412, -0.035],
      [s * 0.106, 1.36, -0.082], [s * 0.112, 1.29, -0.1], [s * 0.121, 1.2, -0.094],
    ], 0.052, 0.013, s * 0.05), 0.62),
    shaded(ribbon([
      [s * 0.121, 1.215, -0.092], [s * 0.134, 1.13, -0.074], [s * 0.158, 1.065, -0.025], [s * 0.162, 1.025, 0.05], [s * 0.128, 0.995, 0.13],
    ], 0.024, 0.006, s * 0.05), 0.38),
  ]),
])!;

/** Suelta: los tirantes cuelgan por detrás del saco. */
export const backpackLoose = (): THREE.BufferGeometry => mergeGeometries([
  ...packBody(),
  ...sides.map((s) => shaded(ribbon([
    [s * 0.062, 1.35, 0.12], [s * 0.078, 1.34, 0.085], [s * 0.088, 1.24, 0.066], [s * 0.1, 1.12, 0.072], [s * 0.118, 1.0, 0.115],
  ].map(([x, y, z]) => [x!, y!, z!] as const), 0.045, 0.012, s * 0.09), 0.62)),
])!;

/** Bandolera: la correa cruza el pecho desde el hombro contrario. */
export const satchelWorn = (): THREE.BufferGeometry => mergeGeometries([
  shaded(pouch(0.085, 0.21, 0.28, 0.225, 0.89, 0.03, 0, 0), 1),
  shaded(pouch(0.096, 0.125, 0.288, 0.226, 0.95, 0.03, 0, 0), 0.8),
  shaded(bar(0.008, 0.035, 0.03, 0.276, 0.9, 0.03), 0.45),
  shaded(ribbon([
    [0.215, 0.985, -0.085], [0.16, 1.07, -0.098], [0.07, 1.2, -0.118], [-0.03, 1.33, -0.112], [-0.085, 1.41, -0.05], [-0.092, 1.432, 0.02],
    [-0.06, 1.38, 0.098], [0.03, 1.24, 0.116], [0.13, 1.09, 0.104], [0.215, 0.985, 0.135],
  ], 0.034, 0.008, 0, 44), 0.6),
])!;

/** Correa de un arma colgada de un hombro (`s`: 1, el derecho): de `high`, por encima y bajo el brazo, a `low`. Por fuera de la mochila si la hay. */
export function slingStrap(s: 1 | -1, high: V3, low: V3, out: number): THREE.BufferGeometry {
  const round: V3[] = [
    [0.108, 1.405, 0.085], [0.116, 1.425, 0.03], [0.122, 1.414, -0.035], [0.126, 1.36, -0.084], [0.133, 1.28, -0.102],
    [0.142, 1.19, -0.095], [0.156, 1.11, -0.066], [0.17, 1.06, -0.012], [0.166, 1.03, 0.05],
  ];
  return ribbon([high, ...round.map(([x, y, z], i): V3 => [s * (x + (i > 5 ? out : 0)), y + (i < 3 ? out : 0), z - (i > 2 && i < 7 ? out : 0)]), low], 0.032, 0.008, s * 0.05, 40);
}

/** Correa de guitarra: del final de la caja al mástil, por el hombro izquierdo. */
export const guitarStrap = (): THREE.BufferGeometry => ribbon([
  [0.235, 0.98, -0.16], [0.215, 1.03, 0.0], [0.13, 1.12, 0.104], [0.02, 1.27, 0.118], [-0.075, 1.4, 0.085], [-0.095, 1.436, 0.01],
  [-0.092, 1.4, -0.075], [-0.09, 1.28, -0.13], [-0.095, 1.13, -0.19],
], 0.045, 0.007, 0, 44);

/** Contorno de la caja de una guitarra; +X hacia el fondo, −X hacia el mástil. */
export function guitarBody(depth: number): THREE.BufferGeometry {
  const half: [number, number][] = [
    [0.205, 0], [0.2, 0.07], [0.165, 0.135], [0.1, 0.163], [0.035, 0.145], [-0.02, 0.108], [-0.055, 0.1], [-0.1, 0.113], [-0.15, 0.115], [-0.19, 0.08], [-0.2, 0.03],
  ];
  const ring = [...half, ...half.slice(1).reverse().map(([x, y]): [number, number] => [x, -y])];
  const outline = new THREE.CatmullRomCurve3(ring.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(64);
  const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, p.y)));
  return new THREE.ExtrudeGeometry(shape, { depth: depth - 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -(depth - 0.012) / 2);
}
