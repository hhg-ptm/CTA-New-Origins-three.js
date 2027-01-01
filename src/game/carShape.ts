import * as THREE from 'three';
import { bulkOf, CAR_MODELS, type CarKind } from './carModels';

/**
 * Alto de la carrocería punto por punto: el capó, el techo y el maletero no llegan a la misma
 * altura, y de ello depende por dónde pasa una bala y dónde se pisa al subirse a un coche.
 */
const CELL = 0.1;
/** Lo de dentro y lo que gira no cuenta como carrocería. */
const INSIDE = /^(Interior|Seat|Dial|Leather)$/;

interface Relief { nx: number; nz: number; x0: number; z0: number; top: Float32Array }
const reliefs = new Map<CarKind, Relief>();

/** Mide el modelo de una clase de coche, una sola vez. */
export function learnShape(kind: CarKind, source: THREE.Object3D): void {
  if (reliefs.has(kind)) return;
  const { nose, half } = bulkOf(kind);
  const [x0, z0] = [-half, -nose];
  const [nx, nz] = [Math.ceil((half * 2) / CELL), Math.ceil((nose * 2) / CELL)];
  const raw = new Float32Array(nx * nz);
  source.updateWorldMatrix(true, true);
  const inverse = source.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  source.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || INSIDE.test((node.material as THREE.Material).name) || /^(Wheel|Steering)/.test(node.name) || /^(Wheel|Steering)/.test(node.parent?.name ?? '')) return;
    const position = node.geometry.getAttribute('position');
    const index = node.geometry.index;
    if (!position) return;
    matrix.multiplyMatrices(inverse, node.matrixWorld);
    // En casillas, para no repetir la división en cada triángulo.
    const p = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 1) {
      at.fromBufferAttribute(position, i).applyMatrix4(matrix);
      p.set([(at.x - x0) / CELL - 0.5, at.y, (at.z - z0) / CELL - 0.5], i * 3);
    }
    const count = index ? index.count : position.count;
    for (let t = 0; t + 2 < count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k) * 3) as [number, number, number];
      const [ax, az, bx, bz, cx, cz] = [p[a]!, p[a + 2]!, p[b]!, p[b + 2]!, p[c]!, p[c + 2]!];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-6) continue;
      for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))); i += 1) {
        for (let j = Math.max(0, Math.ceil(Math.min(az, bz, cz))); j <= Math.min(nz - 1, Math.floor(Math.max(az, bz, cz))); j += 1) {
          const v = ((i - ax) * (cz - az) - (cx - ax) * (j - az)) / area;
          const w = ((bx - ax) * (j - az) - (i - ax) * (bz - az)) / area;
          if (v < 0 || w < 0 || v + w > 1) continue;
          const y = p[a + 1]! + (p[b + 1]! - p[a + 1]!) * v + (p[c + 1]! - p[a + 1]!) * w;
          if (y > raw[j * nx + i]!) raw[j * nx + i] = y;
        }
      }
    }
  });
  if (!raw.some((y) => y > 0.3)) return;
  // Una antena no es un escalón: ninguna casilla sobresale de las de su alrededor.
  const top = raw.map((y, n) => {
    const [i, j] = [n % nx, Math.floor(n / nx)];
    const around: number[] = [];
    for (let di = -1; di <= 1; di += 1) for (let dj = -1; dj <= 1; dj += 1) {
      if ((di || dj) && i + di >= 0 && i + di < nx && j + dj >= 0 && j + dj < nz) around.push(raw[(j + dj) * nx + i + di]!);
    }
    around.sort((a, b) => b - a);
    return y > 0 ? Math.min(y, around[2]! + 0.04) : around[2]!;
  });
  reliefs.set(kind, { nx, nz, x0, z0, top });
}

/** Alto de la carrocería a `side` metros del eje y `along` por delante del centro; fuera de ella, el del borde más cercano. */
export function shapeTop(kind: CarKind, side: number, along: number): number {
  const relief = reliefs.get(kind);
  if (!relief) {
    const { lift, cabin, bike } = CAR_MODELS[kind];
    const { nose } = bulkOf(kind);
    if (nose > 4) return cabin.top;
    if (bike) return 0.85;
    return along > cabin.back && along < cabin.front ? cabin.top : 0.92 + lift;
  }
  const { nx, nz, x0, z0, top } = relief;
  // El borde mismo cae a plomo: se mira algo más adentro.
  const i = Math.max(2, Math.min(nx - 3, Math.floor((side - x0) / CELL)));
  const j = Math.max(2, Math.min(nz - 3, Math.floor((along - z0) / CELL)));
  return Math.max(0.3, top[j * nx + i]!);
}
