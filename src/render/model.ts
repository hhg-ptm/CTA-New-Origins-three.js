import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fetchPacked } from '../core/fetchPacked';
import { unpackGlb } from '../core/packGlb';

/** Descarga una figura de `public/models`. En la versión publicada viaja aligerada y comprimida como `.bin` (ver `vite.config.ts`). */
export async function loadModel(name: string): Promise<THREE.Group> {
  const url = `${import.meta.env.BASE_URL}models/${name}.${import.meta.env.DEV ? 'glb' : 'bin'}`;
  const manager = THREE.DefaultLoadingManager;
  manager.itemStart(url);
  try {
    const glb = import.meta.env.DEV ? await (await fetch(url)).arrayBuffer() : unpackGlb(await fetchPacked(url));
    return (await new GLTFLoader().parseAsync(glb, '')).scene;
  } finally {
    manager.itemEnd(url);
  }
}
