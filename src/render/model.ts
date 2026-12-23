import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Descarga una figura de `public/models`. En la versión publicada viaja comprimida como `.bin`
 * (ver `vite.config.ts`): el servidor no comprime los `.glb` y pesan más del doble.
 */
export async function loadModel(name: string): Promise<THREE.Group> {
  const url = `${import.meta.env.BASE_URL}models/${name}.${import.meta.env.DEV ? 'glb' : 'bin'}`;
  const manager = THREE.DefaultLoadingManager;
  manager.itemStart(url);
  try {
    const reply = await fetch(url);
    if (!reply.ok) throw new Error(`${reply.status} en ${url}`);
    let bytes = await reply.arrayBuffer();
    const head = new Uint8Array(bytes, 0, 2);
    if (head[0] === 0x1f && head[1] === 0x8b) bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return (await new GLTFLoader().parseAsync(bytes, '')).scene;
  } finally {
    manager.itemEnd(url);
  }
}
