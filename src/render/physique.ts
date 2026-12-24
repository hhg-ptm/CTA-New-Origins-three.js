import * as THREE from 'three';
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

export type HairStyle = 'short' | 'cropped' | 'curly' | 'bald' | 'long' | 'bob' | 'bun' | 'ponytail';
export type BeardStyle = 'full' | 'moustache' | 'goatee';

const bump = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2));
const step = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const noise = (x: number, y: number, z: number): number => {
  const n = Math.sin(Math.round(x * 300) * 12.99 + Math.round(y * 300) * 78.23 + Math.round(z * 300) * 37.72) * 43758.55;
  return n - Math.floor(n);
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

/** Peso de los huesos cuyo nombre cumple `test` en un vértice. */
function share(mesh: THREE.SkinnedMesh, i: number, test: RegExp): number {
  const index = mesh.geometry.attributes.skinIndex!;
  const weight = mesh.geometry.attributes.skinWeight!;
  let sum = 0;
  for (let k = 0; k < 4; k += 1) if (test.test(mesh.skeleton.bones[index.getComponent(i, k)]?.name ?? '')) sum += weight.getComponent(i, k);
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
      p.x = axis + (p.x - axis) * (1 + heft * 0.12) + side * (shoulders * 0.16 + fat * 0.02 * step(1.3, 1.1, p.y));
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

/** Marca con 1 la parte de la prenda que deja ver la piel. */
export function markBare(mesh: THREE.SkinnedMesh, kind: 'sleeves' | 'legs'): void {
  const geometry = own(mesh);
  const rest = geometry.attributes.rest!;
  const bare = new Float32Array(rest.count);
  for (let i = 0; i < rest.count; i += 1) {
    const y = rest.getY(i);
    bare[i] = kind === 'legs' ? step(0.58, 0.5, y) : share(mesh, i, /^(Arm|Elbow)/) > 0.5 ? step(1.22, 1.16, y) : 0;
  }
  geometry.setAttribute('bare', new THREE.BufferAttribute(bare, 1));
  if (kind === 'legs') return;
  // Sin puño: el antebrazo se afina hasta la muñeca.
  reshape(mesh, (p, i) => {
    if (bare[i] !== 1) return;
    const y = rest.getY(i);
    const axis = Math.sign(p.x) * (0.224 + (1.105 - y) * 0.128);
    const thin = 0.86 - 0.2 * step(1.0, 0.89, y);
    p.x = axis + (p.x - axis) * thin;
    p.z = -0.004 + (p.z + 0.004) * thin;
  });
}

export function shapeHair(mesh: THREE.Mesh, style: HairStyle, covered = false): void {
  reshape(mesh, (p) => {
    if (covered) {
      // Bajo un gorro el pelo va aplastado; si no, lo atraviesa.
      const k = 1 - 0.16 * step(1.55, 1.64, p.y);
      p.set(p.x * k, 1.6 + (p.y - 1.6) * k, 0.01 + (p.z - 0.01) * k);
    }
    if (style === 'curly') {
      const out = 1 + step(1.52, 1.62, p.y) * (0.14 + 0.16 * noise(p.x, p.y, p.z));
      p.set(p.x * out, 1.6 + (p.y - 1.6) * out, 0.012 + (p.z - 0.012) * out);
    } else if (style === 'cropped') {
      p.set(p.x * 0.975, 1.6 + (p.y - 1.6) * 0.975, 0.01 + (p.z - 0.01) * 0.975);
    } else if (style === 'bob' && p.y < 1.5) {
      p.y = 1.5 + (p.y - 1.5) * 0.38;
      p.x *= 1.06;
    }
  });
}

/** Casco: medios ejes y altura del centro sobre el giro de la cabeza, que en reposo está a 1,42 m. */
const DOME = { r: 0.153, x: 0.92, y: 1.08, z: 1.08, up: 0.17, back: -0.004 };

/** Mete el pelo dentro del casco; la melena que cuelga por debajo se queda como está. */
export function tuckHair(mesh: THREE.Mesh): void {
  reshape(mesh, (p) => {
    const [dy, dz] = [p.y - 1.42 - DOME.up, p.z - DOME.back];
    const out = Math.hypot(p.x / DOME.x, dy / DOME.y, dz / DOME.z) / (DOME.r * 0.94);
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
  bun: () => place(new THREE.IcosahedronGeometry(0.052, 2), 0, 1.68, 0.115),
  ponytail: () => mergeGeometries([
    place(new THREE.SphereGeometry(0.024, 10, 8), 0, 1.652, 0.118),
    place(new THREE.CapsuleGeometry(0.03, 0.17, 5, 10).scale(1, 1, 0.8), 0, 1.545, 0.146, 0.16),
  ]),
} as const satisfies Record<string, () => THREE.BufferGeometry>;

export type Piece = keyof typeof PIECES;
const HEAD_PIECES: ReadonlySet<Piece> = new Set(['glasses', 'shades', 'headphones', 'bun', 'ponytail']);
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
function snug(piece: THREE.BufferGeometry, build: Build, pad: number): THREE.BufferGeometry {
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
      visor: ball(0.1555, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.36, Math.PI * 0.2).translate(0, DOME.up, DOME.back),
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

/** Libera lo que una figura no comparte con las demás. */
export function discard(body: THREE.Object3D): void {
  body.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    if (node.userData.own || node.name === 'Skirt') node.geometry.dispose();
    if (node.userData.dressed || node.name.startsWith('piece-') || node.name === 'Skirt') (node.material as THREE.Material).dispose();
  });
}
