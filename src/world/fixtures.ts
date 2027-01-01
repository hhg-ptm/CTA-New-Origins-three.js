import * as THREE from 'three';
import { rectPolygon } from '../core/geom';
import type { Materials } from '../render/materials';
import { mist } from '../render/mist';
import type { Solid } from './structures';

/** En el orden de `tools/mobiliario.mjs`. */
export const FIXTURES = ['containers', 'postbox', 'fountain', 'bump', 'crossing', 'bollard', 'chevron', 'playset', 'swings', 'seesaw', 'rocker', 'rubber', 'pole', 'horse'] as const;
/** `[clase, x, z, rumbo en milésimas, ancho en centímetros]`. */
export type FixtureDef = readonly number[];

/** Dos de resto, grises, y el verde del vidrio. */
const BINS = [0x565b5d, 0x565b5d, 0x2f6b48] as const;

let sign: THREE.MeshStandardMaterial | null = null;
/** Cara de la señal de paso de peatones, dibujada: cuadro azul, triángulo blanco y peatón. */
export function crossingFace(): THREE.MeshStandardMaterial {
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

/** Lo que se hunden las patas: en cuesta, si no, alguna quedaría en el aire. */
const FOOTING_M = 0.4;
/** Suelos de goma: ciruela y azul. En la cifra de las unidades del ancho va cuál. */
const RUBBER = [0x6b4048, 0x3f5866, 0x9a4a3a] as const;
const PLAY = [0xc24a35, 0xdca437, 0x3a74a6, 0x55904c] as const;
/** Alto de la plataforma del tobogán. */
const DECK_M = 1.15;

const POLE_M = 7.6;
/** Capas: castaño, alazán, tordo y negro; y sus crines. */
const COATS = [[0x5a3a26, 0x1d1613], [0x8a5230, 0x7a4526], [0xb9b3a8, 0x7f7a72], [0x2b2523, 0x161312]] as const;

/** Caballo que pasta: cuerpo, cuello bajo, cabeza al suelo, patas con su corvejón, crin y cola. */
function grazing(put: (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh, mats: Materials, seed: number): void {
  const [coat, mane] = COATS[seed % COATS.length]!;
  const [skin, hair, hoof] = [mats.solid(coat, 0.8), mats.solid(mane, 0.95), mats.solid(0x2a2623, 0.8)];
  const bone = (m: THREE.Material, a: readonly number[], b: readonly number[], r0: number, r1: number): void => {
    const [p, q] = [new THREE.Vector3(...(a as [number, number, number])), new THREE.Vector3(...(b as [number, number, number]))];
    const dir = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    put(g, m, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
    put(new THREE.SphereGeometry(r1, 10, 7), m, q.x, q.y, q.z);
  };
  const lump = (m: THREE.Material, x: number, y: number, z: number, rx: number, ry: number, rz: number): void => { put(new THREE.SphereGeometry(1, 16, 11).scale(rx, ry, rz), m, x, y, z); };
  lump(skin, 0, 1.12, 0, 0.29, 0.32, 0.66);
  lump(skin, 0, 1.2, -0.5, 0.28, 0.31, 0.34);
  lump(skin, 0, 1.13, 0.5, 0.25, 0.32, 0.3);
  // Cuello, cabeza y orejas.
  bone(skin, [0, 1.24, 0.62], [0, 0.86, 1.18], 0.19, 0.12);
  bone(skin, [0, 0.8, 1.22], [0, 0.34, 1.34], 0.115, 0.07);
  lump(skin, 0, 0.74, 1.25, 0.11, 0.15, 0.13);
  for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.035, 0.14, 6).rotateX(-0.9), skin, s * 0.07, 0.95, 1.2);
  for (let i = 0; i < 7; i += 1) lump(hair, 0, 1.42 - i * 0.075, 0.62 + i * 0.085, 0.035, 0.1, 0.07);
  // Patas: las de delante, rectas; las de atrás, con el corvejón hacia atrás.
  for (const s of [-1, 1]) {
    const step = s * ((seed % 3) - 1) * 0.08;
    bone(skin, [s * 0.15, 1.0, 0.5], [s * 0.15, 0.55, 0.52 + step], 0.11, 0.06);
    bone(skin, [s * 0.15, 0.55, 0.52 + step], [s * 0.15, 0.1, 0.5 + step], 0.052, 0.042);
    bone(skin, [s * 0.16, 1.05, -0.55], [s * 0.16, 0.6, -0.72 - step], 0.15, 0.07);
    bone(skin, [s * 0.16, 0.6, -0.72 - step], [s * 0.16, 0.1, -0.62 - step], 0.055, 0.042);
    put(new THREE.CylinderGeometry(0.052, 0.065, 0.1, 9), hoof, s * 0.15, 0.05, 0.52 + step);
    put(new THREE.CylinderGeometry(0.052, 0.065, 0.1, 9), hoof, s * 0.16, 0.05, -0.6 - step);
  }
  bone(hair, [0, 1.36, -0.8], [0, 0.62, -0.95], 0.05, 0.075);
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
  for (const [code, x = 0, z = 0, turn = 0, wide = 0, deep = 0] of defs) {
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
    } else if (kind === 'playset') {
      // Torre con tejadillo, escalera por detrás y tobogán por delante (+Z).
      const pick = Math.abs(Math.round(x * 3 + z)) % 4;
      const [main, second] = [mats.solid(PLAY[pick]!, 0.55), mats.solid(PLAY[(pick + 1) % 4]!, 0.55)];
      const post = mats.solid(0x7d5a3c, 0.8);
      const steel = mats.solid(0xb4babd, 0.35, 0.6);
      const tower = -0.75;
      for (const [u, v] of [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]] as const) put(new THREE.BoxGeometry(0.1, 2.35 + FOOTING_M, 0.1), post, u, 1.175 - FOOTING_M / 2, tower + v);
      put(new THREE.BoxGeometry(1.12, 0.07, 1.12), post, 0, DECK_M, tower);
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(0.04, 0.55, 0.94), second, s * 0.52, DECK_M + 0.35, tower);
        const roof = put(new THREE.BoxGeometry(0.86, 0.04, 1.35), main, s * 0.36, 2.52, tower);
        roof.rotation.z = -s * 0.62;
      }
      for (let i = 0; i < 4; i += 1) put(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 7).rotateZ(Math.PI / 2), steel, 0, 0.26 + i * 0.27, tower - 0.86 + i * 0.09);
      for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.024, 0.024, 1.55, 7).rotateX(0.32), steel, s * 0.33, 0.78, tower - 0.7);
      const run = 1.9;
      const tilt = Math.atan2(DECK_M - 0.28, run);
      const long = Math.hypot(DECK_M - 0.28, run);
      put(new THREE.BoxGeometry(0.5, 0.035, long).rotateX(tilt), steel, 0, (DECK_M + 0.28) / 2 + 0.02, tower + 0.56 + run / 2);
      for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.04, 0.17, long).rotateX(tilt), main, s * 0.26, (DECK_M + 0.28) / 2 + 0.09, tower + 0.56 + run / 2);
      put(new THREE.BoxGeometry(0.5, 0.035, 0.35), steel, 0, 0.29, tower + 0.56 + run + 0.16);
      put(new THREE.BoxGeometry(0.06, 0.28 + FOOTING_M, 0.06), post, 0, 0.14 - FOOTING_M / 2, tower + 0.56 + run + 0.12);
      const along = (off: number): [number, number] => [x + Math.sin(angle) * off, z + Math.cos(angle) * off];
      solids.push({ poly: rectPolygon(...along(tower - 0.12), 1.15, 1.4, angle), top: y + 2.4 }, { poly: rectPolygon(...along(tower + 0.56 + run / 2), 0.56, run + 0.4, angle), top: y + 1 });
    } else if (kind === 'swings') {
      const steel = mats.solid(PLAY[(Math.abs(Math.round(x + z * 3)) + 2) % 4]!, 0.5, 0.2);
      const chain = mats.solid(0x7f8588, 0.5, 0.6);
      put(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 9).rotateZ(Math.PI / 2), steel, 0, 2.15, 0);
      for (const s of [-1, 1]) for (const v of [-1, 1]) put(new THREE.CylinderGeometry(0.04, 0.045, 2.25 + FOOTING_M, 8).rotateX(-v * 0.3), steel, s * 1.5, 1.075 - FOOTING_M * 0.478, v * (0.33 + FOOTING_M * 0.148));
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(0.46, 0.035, 0.19), mats.solid(0x222427, 0.85), s * 0.72, 0.48, 0);
        for (const k of [-1, 1]) put(new THREE.BoxGeometry(0.016, 1.66, 0.016), chain, s * 0.72 + k * 0.21, 1.31, 0);
      }
      for (const s of [-1, 1]) solids.push({ poly: rectPolygon(x + Math.cos(angle) * s * 1.5, z - Math.sin(angle) * s * 1.5, 0.12, 0.8, angle), top: y + 2.2 });
    } else if (kind === 'seesaw') {
      const beam = mats.solid(PLAY[Math.abs(Math.round(x * 2 + z)) % 4]!, 0.5);
      const dark = mats.solid(0x2b2d30, 0.8);
      const lean = 0.17;
      put(new THREE.CylinderGeometry(0.1, 0.16, 0.5, 9), dark, 0, 0.25, 0);
      put(new THREE.BoxGeometry(0.12, 0.09, 2.5).rotateX(lean), beam, 0, 0.55, 0);
      for (const s of [-1, 1]) {
        const h = 0.55 - s * Math.sin(lean) * 1.08;
        put(new THREE.BoxGeometry(0.28, 0.045, 0.32).rotateX(lean), dark, 0, h + 0.07, s * 1.08);
        put(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6).rotateZ(Math.PI / 2), beam, 0, h + 0.31, s * 0.8);
        put(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), beam, 0, h + 0.16, s * 0.8);
      }
      solids.push({ poly: rectPolygon(x, z, 0.35, 2.5, angle), top: y + 0.75 });
    } else if (kind === 'rocker') {
      const [body, trim] = [0, 1].map((n) => mats.solid(PLAY[(Math.abs(Math.round(x * 5 + z)) + n * 2) % 4]!, 0.55));
      const coil = mats.solid(0x3a3d40, 0.5, 0.5);
      for (let i = 0; i < 5; i += 1) put(new THREE.TorusGeometry(0.1, 0.017, 5, 12).rotateX(Math.PI / 2), coil, 0, 0.05 + i * 0.065, 0);
      // Un animalito de tablero recortado.
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(0.03, 0.3, 0.62), body!, s * 0.12, 0.53, 0);
        put(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12).rotateZ(Math.PI / 2), body!, s * 0.12, 0.78, 0.27);
      }
      put(new THREE.BoxGeometry(0.24, 0.05, 0.3), trim!, 0, 0.6, -0.08);
      put(new THREE.CylinderGeometry(0.016, 0.016, 0.46, 7).rotateZ(Math.PI / 2), trim!, 0, 0.76, 0.2);
      solids.push({ poly: rectPolygon(x, z, 0.36, 0.7, angle), top: y + 0.85 });
    } else if (kind === 'rubber') {
      const [across, along] = [wide / 100, deep / 100];
      const mat = new THREE.BoxGeometry(across, 0.08, along, Math.ceil(across * 2), 1, Math.ceil(along * 2));
      // Se amolda a la cuesta: plano, el terreno lo taparía a trozos.
      const at = mat.getAttribute('position');
      const [s, c] = [Math.sin(angle), Math.cos(angle)];
      for (let i = 0; i < at.count; i += 1) {
        const [u, v] = [at.getX(i), at.getZ(i)];
        at.setY(i, at.getY(i) + ground(x + u * c + v * s, z - u * s + v * c) - y);
      }
      mat.computeVertexNormals();
      put(mat, mats.solid(RUBBER[wide % 10]!, 0.95), 0, 0.01, 0).castShadow = false;
    } else if (kind === 'pole') {
      // Poste de la luz, con el tendido hasta el siguiente: `wide` son los centímetros que hay hasta él y 0, que es el último.
      const wood = mats.solid(0x6f6252, 0.95);
      const black = mats.solid(0x26282a, 0.8);
      put(new THREE.CylinderGeometry(0.09, 0.14, POLE_M + FOOTING_M, 8), wood, 0, (POLE_M - FOOTING_M) / 2, 0);
      put(new THREE.BoxGeometry(1.1, 0.09, 0.09), wood, 0, POLE_M - 0.35, 0);
      for (const s of [-0.48, 0, 0.48]) put(new THREE.CylinderGeometry(0.03, 0.045, 0.14, 7), mats.solid(0xd9d5c8, 0.4), s, POLE_M - 0.23, 0);
      if (wide > 0) {
        const span = wide / 100;
        const rise = ground(x + Math.sin(angle) * span, z + Math.cos(angle) * span) - y;
        for (const s of [-0.48, 0, 0.48]) {
          const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s, 0, 0), new THREE.Vector3(s, rise / 2 - span * 0.035, span / 2), new THREE.Vector3(s, rise, span));
          put(new THREE.TubeGeometry(line, 7, 0.014, 3), black, 0, POLE_M - 0.16, 0).castShadow = false;
        }
      }
      solids.push({ poly: rectPolygon(x, z, 0.26, 0.26, angle), top: y + POLE_M });
    } else if (kind === 'horse') {
      grazing(put, mats, Math.abs(Math.round(x * 3 + z)));
      solids.push({ poly: rectPolygon(x, z, 0.6, 1.9, angle), top: y + 1.6 });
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
