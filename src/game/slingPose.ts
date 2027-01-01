import * as THREE from 'three';
import { SCALE } from './weaponView';

/**
 * Dónde van las armas guardadas y por dónde pasan al sacarlas. Todo en los ejes
 * del cuerpo en reposo: +X su derecha, +Y arriba, −Z al frente.
 */

/** 1, el hombro o la cadera de la derecha; −1, los de la izquierda. */
export type Flank = 1 | -1;

/** De la mano que empuña a la punta y a la culata, y lo que abulta a cada lado (metros de juego). */
export interface Girth {
  up: number;
  down: number;
  half: number;
}

const girth = (up: number, down: number, half: number): Girth => ({ up: up * SCALE, down: down * SCALE, half: half * SCALE });
const GIRTHS: Record<string, Girth> = {
  shotgun: girth(0.541, 0.177, 0.023),
  smg: girth(0.312, 0.188, 0.024),
  bat: girth(0.662, 0.105, 0.034),
};
export const girthOf = (weapon: string): Girth => GIRTHS[weapon] ?? GIRTHS.shotgun!;

/** Cómo es el cuerpo que las lleva. */
export interface Frame {
  /** Hasta dónde llega la espalda en `(x, y)`. */
  back(x: number, y: number): number;
  /** Hasta dónde llega la cadera, hacia ese lado, en `(y, z)`. */
  hip(side: Flank, y: number, z: number): number;
  /** Hasta dónde llega la barriga en `(x, y)`; hacia delante, negativo. */
  belly(x: number, y: number): number;
  /** Lleva mochila. */
  pack: boolean;
  /** Lleva bandolera, que cae sobre la cadera derecha. */
  satchel: boolean;
}

export interface Place {
  bone: 'TorsoPivot' | 'Hips';
  at: THREE.Vector3;
  turn: THREE.Quaternion;
}

/** La culata no baja de aquí: más abajo estorba al andar y al sentarse en la moto. */
const BUTT_Y = 0.91;
/** Lo que se abren hacia fuera las dos colgadas, para no chocar entre sí ni con la cabeza. */
const SPLAY = 0.2;
/** Medio ancho de la mochila con sus bolsillos. */
const PACK_HALF = 0.172;
const GAP = 0.008;

/** Recta `z = a + b·y` que deja a todos los puntos por dentro y se les pega lo más posible. */
export function lean(points: readonly (readonly [number, number])[]): { a: number; b: number } {
  let best = { a: 0, b: 0 };
  let least = Infinity;
  for (let b = -0.24; b <= 0.241; b += 0.02) {
    const a = Math.max(...points.map(([y, z]) => z - b * y));
    const gap = points.reduce((sum, [y, z]) => sum + a + b * y - z, 0);
    if (gap < least - 1e-6) [best, least] = [{ a, b }, gap];
  }
  return best;
}

/** Ejes del arma: cañón hacia `barrel` y lo de arriba hacia `top`. */
function facing(barrel: THREE.Vector3, top: THREE.Vector3): THREE.Quaternion {
  barrel.normalize();
  top.addScaledVector(barrel, -top.dot(barrel)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(barrel, top), barrel, top));
}

/** Un arma larga, a la espalda con el cañón arriba; con mochila, de canto a un lado de ella. */
export function longPlace(side: Flank, { up, down, half }: Girth, frame: Frame): Place {
  const y = BUTT_Y + down;
  if (frame.pack) {
    return {
      bone: 'TorsoPivot', at: new THREE.Vector3(side * (PACK_HALF + half + GAP), y, 0.235),
      turn: facing(new THREE.Vector3(side * 0.03, 1, -0.02), new THREE.Vector3(0, 0, -1)),
    };
  }
  const x = side * 0.1;
  const top = Math.min(1.43, y + up);
  const points: [number, number][] = [];
  for (let h = BUTT_Y; h <= top; h += 0.04) for (const out of [-0.03, 0.03]) points.push([h, frame.back(x + side * (h - y) * SPLAY + out, h)]);
  const { a, b } = lean(points);
  return {
    bone: 'TorsoPivot', at: new THREE.Vector3(x, y, a + b * y + half + GAP),
    turn: facing(new THREE.Vector3(side * SPLAY, 1, b), new THREE.Vector3(side, 0, 0)),
  };
}

/** Alto de la mano al empuñar un arma corta enfundada. */
const HOLSTER_Y = 0.985;

/** Una corta, en su funda: con la boca abajo y las cachas hacia atrás. */
export function shortPlace(side: Flank, frame: Frame): Place {
  const turn = facing(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1));
  if (side > 0 && frame.satchel) {
    // La bandolera ocupa la cadera: la funda pasa delante, junto a la hebilla.
    const x = 0.105;
    const z = Math.min(frame.belly(x, 0.95), frame.belly(x, 0.87));
    return { bone: 'Hips', at: new THREE.Vector3(x, HOLSTER_Y, z - 0.03), turn: facing(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0)) };
  }
  const z = 0.035;
  const out = Math.max(...[0.97, 0.91, 0.85].map((y) => frame.hip(side, y, z - 0.04)));
  return { bone: 'Hips', at: new THREE.Vector3(side * (out + 0.026), HOLSTER_Y, z), turn };
}

// ------------------------------------------------------------------- gestos

/** Lo que tarda en colgarse o descolgarse una larga, y en enfundar o desenfundar una corta. */
export const SLING_S = { long: 0.74, short: 0.38 } as const;

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Cómo acompaña el cuerpo: giros que se suman a los del pecho y la cabeza. */
export interface Sway {
  chest: [number, number, number];
  head: [number, number, number];
  /** Cuánto sujeta la correa, sobre el pecho, la mano que queda libre. */
  strap: number;
}

/** Echa atrás el hombro de ese lado, se inclina para pasar la correa y mira lo que hace; con una corta, apenas la cadera. */
export function sway(move: number, long: boolean, side: Flank, out: Sway): Sway {
  const swell = Math.sin(Math.PI * Math.min(1, Math.max(0, move)));
  const late = smooth((move - 0.3) / 0.4) * (1 - smooth((move - 0.8) / 0.2));
  const [turn, bow, tilt] = long ? [0.3, 0.13, 0.1] : [0.12, 0.03, 0.05];
  out.chest[0] = -bow * late;
  out.chest[1] = -side * turn * swell;
  out.chest[2] = -side * tilt * swell;
  out.head[0] = -(long ? 0.14 : 0.3) * swell;
  out.head[1] = -side * (long ? 0.12 : 0.28) * swell;
  out.head[2] = side * tilt * 0.6 * swell;
  out.strap = long ? smooth((move - 0.38) / 0.25) * (1 - smooth((move - 0.82) / 0.18)) : 0;
  return out;
}

/** Dónde coge la correa la mano libre, sobre el pecho. */
export const strapAt = (side: Flank, out: THREE.Vector3): THREE.Vector3 => out.set(side * 0.09, 1.27, -0.19);

/** Desde aquí la correa ya está pasada por el hombro. */
export const STRAPPED = 0.66;

/** Por dónde da la vuelta el arma entre las manos y su sitio: dos puntos que tiran del recorrido. */
export function detour(long: boolean, side: Flank): readonly [THREE.Vector3, THREE.Vector3] {
  return DETOURS[long ? 'long' : 'short'][side > 0 ? 1 : 0];
}
const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DETOURS = {
  long: [[at(-0.25, 1.22, -0.5), at(-0.5, 1.13, 0.3)], [at(0.42, 1.2, -0.3), at(0.5, 1.13, 0.3)]],
  short: [[at(-0.06, 1.2, -0.45), at(-0.3, 1.17, 0.02)], [at(0.34, 1.15, -0.25), at(0.3, 1.17, 0.02)]],
} as const;

/** Punto de la curva que va de `a` a `d` tirando hacia `b` y `c`. */
export function along(u: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const v = 1 - u;
  return out.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * u).addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u);
}

export interface Beat {
  /** Camino hecho de las manos (0) a su sitio (1), y cuánto ha girado. */
  move: number;
  spin: number;
  /** Cuánto tira la mano de ese lado, y cuánto sujeta aún la otra. */
  lead: number;
  help: number;
  /** Del guardamanos a la empuñadura, la mano que se lo lleva. */
  slide: number;
}

/** Instante `p` del gesto de guardar, de 0 a 1; sacarla es lo mismo al revés. */
export function beat(p: number, out: Beat): Beat {
  const move = smooth(p / 0.82);
  out.move = move;
  out.spin = smooth(move / 0.72);
  out.lead = 1 - smooth((p - 0.82) / 0.18);
  out.help = 1 - smooth(move / 0.3);
  out.slide = smooth(move / 0.4);
  return out;
}
