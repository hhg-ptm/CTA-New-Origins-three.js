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

/** Corte de la palma: centro y medios ejes a lo ancho y a lo grueso. */
interface Slice {
  at: V3;
  wide: V3;
  thick: V3;
}

/** Palma y dorso de una pieza, de los nudillos a la muñeca; cantos redondeados y extremos cerrados. */
function palm(slices: readonly Slice[]): THREE.BufferGeometry {
  const sides = 14;
  const curves = (['at', 'wide', 'thick'] as const).map((key) => new THREE.CatmullRomCurve3(slices.map((s) => point(s[key])), false, 'catmullrom'));
  const steps = (slices.length - 1) * 4;
  const position: number[] = [];
  const index: number[] = [];
  const [c, u, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // Los extremos se cierran en dos pasos, para que no queden cortados.
  const rows: [number, number][] = [[0, 0.01], [0, 0.75], ...Array.from({ length: steps + 1 }, (_, i): [number, number] => [i / steps, 1]), [1, 0.01]];
  for (const [t, size] of rows) {
    curves[0]!.getPoint(t, c);
    curves[1]!.getPoint(t, u).multiplyScalar(size);
    curves[2]!.getPoint(t, v).multiplyScalar(size);
    for (let j = 0; j < sides; j += 1) {
      const a = (j / sides) * Math.PI * 2;
      const [x, y] = [Math.cos(a), Math.sin(a)].map((k) => Math.sign(k) * Math.abs(k) ** 0.8) as [number, number];
      position.push(c.x + u.x * x + v.x * y, c.y + u.y * x + v.y * y, c.z + u.z * x + v.z * y);
    }
  }
  // El orden de los cortes puede ir en los dos sentidos: las caras miran siempre hacia fuera.
  const along = point(slices[slices.length - 1]!.at).sub(point(slices[0]!.at));
  const outward = point(slices[1]!.wide).cross(point(slices[1]!.thick)).dot(along) > 0;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const [p, q] = [i * sides + j, i * sides + ((j + 1) % sides)];
      if (outward) index.push(p, q, p + sides, q, q + sides, p + sides);
      else index.push(p, p + sides, q, q, p + sides, q + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Donde acaba la mano: su centro, hacia dónde sigue el brazo si la muñeca va recta, y hacia dónde es ancha. */
export interface Heel {
  at: V3;
  out: V3;
  wide: V3;
}

/** Talón de cada mano, en los ejes del arma. `across`: de 0 a 1, si el brazo izquierdo llega de lado y no de atrás. */
export function heelOf(shape: GripShape, side: Side, across = 0): Heel {
  const { grip, fore } = shape;
  if (side === 'Right') return { at: [0.0105, grip.at - grip.deep - 0.043, -0.028], out: [0.1, -0.9, -0.38], wide: [0, 0.3, 0.95] };
  if (!fore) return { at: [-0.05, grip.at - grip.deep - 0.036, -0.046], out: [-0.3, -0.85, -0.35], wide: [0, 0.3, 0.95] };
  const mix = (a: V3, b: V3): V3 => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * across) as unknown as V3;
  return {
    at: mix([-fore.half - 0.02, fore.at - 0.058, fore.under - 0.046], [-fore.half - 0.042, fore.at + 0.007, fore.under - 0.039]),
    out: mix([-0.3, -0.8, -0.5], [-0.78, 0.35, -0.52]),
    wide: mix([-0.9, 0.3, 0], [0.35, 0.93, 0]),
  };
}

function rightHand(shape: GripShape): THREE.BufferGeometry[] {
  const { half: a, deep: b, at, slant } = shape.grip;
  const [ty, tz] = shape.trigger;
  const out: THREE.BufferGeometry[] = [];
  // Corazón, anular y meñique: salen de los nudillos, a la derecha, y rodean la empuñadura por delante.
  [[-0.0035, 0.0104], [-0.0225, 0.0101], [-0.0405, 0.0091]].forEach(([z, r]) => {
    const cy = at + slant * z!;
    const gap = r! * 0.9;
    out.push(...digit([
      [a + gap + 0.001, cy - b * 0.1, z!], [a + gap + 0.002, cy + b * 0.62, z!], [a * 0.6, cy + b + gap, z!], [-a * 0.5, cy + b + gap, z!], [-a - gap, cy + b * 0.4, z! - 0.001], [-a - gap, cy - b * 0.1, z! - 0.002],
    ], r!));
  });
  const top = at + slant * 0.012;
  // El índice va estirado por la derecha y entra en el guardamonte.
  out.push(...digit([[a + 0.0095, top - b * 0.1, 0.0135], [a + 0.0105, top + b * 0.8, tz + 0.004], [a + 0.006, ty - 0.008, tz + 0.001], [0.003, ty + 0.001, tz]], 0.0094));
  // El pulgar nace del talón, pasa por detrás y abraza por la izquierda.
  out.push(...digit([[0.007, at - b - 0.02, -0.006], [-a * 0.5, top - b - 0.009, 0.01], [-a - 0.0085, top - b * 0.35, 0.018], [-a - 0.0095, top + b * 0.45, 0.018], [-a - 0.0085, top + b * 1.15, 0.0155]], 0.0112, 0.84));
  const slice = (x: number, y: number, z: number, w: number, t: number): Slice => ({ at: [x, y + slant * z, z], wide: [0, w * slant, w], thick: [t, 0, 0] });
  const heel = heelOf(shape, 'Right');
  out.push(palm([
    slice(a + 0.0098, at + b * 0.5, -0.0125, 0.034, 0.0098),
    slice(a + 0.0085, at - b * 0.45, -0.0135, 0.036, 0.0125),
    slice(0.0125, at - b - 0.016, -0.0185, 0.0305, 0.0165),
    { at: heel.at, wide: [0, 0.007, 0.0215], thick: [0.0185, 0, 0] },
  ]));
  // Carne de la palma contra el lomo de la empuñadura.
  out.push(lump([-0.001, at - slant * 0.014 - b - 0.0075, -0.014], [a + 0.002, 0.0125, 0.031], -Math.atan(slant)));
  return out;
}

/** Palma hacia arriba bajo el guardamanos: los dedos lo cruzan y suben por la derecha, y el pulgar va por la izquierda. */
function underHand(shape: GripShape, across: number): THREE.BufferGeometry[] {
  const { at, half, under } = shape.fore!;
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const y = at + (i - 1.5) * 0.0193;
    const r = [0.0091, 0.0102, 0.0104, 0.0099][i]!;
    const high = [0.019, 0.026, 0.028, 0.024][i]!;
    out.push(...digit([[half * 0.2, y - 0.002, under - r * 1.02], [half * 0.85, y, under - r * 0.85], [half + r * 0.92, y + 0.001, under + 0.004], [half + r * 0.93, y + 0.002, under + high]], r));
  }
  const mix = (a: V3, b: V3): V3 => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * across) as unknown as V3;
  // El pulgar, del lado de la boca del cañón, apoyado en el costado.
  out.push(...digit([mix([-half - 0.006, at - 0.012, under - 0.019], [-half - 0.012, at + 0.009, under - 0.019]), [-half - 0.0115, at + 0.014, under - 0.004], [-half - 0.0098, at + 0.031, under + 0.0085], [-half - 0.0092, at + 0.046, under + 0.0135]], 0.0112, 0.82));
  const heel = heelOf(shape, 'Left', across);
  const slice = (c: V3, wide: V3, w: number, t: number): Slice => {
    const u = point(wide).normalize().multiplyScalar(w);
    return { at: c, wide: [u.x, u.y, u.z], thick: [0, 0, t] };
  };
  out.push(palm([
    slice([half * 0.55, at, under - 0.0108], [0, 1, 0], 0.0375, 0.0102),
    slice([-half * 0.35, at - 0.002, under - 0.0148], mix([-0.25, 0.97, 0], [-0.05, 1, 0]), 0.0385, 0.0135),
    slice(mix([-half - 0.006, at - 0.03, under - 0.027], [-half - 0.019, at + 0.002, under - 0.025]), mix([-0.65, 0.75, 0], [0.15, 0.98, 0]), 0.0305, 0.016),
    slice(heel.at, heel.wide, 0.0225, 0.0185),
  ]));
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
  const heel = heelOf(shape, 'Left');
  out.push(palm([
    { at: [-a - 0.0215, at + b * 0.35, -0.03], wide: [0, 0.008, 0.032], thick: [0.0105, 0, 0] },
    { at: [-a - 0.0245, at - b * 0.7, -0.031], wide: [0, 0.008, 0.0335], thick: [0.0135, 0, 0] },
    { at: heel.at, wide: [0, 0.007, 0.0215], thick: [0.0185, 0, 0] },
  ]));
  return out;
}

const cache = new Map<string, THREE.BufferGeometry>();

function join(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map((part) => {
    const flat = part.index ? part.toNonIndexed() : part;
    flat.deleteAttribute('uv');
    return flat;
  }));
}

/** Mano que agarra esa arma por ese lado; la malla se guarda. La que va bajo el cañón se deforma según de dónde llegue el brazo. */
export function gripHand(key: string, shape: GripShape, side: Side): THREE.BufferGeometry {
  const id = `${key}:${side}`;
  let geometry = cache.get(id);
  if (!geometry) {
    geometry = join(side === 'Right' ? rightHand(shape) : shape.fore ? underHand(shape, 0) : cupHand(shape));
    if (side === 'Left' && shape.fore) {
      const other = join(underHand(shape, 1));
      geometry.morphAttributes.position = [other.getAttribute('position')];
      geometry.morphAttributes.normal = [other.getAttribute('normal')];
    }
    cache.set(id, geometry);
  }
  return geometry;
}

/** Por dónde pasa una muñeca: talón de la mano, muñeca del brazo y codo, en los ejes del arma y en metros. */
export interface WristPath {
  heel: THREE.Vector3;
  out: THREE.Vector3;
  wide: THREE.Vector3;
  wrist: THREE.Vector3;
  elbow: THREE.Vector3;
}

const RINGS = 10;
const ROUND = 12;
/** Lo que entra la muñeca en la manga. */
const TUCK_M = 0.06;

/** Malla vacía de una muñeca; `bendWrist` la coloca. */
export function wristSkin(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS * ROUND * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(RINGS * ROUND * 3), 3));
  const index: number[] = [];
  for (let i = 0; i < RINGS - 1; i += 1) {
    for (let j = 0; j < ROUND; j += 1) {
      const [p, q] = [i * ROUND + j, i * ROUND + ((j + 1) % ROUND)];
      index.push(p, q, p + ROUND, q, q + ROUND, p + ROUND);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

const [mid, end, spot, tangent, across, deep, normal] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** Dobla la muñeca de la mano a la manga, sin escalón. */
export function bendWrist(geometry: THREE.BufferGeometry, path: WristPath): void {
  const { heel, out, wide, wrist, elbow } = path;
  const at = geometry.getAttribute('position') as THREE.BufferAttribute;
  const facing = geometry.getAttribute('normal') as THREE.BufferAttribute;
  end.subVectors(elbow, wrist).normalize().multiplyScalar(TUCK_M).add(wrist);
  mid.copy(heel).addScaledVector(out, 0.03).add(wrist).multiplyScalar(0.5);
  across.copy(wide);
  for (let i = 0; i < RINGS; i += 1) {
    const t = i / (RINGS - 1);
    // Empieza dentro de la palma.
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    spot.set(0, 0, 0).addScaledVector(heel, a).addScaledVector(mid, b).addScaledVector(end, c);
    if (i === 0) spot.addScaledVector(out, -0.018);
    tangent.set(0, 0, 0).addScaledVector(heel, -2 * (1 - t)).addScaledVector(mid, 2 - 4 * t).addScaledVector(end, 2 * t).normalize();
    across.addScaledVector(tangent, -across.dot(tangent)).normalize();
    deep.crossVectors(tangent, across);
    const [w, h] = [0.0254 + 0.0056 * t, 0.0214 + 0.0066 * t];
    for (let j = 0; j < ROUND; j += 1) {
      const angle = (j / ROUND) * Math.PI * 2;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      const n = i * ROUND + j;
      at.setXYZ(n, spot.x + across.x * x * w + deep.x * y * h, spot.y + across.y * x * w + deep.y * y * h, spot.z + across.z * x * w + deep.z * y * h);
      normal.copy(across).multiplyScalar(x / w).addScaledVector(deep, y / h).normalize();
      facing.setXYZ(n, normal.x, normal.y, normal.z);
    }
  }
  at.needsUpdate = true;
  facing.needsUpdate = true;
}
