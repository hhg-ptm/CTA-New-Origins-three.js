import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { bakeMetricUv, type Materials } from './materials';
import { mergeStatic } from './merge';
import { roundedBox } from './roundedBox';

/** Altura del piso y huecos de las puertas, en ejes del autobús (la derecha es −x). */
export const BUS_FLOOR = 0.34;
export const BUS_DOORS = { front: 4.75, middle: 0.1 } as const;
const HALF = 1.25;
const NOSE = 6;
const DOOR_HALF = 0.62;
const DOOR_TOP = 2.4;
const AXLE = 2.95;
const WHEEL_R = 0.48;
const SILL = 1.18;
const HEAD = 2.46;

/** Librea propia: crema, con faldón verde y una franja ocre. */
const CREAM = 0xe9e4d4;
const GREEN = 0x2f6b57;
const OCHRE = 0xd39a35;

const rows = [2.2, 1.4, -1.5, -2.3, -3.1, -3.9, -4.7] as const;
/** Junto a la ventanilla no cabe asiento encima de la rueda. */
const overWheel = (z: number): boolean => Math.abs(Math.abs(z) - AXLE) < 0.85;
/** Asientos de los viajeros, de delante atrás. */
export const BUS_SEATS: readonly Vec2[] = [
  ...rows.flatMap((z) => (overWheel(z) ? [] : [{ x: 0.92, z }]).concat({ x: 0.47, z })),
  { x: 0.92, z: 0.1 }, { x: 0.92, z: -0.7 },
  ...rows.flatMap((z) => (overWheel(z) ? [] : [{ x: -0.92, z }]).concat({ x: -0.47, z })),
];

export interface BusParts {
  body: THREE.Group;
  /** Se quita cuando el jugador va dentro, como el techo de una casa. */
  roof: THREE.Group;
  wheels: THREE.Object3D[];
  /** Pone el número y el destino en los rótulos. */
  show(ref: string, name: string, color: number): void;
  /** Hojas de las puertas, de 0 (cerradas) a 1. */
  doors(open: number): void;
  /** Luces de freno e intermitentes de parada. */
  lights(brake: boolean, blink: boolean): void;
}

export function createBus(mats: Materials): BusParts {
  const body = new THREE.Group();
  const roof = new THREE.Group();
  body.add(roof);
  const cream = mats.solid(CREAM, 0.35, 0.1);
  const green = mats.solid(GREEN, 0.35, 0.1);
  const ochre = mats.solid(OCHRE, 0.4, 0.1);
  const dark = mats.solid(0x1b1e20, 0.6);
  const grey = mats.solid(0x6d7274, 0.8);
  const cloth = mats.solid(0x2f5f7d, 0.9);
  const rail = mats.solid(0xe0b321, 0.4, 0.2);
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fb6bd, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.26, depthWrite: false });
  // Por el nombre sabe el juego que una bala lo atraviesa.
  glass.name = 'Glass';
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, shade = true): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shade;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  /** Caja entre dos esquinas. */
  const slab = (parent: THREE.Object3D, material: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shade = true): THREE.Mesh =>
    add(parent, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, shade);

  const arch = WHEEL_R + 0.13;
  const wells: [number, number][] = [[-AXLE - arch, -AXLE + arch], [AXLE - arch, AXLE + arch]];
  const gates: [number, number][] = [[BUS_DOORS.middle - DOOR_HALF, BUS_DOORS.middle + DOOR_HALF], [BUS_DOORS.front - DOOR_HALF, BUS_DOORS.front + DOOR_HALF]];
  /** Tramos del costado que quedan entre los huecos. */
  const between = (holes: readonly [number, number][]): [number, number][] => {
    const out: [number, number][] = [];
    let from = -NOSE + 0.06;
    for (const [a, b] of [...holes].sort((p, q) => p[0] - q[0])) {
      if (a > from) out.push([from, a]);
      from = b;
    }
    out.push([from, NOSE - 0.06]);
    return out;
  };
  for (const side of [1, -1]) {
    const [x0, x1] = side > 0 ? [HALF - 0.05, HALF] : [-HALF, -HALF + 0.05];
    const doors = side < 0 ? gates : [];
    for (const [a, b] of between([...wells, ...doors])) slab(body, green, x0, x1, 0.28, 0.78, a, b);
    for (const [a, b] of between(doors)) {
      slab(body, cream, x0, x1, 1.09, SILL, a, b);
      slab(body, glass, x0 + 0.015, x1 - 0.015, SILL, HEAD, a, b, false);
      // Montantes de las ventanas.
      const n = Math.max(1, Math.round((b - a) / 1.45));
      for (let i = 0; i <= n; i += 1) slab(body, dark, x0 - 0.004, x1 + 0.004, SILL, HEAD, Math.max(a, a + ((b - a) * i) / n - 0.04), Math.min(b, a + ((b - a) * i) / n + 0.04));
    }
    for (const [a, b] of between([...wells, ...doors])) {
      slab(body, cream, x0, x1, 0.86, 1.09, a, b);
      slab(body, ochre, x0 - 0.003, x1 + 0.003, 0.78, 0.86, a, b);
    }
    slab(body, cream, x0, x1, HEAD, 2.86, -NOSE + 0.06, NOSE - 0.06);
    // Pasos de rueda, negros por dentro.
    for (const [a, b] of wells) slab(body, dark, side > 0 ? 0.72 : -HALF + 0.06, side > 0 ? HALF - 0.06 : -0.72, 0.5, 1.1, a, b);
  }
  // Frente: luna panorámica, rótulo, parachoques y faros.
  slab(body, green, -HALF, HALF, 0.28, 0.78, NOSE - 0.1, NOSE);
  slab(body, cream, -HALF, HALF, 0.78, 1.12, NOSE - 0.09, NOSE - 0.01);
  slab(body, glass, -HALF + 0.05, HALF - 0.05, 1.12, HEAD, NOSE - 0.06, NOSE - 0.03, false);
  slab(body, dark, -HALF, HALF, HEAD, 2.88, NOSE - 0.1, NOSE - 0.01);
  for (const x of [-HALF + 0.04, HALF - 0.04]) slab(body, dark, x - 0.04, x + 0.04, 1.12, HEAD, NOSE - 0.09, NOSE - 0.01);
  // Trasera: tapa del motor y luneta.
  slab(body, green, -HALF, HALF, 0.28, 0.9, -NOSE, -NOSE + 0.08);
  slab(body, cream, -HALF, HALF, 0.9, 1.6, -NOSE + 0.01, -NOSE + 0.08);
  for (let i = 0; i < 5; i += 1) slab(body, dark, -0.6, 0.6, 1 + i * 0.09, 1.04 + i * 0.09, -NOSE - 0.004, -NOSE + 0.05);
  slab(body, glass, -HALF + 0.05, HALF - 0.05, 1.6, HEAD, -NOSE + 0.03, -NOSE + 0.06, false);
  slab(body, cream, -HALF, HALF, HEAD, 2.86, -NOSE + 0.01, -NOSE + 0.08);
  // Retrovisores.
  for (const x of [-1, 1]) add(body, roundedBox(0.12, 0.42, 0.2, 2, 0.04), dark, x * (HALF + 0.14), 2.1, NOSE + 0.12);

  // Interior: piso, asientos, barras y mampara del conductor.
  slab(body, grey, -HALF + 0.05, HALF - 0.05, BUS_FLOOR - 0.06, BUS_FLOOR, -NOSE + 0.08, NOSE - 0.1);
  slab(body, dark, -HALF + 0.08, HALF - 0.08, 0.2, BUS_FLOOR - 0.06, -NOSE + 0.1, NOSE - 0.12);
  for (const { x, z } of BUS_SEATS) {
    add(body, roundedBox(0.42, 0.08, 0.42, 2, 0.03), cloth, x, BUS_FLOOR + 0.42, z);
    add(body, roundedBox(0.42, 0.6, 0.07, 2, 0.03), cloth, x, BUS_FLOOR + 0.76, z - 0.24);
    slab(body, dark, x - 0.04, x + 0.04, BUS_FLOOR, BUS_FLOOR + 0.4, z - 0.12, z + 0.12, false);
  }
  for (const [x, z] of [[-0.3, 3.7], [0.3, 0.9], [-0.7, -0.75], [0.3, -1.1], [-0.7, 0.95], [0.26, -3.5]] as const) add(body, new THREE.CylinderGeometry(0.018, 0.018, 2.4, 8), rail, x, BUS_FLOOR + 1.2, z, false);
  for (const x of [-0.26, 0.26]) slab(body, rail, x - 0.015, x + 0.015, 2.2, 2.23, -5, 3.7, false);
  slab(body, dark, 0.1, HALF - 0.06, BUS_FLOOR, 1.5, 3.62, 3.68);
  add(body, roundedBox(0.5, 0.1, 0.46, 2, 0.03), dark, 0.62, BUS_FLOOR + 0.5, 4.2);
  add(body, roundedBox(0.48, 0.75, 0.09, 2, 0.03), dark, 0.62, BUS_FLOOR + 0.9, 3.94);
  slab(body, dark, -0.1, HALF - 0.06, BUS_FLOOR, 1.12, 5.2, NOSE - 0.12);
  const steering = add(body, new THREE.TorusGeometry(0.22, 0.02, 8, 20), dark, 0.62, 1.2, 4.98, false);
  steering.rotation.x = -1.0;
  // Máquina de los billetes.
  slab(body, ochre, -0.16, 0.02, 1.0, 1.28, 4.6, 4.75);

  // Techo, con el aire acondicionado.
  add(roof, roundedBox(HALF * 2, 0.24, NOSE * 2 - 0.02, 3, 0.1), cream, 0, 2.94, 0);
  add(roof, roundedBox(1.7, 0.24, 2.6, 2, 0.08), mats.solid(0xd3d0c5, 0.5), 0, 3.14, -2.6);
  add(roof, roundedBox(1.3, 0.16, 1.4, 2, 0.06), mats.solid(0xd3d0c5, 0.5), 0, 3.1, 2.4);
  for (const z of [0.4, -4.9]) add(roof, roundedBox(0.8, 0.06, 0.8, 2, 0.02), grey, 0, 3.08, z);
  // El grano del techo, en metros: estirado de punta a punta parecía madera.
  bakeMetricUv(roof);
  mergeStatic(roof, mats.paintwork);

  // Luces: van aparte porque cambian.
  const lampOf = (color: number, glow: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.3 });
  const head = lampOf(0xfff2d2, 0.7);
  const stop = lampOf(0xa31612, 0.25);
  const turn = lampOf(0xd97a14, 0);
  for (const x of [-1, 1]) {
    slab(body, head, x * 0.95 - 0.17, x * 0.95 + 0.17, 0.62, 0.78, NOSE - 0.04, NOSE + 0.01, false);
    slab(body, stop, x * 1.08 - 0.09, x * 1.08 + 0.09, 0.95, 1.3, -NOSE - 0.01, -NOSE + 0.04, false);
    slab(body, turn, x * 1.08 - 0.09, x * 1.08 + 0.09, 1.34, 1.5, -NOSE - 0.01, -NOSE + 0.04, false);
    slab(body, turn, x * 1.17 - 0.05, x * 1.17 + 0.05, 0.62, 0.78, NOSE - 0.04, NOSE + 0.012, false);
  }

  // Puertas: dos hojas por hueco que se abren hacia los lados.
  const leaves: { node: THREE.Group; z: number; way: number }[] = [];
  for (const middle of [BUS_DOORS.front, BUS_DOORS.middle]) {
    for (const way of [-1, 1]) {
      const node = new THREE.Group();
      const w = DOOR_HALF - 0.02;
      const frame = (z0: number, z1: number, y0: number, y1: number): void => { slab(node, dark, -0.02, 0.02, y0, y1, z0, z1); };
      frame(-w / 2, w / 2, 0.3, 0.4);
      frame(-w / 2, w / 2, DOOR_TOP - 0.08, DOOR_TOP);
      frame(-w / 2, -w / 2 + 0.05, 0.3, DOOR_TOP);
      frame(w / 2 - 0.05, w / 2, 0.3, DOOR_TOP);
      mergeStatic(node, mats.paintwork);
      slab(node, glass, -0.01, 0.01, 0.4, DOOR_TOP - 0.08, -w / 2 + 0.05, w / 2 - 0.05, false);
      const z = middle + (way * DOOR_HALF) / 2;
      node.position.set(-HALF + 0.02, 0, z);
      body.add(node);
      leaves.push({ node, z, way });
    }
  }

  // Rótulos.
  let art: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture } | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    art = { canvas, map };
    const lit = new THREE.MeshBasicMaterial({ map });
    const sign = (w: number, h: number, x: number, y: number, z: number, yaw: number, part = 1): void => {
      const geometry = new THREE.PlaneGeometry(w, h);
      const uv = geometry.attributes.uv!;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * part);
      const mesh = add(body, geometry, lit, x, y, z, false);
      mesh.rotation.y = yaw;
    };
    sign(1.95, 0.36, 0, 2.67, NOSE + 0.002, 0);
    sign(1.7, 0.32, -HALF - 0.004, 2.65, 3.1, -Math.PI / 2);
    sign(1.7, 0.32, HALF + 0.004, 2.65, 3.1, Math.PI / 2);
    // Detrás solo cabe el número.
    sign(0.46, 0.36, 0, 2.66, -NOSE + 0.004, Math.PI, 0.24);
  }

  // Ruedas.
  const tyre = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.28, 24).rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.27, 0.27, 0.3, 14).rotateZ(Math.PI / 2);
  const wheels = ([[1, AXLE], [-1, AXLE], [1, -AXLE], [-1, -AXLE]] as const).map(([side, z]) => {
    const wheel = new THREE.Group();
    wheel.rotation.order = 'YXZ';
    wheel.position.set(side * (HALF - 0.17), WHEEL_R, z);
    add(wheel, tyre, mats.solid(0x141516, 0.95), 0, 0, 0);
    add(wheel, rim, mats.solid(0x9da3a4, 0.4, 0.6), 0, 0, 0, false);
    for (let i = 0; i < 6; i += 1) add(wheel, new THREE.BoxGeometry(0.31, 0.04, 0.04), dark, 0, Math.cos((i * Math.PI) / 3) * 0.17, Math.sin((i * Math.PI) / 3) * 0.17, false);
    mergeStatic(wheel, mats.paintwork);
    return wheel;
  });

  mergeStatic(body, mats.paintwork, new Set<THREE.Object3D>([roof, ...leaves.map((l) => l.node)]));
  return {
    body, roof, wheels,
    show(ref, name, color) {
      if (!art) return;
      const c = art.canvas.getContext('2d')!;
      c.fillStyle = '#0c0d0e';
      c.fillRect(0, 0, 512, 96);
      c.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      c.fillRect(0, 0, 122, 96);
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = '700 66px "Bahnschrift", "Arial Narrow", Arial, sans-serif';
      c.fillStyle = (color >> 16) * 0.3 + ((color >> 8) & 255) * 0.59 + (color & 255) * 0.11 > 150 ? '#141414' : '#ffffff';
      c.fillText(ref, 61, 52, 110);
      c.fillStyle = '#ffb52e';
      c.font = '600 44px "Bahnschrift", "Arial Narrow", Arial, sans-serif';
      c.fillText(name.split(' - ').pop()!, 316, 52, 372);
      art.map.needsUpdate = true;
    },
    doors(open) {
      for (const { node, z, way } of leaves) node.position.set(-HALF + 0.02 - 0.07 * Math.min(1, open * 4), 0, z + way * open * (DOOR_HALF - 0.06));
    },
    lights(brake, blink) {
      stop.emissiveIntensity = brake ? 2.2 : 0.25;
      turn.emissiveIntensity = blink ? 2.4 : 0;
    },
  };
}
