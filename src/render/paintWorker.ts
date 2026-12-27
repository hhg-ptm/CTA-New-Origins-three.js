/** Pinta las texturas en su propio hilo mientras se descarga la ciudad. */
import { LEAF_KINDS, paintLeaf, paintSurfaces } from './paint';
import type { Painted } from './textures';

const surfaces = paintSurfaces();
const leaves = Object.fromEntries(LEAF_KINDS.map((kind) => [kind, paintLeaf(kind)])) as Painted['leaves'];
const painted: Painted = { surfaces, leaves };
(self as unknown as { postMessage(data: Painted, transfer: Transferable[]): void }).postMessage(painted, [
  ...Object.values(surfaces).flatMap(({ color, normal }) => [color.buffer, normal.buffer]), ...Object.values(leaves).map((data) => data.buffer),
]);
