import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from './batch';

const box = (x: number, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(1, 1, 1).translate(x, 0, z);
const SIZE = { vertices: 1600, index: 2400, items: 64 };

function ahead(): THREE.Frustum {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
  camera.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

describe('lotes de mallas quietas', () => {
  it('dibuja solo las piezas que entran en cámara', () => {
    const batch = new Batch(new THREE.Group(), new THREE.MeshBasicMaterial(), SIZE);
    const front = batch.add(box(0, -20));
    const back = batch.add(box(0, 20));
    batch.cull(ahead());
    expect(front.page.getVisibleAt(front.id)).toBe(true);
    expect(back.page.getVisibleAt(back.id)).toBe(false);
  });

  it('no enseña una pieza apagada aunque entre en cámara', () => {
    const batch = new Batch(new THREE.Group(), new THREE.MeshBasicMaterial(), SIZE);
    const piece = batch.add(box(0, -20));
    piece.on = false;
    batch.cull(ahead());
    expect(piece.page.visible).toBe(false);
  });

  it('abre otra hoja cuando no cabe y tira la que se queda vacía', () => {
    const root = new THREE.Group();
    const batch = new Batch(root, new THREE.MeshBasicMaterial(), SIZE);
    const pieces = Array.from({ length: 8 }, (_, i) => batch.add(box(i * 3, -20)));
    const first = pieces.filter((p) => p.page === pieces[0]!.page);
    expect(root.children.length).toBeGreaterThan(1);
    const pages = root.children.length;
    for (const piece of first) batch.drop(piece);
    expect(root.children.length).toBe(pages - 1);
    expect(() => batch.cull(ahead())).not.toThrow();
  });

  it('con huecos fijos, lo nuevo ocupa el sitio de lo que se soltó', () => {
    const batch = new Batch(new THREE.Group(), new THREE.MeshBasicMaterial(), SIZE, { vertices: 24, index: 36 });
    const old = batch.add(box(0, 20));
    batch.drop(old);
    const fresh = batch.add(box(0, -20));
    expect(fresh.id).toBe(old.id);
    batch.cull(ahead());
    expect(fresh.page.getVisibleAt(fresh.id)).toBe(true);
  });
});
