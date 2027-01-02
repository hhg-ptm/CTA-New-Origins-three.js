import * as THREE from 'three';

/** Trozo de una malla que junta muchas piezas: lo que ocupa y qué índices son suyos. */
export interface RayPiece {
  readonly sphere: THREE.Sphere;
  readonly id: number;
  readonly geometry: number;
}

const inverse = new THREE.Matrix4();
const local = new THREE.Ray();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const reach = new THREE.Line3();
const nearest = new THREE.Vector3();
const ball = new THREE.Sphere();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const at = new THREE.Vector3();
const range = { start: 0, count: 0 };

/** ¿Pasa por la esfera el tramo de rayo que interesa? */
const crosses = (sphere: THREE.Sphere): boolean => reach.closestPointToPoint(sphere.center, true, nearest).distanceToSquared(sphere.center) <= sphere.radius * sphere.radius;

/** Prueba los triángulos de un rango de índices contra el tramo `from`–`to`, en ejes de la malla. */
function triangles(mesh: THREE.Mesh, ray: THREE.Raycaster, start: number, count: number, out: THREE.Intersection[]): void {
  const { index, attributes, drawRange } = mesh.geometry;
  const position = attributes.position as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  const { side } = mesh.material as THREE.Material;
  const plain = position instanceof THREE.BufferAttribute;
  const data = (plain ? position.array : position.data.array) as ArrayLike<number>;
  const stride = plain ? position.itemSize : position.data.stride;
  const offset = plain ? 0 : position.offset;
  // En enteros comprimidos, los mismos límites pero en sus unidades no valen: se leen ya convertidos.
  const raw = !position.normalized;
  const ids = index?.array;
  const first = Math.max(start, drawRange.start);
  const last = Math.min(index ? index.count : position.count, start + count, drawRange.start + drawRange.count);
  // Una pizca de más: lo descartado aquí no se vuelve a mirar.
  const slack = 1e-4 * (1 + Math.max(Math.abs(from.x), Math.abs(from.y), Math.abs(from.z), Math.abs(to.x), Math.abs(to.y), Math.abs(to.z)));
  const [x0, x1] = [Math.min(from.x, to.x) - slack, Math.max(from.x, to.x) + slack];
  const [y0, y1] = [Math.min(from.y, to.y) - slack, Math.max(from.y, to.y) + slack];
  const [z0, z1] = [Math.min(from.z, to.z) - slack, Math.max(from.z, to.z) + slack];
  for (let i = first; i + 2 < last; i += 3) {
    const a = ids ? ids[i]! : i;
    const b = ids ? ids[i + 1]! : i + 1;
    const c = ids ? ids[i + 2]! : i + 2;
    if (raw) {
      const pa = a * stride + offset;
      const pb = b * stride + offset;
      const pc = c * stride + offset;
      const ax = data[pa]!;
      const bx = data[pb]!;
      const cx = data[pc]!;
      if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1)) continue;
      const az = data[pa + 2]!;
      const bz = data[pb + 2]!;
      const cz = data[pc + 2]!;
      if ((az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) continue;
      const ay = data[pa + 1]!;
      const by = data[pb + 1]!;
      const cy = data[pc + 1]!;
      if ((ay < y0 && by < y0 && cy < y0) || (ay > y1 && by > y1 && cy > y1)) continue;
    }
    A.fromBufferAttribute(position, a);
    B.fromBufferAttribute(position, b);
    C.fromBufferAttribute(position, c);
    const hit = side === THREE.BackSide ? local.intersectTriangle(C, B, A, true, at) : local.intersectTriangle(A, B, C, side === THREE.FrontSide, at);
    if (!hit) continue;
    const point = at.clone().applyMatrix4(mesh.matrixWorld);
    const distance = ray.ray.origin.distanceTo(point);
    if (distance < ray.near || distance > ray.far) continue;
    out.push({ distance, point, object: mesh, faceIndex: Math.floor(i / 3), face: { a, b, c, normal: THREE.Triangle.getNormal(A, B, C, new THREE.Vector3()), materialIndex: 0 } });
  }
}

function cast(mesh: THREE.Mesh, ray: THREE.Raycaster, out: THREE.Intersection[]): void {
  if (!mesh.layers.test(ray.layers)) return;
  const pieces = mesh instanceof THREE.BatchedMesh ? mesh.userData.pieces as readonly RayPiece[] | undefined : undefined;
  // Lo que no es una malla corriente (con huesos, varios materiales o apagada para los rayos) sigue a su manera.
  if (!pieces && (mesh.raycast !== THREE.Mesh.prototype.raycast || Array.isArray(mesh.material) || mesh.geometry.morphAttributes.position)) {
    mesh.raycast(ray, out);
    return;
  }
  const { geometry, matrixWorld } = mesh;
  reach.start.copy(ray.ray.origin).addScaledVector(ray.ray.direction, ray.near);
  reach.end.copy(ray.ray.origin).addScaledVector(ray.ray.direction, ray.far);
  if (!pieces) {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!crosses(ball.copy(geometry.boundingSphere!).applyMatrix4(matrixWorld))) return;
  }
  const into = (): void => {
    inverse.copy(matrixWorld).invert();
    local.copy(ray.ray).applyMatrix4(inverse);
    from.copy(reach.start).applyMatrix4(inverse);
    to.copy(reach.end).applyMatrix4(inverse);
  };
  if (!pieces) {
    into();
    triangles(mesh, ray, 0, Infinity, out);
    return;
  }
  const batch = mesh as THREE.BatchedMesh;
  for (const { sphere, id, geometry: shape } of pieces) {
    if (!batch.getVisibleAt(id) || !crosses(ball.copy(sphere).applyMatrix4(matrixWorld))) continue;
    into();
    batch.getGeometryRangeAt(shape, range as never);
    triangles(mesh, ray, range.start, range.count, out);
  }
}

/**
 * Lo mismo que `Raycaster.intersectObjects` sin los hijos, para mallas de decenas de miles de triángulos: antes de
 * hacer cuentas descarta las mallas, las piezas y los triángulos que no toca el tramo entre `near` y `far`. Una bala
 * mira dos metros de pared, y probar el rayo entero contra cada triángulo de la calle costaba un tirón por disparo.
 */
export function strike(ray: THREE.Raycaster, meshes: readonly THREE.Mesh[]): THREE.Intersection[] {
  const out: THREE.Intersection[] = [];
  for (const mesh of meshes) cast(mesh, ray, out);
  return out.sort((a, b) => a.distance - b.distance);
}
