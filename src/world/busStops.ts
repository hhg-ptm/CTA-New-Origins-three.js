import * as THREE from 'three';
import { rectPolygon, type Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import type { Solid } from './structures';
import type { BusLineDef, BusStopDef } from './zone';

/** Medidas de la marquesina: largo, fondo y alto. */
const SHELTER = { w: 3.6, d: 1.35, h: 2.45 } as const;
/** Del poste al centro de la marquesina: hacia atrás y hacia la acera. */
const BACK = 2.6;
const INSET = 1.25;

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
/** Blanco o negro, lo que se lea sobre ese color. */
const ink = (color: number): string => ((color >> 16) * 0.3 + ((color >> 8) & 255) * 0.59 + (color & 255) * 0.11 > 150 ? '#1b1b1b' : '#ffffff');

const boards = new Map<string, THREE.MeshStandardMaterial | null>();

/** Panel del poste: nombre de la parada y las líneas que paran en ella, cada una en su color. */
function board(stop: BusStopDef, lines: readonly BusLineDef[]): THREE.MeshStandardMaterial | null {
  const key = `${stop.name}|${stop.lines.join()}`;
  const old = boards.get(key);
  if (old !== undefined) return old;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const c = canvas.getContext('2d')!;
  const font = (size: number): string => `700 ${size}px "Bahnschrift", "Arial Narrow", Arial, sans-serif`;
  c.fillStyle = '#f3f1ea';
  c.fillRect(0, 0, 256, 384);
  c.fillStyle = '#1f4e79';
  c.fillRect(0, 0, 256, 88);
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = font(58);
  c.fillText('BUS', 128, 48);
  c.fillStyle = '#23282c';
  const words = stop.name.replace(/[()]/g, '').split(' ');
  const rows: string[] = [];
  c.font = font(26);
  for (const word of words) {
    const last = rows[rows.length - 1];
    if (last !== undefined && c.measureText(`${last} ${word}`).width < 236) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  rows.slice(0, 3).forEach((row, i) => c.fillText(row, 128, 116 + i * 30, 240));
  stop.lines.forEach((ref, i) => {
    const color = lines.find((l) => l.ref === ref)?.color ?? 0x444444;
    const [x, y] = [14 + (i % 3) * 78, 208 + Math.floor(i / 3) * 56];
    c.fillStyle = css(color);
    c.fillRect(x, y, 72, 48);
    c.fillStyle = ink(color);
    c.font = font(34);
    c.fillText(ref, x + 36, y + 26, 66);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 });
  boards.set(key, material);
  return material;
}

/** Ejes de la parada: `x` hacia la acera (derecha de la marcha) y `z` hacia delante. */
const place = (stop: BusStopDef, x: number, z: number): Vec2 => {
  const [sin, cos] = [Math.sin(stop.angle), Math.cos(stop.angle)];
  return { x: stop.x - cos * x + sin * z, z: stop.z + sin * x + cos * z };
};

/** Sitios para esperar: en el banco de la marquesina y de pie junto al bordillo. */
export function waitingSpots(stop: BusStopDef): (Vec2 & { face: number; seat: boolean; front?: Vec2 })[] {
  // Mirando a la calzada, por donde llega el autobús.
  const road = stop.angle + Math.PI / 2;
  const seats = stop.shelter ? [-0.9, 0, 0.9].map((z) => ({ ...place(stop, INSET + 0.3, z - BACK), face: road, seat: true, front: place(stop, INSET - 0.35, z - BACK) })) : [];
  return [...seats, ...[-0.9, -1.8, -4.9, -5.8].map((z, i) => ({ ...place(stop, 0.35 + (i % 2) * 0.35, z), face: road + 0.5 - (i % 3) * 0.2, seat: false }))];
}

export function addBusStop(parent: THREE.Object3D, mats: Materials, stop: BusStopDef, lines: readonly BusLineDef[], y: number): void {
  const group = new THREE.Group();
  group.position.set(stop.x, y, stop.z);
  // El eje X del grupo mira a la acera.
  group.rotation.y = stop.angle + Math.PI;
  parent.add(group);
  const dark = mats.solid(0x2b3034, 0.45, 0.6);
  const steel = mats.solid(0x9aa0a3, 0.4, 0.65);
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, h: number, z: number, solid = true): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, h, -z);
    mesh.castShadow = solid;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 10), dark, 0, 1.35, 0);
  add(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 14), dark, 0, 0.025, 0);
  add(new THREE.BoxGeometry(0.5, 0.74, 0.035), dark, 0.27, 2.3, 0);
  const art = board(stop, lines);
  if (art) {
    // Se lee por delante y por detrás.
    for (const s of [-1, 1]) {
      const face = add(new THREE.PlaneGeometry(0.46, 0.69), art, 0.27, 2.3, s * 0.02, false);
      face.rotation.y = s > 0 ? Math.PI : 0;
    }
  }
  if (!stop.shelter) return;
  const { w, d, h } = SHELTER;
  const glass = mats.glass;
  for (const z of [-w / 2, w / 2]) {
    for (const x of [-d / 2, d / 2]) add(new THREE.BoxGeometry(0.07, h, 0.07), dark, INSET + x, h / 2, z - BACK);
  }
  add(new THREE.BoxGeometry(d + 0.35, 0.09, w + 0.3), dark, INSET - 0.08, h + 0.02, -BACK);
  add(new THREE.BoxGeometry(d + 0.2, 0.03, w + 0.14), steel, INSET - 0.08, h + 0.08, -BACK);
  // Trasera de cristal con su franja y costado con cartel.
  add(new THREE.BoxGeometry(0.02, h - 0.5, w - 0.08), glass, INSET + d / 2, h / 2 + 0.12, -BACK, false);
  add(new THREE.BoxGeometry(0.03, 0.1, w - 0.08), mats.solid(0x1f4e79, 0.5), INSET + d / 2, 1.5, -BACK);
  add(new THREE.BoxGeometry(d - 0.1, h - 0.4, 0.1), dark, INSET, h / 2 + 0.05, -w / 2 - BACK);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(d - 0.26, h - 0.62, 0.012), mats.solid(s > 0 ? 0xc77b3a : 0x3f7f86, 0.4), INSET, h / 2 + 0.05, -w / 2 - BACK + s * 0.056);
  // Banco corrido.
  const wood = mats.solid(0x8a5f38, 0.7);
  for (const x of [0.16, 0.32, 0.48]) add(new THREE.BoxGeometry(0.13, 0.04, 2.6), wood, INSET + x, 0.45, -BACK);
  for (const z of [-1, 1]) add(new THREE.BoxGeometry(0.4, 0.43, 0.05), dark, INSET + 0.32, 0.22, z - BACK);
}

export function busStopSolids(stop: BusStopDef, y: number): Solid[] {
  const turn = stop.angle;
  const box = (x: number, z: number, w: number, d: number, top: number): Solid => {
    const p = place(stop, x, z);
    return { poly: rectPolygon(p.x, p.z, w, d, turn), top: y + top };
  };
  const post = box(0, 0, 0.12, 0.12, 2.7);
  if (!stop.shelter) return [post];
  const { w, d } = SHELTER;
  return [post, box(INSET + 0.42, -BACK, 0.55, 2.7, 0.5), box(INSET + d / 2, -BACK, 0.08, w, 2.4), box(INSET, -BACK - w / 2, d, 0.12, 2.4), box(INSET - d / 2, -BACK + w / 2, 0.1, 0.1, 2.4)];
}
