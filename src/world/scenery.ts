import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import type { Materials } from '../render/materials';

export const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 2 });
export const LAMP_X = [-13, 0, 13] as const;

/** Decorado del chunk inicial según la referencia visual. Solo visual: no colisiona. */
export function addScenery(root: THREE.Group, mats: Materials): void {
  const rnd = mulberry32(4242);
  const box = (color: number, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.solid(color, 0.95));
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Calzada de asfalto con marcas viales.
  box(0x55555a, 44, 0.008, 7, 0, -0.046, -0.6, false);
  for (const z of [-0.72, -0.48]) box(0xd9a92c, 44, 0.008, 0.09, 0, -0.038, z, false);
  for (const x of [-8, 8]) box(0xd8d5cb, 0.22, 0.008, 3.2, x, -0.036, 1.2, false);
  // Césped entre la acera sur y el borde.
  box(0x3f5a27, 42, 0.02, 2.7, 0, -0.035, 5.55, false);

  // Arbustos y matas instanciados (dos tonos de verde y algunas flores).
  const leaf = new THREE.IcosahedronGeometry(0.34, 1);
  const bushes = (color: number, count: number, size: number): void => {
    const mesh = new THREE.InstancedMesh(leaf, mats.solid(color, 1), count);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const s = size * (0.6 + rnd() * 0.7);
      o.position.set(-20.5 + rnd() * 41, s * 0.22, 4.7 + rnd() * 1.9);
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      o.scale.setScalar(s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  bushes(0x3c6426, 110, 1.1);
  bushes(0x5d8230, 80, 0.9);
  bushes(0xc4792a, 18, 0.45);

  // Valla de estacas blancas.
  for (let x = -20; x <= 4; x += 0.28) box(0xe6dfc8, 0.1, 0.72, 0.05, x, 0.36, 4.45);
  for (const y of [0.22, 0.54]) box(0xe6dfc8, 24, 0.07, 0.03, -8, y, 4.42);

  // Conos de obra.
  const cone = new THREE.ConeGeometry(0.17, 0.55, 10);
  for (const x of [-3.5, -0.8, 2.6]) {
    const m = new THREE.Mesh(cone, mats.solid(0xff6414, 0.7));
    m.position.set(x, 0.24, 2.2);
    m.castShadow = true;
    root.add(m);
    box(0xe86010, 0.4, 0.05, 0.4, x, -0.01, 2.2);
  }

  // Farolas con luz cálida.
  const glow = lampGlow;
  for (const x of LAMP_X) {
    box(0x23252a, 0.11, 3.2, 0.11, x, 1.6, 3.95);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), glow);
    lamp.position.set(x, 3.3, 3.95);
    root.add(lamp);
    box(0x23252a, 0.4, 0.08, 0.4, x, 3.5, 3.95);
  }

  // Coches aparcados (decorado).
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12);
  wheel.rotateX(Math.PI / 2);
  for (const [x, paint] of [[-15.5, 0xd8d4c8], [-10.5, 0x7a2d28], [10, 0x3d5a72]] as const) {
    box(paint, 3.9, 0.55, 1.7, x, 0.62, 1.95);
    box(paint, 1.9, 0.1, 1.55, x - 0.25, 1.48, 1.95);
    box(0x1c2a36, 2.0, 0.55, 1.58, x - 0.25, 1.17, 1.95);
    box(0xfff1c0, 0.05, 0.16, 1.4, x + 1.97, 0.68, 1.95, false);
    box(0xb02a20, 0.05, 0.14, 1.4, x - 1.97, 0.68, 1.95, false);
    for (const dx of [-1.25, 1.25]) {
      for (const dz of [-0.82, 0.82]) {
        const m = new THREE.Mesh(wheel, mats.solid(0x151516, 0.9));
        m.position.set(x + dx, 0.32, 1.95 + dz);
        m.castShadow = true;
        root.add(m);
      }
    }
  }

  // Cables aéreos.
  for (const [y, z] of [[4.2, 3.9], [4.45, 4.05], [4.7, 3.8]] as const) box(0x17181a, 42, 0.015, 0.015, 0, y, z);

  // Pinos al fondo del césped.
  for (const x of [7, 9.2, 11.6, 16, -21]) {
    const h = 0.9 + rnd() * 0.3;
    box(0x5a3a24, 0.24, 1.6 * h, 0.24, x, 0.8 * h, 6.3);
    for (let i = 0; i < 4; i += 1) {
      const tier = new THREE.Mesh(new THREE.ConeGeometry((1.1 - i * 0.2) * h, 1.2 * h, 9), mats.solid(i % 2 ? 0x2f5128 : 0x27461f, 1));
      tier.position.set(x, (1.5 + i * 0.62) * h, 6.3);
      tier.castShadow = true;
      tier.receiveShadow = true;
      root.add(tier);
    }
  }
}
