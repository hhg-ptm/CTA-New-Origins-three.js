import * as THREE from 'three';
import type { LockupKind } from '../estate/catalog';
import type { Bay } from '../estate/stalls';
import { rotate, type Vec2 } from '../core/geom';
import { localBoard } from '../render/localSigns';
import type { Materials } from '../render/materials';
import type { HallDef } from './zone';

/**
 * Garajes del jugador por dentro: dónde van las plazas, el cajetín de las llaves y lo que hay por las paredes.
 * En los ejes de la nave, como `halls.ts`: +Z hacia la calle desde la fachada; dentro, z negativa.
 */
export const LOCKUP_SIZES: Readonly<Record<LockupKind, { w: number; d: number; h: number; gate: number }>> = {
  cochera: { w: 6.8, d: 8, h: 4.5, gate: 4.2 },
  garaje: { w: 12.4, d: 12, h: 4.9, gate: 4.8 },
  nave: { w: 17.4, d: 15, h: 5.6, gate: 5.2 },
  anejo: { w: 9.8, d: 9, h: 4.15, gate: 5 },
};
type Put = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => void;
type Size = Pick<HallDef, 'w' | 'd'>;

/** Lo que mide una plaza. Más largo que esto no cabe ningún coche de los que se pueden tener. */
export const BAY = { w: 2.9, d: 5.5 } as const;
/** Del muro al culo de la plaza. */
const BEHIND = 0.45;

interface Slot extends Vec2 {
  /** Hacia dónde queda el morro: 0, a la calle. */
  turn: number;
}
/** Las plazas, con los morros hacia la salida. */
export function slotsOf(kind: LockupKind, { w, d }: Size): Slot[] {
  const back = -d + BEHIND + BAY.d / 2;
  if (kind === 'cochera') return [-1.6, 1.6].map((x) => ({ x, z: back, turn: 0 }));
  if (kind === 'anejo') return [-1, 0, 1].map((k) => ({ x: k * BAY.w, z: back, turn: 0 }));
  if (kind === 'garaje') return [-1.5, -0.5, 0.5, 1.5].map((k) => ({ x: k * BAY.w, z: back, turn: 0 }));
  const side = w / 2 - BEHIND - BAY.d / 2;
  return [-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => ({ x: s * side, z: -d + BEHIND + BAY.w * (i + 0.5), turn: (-s * Math.PI) / 2 })));
}

/** Del garaje al mapa. */
const place = ({ x, z, angle }: HallDef, u: number, v: number): Vec2 => {
  const p = rotate(u, v, angle);
  return { x: x + p.x, z: z + p.z };
};
/** El garaje que hay en la nave: uno suelto, o el que va con una casa. */
export const stallsIn = (def: Pick<HallDef, 'lockup' | 'annex'>): { id: string; kind: LockupKind } | undefined => def.lockup ?? def.annex;

export const baysOf = (def: HallDef): Bay[] => (stallsIn(def) ? slotsOf(stallsIn(def)!.kind, def).map((s) => ({ ...place(def, s.x, s.z), heading: def.angle + s.turn })) : []);
/** Donde espera un coche recién sacado: ante el portón, de costado para no pisar la calzada. */
export const vadoOf = (def: HallDef): Bay => ({ ...place(def, def.door ?? 0, 2.5), heading: def.angle + Math.PI / 2 });
/** El centro del garaje, para quien se baja de un coche sin sitio para abrir la puerta. */
export const aisleOf = (def: HallDef): Vec2 => place(def, 0, -1.3);

/** El cajetín de las llaves, por dentro y a la derecha del portón. */
export const cabinetAt = ({ door = 0, gate = 4 }: Pick<HallDef, 'door' | 'gate'>): Vec2 => ({ x: door + gate / 2 + 0.6, z: -0.33 });

/** Lo que estorba: centro, ancho, fondo y alto. */
export function lockupBlockers(kind: LockupKind, { w }: Size): [x: number, z: number, w: number, d: number, top: number][] {
  return kind === 'cochera' || kind === 'anejo' ? [] : [[-w / 2 + 0.75, -0.6, 0.85, 0.6, 1]];
}

export function furnishLockup(g: THREE.Group, mats: Materials, def: HallDef, put: Put): void {
  const { kind } = stallsIn(def)!;
  const { w, d, look } = def;
  const paint = mats.solid(0xe9e4d4, 0.85);
  const line = (x: number, z: number, wide: number, deep: number): void => put(paint, wide, 0.008, deep, x, 0.03, z);
  const slots = slotsOf(kind, def);
  const rubber = mats.solid(0x24262a, 0.9);
  const stripe = mats.solid(0xe0ae24, 0.7);
  slots.forEach((s, i) => {
    const sideways = s.turn !== 0;
    const [wide, deep] = sideways ? [BAY.d, BAY.w] : [kind === 'cochera' ? 3.1 : BAY.w, BAY.d];
    // Rayas a los lados de cada plaza; la que comparten dos se pinta una vez.
    const sides = sideways ? [s.z - deep / 2, s.z + deep / 2] : [s.x - wide / 2, s.x + wide / 2];
    sides.forEach((at, k) => {
      if (k === 1 && slots.some((o) => o !== s && (sideways ? o.x === s.x && Math.abs(o.z - s.z - deep) < 0.3 : Math.abs(o.x - s.x - wide) < 0.3))) return;
      if (sideways) line(s.x, at, wide, 0.09);
      else line(at, s.z, 0.09, deep);
    });
    // Tope de goma para las ruedas de atrás.
    const to = Math.sign(s.x);
    const [bx, bz] = sideways ? [s.x + to * (BAY.d / 2 - 0.5), s.z] : [s.x, s.z - BAY.d / 2 + 0.5];
    put(rubber, sideways ? 0.16 : 1.7, 0.1, sideways ? 1.7 : 0.16, bx, 0.075, bz);
    for (const k of [-0.55, 0.55]) put(stripe, sideways ? 0.165 : 0.22, 0.104, sideways ? 0.22 : 0.165, bx + (sideways ? 0 : k), 0.075, bz + (sideways ? k : 0));
    // Su número, en la pared de detrás.
    const face = localBoard(`${i + 1}`, { board: look.trim, ink: '#f4f1e6', font: 'heavy' }, 1.6, 0.2);
    if (face) {
      if (sideways) {
        face.position.set(to * (w / 2 - 0.29), 2.1, s.z);
        face.rotation.y = -to * Math.PI / 2;
      } else face.position.set(s.x, 2.1, -d + 0.29);
      g.add(face);
    }
  });
  // Cajetín de las llaves: una por plaza.
  const c = cabinetAt(def);
  const steel = mats.solid(0x8d9296, 0.4, 0.7);
  const brass = mats.solid(0xc79a3c, 0.35, 0.75);
  put(mats.solid(look.trim, 0.5, 0.3), 0.62, 0.5, 0.1, c.x, 1.5, c.z + 0.02);
  put(mats.solid(0x23282b, 0.7), 0.54, 0.42, 0.02, c.x, 1.5, c.z - 0.04);
  slots.forEach((_, i) => {
    const [kx, ky] = [c.x - 0.2 + (i % 4) * 0.13, 1.6 - Math.floor(i / 4) * 0.19];
    put(steel, 0.02, 0.02, 0.03, kx, ky + 0.05, c.z - 0.06);
    put(brass, 0.03, 0.08, 0.012, kx, ky, c.z - 0.066);
  });
  // Extintor junto al portón.
  const red = mats.solid(0xb0342a, 0.4, 0.3);
  put(red, 0.15, 0.42, 0.15, c.x + 0.5, 0.9, c.z - 0.02);
  put(mats.solid(0x23282b, 0.5), 0.06, 0.09, 0.06, c.x + 0.5, 1.15, c.z - 0.02);
  // Huella del vado.
  const half = (def.gate ?? 4) / 2;
  for (const s of [-1, 1]) put(stripe, 0.1, 0.006, 1.3, (def.door ?? 0) + s * (half - 0.2), 0.03, -0.95);
  // Ruedas de repuesto apiladas.
  for (const [x, z] of lockupBlockers(kind, def)) for (let i = 0; i < 4; i += 1) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.1, 10, 26).rotateX(Math.PI / 2), rubber);
    tyre.position.set(x + (i % 2) * 0.03, 0.13 + i * 0.2, z);
    tyre.castShadow = tyre.receiveShadow = true;
    g.add(tyre);
  }
}
