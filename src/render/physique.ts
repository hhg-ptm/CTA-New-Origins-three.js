import * as THREE from 'three';
import type { KeptShaders } from './keptShaders';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { backpackLoose, backpackWorn, satchelWorn } from './sewn';

/** Complexión: `heft` −1 flaco … 1 corpulento; `shoulders` ensancha la espalda. */
export interface Build {
  heft: number;
  shoulders: number;
}

/** Rasgos: proporciones de la cabeza y lo que se pinta sobre ella. */
export interface Face {
  width: number;
  jaw: number;
  length: number;
  nose: number;
  droop: number;
  cheeks: number;
  chin: number;
  eyes: number;
  brows: number;
  browWidth: number;
  lips: number | undefined;
  stubble: number;
  wrinkles: number;
  freckles: number;
}

export type HairStyle = 'short' | 'cropped' | 'quiff' | 'curly' | 'bald' | 'long' | 'bob' | 'bun' | 'ponytail';
export type BeardStyle = 'full' | 'moustache' | 'goatee';

const bump = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2));
const step = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Copia propia de la malla, con la forma original en `rest` para los estampados. */
function own(mesh: THREE.Mesh): THREE.BufferGeometry {
  if (mesh.userData.own) return mesh.geometry;
  const geometry = mesh.geometry.clone();
  geometry.setAttribute('rest', mesh.geometry.attributes.position!.clone());
  mesh.geometry = geometry;
  mesh.userData.own = true;
  return geometry;
}

function reshape(mesh: THREE.Mesh, change: (p: THREE.Vector3, i: number) => void): void {
  const position = own(mesh).attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    change(p, i);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  position.needsUpdate = true;
}

/** Cabeza y todo lo que va encima. El modelo mira hacia −Z. */
export function shapeHead(mesh: THREE.Mesh, face: Face): void {
  reshape(mesh, (p) => {
    // El cuello no cambia: así encaja con cualquier camisa.
    const t = step(1.43, 1.48, p.y);
    p.x *= 1 + t * (face.width + face.jaw * step(1.57, 1.47, p.y) + face.cheeks * bump(p.y, 1.53, 0.035));
    if (mesh.name === 'Head') {
      const tip = bump(p.y, 1.541, 0.024) * step(0.02, 0.006, Math.abs(p.x)) * step(-0.09, -0.11, p.z);
      p.z -= tip * face.nose;
      p.y -= tip * face.droop;
    }
    p.z -= step(-0.02, -0.08, p.z) * bump(p.y, 1.462, 0.022) * face.chin;
    p.y = 1.45 + (p.y - 1.45) * (1 + face.length * t);
  });
}

const limbs = new Map<string, Map<string, boolean>>();
/** ¿Es de esos huesos? Se pregunta varias veces por vértice: la respuesta se guarda. */
function isLimb(name: string, test: RegExp): boolean {
  let known = limbs.get(test.source);
  if (!known) limbs.set(test.source, known = new Map());
  let is = known.get(name);
  if (is === undefined) known.set(name, is = test.test(name));
  return is;
}

/** Peso de los huesos cuyo nombre cumple `test` en un vértice. */
function share(mesh: THREE.SkinnedMesh, i: number, test: RegExp): number {
  const index = mesh.geometry.attributes.skinIndex!;
  const weight = mesh.geometry.attributes.skinWeight!;
  let sum = 0;
  for (let k = 0; k < 4; k += 1) if (isLimb(mesh.skeleton.bones[index.getComponent(i, k)]?.name ?? '', test)) sum += weight.getComponent(i, k);
  return sum;
}

/** Cuánto cambia el tronco a la altura de `p`; sirve también para lo que va pegado a él. */
function shapeTorso(p: THREE.Vector3, { heft, shoulders }: Build): void {
  const fat = Math.max(0, heft);
  const thin = Math.min(0, heft);
  const neck = step(1.41, 1.33, p.y);
  const belly = bump(p.y, 1.04, 0.14);
  p.x *= 1 + neck * (fat * (0.05 + 0.2 * belly) + thin * 0.09 + shoulders * bump(p.y, 1.33, 0.1));
  p.z *= 1 + neck * (p.z < 0 ? fat * (0.08 + 0.55 * belly) : fat * 0.16) + neck * thin * 0.12;
}

/** Tronco, brazos y piernas según la complexión. */
export function shapeBody(mesh: THREE.SkinnedMesh, build: Build): void {
  const { heft, shoulders } = build;
  const fat = Math.max(0, heft);
  reshape(mesh, (p, i) => {
    const arm = share(mesh, i, /^(Arm|Elbow)/);
    if (arm > 0.5) {
      // El brazo engorda alrededor de su eje.
      const side = Math.sign(p.x);
      const axis = side * (0.172 + (1.335 - p.y) * 0.2);
      // Hacia la muñeca se pierde el ensanche: la mano no cambia de sitio.
      p.x = axis + (p.x - axis) * (1 + heft * 0.12) + side * (shoulders * 0.16 + fat * 0.02 * step(1.3, 1.1, p.y)) * step(0.88, 1.06, p.y);
      p.z *= 1 + heft * 0.12;
      return;
    }
    if (p.y > 0.86) {
      shapeTorso(p, build);
      return;
    }
    const axis = Math.sign(p.x) * 0.1;
    const thigh = step(0.45, 0.8, p.y);
    p.x = axis + (p.x - axis) * (1 + heft * (0.05 + 0.09 * thigh)) + p.x * fat * 0.12 * thigh;
    p.z *= 1 + heft * (0.05 + 0.1 * thigh);
  });
}

/** Sin ropa encima: la manga se hunde en el brazo, el tronco pierde el vuelo de la tela y la bota se queda en pie. */
export function bareSkin(mesh: THREE.SkinnedMesh): void {
  const foot = mesh.name === 'Boots';
  reshape(mesh, (p, i) => {
    if (foot) {
      const axis = Math.sign(p.x) * 0.1;
      const ankle = step(0.06, 0.15, p.y);
      p.x = axis + (p.x - axis) * (0.84 - 0.16 * ankle);
      p.z = p.z * (1 - 0.06 * (1 - ankle)) + (0.01 - p.z) * 0.2 * ankle;
      return;
    }
    if (share(mesh, i, /^(Arm|Elbow)/) > 0.5) {
      const axis = Math.sign(p.x) * (0.172 + (1.335 - p.y) * 0.2);
      const k = 1 - 0.42 * step(1.36, 1.24, p.y);
      p.x = axis + (p.x - axis) * k;
      p.z *= k;
      return;
    }
    const waist = step(0.9, 1.02, p.y) * step(1.34, 1.16, p.y);
    p.x *= 1 - 0.07 * waist;
    p.z *= 1 - 0.05 * waist;
  });
}

/** Bajo el casco el pelo va aplastado; si no, lo atraviesa. */
export function pressHair(mesh: THREE.Mesh): void {
  // El rapado va pegado al cráneo: si se aprieta antes del borde, la nuca lo atraviesa a parches.
  const low = mesh.name === 'Crop' ? 1.615 : 1.55;
  reshape(mesh, (p) => {
    const k = 1 - 0.16 * step(low, Math.max(1.64, low + 0.05), p.y);
    p.set(p.x * k, 1.6 + (p.y - 1.6) * k, 0.01 + (p.z - 0.01) * k);
  });
}

export type Headgear = 'hat' | 'beanie' | 'cap';
/**
 * Hueco de cada prenda de cabeza, con las medidas de `create_character.py` antes de agrandar la cabeza:
 * cuánto se inclina hacia delante, y altura, medio ancho y medio fondo por dentro, del borde hacia arriba.
 */
const HOLLOW: Record<Headgear, { tilt: number; rows: readonly (readonly [y: number, x: number, z: number])[] }> = {
  hat: { tilt: 0.07, rows: [[1.66, 0.104, 0.121], [1.69, 0.103, 0.12], [1.756, 0.092, 0.108]] },
  beanie: { tilt: 0.1, rows: [[1.63, 0.101, 0.116], [1.674, 0.096, 0.111], [1.704, 0.093, 0.108], [1.744, 0.075, 0.087], [1.768, 0.042, 0.05]] },
  cap: { tilt: 0.1, rows: [[1.662, 0.102, 0.119], [1.708, 0.103, 0.12], [1.738, 0.127, 0.137], [1.764, 0.117, 0.125]] },
};
const HEAD = { y: 1.42, z: 0.01, scale: 1.09, drop: 0.024, back: 0.004 };

/** Mete el pelo en el hueco de la prenda. Solo se mueve lo que no cabe: por debajo del borde el peinado no cambia. */
export function coverHair(mesh: THREE.Mesh, gear: Headgear): void {
  const { tilt, rows } = HOLLOW[gear];
  const [rim, top] = [rows[0]![0], rows[rows.length - 1]![0]];
  reshape(mesh, (p) => {
    const x = p.x / HEAD.scale;
    const z = HEAD.z + (p.z - HEAD.z) / HEAD.scale - HEAD.back;
    const lean = HEAD.drop - (z + HEAD.back) * tilt;
    const y = HEAD.y + (p.y - HEAD.y) / HEAD.scale + lean;
    if (y < rim - 0.014) return;
    const up = Math.max(1, rows.findIndex((r) => r[0] >= y));
    const [a, b] = y >= top ? [rows[rows.length - 1]!, rows[rows.length - 1]!] : [rows[up - 1]!, rows[up]!];
    const t = b === a ? 0 : Math.max(0, (y - a[0]) / (b[0] - a[0]));
    // Justo bajo el borde se recoge poco a poco, para que no salga una arruga.
    const slack = 1 + Math.max(0, rim - y) * 5;
    const out = Math.hypot(x / (a[1] + (b[1] - a[1]) * t), z / (a[2] + (b[2] - a[2]) * t)) / slack;
    const k = Math.max(1, out);
    p.set((x / k) * HEAD.scale, HEAD.y + (Math.min(y, top) - lean - HEAD.y) * HEAD.scale, HEAD.z + (z / k + HEAD.back - HEAD.z) * HEAD.scale);
  });
}

/** La coleta sale de la coronilla: con gorra se ata en la nuca, pegada a ella, y cae recta por la espalda. */
export function lowerTail(mesh: THREE.Mesh): void {
  const [tieY, tieZ] = [1.676, 0.1255];
  reshape(mesh, (p) => {
    const [dy, dz] = [p.y - tieY, p.z - tieZ];
    p.set(p.x * 0.85, 1.576 + dy * 0.85, 0.094 + dz * 0.5);
  });
}

/** Casco: medios ejes y altura del centro sobre el giro de la cabeza, que en reposo está a 1,42 m. */
const DOME = { r: 0.161, x: 0.92, y: 1.08, z: 1.08, up: 0.174, back: -0.004 };

/** Mete dentro del casco el pelo y la coronilla de quien tiene la cabeza alta; la melena que cuelga por debajo se queda como está. */
export function tuckHair(mesh: THREE.Mesh): void {
  reshape(mesh, (p) => {
    const [dy, dz] = [p.y - 1.42 - DOME.up, p.z - DOME.back];
    const out = Math.hypot(p.x / DOME.x, dy / DOME.y, dz / DOME.z) / (DOME.r * 0.92);
    if (out <= 1 || dy < -0.09) return;
    p.set(p.x / out, p.y - dy + dy / out, DOME.back + dz / out);
  });
}

/** Deja solo el bigote o la perilla de la barba completa. */
export function trimBeard(mesh: THREE.Mesh, style: BeardStyle): void {
  if (style === 'full') return;
  const geometry = own(mesh);
  const rest = geometry.attributes.rest!;
  const index = geometry.index!;
  // El bigote es una pieza suelta: se separa por vecindad, no por altura.
  const group = Array.from({ length: rest.count }, (_, i) => i);
  const find = (i: number): number => {
    let at = i;
    while (group[at] !== at) at = group[at]!;
    return at;
  };
  const seen = new Map<string, number>();
  for (let i = 0; i < rest.count; i += 1) {
    const key = `${rest.getX(i).toFixed(4)},${rest.getY(i).toFixed(4)},${rest.getZ(i).toFixed(4)}`;
    const twin = seen.get(key);
    if (twin === undefined) seen.set(key, i);
    else group[find(i)] = find(twin);
  }
  for (let t = 0; t < index.count; t += 3) {
    const a = find(index.getX(t));
    group[find(index.getX(t + 1))] = a;
    group[find(index.getX(t + 2))] = a;
  }
  let lowest = 0;
  for (let i = 1; i < rest.count; i += 1) if (rest.getY(i) < rest.getY(lowest)) lowest = i;
  const jaw = find(lowest);
  const keep: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const lip = find(tri[0]!) !== jaw;
    const front = tri.every((i) => Math.abs(rest.getX(i)) < 0.056);
    if (lip || (style === 'goatee' && front)) keep.push(...tri);
  }
  geometry.setIndex(keep);
}

/** Falda con sus pesos de esqueleto: cuelga de la cadera y sigue a los muslos. */
export function makeSkirt(pants: THREE.SkinnedMesh, material: THREE.Material): THREE.SkinnedMesh {
  const ROUND = 22;
  const rows = [[0.985, 0.152, 0.11], [0.93, 0.172, 0.128], [0.86, 0.196, 0.146], [0.76, 0.212, 0.164], [0.65, 0.226, 0.178], [0.53, 0.24, 0.19]] as const;
  const bone = (name: string): number => pants.skeleton.bones.findIndex((b) => b.name === name);
  const [hips, left, right] = [bone('Hips'), bone('LegLeft'), bone('LegRight')];
  const position: number[] = [];
  const skinIndex: number[] = [];
  const skinWeight: number[] = [];
  const faces: number[] = [];
  rows.forEach(([y, a, b], r) => {
    for (let k = 0; k < ROUND; k += 1) {
      const angle = (k / ROUND) * Math.PI * 2;
      const pleat = 1 + 0.035 * r * 0.4 * (k % 2 === 0 ? 1 : -1);
      const x = Math.sin(angle) * a * pleat;
      position.push(x, y, Math.cos(angle) * b * pleat + 0.004);
      const leg = 0.85 * step(0.95, 0.7, y);
      const toRight = Math.min(1, Math.max(0, 0.5 + x / 0.24));
      skinIndex.push(hips, left, right, 0);
      skinWeight.push(1 - leg, leg * (1 - toRight), leg * toRight, 0);
      if (r === 0) continue;
      const [u, v] = [(r - 1) * ROUND + k, (r - 1) * ROUND + ((k + 1) % ROUND)];
      faces.push(u, u + ROUND, v, v, u + ROUND, v + ROUND);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const skirt = new THREE.SkinnedMesh(geometry, material);
  skirt.name = 'Skirt';
  skirt.bind(pants.skeleton, pants.bindMatrix);
  return skirt;
}

// --------------------------------------------------------------- complementos

const place = (geometry: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry =>
  geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
const both = (make: (side: number) => THREE.BufferGeometry): THREE.BufferGeometry[] => [make(-1), make(1)];

/** Piezas rígidas en coordenadas del modelo en reposo; se crean una vez y se comparten. */
const PIECES = {
  glasses: () => mergeGeometries([
    ...both((s) => place(new THREE.TorusGeometry(0.021, 0.0028, 5, 14), s * 0.0375, 1.588, -0.122, 0, -s * 0.16)),
    ...both((s) => place(new THREE.BoxGeometry(0.004, 0.005, 0.118), s * 0.0905, 1.592, -0.057, 0, s * 0.14)),
    ...both((s) => place(new THREE.BoxGeometry(0.03, 0.005, 0.004), s * 0.071, 1.592, -0.114, 0, -s * 0.18)),
    place(new THREE.BoxGeometry(0.02, 0.004, 0.004), 0, 1.592, -0.126),
  ]),
  shades: () => mergeGeometries(both((s) => place(new THREE.CylinderGeometry(0.0215, 0.0215, 0.003, 14), s * 0.0375, 1.588, -0.1235, Math.PI / 2, 0, s * 0.16))),
  backpack: backpackWorn,
  /** La misma, fuera de la espalda. */
  pack: backpackLoose,
  satchel: satchelWorn,
  camera: () => mergeGeometries([
    place(new THREE.BoxGeometry(0.115, 0.075, 0.05), 0, 1.13, -0.165),
    place(new THREE.CylinderGeometry(0.03, 0.034, 0.05, 12), 0, 1.128, -0.21, Math.PI / 2),
    ...both((s) => place(new THREE.BoxGeometry(0.01, 0.27, 0.006), s * 0.062, 1.285, -0.13, 0.13, 0, -s * 0.08)),
  ]),
  scarf: () => mergeGeometries([
    place(new THREE.TorusGeometry(0.083, 0.032, 8, 18).scale(1.05, 0.95, 1), 0, 1.412, 0.006, Math.PI / 2 - 0.12),
    place(new THREE.BoxGeometry(0.075, 0.25, 0.024), -0.045, 1.28, -0.132, 0.06, 0, 0.06),
  ]),
  headphones: () => mergeGeometries([
    place(new THREE.TorusGeometry(0.112, 0.008, 6, 18, Math.PI), 0, 1.6, 0.012).scale(1, 1.02, 1),
    ...both((s) => place(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 12), s * 0.108, 1.578, 0.012, 0, 0, Math.PI / 2)),
  ]),
} as const satisfies Record<string, () => THREE.BufferGeometry>;

export type Piece = keyof typeof PIECES;
const HEAD_PIECES: ReadonlySet<Piece> = new Set(['glasses', 'shades', 'headphones']);
const made = new Map<Piece, THREE.BufferGeometry>();
function pieceOf(piece: Piece): THREE.BufferGeometry {
  let geometry = made.get(piece);
  if (!geometry) {
    geometry = PIECES[piece]();
    made.set(piece, geometry);
  }
  return geometry;
}

/** La mochila de `worn` fuera de la espalda, para llevarla en la mano o dejarla en el suelo. */
export function loosePack(worn: THREE.Mesh): THREE.Mesh {
  const mesh = new THREE.Mesh(pieceOf('pack'), worn.material);
  mesh.name = 'piece-pack';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Lo que va pegado al tronco: copia ajustada a la complexión y al grosor de la ropa. */
const SNUG: ReadonlySet<Piece> = new Set(['backpack', 'satchel']);
export function snug(piece: THREE.BufferGeometry, build: Build, pad: number): THREE.BufferGeometry {
  const geometry = piece.clone();
  const at = geometry.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 1) {
    p.fromBufferAttribute(at, i);
    // El saco no se deforma: solo se aparta lo que engorda la espalda.
    const bag = p.z > 0.11 ? p.z - 0.11 : 0;
    p.z -= bag;
    shapeTorso(p, build);
    const flat = Math.hypot(p.x * 0.5, p.z) || 1;
    if (pad > 0) p.add(new THREE.Vector3(0, pad * step(1.33, 1.42, p.y), (p.z / flat) * pad * step(1.45, 1.38, p.y)));
    p.z += bag;
    at.setXYZ(i, p.x, p.y, p.z);
  }
  return geometry;
}

/** Cuelga un complemento del hueso que toca; el cuerpo debe estar en reposo. `pad` es lo que abulta la ropa. */
export function wear(body: THREE.Object3D, piece: Piece, color: number, face: Face | undefined, build: Build | undefined, rough = 0.85, pad = 0): void {
  const geometry = pieceOf(piece);
  const head = HEAD_PIECES.has(piece);
  const bone = body.getObjectByName(head ? 'HeadPivot' : 'TorsoPivot');
  if (!bone) return;
  body.updateWorldMatrix(true, true);
  const fitted = SNUG.has(piece);
  const mesh = new THREE.Mesh(fitted ? snug(geometry, build ?? { heft: 0, shoulders: 0 }, pad) : geometry, new THREE.MeshStandardMaterial({ color, roughness: rough, vertexColors: geometry.hasAttribute('color') }));
  if (fitted) mesh.userData.own = true;
  mesh.name = `piece-${piece}`;
  // Los pequeños quedan dentro de la sombra del cuerpo.
  mesh.castShadow = piece === 'backpack' || piece === 'satchel';
  mesh.receiveShadow = true;
  const fit = new THREE.Matrix4();
  if (head && face) {
    // Mismo cambio de proporciones que la cabeza.
    fit.makeTranslation(0, 1.45, 0).multiply(new THREE.Matrix4().makeScale(1 + face.width, 1 + face.length, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -1.45, 0));
  } else if (build && piece === 'camera') {
    const fat = Math.max(0, build.heft);
    fit.makeScale(1 + fat * 0.12, 1, 1 + fat * 0.38);
  }
  const local = bone.matrixWorld.clone().invert().multiply(body.matrixWorld).multiply(fit);
  local.decompose(mesh.position, mesh.quaternion, mesh.scale);
  bone.add(mesh);
}

let shell: { helmet: THREE.BufferGeometry; visor: THREE.BufferGeometry } | null = null;
const VISOR = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.12, metalness: 0.4 });
const SHELLS = [0xe8e6de, 0x17181a, 0xb01c18, 0x2f5668, 0xd9a520, 0x55585c, 0x3d5a3f] as const;

/** Casco integral colgado de la cabeza, sin ponérselo aún. `who` decide el color. */
export function helmetFor(head: THREE.Object3D, who: number): THREE.Object3D {
  if (!shell) {
    const ball = (r: number, ...cut: number[]): THREE.BufferGeometry => new THREE.SphereGeometry(r, 26, 18, ...cut).scale(DOME.x, DOME.y, DOME.z);
    shell = {
      helmet: mergeGeometries([ball(DOME.r, 0, Math.PI * 2, 0, Math.PI * 0.8), place(new THREE.TorusGeometry(0.09, 0.02, 8, 24).scale(0.95, 1.12, 1), 0, -0.132, 0, Math.PI / 2)]).translate(0, DOME.up, DOME.back),
      // La esfera empieza en −X y pasa por +Z: el frente de la figura, −Z, queda a tres cuartos.
      visor: ball(DOME.r + 0.0025, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.36, Math.PI * 0.2).translate(0, DOME.up, DOME.back),
    };
  }
  const helmet = new THREE.Group();
  helmet.name = 'Helmet';
  const paint = new THREE.MeshStandardMaterial({ color: SHELLS[Math.abs(who) % SHELLS.length]!, roughness: 0.3, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(shell.helmet, paint);
  dome.name = 'piece-helmet';
  dome.castShadow = true;
  helmet.add(dome, new THREE.Mesh(shell.visor, VISOR));
  helmet.visible = false;
  head.add(helmet);
  return helmet;
}

const [CHEST, ABOVE] = [new THREE.Vector3(0, 1.2, -0.36), new THREE.Vector3(0, 0.34, -0.03)];
const [seatAt, seatTurn, headAt, headTurn, nextAt, tipped] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Quaternion()];
const TIP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));
/**
 * Lleva el casco suelto por el aire, del asiento (`way` 0) a la cabeza (3), y dice dónde lo cogen las manos.
 * `helmet` cuelga de `body`, que mira a −Z; `rest` da su sitio en la moto, en el mundo.
 */
export function carryHelmet(helmet: THREE.Object3D, body: THREE.Object3D, head: THREE.Object3D, way: number, rest: (at: THREE.Vector3, turned: THREE.Quaternion) => void, grips: { Left: THREE.Vector3; Right: THREE.Vector3 }): void {
  body.updateWorldMatrix(true, true);
  rest(seatAt, seatTurn);
  body.worldToLocal(seatAt);
  seatTurn.premultiply(body.getWorldQuaternion(tipped).invert());
  headTurn.copy(tipped).multiply(head.getWorldQuaternion(helmet.quaternion));
  const [a, b, c] = [Math.min(1, way), Math.max(0, Math.min(1, way - 1)), Math.max(0, way - 2)];
  body.worldToLocal(head.localToWorld(headAt.copy(ABOVE).multiplyScalar(1 - c)));
  // De la moto al pecho sube en arco, para no rozar el manillar.
  helmet.position.lerpVectors(seatAt, CHEST, a).setY(seatAt.y + (CHEST.y - seatAt.y) * a + 0.1 * Math.sin(Math.PI * a));
  helmet.position.lerp(headAt, b);
  helmet.position.z -= 0.12 * Math.sin(Math.PI * b);
  helmet.quaternion.slerpQuaternions(seatTurn, TIP, a).slerp(headTurn, b);
  helmet.updateWorldMatrix(false, true);
  for (const side of ['Left', 'Right'] as const) {
    // La izquierda de la figura es −X.
    helmet.localToWorld(grips[side].copy(nextAt.set((side === 'Left' ? -1 : 1) * DOME.r * DOME.x, DOME.up - 0.07, -0.02)));
  }
}

/** Libera lo que una figura no comparte con las demás. Con `kept`, sus sombreadores se guardan para la siguiente. */
export function discard(body: THREE.Object3D, kept?: KeptShaders): void {
  body.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    if (node.userData.own || node.name === 'Skirt') node.geometry.dispose();
    if (node.userData.dressed || node.name.startsWith('piece-') || node.name === 'Skirt') {
      const material = node.material as THREE.Material;
      if (kept) kept.retire(node.name, material);
      else material.dispose();
    }
  });
}
