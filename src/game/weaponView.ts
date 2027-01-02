import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Modelos de las armas: perfiles recortados con canto biselado y color pintado
 * por vértice (cantos gastados, veta y suciedad), sin marcas reales.
 *
 * Convención: el origen es el centro de la mano que empuña, el cañón apunta a
 * +Y y la parte superior del arma mira a +Z. Las piezas que se mueven
 * (corredera, corredera de bombeo, cargador) son grupos con nombre.
 */

/** Las armas se agrandan un poco para que se lean desde la cámara alta. */
export const SCALE = 1.12;

import type { GripShape } from './gripHands';

type Point = readonly [number, number];
export type HoldKind = 'pistol' | 'long' | 'knife' | 'bat';

export interface WeaponHold {
  kind: HoldKind;
  /** Boca del cañón o punta, en (y, z) del modelo. */
  muzzle: Point;
  /** Dónde sujeta la otra mano. */
  support: Point | null;
  /** Brocal del cargador o boca de carga. */
  feed: Point;
  /** Ventana de expulsión. */
  eject: Point;
  /** Fuerza del retroceso (1 = pistola). */
  kick: number;
  /** Alto de la línea de miras sobre la mano. */
  sight?: number;
  /** Forma de lo que agarra cada mano, en las armas de fuego. */
  shape?: GripShape;
}

const PISTOL_HOLD: WeaponHold = { kind: 'pistol', muzzle: [0.17, 0.066], support: [0.004, -0.024], feed: [-0.02, -0.075], eject: [0.05, 0.08], kick: 1, sight: 0.0875,
  shape: { grip: { half: 0.0175, deep: 0.0255, at: -0.0135, slant: 0.26 }, trigger: [0.035, 0.018] } };
const HOLDS: Record<string, WeaponHold> = {
  knife: { kind: 'knife', muzzle: [0.24, 0], support: null, feed: [0, 0], eject: [0, 0], kick: 0 },
  bat: { kind: 'bat', muzzle: [0.66, 0], support: [0.1, 0], feed: [0, 0], eject: [0, 0], kick: 0 },
  pistol: PISTOL_HOLD,
  pistol_unregistered: PISTOL_HOLD,
  shotgun: { kind: 'long', muzzle: [0.54, 0.066], support: [0.262, 0.02], feed: [0.09, 0.01], eject: [0.09, 0.07], kick: 2.3, sight: 0.0885,
    shape: { grip: { half: 0.0175, deep: 0.0205, at: -0.002, slant: 0.22 }, trigger: [0.052, 0.003], fore: { at: 0.265, half: 0.0225, under: 0.012 } } },
  smg: { kind: 'long', muzzle: [0.31, 0.058], support: [0.19, 0.022], feed: [0.092, -0.05], eject: [0.05, 0.075], kick: 0.6, sight: 0.105,
    shape: { grip: { half: 0.0165, deep: 0.0205, at: -0.002, slant: 0.22 }, trigger: [0.045, 0.012], fore: { at: 0.195, half: 0.0235, under: 0.022 } } },
};

/** Medidas de agarre de un arma, ya en metros de juego. */
export function weaponHold(weaponId: string): WeaponHold {
  const hold = HOLDS[weaponId] ?? PISTOL_HOLD;
  const grow = (p: Point): Point => [p[0] * SCALE, p[1] * SCALE];
  return {
    ...hold,
    muzzle: grow(hold.muzzle),
    support: hold.support ? grow(hold.support) : null,
    feed: grow(hold.feed),
    eject: grow(hold.eject),
    ...(hold.sight ? { sight: hold.sight * SCALE } : {}),
  };
}

// ---------------------------------------------------------------- materiales

const METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.85 });
const DULL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });

const GUNMETAL = 0x45474a;
const POLYMER = 0x2b2d30;
const STEEL = 0x9aa1a8;
const WORN = 0x5c5346;
const WALNUT = 0x7a4a2a;
const ASH = 0xb58a55;
const TAPE = 0x26272a;

/** Ruido repetible a partir de la posición. */
function grit(x: number, y: number, z: number): number {
  const v = Math.sin(x * 412.7 + y * 173.3 + z * 291.1) * 43758.5453;
  return v - Math.floor(v);
}

type Finish = 'metal' | 'wood' | 'plain';

/** Color por vértice: canto claro, cara baja oscura y veta en la madera. */
function paint(geometry: THREE.BufferGeometry, color: number, finish: Finish): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  const p = flat.getAttribute('position');
  const n = flat.getAttribute('normal');
  const base = new THREE.Color(color);
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const edge = Math.abs(n.getX(i)) > 0.25 && Math.abs(n.getX(i)) < 0.93;
    let k = 0.9 + 0.14 * n.getZ(i) + 0.1 * (grit(p.getX(i), p.getY(i), p.getZ(i)) - 0.5);
    if (finish === 'metal' && edge) k *= 1.45;
    if (finish === 'wood') k *= 0.88 + 0.2 * Math.sin(p.getY(i) * 95 + p.getZ(i) * 210) + (edge ? 0.12 : 0);
    if (finish === 'plain' && edge) k *= 1.15;
    colors.set([base.r * k, base.g * k, base.b * k], i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** Junta piezas y las convierte en una malla por acabado. */
class Forge {
  private readonly metal: THREE.BufferGeometry[] = [];
  private readonly dull: THREE.BufferGeometry[] = [];

  private push(geometry: THREE.BufferGeometry, color: number, finish: Finish): this {
    (finish === 'metal' ? this.metal : this.dull).push(paint(geometry, color, finish));
    return this;
  }

  /** Perfil lateral en (y, z) con el grosor dado en X y los cantos biselados. */
  slab(points: readonly Point[], width: number, color: number, finish: Finish, bevel = 0.003, hole?: readonly Point[]): this {
    const shape = new THREE.Shape(points.map(([y, z]) => new THREE.Vector2(y, z)));
    if (hole) shape.holes.push(new THREE.Path(hole.map(([y, z]) => new THREE.Vector2(y, z))));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.0005, width - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, steps: 1,
    });
    geometry.translate(0, 0, -Math.max(0.0005, width - bevel * 2) / 2);
    // (x, y, z) del perfil pasa a (z, x, y): grosor en X, largo en Y, alto en Z.
    geometry.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    return this.push(geometry, color, finish);
  }

  /** Tubo a lo largo de Y entre `from` y `to`, a la altura `z`. */
  tube(radius: number, from: number, to: number, z: number, color: number, finish: Finish, sides = 10, x = 0): this {
    const geometry = new THREE.CylinderGeometry(radius, radius, to - from, sides);
    geometry.translate(x, (from + to) / 2, z);
    return this.push(geometry, color, finish);
  }

  /** Sólido de revolución alrededor de Y: pares (radio, y). */
  turned(profile: readonly Point[], color: number, finish: Finish, sides = 12): this {
    const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
    return this.push(geometry, color, finish);
  }

  /** Aro de una mira, de frente al cañón. */
  ring(radius: number, thick: number, y: number, z: number, color: number, finish: Finish): this {
    return this.push(new THREE.TorusGeometry(radius, thick, 6, 16).rotateX(Math.PI / 2).translate(0, y, z), color, finish);
  }

  build(name: string): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [parts, material] of [[this.metal, METAL], [this.dull, DULL]] as const) {
      if (parts.length === 0) continue;
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

const box = (y0: number, z0: number, y1: number, z1: number): Point[] => [[y0, z0], [y1, z0], [y1, z1], [y0, z1]];

// ------------------------------------------------------------------- modelos

function pistol(unregistered: boolean): THREE.Group[] {
  const frame = unregistered ? 0x4a463f : POLYMER;
  const slide = unregistered ? WORN : GUNMETAL;
  const body = new Forge()
    .slab([[-0.05, -0.062], [-0.012, -0.07], [0.022, 0.03], [0.142, 0.036], [0.142, 0.05], [-0.046, 0.05], [-0.034, 0.03]], 0.028, frame, 'plain', 0.004)
    .slab([[0.012, 0.034], [0.07, 0.036], [0.066, 0.006], [0.018, 0]], 0.012, frame, 'plain', 0.002, [[0.02, 0.029], [0.061, 0.03], [0.058, 0.012], [0.022, 0.007]])
    .slab([[0.03, 0.03], [0.037, 0.03], [0.044, 0.014], [0.038, 0.014]], 0.007, STEEL, 'metal', 0.001)
    .slab([[-0.047, -0.04], [-0.02, -0.046], [0.012, 0.022], [-0.026, 0.024]], 0.034, unregistered ? WALNUT : 0x222426, unregistered ? 'wood' : 'plain', 0.003)
    .tube(0.0075, 0.13, 0.158, 0.066, STEEL, 'metal');
  if (unregistered) body.slab([[-0.044, -0.026], [-0.014, -0.031], [-0.002, 0], [-0.034, 0.004]], 0.038, TAPE, 'plain', 0.002);
  const top = new Forge()
    .slab([[-0.048, 0.051], [0.154, 0.051], [0.154, 0.074], [0.148, 0.081], [-0.042, 0.081], [-0.048, 0.076]], 0.027, slide, 'metal', 0.004)
    .slab(box(0.032, 0.064, 0.066, 0.0825), 0.02, 0x15171a, 'plain', 0.001)
    .slab([[0.138, 0.08], [0.148, 0.08], [0.146, 0.088], [0.141, 0.088]], 0.005, 0xd8d2c0, 'plain', 0.001)
    .slab(box(-0.042, 0.08, -0.034, 0.088), 0.017, 0x1c1e21, 'plain', 0.001);
  for (let i = 0; i < 5; i += 1) top.slab(box(-0.04 + i * 0.008, 0.056, -0.0365 + i * 0.008, 0.076), 0.0295, 0x1b1d20, 'plain', 0.0008);
  const mag = new Forge().slab([[-0.054, -0.074], [-0.01, -0.083], [-0.007, -0.074], [-0.049, -0.064]], 0.03, 0x1c1e21, 'plain', 0.002)
    .slab([[-0.046, -0.066], [-0.016, -0.073], [0.012, 0.02], [-0.022, 0.024]], 0.018, STEEL, 'metal', 0.002);
  return [body.build('body'), top.build('slide'), mag.build('mag')];
}

function shotgun(): THREE.Group[] {
  const body = new Forge()
    .slab([[0.02, 0.026], [0.02, 0.07], [-0.03, 0.062], [-0.155, 0.05], [-0.168, 0.044], [-0.168, -0.022], [-0.152, -0.024], [-0.06, 0.022]], 0.036, WALNUT, 'wood', 0.007)
    .slab([[-0.04, -0.066], [-0.003, -0.073], [0.024, 0.024], [-0.018, 0.03]], 0.034, WALNUT, 'wood', 0.006)
    .slab(box(-0.177, -0.024, -0.167, 0.046), 0.036, 0x1c1e21, 'plain', 0.003)
    .slab([[0.015, 0.012], [0.17, 0.018], [0.17, 0.076], [0.02, 0.082], [0.012, 0.07]], 0.038, GUNMETAL, 'metal', 0.005)
    .slab(box(0.06, 0.05, 0.12, 0.07), 0.041, STEEL, 'metal', 0.001)
    .slab([[0.02, 0.016], [0.09, 0.018], [0.084, -0.014], [0.03, -0.018]], 0.012, GUNMETAL, 'metal', 0.002, [[0.029, 0.011], [0.08, 0.012], [0.076, -0.008], [0.036, -0.011]])
    .slab([[0.045, 0.014], [0.052, 0.014], [0.06, -0.005], [0.054, -0.005]], 0.007, STEEL, 'metal', 0.001)
    .tube(0.0135, 0.16, 0.54, 0.066, GUNMETAL, 'metal', 12)
    .tube(0.0145, 0.525, 0.541, 0.066, 0x22252a, 'metal', 12)
    .tube(0.0125, 0.16, 0.47, 0.034, 0x33373c, 'metal', 12)
    .slab(box(0.44, 0.02, 0.455, 0.08), 0.02, GUNMETAL, 'metal', 0.002)
    .slab([[0.522, 0.078], [0.532, 0.078], [0.529, 0.086], [0.525, 0.086]], 0.006, 0xc9a43f, 'metal', 0.001);
  const pump = new Forge().slab([[0.2, 0.012], [0.33, 0.012], [0.335, 0.03], [0.325, 0.05], [0.205, 0.05], [0.195, 0.03]], 0.044, WALNUT, 'wood', 0.007);
  for (let i = 0; i < 6; i += 1) pump.slab(box(0.215 + i * 0.018, 0.012, 0.22 + i * 0.018, 0.048), 0.0455, 0x3f2616, 'plain', 0.001);
  return [body.build('body'), pump.build('slide')];
}

function smg(): THREE.Group[] {
  const DARK = 0x1b1d20;
  const body = new Forge()
    // Empuñadura con el frente curvo y el talón marcado.
    .slab([[-0.037, -0.068], [-0.028, -0.073], [-0.002, -0.074], [0.002, -0.068], [0.008, -0.036], [0.019, 0.002], [0.026, 0.026], [-0.02, 0.028], [-0.025, 0.004], [-0.031, -0.03]], 0.031, POLYMER, 'plain', 0.006)
    // Cajón de abajo, de plástico, y el de arriba, de acero y más redondo.
    .slab([[-0.086, 0.03], [-0.02, 0.022], [0.112, 0.022], [0.118, 0.048], [-0.086, 0.048]], 0.034, POLYMER, 'plain', 0.004)
    .slab([[-0.088, 0.044], [0.146, 0.044], [0.146, 0.078], [0.138, 0.084], [-0.08, 0.084], [-0.088, 0.077]], 0.037, GUNMETAL, 'metal', 0.009)
    // Guardamanos con sus ranuras de ventilación.
    .slab([[0.138, 0.024], [0.15, 0.022], [0.246, 0.024], [0.254, 0.034], [0.252, 0.068], [0.242, 0.076], [0.138, 0.076]], 0.045, POLYMER, 'plain', 0.008)
    // Guardamonte y gatillo.
    .slab([[0.018, 0.026], [0.076, 0.026], [0.072, 0.0], [0.066, -0.005], [0.026, -0.005]], 0.011, POLYMER, 'plain', 0.002, [[0.026, 0.022], [0.069, 0.022], [0.066, 0.004], [0.062, 0.0], [0.031, 0.0]])
    .slab([[0.04, 0.024], [0.047, 0.024], [0.053, 0.006], [0.048, 0.005]], 0.007, STEEL, 'metal', 0.001)
    // Brocal del cargador.
    .slab([[0.078, 0.024], [0.079, -0.014], [0.111, -0.018], [0.114, 0.024]], 0.03, POLYMER, 'plain', 0.003)
    .slab(box(0.071, -0.008, 0.077, 0.01), 0.014, DARK, 'plain', 0.001)
    .tube(0.0085, 0.24, 0.31, 0.056, 0x2a2d31, 'metal')
    .tube(0.0125, 0.278, 0.312, 0.056, DARK, 'metal', 12)
    .tube(0.0105, 0.13, 0.2, 0.079, GUNMETAL, 'metal', 10)
    // Punto de mira dentro de su aro, y alza de aro pequeño detrás.
    .slab([[0.198, 0.078], [0.216, 0.078], [0.212, 0.094], [0.202, 0.094]], 0.012, DARK, 'plain', 0.002)
    .ring(0.0115, 0.0018, 0.207, 0.105, DARK, 'metal')
    .slab([[0.205, 0.093], [0.209, 0.093], [0.208, 0.105], [0.206, 0.105]], 0.003, 0xd8d2c0, 'plain', 0.0004)
    .slab(box(-0.052, 0.082, -0.03, 0.094), 0.016, DARK, 'plain', 0.002)
    .ring(0.0098, 0.0017, -0.041, 0.105, DARK, 'metal')
    // Culata plegable: dos varillas y una cantonera estrecha, por debajo de la línea de miras.
    .tube(0.0042, -0.172, -0.08, 0.05, STEEL, 'metal', 6, 0.0145)
    .tube(0.0042, -0.172, -0.08, 0.05, STEEL, 'metal', 6, -0.0145)
    .slab([[-0.184, 0.06], [-0.172, 0.062], [-0.168, 0.02], [-0.171, -0.036], [-0.181, -0.04], [-0.188, 0.0]], 0.034, DARK, 'plain', 0.005);
  for (let i = 0; i < 4; i += 1) body.slab(box(0.158 + i * 0.022, 0.052, 0.17 + i * 0.022, 0.06), 0.0462, DARK, 'plain', 0.0008);
  // Selector de tiro, pasadores y ventana de expulsión.
  body.slab([[0.004, 0.034], [0.022, 0.032], [0.022, 0.037], [0.004, 0.04]], 0.038, STEEL, 'metal', 0.001);
  for (const [y, z] of [[-0.066, 0.038], [0.1, 0.036], [0.062, 0.036]] as const) body.slab(box(y - 0.003, z - 0.003, y + 0.003, z + 0.003), 0.036, STEEL, 'metal', 0.0012);
  body.slab(box(0.026, 0.055, 0.076, 0.074), 0.0376, DARK, 'plain', 0.0008);
  const bolt = new Forge().slab(box(0.03, 0.057, 0.072, 0.072), 0.0386, STEEL, 'metal', 0.001).tube(0.0055, 0.142, 0.156, 0.08, DARK, 'plain', 8, -0.017);
  const mag = new Forge().slab([[0.081, 0.018], [0.109, 0.016], [0.112, -0.05], [0.119, -0.1], [0.132, -0.15], [0.106, -0.158], [0.092, -0.105], [0.084, -0.05]], 0.021, 0x33353a, 'metal', 0.004)
    .slab([[0.103, -0.152], [0.134, -0.143], [0.136, -0.151], [0.104, -0.161]], 0.025, DARK, 'plain', 0.002);
  for (let i = 0; i < 4; i += 1) mag.slab([[0.09 + i * 0.0035, -0.036 - i * 0.024], [0.108 + i * 0.0035, -0.038 - i * 0.024], [0.108 + i * 0.0035, -0.041 - i * 0.024], [0.09 + i * 0.0035, -0.039 - i * 0.024]], 0.0225, 0x24262a, 'metal', 0.0006);
  return [body.build('body'), bolt.build('slide'), mag.build('mag')];
}

function knife(): THREE.Group[] {
  return [new Forge()
    .slab([[-0.062, -0.012], [-0.045, -0.017], [0, -0.012], [0.045, -0.015], [0.056, -0.012], [0.056, 0.014], [0, 0.015], [-0.058, 0.012]], 0.024, WALNUT, 'wood', 0.006)
    .slab(box(0.054, -0.026, 0.063, 0.022), 0.026, STEEL, 'metal', 0.002)
    .slab([[0.062, -0.017], [0.18, -0.019], [0.215, -0.008], [0.238, 0.014], [0.062, 0.014]], 0.007, 0xc3cad0, 'metal', 0.0032)
    .tube(0.0035, -0.03, -0.026, 0, 0xc9a43f, 'metal', 6)
    .build('body')];
}

function bat(): THREE.Group[] {
  return [new Forge()
    .turned([[0, -0.105], [0.024, -0.103], [0.027, -0.094], [0.017, -0.082], [0.0145, -0.06], [0.015, 0.16], [0.019, 0.28], [0.029, 0.44], [0.0335, 0.56], [0.033, 0.63], [0.026, 0.655], [0, 0.662]], ASH, 'wood')
    .turned([[0.0165, -0.075], [0.0172, 0.15], [0.016, 0.152]], TAPE, 'plain')
    .turned([[0.0305, 0.455], [0.0322, 0.5]], 0x8a2f26, 'plain')
    .build('body')];
}

const cache = new Map<string, THREE.Group>();

/** Crea el modelo de un arma del catálogo. Cada llamada devuelve un grupo nuevo. */
export function createWeaponModel(weaponId: string): THREE.Group {
  let source = cache.get(weaponId);
  if (!source) {
    const parts = weaponId === 'knife' ? knife()
      : weaponId === 'bat' ? bat()
        : weaponId === 'shotgun' ? shotgun()
          : weaponId === 'smg' ? smg()
            : pistol(weaponId === 'pistol_unregistered');
    const inner = new THREE.Group();
    inner.scale.setScalar(SCALE);
    inner.add(...parts);
    source = new THREE.Group();
    source.name = `weapon-${weaponId}`;
    source.add(inner);
    source.userData.weaponId = weaponId;
    cache.set(weaponId, source);
  }
  return source.clone(true);
}

// --------------------------------------------------------------------- alijo

const materials = new Map<string, THREE.MeshStandardMaterial>();

function mat(color: number, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}:${roughness.toFixed(2)}:${metalness.toFixed(2)}`;
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.set(key, material);
  }
  return material;
}

function addBox(
  parent: THREE.Object3D, sx: number, sy: number, sz: number, x: number, y: number, z: number, material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const slung = new Map<string, THREE.Group>();

/** Un arma guardada: la misma, sin piezas que se muevan y con una malla por material. Se crea una vez. */
export function createSlungModel(weaponId: string): THREE.Group {
  let group = slung.get(weaponId);
  if (!group) {
    group = new THREE.Group();
    for (const [material, geometry] of fused(createWeaponModel(weaponId))) group.add(worn(geometry, material));
    slung.set(weaponId, group);
  }
  return group;
}

/** Un modelo quieto, tal como está colocado, en una sola geometría por material. */
function fused(model: THREE.Object3D): Map<THREE.Material, THREE.BufferGeometry> {
  model.updateMatrixWorld(true);
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const list = parts.get(node.material as THREE.Material) ?? [];
    list.push((node.geometry as THREE.BufferGeometry).clone().applyMatrix4(node.matrixWorld));
    parts.set(node.material as THREE.Material, list);
  });
  return new Map([...parts].map(([material, list]) => [material, mergeGeometries(list)]));
}

/** Algo que se lleva encima: tapa la silueta que se ve tras las paredes, como el cuerpo. */
function worn(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}

const LEATHER = 0x3b291c;
const STITCH = 0x2a1c13;
/** Funda de una corta, en los ejes del arma que guarda. */
export function createSheath(weaponId: string): THREE.Mesh {
  const made = new Forge();
  if (weaponId === 'knife') {
    made.slab([[0.064, -0.026], [0.2, -0.027], [0.25, 0.004], [0.25, 0.018], [0.064, 0.022]], 0.02, LEATHER, 'plain', 0.004)
      .slab([[0.064, -0.028], [0.082, -0.028], [0.082, 0.024], [0.064, 0.024]], 0.024, STITCH, 'plain', 0.002);
  } else {
    made.slab([[0.016, -0.004], [0.072, -0.002], [0.086, 0.03], [0.166, 0.034], [0.172, 0.042], [0.172, 0.08], [0.164, 0.087], [0.004, 0.087], [0.004, 0.036]], 0.042, LEATHER, 'plain', 0.005)
      .slab([[0.004, 0.034], [0.018, 0.034], [0.018, 0.089], [0.004, 0.089]], 0.0445, STITCH, 'plain', 0.002);
  }
  const mesh = made.build('sheath').children[0] as THREE.Mesh;
  mesh.geometry.scale(SCALE, SCALE, SCALE);
  return worn(mesh.geometry, DULL);
}

/** Correa de cuero cosida a la ropa, con el material de las armas. */
export function createStrap(geometry: THREE.BufferGeometry): THREE.Mesh {
  return worn(paint(geometry, 0x2b2620, 'plain'), DULL);
}

const dropped = new Map<string, THREE.Group>();

/**
 * Un arma tirada en el suelo, de lado, con el mismo aro que los alijos. La geometría y los materiales se hacen una vez por
 * arma y los comparten todas: al recogerla no hay nada que liberar.
 */
export function createDroppedModel(weaponId: string): THREE.Group {
  let source = dropped.get(weaponId);
  if (!source) dropped.set(weaponId, source = layDown(weaponId));
  return source.clone(true);
}

let droppedRing: THREE.Mesh | null = null;

function layDown(weaponId: string): THREE.Group {
  const root = new THREE.Group();
  root.name = `dropped-${weaponId}`;
  droppedRing ??= new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28), new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }));
  const ring = droppedRing.clone();
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  root.add(ring);
  const weapon = createWeaponModel(weaponId);
  weapon.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ');
  // Centrada en el aro y apoyada, sea cual sea su medida.
  const box = new THREE.Box3().setFromObject(weapon);
  weapon.position.set(-(box.min.x + box.max.x) / 2, 0.006 - box.min.y, -(box.min.z + box.max.z) / 2);
  // Ya no se mueve ninguna pieza: una malla por material en vez de una por pieza.
  for (const [material, geometry] of fused(weapon)) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    root.add(mesh);
  }
  return root;
}

/**
 * Alijo visible en el suelo: maletín abierto con el arma y un aro dorado que
 * señala que se puede recoger con `F`.
 */
export function createWeaponPickupModel(weaponId: string): THREE.Group {
  const root = new THREE.Group();
  root.name = `pickup-${weaponId}`;

  const caseMat = mat(0x22282b, 0.86);
  const trim = mat(0x454c52, 0.5, 0.35);
  const foam = mat(0x15181b, 0.92);

  const markerMat = new THREE.MeshBasicMaterial({
    color: 0xd9a441,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28), markerMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  root.add(ring);

  // Maletín rígido abierto.
  addBox(root, 0.64, 0.035, 0.36, 0, 0.018, 0, trim);
  addBox(root, 0.62, 0.13, 0.34, 0, 0.1, 0, caseMat);
  addBox(root, 0.55, 0.03, 0.27, 0, 0.165, 0, foam);
  addBox(root, 0.09, 0.035, 0.03, 0, 0.1, 0.18, trim);

  const lid = addBox(root, 0.62, 0.04, 0.34, 0, 0.3, -0.24, caseMat);
  lid.rotation.x = -1.12;
  addBox(lid, 0.55, 0.012, 0.27, 0, 0, 0.02, foam).position.set(0, -0.026, 0);

  // Arma tumbada sobre la espuma, con el cañón hacia +X.
  const weapon = createWeaponModel(weaponId);
  // Tumbada de lado: el cañón a +X y el lateral hacia arriba.
  weapon.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ');
  weapon.position.set(-0.05, 0.2, 0.01);
  weapon.scale.setScalar(1.22);
  root.add(weapon);

  // Munición suelta junto al arma.
  for (let i = 0; i < 3; i += 1) {
    const round = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.026, 6), mat(0xc9a43f, 0.35, 0.7));
    round.position.set(0.2 + i * 0.02, 0.195, 0.07);
    root.add(round);
  }

  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = node !== ring && node !== lid;
      node.receiveShadow = false;
    }
  });
  return root;
}
