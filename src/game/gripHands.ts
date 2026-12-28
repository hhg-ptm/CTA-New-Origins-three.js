import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Side } from './hold';

/**
 * Manos modeladas para cada empuñadura. La mano del cuerpo va rígida con el antebrazo y sus dedos
 * no pueden rodear un arma sin atravesarla; estas cuelgan del arma, con los dedos por fuera de lo
 * que agarran, y es la muñeca del brazo la que va a buscarlas.
 *
 * Mismos ejes que los modelos de `weaponView.ts`: cañón a +Y, parte de arriba a +Z y derecha a +X.
 */

type V3 = readonly [number, number, number];

/** Cómo es lo que agarra cada mano. */
export interface GripShape {
  /** Empuñadura: medio grosor, medio fondo y lo que se va hacia atrás al bajar. */
  grip: { half: number; deep: number; at: number; slant: number };
  /** Dedo del gatillo: dónde queda la yema. */
  trigger: readonly [number, number];
  /** Guardamanos: centro a lo largo, medio ancho y canto de abajo; sin él, la izquierda arropa a la derecha. */
  fore?: { at: number; half: number; under: number };
}

const SIDES = 7;

const point = (v: V3): THREE.Vector3 => new THREE.Vector3(...v);

/** Dedo: tubo que se afina hacia la yema, con las puntas redondas. */
function digit(path: readonly V3[], radius: number, tip = 0.82): THREE.BufferGeometry[] {
  const curve = new THREE.CatmullRomCurve3(path.map(point), false, 'centripetal');
  const steps = 9;
  const tube = new THREE.TubeGeometry(curve, steps, radius, SIDES, false);
  const at = tube.getAttribute('position');
  const middle = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    curve.getPointAt(i / steps, middle);
    // Se afina, y engorda un poco en los nudillos.
    const k = 1 + (tip - 1) * (i / steps) + 0.07 * Math.cos((i / steps) * Math.PI * 4);
    for (let j = 0; j <= SIDES; j += 1) {
      const n = i * (SIDES + 1) + j;
      at.setXYZ(n, middle.x + (at.getX(n) - middle.x) * k, middle.y + (at.getY(n) - middle.y) * k, middle.z + (at.getZ(n) - middle.z) * k);
    }
  }
  const ball = (v: V3, r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, SIDES, 5).translate(...v);
  return [tube, ball(path[0]!, radius * 1.05), ball(path[path.length - 1]!, radius * tip * 1.02)];
}

/** Bulto de la palma: una bola estirada, girada sobre X. */
function lump(at: V3, size: V3, tilt = 0): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, 10, 8).scale(...size).rotateX(tilt).translate(...at);
}

/** Muñeca: del talón de la mano al antebrazo. */
function wrist(from: V3, to: V3): THREE.BufferGeometry[] {
  const [a, b] = [point(from), point(to)];
  const tube = new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, 0.0235, 10, false);
  return [tube, new THREE.SphereGeometry(0.0245, 10, 7).translate(...to), new THREE.SphereGeometry(0.0245, 10, 7).translate(...from)];
}

/** Dónde queda cada muñeca, en los ejes del arma. */
export function wristAt(shape: GripShape, side: Side): V3 {
  const { grip, fore } = shape;
  if (side === 'Right') return [0.014, grip.at - grip.deep - 0.062, -0.044];
  if (fore) return [-0.032, fore.at - 0.088, fore.under - 0.05];
  return [-0.056, grip.at - grip.deep - 0.052, -0.052];
}

function rightHand(shape: GripShape): THREE.BufferGeometry[] {
  const { half: a, deep: b, at, slant } = shape.grip;
  const [ty, tz] = shape.trigger;
  const out: THREE.BufferGeometry[] = [];
  // Corazón, anular y meñique: salen de la palma, a la derecha, y rodean la empuñadura por delante.
  [[-0.004, 0.0092], [-0.0225, 0.0088], [-0.04, 0.0078]].forEach(([z, r]) => {
    const cy = at + slant * z!;
    const gap = r! * 0.93;
    out.push(...digit([
      [a + gap + 0.003, cy - b * 0.5, z!], [a + gap + 0.001, cy + b * 0.45, z!], [a * 0.55, cy + b + gap, z!], [-a * 0.55, cy + b + gap, z!], [-a - gap, cy + b * 0.35, z! - 0.001], [-a - gap, cy - b * 0.15, z! - 0.002],
    ], r!));
  });
  const top = at + slant * 0.012;
  // El índice va estirado por la derecha y entra en el guardamonte.
  out.push(...digit([[a + 0.011, top - b * 0.4, 0.015], [a + 0.0105, top + b * 0.7, tz + 0.004], [a + 0.006, ty - 0.008, tz + 0.001], [0.003, ty + 0.001, tz]], 0.0082));
  // El pulgar abraza por la izquierda.
  out.push(...digit([[0.006, top - b - 0.012, 0.012], [-a - 0.006, top - b * 0.85, 0.02], [-a - 0.0095, top + b * 0.2, 0.02], [-a - 0.0085, top + b * 1.05, 0.017]], 0.0095));
  const tilt = -Math.atan(slant);
  out.push(lump([a + 0.0085, at - slant * 0.016 - b * 0.55, -0.014], [0.0125, 0.026, 0.037], tilt));
  out.push(lump([0.004, at - slant * 0.018 - b - 0.011, -0.016], [a + 0.007, 0.0125, 0.036], tilt));
  out.push(lump([0.001, top - b - 0.008, 0.011], [a + 0.001, 0.0095, 0.0125]));
  out.push(...wrist([0.009, at - slant * 0.024 - b - 0.022, -0.024], wristAt(shape, 'Right')));
  return out;
}

/** Palma hacia arriba bajo el guardamanos: los dedos suben por la derecha y el pulgar por la izquierda. */
function underHand(shape: GripShape): THREE.BufferGeometry[] {
  const { at, half, under } = shape.fore!;
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const y = at + (i - 1.5) * 0.0185;
    const r = [0.0084, 0.0092, 0.009, 0.0082][i]!;
    const high = [0.024, 0.031, 0.032, 0.027][i]!;
    out.push(...digit([[-half * 0.5, y - 0.004, under - r * 1.1], [half * 0.6, y, under - r], [half + r * 0.95, y + 0.001, under + 0.004], [half + r * 0.97, y + 0.002, under + high]], r));
  }
  out.push(...digit([[-half * 0.4, at - 0.038, under - 0.014], [-half - 0.009, at - 0.02, under - 0.002], [-half - 0.0095, at + 0.004, under + 0.012], [-half - 0.0085, at + 0.022, under + 0.02]], 0.0096));
  out.push(lump([-0.004, at - 0.006, under - 0.0165], [half + 0.007, 0.043, 0.0145]));
  out.push(lump([-half * 0.55, at - 0.034, under - 0.014], [0.017, 0.022, 0.013]));
  out.push(...wrist([-0.01, at - 0.045, under - 0.021], wristAt(shape, 'Left')));
  return out;
}

/** Sobre la mano derecha: los dedos por encima de los suyos y los dos pulgares hacia delante. */
function cupHand(shape: GripShape): THREE.BufferGeometry[] {
  const { half: a, deep: b, at, slant } = shape.grip;
  const out: THREE.BufferGeometry[] = [];
  [[-0.008, 0.0088], [-0.026, 0.009], [-0.0435, 0.0086], [-0.059, 0.0076]].forEach(([z, r]) => {
    const cy = at + slant * z!;
    // Por fuera de los dedos de la derecha, que ya abultan unos 18 mm.
    const [side, front] = [a + 0.0175 + r!, b + 0.0175 + r!];
    out.push(...digit([[-side, cy - b * 0.4, z!], [-side * 0.96, cy + b * 0.75, z!], [-a * 0.7, cy + front, z!], [a * 0.8, cy + front * 0.98, z!], [side * 0.98, cy + b * 0.7, z!], [side + 0.001, cy + b * 0.2, z!]], r!));
  });
  const top = at + slant * 0.004;
  out.push(...digit([[-a - 0.02, top - b * 1.2, -0.004], [-a - 0.0215, top - b * 0.1, 0.005], [-a - 0.0145, top + b * 1.2, 0.0075], [-a - 0.0085, top + b * 2.1, 0.0085]], 0.0095));
  out.push(lump([-a - 0.0225, at - slant * 0.02 - b * 0.55, -0.026], [0.012, 0.027, 0.036], -Math.atan(slant)));
  out.push(...wrist([-a - 0.022, at - slant * 0.03 - b - 0.012, -0.034], wristAt(shape, 'Left')));
  return out;
}

const cache = new Map<string, THREE.BufferGeometry>();

/** Mano que agarra esa arma por ese lado; la malla se guarda. */
export function gripHand(key: string, shape: GripShape, side: Side): THREE.BufferGeometry {
  const id = `${key}:${side}`;
  let geometry = cache.get(id);
  if (!geometry) {
    const parts = side === 'Right' ? rightHand(shape) : shape.fore ? underHand(shape) : cupHand(shape);
    geometry = mergeGeometries(parts.map((part) => {
      const flat = part.index ? part.toNonIndexed() : part;
      flat.deleteAttribute('uv');
      return flat;
    }));
    cache.set(id, geometry);
  }
  return geometry;
}
