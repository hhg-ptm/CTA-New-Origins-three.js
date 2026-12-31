/** Pinta las texturas en su propio hilo mientras se descarga la ciudad. Se le dice qué parte le toca: hay dos trabajando a la vez. */
import { LEAF_KINDS, paintLeaf, paintSurfaces } from './paint';
import { paintPuffs } from './puffs';
import type { Painted } from './textures';

export type Share = 'surfaces' | 'rest';

const reply = (data: Partial<Painted>, transfer: Transferable[]): void => (self as unknown as { postMessage(data: Partial<Painted>, transfer: Transferable[]): void }).postMessage(data, transfer);

self.onmessage = ({ data: share }: MessageEvent<Share>) => {
  if (share === 'surfaces') {
    const surfaces = paintSurfaces();
    reply({ surfaces }, Object.values(surfaces).flatMap(({ color, normal }) => [color.buffer, normal.buffer]));
    return;
  }
  const leaves = Object.fromEntries(LEAF_KINDS.map((kind) => [kind, paintLeaf(kind)])) as Painted['leaves'];
  const puffs = paintPuffs();
  reply({ leaves, puffs }, [...Object.values(leaves).map((data) => data.buffer), puffs.buffer]);
};
