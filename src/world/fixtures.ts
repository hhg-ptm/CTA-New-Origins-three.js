import * as THREE from 'three';
import { rectPolygon } from '../core/geom';
import type { Materials } from '../render/materials';
import { mist } from '../render/mist';
import type { Solid } from './structures';

/** En el orden de `tools/mobiliario.mjs`. */
export const FIXTURES = ['containers', 'postbox', 'fountain', 'bump', 'crossing', 'bollard', 'chevron'] as const;
/** `[clase, x, z, rumbo en milésimas, ancho en centímetros]`. */
export type FixtureDef = readonly number[];

/** Dos de resto, grises, y el verde del vidrio. */
const BINS = [0x565b5d, 0x565b5d, 0x2f6b48] as const;

let sign: THREE.MeshStandardMaterial | null = null;
/** Cara de la señal de paso de peatones, dibujada: cuadro azul, triángulo blanco y peatón. */
function crossingFace(): THREE.MeshStandardMaterial {
  if (sign) return sign;
  sign = new THREE.MeshStandardMaterial({ name: 'CrossingSign', color: 0xffffff, roughness: 0.5 });
  if (typeof document === 'undefined') return sign;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#e8eaec';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1d4f9e';
  g.fillRect(5, 5, 118, 118);
  g.fillStyle = '#f2f3f4';
  g.beginPath();
  g.moveTo(64, 14);
  g.lineTo(114, 108);
  g.lineTo(14, 108);
  g.fill();
  g.strokeStyle = g.fillStyle = '#17191c';
  g.beginPath();
  g.arc(64, 43, 6, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.lineCap = 'round';
  for (const line of [[64, 54, 62, 74], [62, 74, 74, 96], [62, 74, 50, 96], [64, 57, 77, 68], [63, 57, 51, 69]] as const) {
    g.beginPath();
    g.moveTo(line[0], line[1]);
    g.lineTo(line[2], line[3]);
    g.stroke();
  }
  for (const x of [34, 50, 66, 82]) g.fillRect(x, 100, 10, 5);
  sign.map = new THREE.CanvasTexture(canvas);
  sign.map.colorSpace = THREE.SRGBColorSpace;
  sign.map.anisotropy = 4;
  sign.onBeforeCompile = (shader) => { mist(shader); };
  return sign;
}

let arrows: THREE.MeshStandardMaterial | null = null;
/** Cara del panel de curva: galones blancos sobre azul oscuro. */
function chevronFace(): THREE.MeshStandardMaterial {
  if (arrows) return arrows;
  arrows = new THREE.MeshStandardMaterial({ name: 'ChevronPanel', color: 0xffffff, roughness: 0.5 });
  if (typeof document === 'undefined') return arrows;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#1b2740';
  g.fillRect(0, 0, 256, 72);
  g.fillStyle = '#e9ebea';
  for (let i = 0; i < 4; i += 1) {
    const x = 6 + i * 64;
    g.beginPath();
    for (const [u, v] of [[0, 4], [24, 4], [52, 36], [24, 68], [0, 68], [28, 36]] as const) g.lineTo(x + u, v);
    g.fill();
  }
  arrows.map = new THREE.CanvasTexture(canvas);
  arrows.map.colorSpace = THREE.SRGBColorSpace;
  arrows.map.anisotropy = 4;
  arrows.onBeforeCompile = (shader) => { mist(shader); };
  return arrows;
}

/** Contenedores, buzones, fuentes de beber y badenes de un trozo. A `front` va lo que lleva dibujo propio, que no se funde. */
export function addFixtures(parent: THREE.Object3D, mats: Materials, front: THREE.Object3D, defs: readonly FixtureDef[], ground: (x: number, z: number) => number): Solid[] {
  const solids: Solid[] = [];
  const faces: THREE.Mesh[] = [];
  for (const [code, x = 0, z = 0, turn = 0, wide = 0] of defs) {
    const kind = FIXTURES[code!];
    const angle = turn / 1000;
    const y = ground(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = angle;
    const put = (geometry: THREE.BufferGeometry, material: THREE.Material, px: number, py: number, pz: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    if (kind === 'containers') {
      // La cuesta se reparte entre los tres.
      const fall = ground(x + Math.sin(angle) * 1.5, z + Math.cos(angle) * 1.5) - y;
      BINS.forEach((color, i) => {
        const at = (i - 1) * 1.5;
        const dy = (fall * at) / 1.5;
        const body = mats.solid(color, 0.7);
        const lid = mats.solid(new THREE.Color(color).multiplyScalar(0.72).getHex(), 0.65);
        put(new THREE.BoxGeometry(1.02, 1.05, 1.34), body, 0, dy + 0.68, at);
        const top = new THREE.CylinderGeometry(0.52, 0.52, 1.34, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
        put(top.scale(1, 0.42, 1), lid, 0, dy + 1.2, at);
        for (const s of [-1, 1]) put(new THREE.BoxGeometry(1.1, 0.06, 0.05), lid, 0, dy + 1.02, at + s * 0.68);
        for (const [u, v] of [[-0.4, -0.5], [0.4, -0.5], [-0.4, 0.5], [0.4, 0.5]] as const) put(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 8).rotateZ(Math.PI / 2), mats.solid(0x202224, 0.9), u, dy + 0.09, at + v);
      });
      solids.push({ poly: rectPolygon(x, z, 1.05, 4.4, angle), top: y + 1.35 });
    } else if (kind === 'postbox') {
      const yellow = mats.solid(0xe2b11f, 0.55);
      put(new THREE.CylinderGeometry(0.27, 0.27, 1.15, 14), yellow, 0, 0.66, 0);
      put(new THREE.SphereGeometry(0.275, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), yellow, 0, 1.235, 0);
      put(new THREE.CylinderGeometry(0.25, 0.27, 0.1, 14), mats.solid(0x2a2c2e, 0.7), 0, 0.05, 0);
      put(new THREE.BoxGeometry(0.26, 0.035, 0.05), mats.solid(0x1a1b1d, 0.8), 0, 1.06, 0.255);
      solids.push({ poly: rectPolygon(x, z, 0.52, 0.52, angle), top: y + 1.35 });
    } else if (kind === 'fountain') {
      const iron = mats.solid(0x2c4034, 0.55, 0.3);
      put(new THREE.BoxGeometry(0.3, 0.95, 0.3), iron, 0, 0.475, 0);
      put(new THREE.BoxGeometry(0.36, 0.07, 0.36), iron, 0, 0.98, 0);
      put(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6).rotateX(Math.PI / 2), mats.solid(0xb08d4a, 0.4, 0.6), 0, 0.78, 0.2);
      put(new THREE.CylinderGeometry(0.26, 0.2, 0.14, 12), mats.surface('granite'), 0, 0.07, 0.36);
      solids.push({ poly: rectPolygon(x, z, 0.4, 0.5, angle), top: y + 1 });
    } else if (kind === 'crossing') {
      const steel = mats.solid(0x9aa0a4, 0.45, 0.5);
      put(new THREE.CylinderGeometry(0.03, 0.03, 2.75, 7), steel, 0, 1.375, 0);
      put(new THREE.BoxGeometry(0.62, 0.62, 0.025), steel, 0, 2.42, 0.035);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), crossingFace());
      face.position.set(x + Math.sin(angle) * 0.052, y + 2.42, z + Math.cos(angle) * 0.052);
      face.rotation.y = angle;
      faces.push(face);
      solids.push({ poly: rectPolygon(x, z, 0.08, 0.08, angle), top: y + 2.7 });
    } else if (kind === 'bollard') {
      const iron = mats.solid(0x4a4f52, 0.6, 0.35);
      put(new THREE.CylinderGeometry(0.05, 0.055, 0.9, 10), iron, 0, 0.45, 0);
      put(new THREE.SphereGeometry(0.055, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), iron, 0, 0.9, 0);
      put(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), iron, 0, 0.02, 0);
      solids.push({ poly: rectPolygon(x, z, 0.12, 0.12, 0), top: y + 0.92 });
    } else if (kind === 'chevron') {
      const across = wide / 100;
      put(new THREE.BoxGeometry(across, 0.45, 0.025), mats.solid(0x8d9396, 0.5, 0.4), 0, 0.72, 0);
      for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.04, 0.95, 0.03), mats.solid(0x4d5a48, 0.6, 0.3), s * across * 0.32, 0.475, -0.03);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(across - 0.02, 0.43), chevronFace());
      face.position.set(x + Math.sin(angle) * 0.016, y + 0.72, z + Math.cos(angle) * 0.016);
      face.rotation.y = angle;
      faces.push(face);
    } else if (kind === 'bump') {
      // Banda de goma: tacos negros y blancos, de bordillo a bordillo.
      const span = Math.max(3, wide / 100 - 0.6);
      const n = Math.round(span / 0.5);
      for (let i = 0; i < n; i += 1) {
        const off = -span / 2 + ((i + 0.5) * span) / n;
        const [px, pz] = [x + Math.cos(angle) * off, z - Math.sin(angle) * off];
        const taco = put(new THREE.CylinderGeometry(0.42, 0.42, span / n - 0.02, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.13, 1), mats.solid(i % 2 ? 0xd9d7cf : 0x232426, 0.9), off, ground(px, pz) - y + 0.005, 0);
        taco.castShadow = false;
      }
    }
    parent.add(group);
  }
  if (faces.length) front.add(...faces);
  return solids;
}

/** Papelera colgada de un poste. */
export function addBin(parent: THREE.Object3D, mats: Materials, x: number, z: number, y: number, angle: number): void {
  const [px, pz] = [x + Math.sin(angle) * 0.3, z + Math.cos(angle) * 0.3];
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.5, 10), mats.solid(0x2f4a3c, 0.6, 0.2));
  can.position.set(px, y + 0.8, pz);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 10), mats.solid(0x20262a, 0.6, 0.3));
  rim.position.set(px, y + 1.06, pz);
  for (const m of [can, rim]) { m.castShadow = true; m.receiveShadow = true; parent.add(m); }
}
