import type { Materials } from '../../render/materials';
import type * as THREE from 'three';
import type { StairPlan } from '../shops';

/**
 * Plano de una casa de lujo: muros, habitaciones, muebles y los sitios en los que se hace algo. `Building` lo levanta
 * igual que a las demás casas; aquí solo van medidas, en metros desde la esquina de la huella. La puerta de calle da a
 * la `z` mayor y el jardín, a la menor.
 */
export interface Box2 {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** `front`, la puerta de calle; `leaf`, la de un cuarto; `gap`, un paso sin puerta; `slide`, la corredera del jardín. */
export type DoorStyle = 'front' | 'leaf' | 'gap' | 'slide';

export interface VillaHole {
  a: number;
  b: number;
  y0: number;
  y1: number;
  kind: 'door' | 'window';
  style?: DoorStyle;
}

export interface VillaWall {
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  inner: boolean;
  holes: readonly VillaHole[];
}

export type FloorKind = 'oak' | 'stone' | 'tile' | 'carpet';

export interface VillaRoom extends Box2 {
  name: string;
  wall: number;
  floor: FloorKind;
}

/** Sitios en los que se puede hacer algo. `face` es hacia dónde se queda mirando quien lo usa. */
export type SpotKind = 'closet' | 'armoury' | 'bed' | 'sofa' | 'seat' | 'shower' | 'bath' | 'bar' | 'tv' | 'lift';

export interface VillaSpot {
  kind: SpotKind;
  floor: number;
  /** Donde se pone de pie para usarlo. */
  x: number;
  z: number;
  /** Lo que se usa: el colchón, el asiento, el plato de ducha. */
  at: { x: number; y: number; z: number };
  /** Cuartos de vuelta desde +Z, hacia +X. */
  face: number;
}

/** Un mueble: lo que ocupa, hacia dónde mira y cómo se hace. Sin `top` no estorba. */
export interface VillaPiece {
  x: number;
  z: number;
  w: number;
  d: number;
  /** Cuartos de vuelta: 0 mira a +Z, 1 a +X, 2 a −Z y 3 a −X. */
  turn: number;
  /** Sobre el suelo de su planta; para lo que va colgado. */
  y?: number;
  top?: number;
  make(g: THREE.Group, mats: Materials): void;
}

export interface VillaPlan {
  w: number;
  d: number;
  floors: number;
  /** Un ático: en qué planta está, contando desde la calle. Las de debajo son del bloque y aquí no se construyen. */
  level?: number;
  /** Metros de terraza al aire, desde el fondo hasta la cristalera. */
  deck?: number;
  stair?: StairPlan;
  /** Borde oeste de la puerta de calle. */
  door: number;
  /** Hoja corredera del jardín, en el muro del fondo. */
  slide: { a: number; b: number };
  /** Cal de fuera, aplacado y carpintería. */
  look: { wall: number; clad: number; frame: number; leaf: number };
  walls(floor: number): readonly VillaWall[];
  rooms(floor: number): readonly VillaRoom[];
  pieces(floor: number): readonly VillaPiece[];
  spots: readonly VillaSpot[];
  /** Lo que lleva por fuera: marquesina, aplacados y luces. Se quita con la cubierta al entrar. */
  trim(put: (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => void, mats: Materials): void;
}

export const DOOR_H = 2.1;
export const glazing = (a: number, b: number, y0 = 0.06, y1 = 2.2): VillaHole => ({ a, b, y0, y1, kind: 'window' });
export const passage = (a: number, b: number, style: DoorStyle = 'leaf'): VillaHole => ({ a, b, y0: 0, y1: DOOR_H, kind: 'door', style });

/** Un muro, de `from` a `to`. `inner`, si es un tabique. */
export const run = (axis: 'x' | 'z', at: number, from: number, to: number, inner: boolean, holes: VillaWall['holes'] = []): VillaWall => ({ axis, at, from, to, inner, holes });
/** Un mueble en su sitio: centro, giro, lo que ocupa y lo que levanta si estorba. */
export const piece = (x: number, z: number, turn: number, w: number, d: number, top: number | undefined, make: VillaPiece['make'], y?: number): VillaPiece => ({
  x, z, turn, w, d, make, ...(top === undefined ? {} : { top }), ...(y === undefined ? {} : { y }),
});

/** La huella de un mueble ya girado. */
export function footprint({ x, z, w, d, turn }: Pick<VillaPiece, 'x' | 'z' | 'w' | 'd' | 'turn'>): Box2 {
  const [hx, hz] = turn % 2 === 0 ? [w / 2, d / 2] : [d / 2, w / 2];
  return { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz };
}

/** La habitación en la que cae un punto. */
export const roomAt = (rooms: readonly VillaRoom[], x: number, z: number): VillaRoom | undefined => rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
