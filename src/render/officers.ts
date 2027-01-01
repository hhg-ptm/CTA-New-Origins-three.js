import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/rng';
import { personOf } from '../game/persona';
import { citizenLook, DYED, type Look } from './citizens';
import { shaded } from './sewn';

/** Uniforme de un agente, además de la ropa: a qué cuerpo pertenece y qué lleva encima. */
export interface OfficerLook extends Look {
  national: boolean;
  /** Pistolera en el muslo en vez de en la cintura. */
  thigh: boolean;
}

const LOCAL = { polo: 0x46506a, vest: 0x30374a, pants: 0x343b4e, cap: 0x333c54 } as const;
const NATIONAL = { polo: 0x3e4058, vest: 0x26272c, pants: 0x2f3145, cap: 0x2b2d3f } as const;

/** De aquí para arriba, piel clara. */
const PALE = 0xe00000;

/** Cada agente es siempre la misma persona: mujer u hombre, con su cara, su pelo y su talla. */
export function officerLook(id: number, national: boolean): OfficerLook {
  const rnd = mulberry32(id * 7907 + (national ? 31 : 17));
  rnd();
  const female = rnd() < 0.42;
  // Un vecino en edad de trabajar presta los rasgos.
  let who = 5000 + Math.floor(rnd() * 4000);
  const pale = rnd() < 0.85;
  for (let i = 0; i < 90 && (personOf(who).elder || personOf(who).female !== female || citizenLook(who).skin > PALE !== pale); i += 1) who += 1;
  const { skin, hair, face, build, manner, beardStyle } = citizenLook(who);
  const cloth = national ? NATIONAL : LOCAL;
  const look: OfficerLook = {
    female, skin, hair: DYED.includes(hair) ? 0x35241a : hair, national, thigh: national && rnd() < 0.6,
    shirt: cloth.polo, pants: cloth.pants, boots: 0x33333a, cap: cloth.cap, shortSleeves: rnd() < (national ? 0.5 : 0.65),
    hairStyle: female ? (rnd() < 0.75 ? 'ponytail' : 'bob') : rnd() < 0.5 ? 'cropped' : 'short',
    width: 1 + rnd() * 0.05, height: (female ? 0.94 : 0.99) + rnd() * 0.06,
    build: { heft: Math.max(-0.45, Math.min(0.7, build?.heft ?? 0)), shoulders: (build?.shoulders ?? 0) + (female ? 0.01 : 0.05) },
  };
  if (face) look.face = face;
  // Paso firme, sin encorvarse.
  if (manner) look.manner = { ...manner, stoop: 0 };
  if (beardStyle && !female) look.beardStyle = beardStyle;
  if (rnd() < (national ? 0.85 : 0.6)) look.vest = cloth.vest;
  if (rnd() < 0.2) look.glasses = 'sun';
  return look;
}

/** Paramédico de emergencias: chaqueta naranja, pantalón marino y la mochila del equipo. */
export function medicLook(id: number): Look {
  const { female, skin, hair, face, build, manner, beardStyle, hairStyle, width, height } = officerLook(id + 400, false);
  const look: Look = {
    skin, hair, width, height, shirt: 0xf2631c, pants: 0x232c46, boots: 0x1c1c20, shortSleeves: false, backpack: 0xc8281f,
    hairStyle: hairStyle ?? 'short', gloves: false,
  };
  if (female) look.female = true;
  if (face) look.face = face;
  if (build) look.build = build;
  if (manner) look.manner = manner;
  if (beardStyle) look.beardStyle = beardStyle;
  return look;
}

// ------------------------------------------------------------- letras

/** Letras de trazos rectos, en una caja de 1 de alto; `w` es el ancho. */
const GLYPHS: Record<string, { w: number; strokes: readonly (readonly number[])[] }> = {
  P: { w: 0.62, strokes: [[0, 0, 0, 1], [0, 1, 0.5, 1, 0.62, 0.86, 0.62, 0.6, 0.5, 0.46, 0, 0.46]] },
  O: { w: 0.66, strokes: [[0.14, 0, 0.52, 0, 0.66, 0.16, 0.66, 0.84, 0.52, 1, 0.14, 1, 0, 0.84, 0, 0.16, 0.14, 0]] },
  L: { w: 0.54, strokes: [[0, 1, 0, 0, 0.54, 0]] },
  I: { w: 0, strokes: [[0, 0, 0, 1]] },
  Í: { w: 0, strokes: [[0, 0, 0, 1], [-0.03, 1.2, 0.13, 1.38]] },
  C: { w: 0.6, strokes: [[0.6, 0.18, 0.46, 0, 0.14, 0, 0, 0.16, 0, 0.84, 0.14, 1, 0.46, 1, 0.6, 0.82]] },
  A: { w: 0.68, strokes: [[0, 0, 0.34, 1, 0.68, 0], [0.12, 0.32, 0.56, 0.32]] },
  N: { w: 0.62, strokes: [[0, 0, 0, 1, 0.62, 0, 0.62, 1]] },
  S: { w: 0.58, strokes: [[0, 0.16, 0.14, 0, 0.44, 0, 0.58, 0.14, 0.58, 0.38, 0.44, 0.5, 0.14, 0.52, 0, 0.64, 0, 0.86, 0.14, 1, 0.44, 1, 0.58, 0.84]] },
  E: { w: 0.54, strokes: [[0.54, 0, 0, 0, 0, 1, 0.54, 1], [0, 0.52, 0.46, 0.52]] },
  R: { w: 0.62, strokes: [[0, 0, 0, 1], [0, 1, 0.5, 1, 0.62, 0.86, 0.62, 0.62, 0.5, 0.48, 0, 0.48], [0.34, 0.48, 0.62, 0]] },
  D: { w: 0.64, strokes: [[0, 0, 0, 1], [0, 1, 0.44, 1, 0.64, 0.8, 0.64, 0.2, 0.44, 0, 0, 0]] },
  T: { w: 0.62, strokes: [[0.31, 0, 0.31, 1], [0, 1, 0.62, 1]] },
  U: { w: 0.64, strokes: [[0, 1, 0, 0.16, 0.14, 0, 0.5, 0, 0.64, 0.16, 0.64, 1]] },
  1: { w: 0.2, strokes: [[0, 0.78, 0.2, 1, 0.2, 0]] },
  2: { w: 0.58, strokes: [[0, 0.84, 0.14, 1, 0.44, 1, 0.58, 0.86, 0.58, 0.62, 0, 0, 0.58, 0]] },
};
const GAP = 0.36;

type Point = readonly [number, number];
/** Cuadriláteros de un rótulo centrado en `x`, con el pie en `y` y mayúsculas de `size`. */
function lettering(value: string, x: number, y: number, size: number): Point[][] {
  const letters = [...value].map((c) => GLYPHS[c]!);
  const wide = letters.reduce((sum, g) => sum + g.w, 0) + GAP * (letters.length - 1);
  const half = 0.085;
  const quads: Point[][] = [];
  let at = -wide / 2;
  for (const glyph of letters) {
    for (const s of glyph.strokes) for (let i = 0; i + 3 < s.length; i += 2) {
      const [x0, y0, x1, y1] = [s[i]!, s[i + 1]!, s[i + 2]!, s[i + 3]!];
      const d = Math.hypot(x1 - x0, y1 - y0);
      // Se alarga medio trazo: así cierran las esquinas.
      const [ux, uy] = [((x1 - x0) / d) * half, ((y1 - y0) / d) * half];
      quads.push([[x0 - ux + uy, y0 - uy - ux], [x1 + ux + uy, y1 + uy - ux], [x1 + ux - uy, y1 + uy + ux], [x0 - ux - uy, y0 - uy + ux]].map(([a, b]) => [x + (at + a!) * size, y + b! * size]));
    }
    at += glyph.w + GAP;
  }
  return quads;
}
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// ------------------------------------------------------------- piezas sobre la ropa

const TORSO = /^(Shirt|ShirtF|Tee|TeeF|Vest)$/;

/** Prendas en reposo, cortadas a la altura que se pida: basta para saber hasta dónde llega la ropa. */
export class Shell {
  private readonly at: Float32Array;
  private readonly cuts = new Map<number, number[]>();

  constructor(root: THREE.Object3D, which: RegExp) {
    const found: number[] = [];
    root.traverseVisible((node) => {
      if (!(node instanceof THREE.SkinnedMesh) || !which.test(node.name)) return;
      const { position } = (node.geometry as THREE.BufferGeometry).attributes;
      const { index } = node.geometry as THREE.BufferGeometry;
      const count = index ? index.count : position!.count;
      for (let i = 0; i < count; i += 1) {
        const k = index ? index.getX(i) : i;
        found.push(position!.getX(k), position!.getY(k), position!.getZ(k));
      }
    });
    this.at = Float32Array.from(found);
  }

  get empty(): boolean {
    return this.at.length === 0;
  }

  /** Tramos (x0, z0, x1, z1) de la ropa a la altura `y`. */
  private cut(y: number): number[] {
    let cut = this.cuts.get(y);
    if (cut) return cut;
    cut = [];
    const { at } = this;
    for (let t = 0; t < at.length; t += 9) {
      const [a, b, c] = [at[t + 1]! > y, at[t + 4]! > y, at[t + 7]! > y];
      if (a === b && b === c) continue;
      for (const [i, j, crosses] of [[0, 3, a !== b], [3, 6, b !== c], [6, 0, c !== a]] as const) {
        if (!crosses) continue;
        const u = (y - at[t + i + 1]!) / (at[t + j + 1]! - at[t + i + 1]!);
        cut.push(at[t + i]! + (at[t + j]! - at[t + i]!) * u, at[t + i + 2]! + (at[t + j + 2]! - at[t + i + 2]!) * u);
      }
    }
    this.cuts.set(y, cut);
    return cut;
  }

  /** Lo primero que se toca a la altura `y` yendo desde `(x, z)` hacia `(dx, dz)`, sin salir de `most` a los lados. */
  touch(y: number, x: number, z: number, dx: number, dz: number, most = Infinity): THREE.Vector3 | null {
    const cut = this.cut(y);
    let best = Infinity;
    for (let i = 0; i < cut.length; i += 4) {
      const [ex, ez] = [cut[i + 2]! - cut[i]!, cut[i + 3]! - cut[i + 1]!];
      const det = ex * dz - ez * dx;
      if (Math.abs(det) < 1e-12) continue;
      const [ox, oz] = [cut[i]! - x, cut[i + 1]! - z];
      const s = (dx * oz - dz * ox) / det;
      const t = (ex * oz - ez * ox) / det;
      if (s >= 0 && s <= 1 && t > 0 && t < best && Math.abs(x + dx * t) < most) best = t;
    }
    return best === Infinity ? null : new THREE.Vector3(x + dx * best, y, z + dz * best);
  }
}

/** Superficie de pecho o espalda como rejilla: con pocas consultas se apoya todo un rótulo. */
function sheet(cloth: Shell, back: boolean, x0: number, x1: number, y0: number, y1: number): (x: number, y: number) => number {
  const [nx, ny] = [10, 7];
  const side = back ? 1 : -1;
  const depth: number[] = [];
  for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1) {
    const hit = cloth.touch(y0 + ((y1 - y0) * j) / ny, x0 + ((x1 - x0) * i) / nx, side, 0, -side);
    depth.push(hit ? hit.z : side * 0.1);
  }
  return (x, y) => {
    const u = Math.max(0, Math.min(nx - 0.001, ((x - x0) / (x1 - x0)) * nx));
    const v = Math.max(0, Math.min(ny - 0.001, ((y - y0) / (y1 - y0)) * ny));
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a: number, b: number): number => depth[b * (nx + 1) + a]!;
    const low = at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i);
    const high = at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i);
    return low * (1 - v + j) + high * (v - j);
  };
}

type Paint = readonly [number, number, number];
const tone = (hex: number): Paint => new THREE.Color(hex).toArray() as [number, number, number];
const INK = tone(0xe9ebec);
const GOLD = tone(0xe0aa2c);
const SKY = tone(0x6fb4e4);
const BLUE = tone(0x1d5fb0);
const STEEL = tone(0xa6abb2);

/** Triángulos sueltos de un color. */
function patchwork(faces: readonly (readonly THREE.Vector3[])[], color: Paint): THREE.BufferGeometry {
  const at: number[] = [];
  for (const f of faces) for (let i = 1; i + 1 < f.length; i += 1) for (const v of [f[0]!, f[i]!, f[i + 1]!]) at.push(v.x, v.y, v.z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.computeVertexNormals();
  return painted(geometry, color);
}

function painted(geometry: THREE.BufferGeometry, color: Paint): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  shaded(flat, 1);
  const c = flat.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i += 1) c.setXYZ(i, ...color);
  return flat;
}

/** Rótulo cosido al pecho o a la espalda. */
function sewn(quads: readonly Point[][], depth: (x: number, y: number) => number, back: boolean, color: Paint, lift = 0.0055): THREE.BufferGeometry {
  const side = back ? 1 : -1;
  // De frente se lee al revés que en los ejes de la figura.
  return patchwork(quads.map((q) => q.map(([x, y]) => new THREE.Vector3(x * side, y, depth(x * side, y) + side * lift))), color);
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Paint, turn = 0, tilt = 0): THREE.BufferGeometry =>
  painted(new THREE.BoxGeometry(w, h, d), color).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0)).setPosition(x, y, z));

/** Más allá de esto, a los lados, ya son las mangas. */
const TRUNK = 0.212;

/** Aro que sigue el contorno de la ropa a la altura `y`. */
function hoop(cloth: Shell, y: number, tall: number, off: number, color: Paint, n = 40): { band: THREE.BufferGeometry; at: (angle: number, y?: number) => THREE.Vector3 } {
  const edge = (angle: number, h: number): THREE.Vector3 => {
    const way = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const hit = cloth.touch(h, way.x, way.z, -way.x, -way.z, TRUNK);
    const r = hit ? Math.hypot(hit.x, hit.z) : 0.12;
    return way.multiplyScalar(r).setY(h);
  };
  const rows = [y - tall / 2, y + tall / 2].map((h) => Array.from({ length: n }, (_, i) => edge((i / n) * Math.PI * 2, h)));
  // Tensa: se queda en lo que más sobresale de los dos bordes.
  const out = rows.map((row, k) => row.map((p, i) => {
    const r = Math.max(Math.hypot(p.x, p.z), Math.hypot(rows[1 - k]![i]!.x, rows[1 - k]![i]!.z) - 0.012) + off;
    const a = (i / n) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a) * r, p.y, Math.cos(a) * r);
  }));
  const faces = out[0]!.map((p, i) => [p, out[0]![(i + 1) % n]!, out[1]![(i + 1) % n]!, out[1]![i]!]);
  return {
    band: patchwork(faces, color),
    at: (angle, h = y) => {
      const i = Math.round(((angle / (Math.PI * 2)) % 1 + 1) * n) % n;
      return out[0]![i]!.clone().lerp(out[1]![i]!, 0.5).setY(h);
    },
  };
}

function hang(root: THREE.Object3D, bone: string, name: string, parts: THREE.BufferGeometry[], rough: number): void {
  const to = root.getObjectByName(bone);
  if (!to || parts.length === 0) return;
  for (const part of parts) for (const key of Object.keys(part.attributes)) if (!['position', 'normal', 'color'].includes(key)) part.deleteAttribute(key);
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, vertexColors: true, side: THREE.DoubleSide }));
  for (const part of parts) part.dispose();
  mesh.name = `piece-${name}`;
  mesh.userData.own = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  to.matrixWorld.clone().invert().multiply(root.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
  to.add(mesh);
}

const LEATHER = tone(0x141418);
const NYLON = tone(0x1b1c22);

/**
 * Lo que un agente lleva sobre la ropa: rótulos en pecho y espalda, parches,
 * gorra con bandas, cinturón, pistolera, grilletes, defensa y emisora. `root`
 * va ya vestido y en reposo, mirando a −Z.
 */
export function equip(root: THREE.Object3D, look: OfficerLook): void {
  root.updateWorldMatrix(true, true);
  const { national } = look;
  const torso = new Shell(root, TORSO);
  const plate = look.vest !== undefined;

  // Espalda y pecho.
  const back = sheet(torso, true, -0.13, 0.13, 1.1, 1.37);
  const chest = sheet(torso, false, -0.13, 0.13, 1.1, 1.37);
  const size = 0.036;
  const signs = [sewn([...lettering(national ? 'POLICÍA' : 'RONDA', 0, 1.275, size), ...lettering(national ? 'CENTRAL' : 'LOCAL', 0, 1.212, size)], back, true, INK)];
  if (national) {
    signs.push(sewn([rect(-0.045, 1.177, 0.045, 1.193)], back, true, SKY), sewn([rect(-0.045, 1.165, 0.045, 1.172)], back, true, INK));
    signs.push(sewn(lettering('POLICÍA', -0.062, 1.292, 0.0145), chest, false, INK));
    signs.push(sewn([rect(0.035, 1.297, 0.075, 1.308)], chest, false, SKY), sewn([rect(0.035, 1.288, 0.075, 1.293)], chest, false, INK));
  } else {
    signs.push(sewn([...lettering('RONDA', -0.062, 1.3, 0.014), ...lettering('LOCAL', -0.062, 1.275, 0.014)], chest, false, INK));
    // Placa propia: óvalo plateado con el centro azul.
    const oval = (rx: number, ry: number): Point[] => Array.from({ length: 10 }, (_, i) => [0.062 + Math.cos((i / 10) * Math.PI * 2) * rx, 1.292 + Math.sin((i / 10) * Math.PI * 2) * ry]);
    signs.push(sewn([oval(0.018, 0.022)], chest, false, STEEL), sewn([oval(0.013, 0.017)], chest, false, BLUE, 0.0065));
  }
  if (plate) {
    // Portacargadores del chaleco y emisora en el hombro.
    for (const x of [-0.075, 0, 0.075]) signs.push(box(0.058, 0.085, 0.024, x, 1.155, chest(x, 1.155) - 0.012, NYLON), box(0.06, 0.026, 0.028, x, 1.19, chest(x, 1.19) - 0.013, LEATHER));
    signs.push(box(0.032, 0.06, 0.02, -0.105, 1.335, chest(-0.105, 1.335) - 0.012, LEATHER), box(0.006, 0.05, 0.006, -0.116, 1.385, chest(-0.105, 1.335) - 0.004, LEATHER));
  }
  hang(root, 'TorsoPivot', 'signs', signs, 0.7);

  // Parche en cada manga.
  const sleeves = new Shell(root, /^(Shirt|ShirtF|Tee|TeeF)$/);
  for (const [s, label] of [[-1, 'Left'], [1, 'Right']] as const) {
    const arm = sleeves.touch(1.31, s, 0, -s, 0);
    if (!arm) continue;
    const shield = (r: number, off: number, color: Paint): THREE.BufferGeometry => patchwork([[[-0.8, 1], [0.8, 1], [0.85, -0.1], [0, -1.1], [-0.85, -0.1]].map(([z, y]) => new THREE.Vector3(arm.x + s * off, 1.31 + y! * r, z! * r))], color);
    hang(root, `Arm${label}`, `patch${label}`, [shield(0.026, 0.004, GOLD), shield(0.021, 0.0055, national ? tone(0x1d3270) : SKY)], 0.7);
  }

  // Cinturón, sobre lo que haya en la cintura.
  const waist = hoop(new Shell(root, /^(Shirt|ShirtF|Tee|TeeF|Vest|Pants)$/), 0.955, 0.046, 0.007, LEATHER);
  const front = waist.at(Math.PI);
  const gear = [waist.band, box(0.05, 0.04, 0.012, 0, 0.955, front.z - 0.006, STEEL)];
  // Grilletes: funda con los aros asomando.
  const cuff = waist.at(Math.PI * 0.17);
  gear.push(box(0.06, 0.055, 0.026, cuff.x, 0.95, cuff.z + 0.012, NYLON, 0.35));
  for (const d of [-0.012, 0.014]) gear.push(painted(new THREE.TorusGeometry(0.019, 0.0035, 5, 12), STEEL).applyMatrix4(new THREE.Matrix4().makeRotationY(0.35).setPosition(cuff.x + d, 0.922, cuff.z + 0.016)));
  // Emisora y defensa, a la izquierda.
  const radio = waist.at(Math.PI * 1.36);
  gear.push(box(0.03, 0.085, 0.045, radio.x - 0.014, 0.962, radio.z, LEATHER, 0.3), box(0.007, 0.075, 0.007, radio.x - 0.014, 1.035, radio.z + 0.014, LEATHER));
  const stick = waist.at(Math.PI * 1.72);
  gear.push(painted(new THREE.CylinderGeometry(0.0125, 0.0125, 0.3, 8), LEATHER).applyMatrix4(new THREE.Matrix4().makeRotationX(0.12).setPosition(stick.x - 0.016, 0.87, stick.z + 0.016)));
  // Funda cerrada con solapa, a la derecha.
  const hip = waist.at(Math.PI * 0.5);
  const holster = (x: number, y: number): THREE.BufferGeometry[] => [
    box(0.034, 0.15, 0.062, x, y - 0.03, 0.008, LEATHER, 0, 0.08), box(0.042, 0.06, 0.082, x, y + 0.045, 0.016, NYLON, 0, 0.08), box(0.004, 0.016, 0.016, x + 0.023, y + 0.03, 0.012, STEEL),
  ];
  if (!look.thigh) gear.push(...holster(hip.x + 0.014, 0.925));
  hang(root, 'Hips', 'belt', gear, 0.45);
  const legs = new Shell(root, /^Pants$/);
  for (const [s, label] of [[-1, 'Left'], [1, 'Right']] as const) {
    const bits: THREE.BufferGeometry[] = [];
    const side = legs.touch(0.72, s, 0.01, -s, 0);
    if (!side) continue;
    if (look.thigh && s > 0) {
      bits.push(...holster(side.x + 0.018, 0.75), box(0.012, 0.13, 0.03, side.x + 0.006, 0.87, 0.01, LEATHER));
    } else {
      // Bolsillo de fuelle del pantalón.
      const cloth = tone(look.pants);
      bits.push(box(0.018, 0.13, 0.1, side.x + s * 0.004, 0.6, 0.012, cloth), box(0.024, 0.032, 0.106, side.x + s * 0.004, 0.655, 0.012, cloth));
    }
    hang(root, `Leg${label}`, `leg${label}`, bits, 0.8);
  }

  // Gorra: dos bandas celestes la Ronda Local; emblema delante.
  const cap = new Shell(root, /^Cap$/);
  if (cap.empty) return;
  const brow = cap.touch(1.712, 0, -1, 0, 1);
  const badge: THREE.BufferGeometry[] = [];
  if (!national) for (const y of [1.672, 1.69]) badge.push(hoop(cap, y, 0.009, 0.0025, SKY, 32).band);
  if (brow) {
    const disc = (r: number, off: number, color: Paint): THREE.BufferGeometry => patchwork([Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      const y = 1.722 + Math.sin(a) * r * 1.15;
      return new THREE.Vector3(Math.cos(a) * r, y, brow.z - off + Math.max(0, y - 1.712) * 0.55);
    })], color);
    badge.push(disc(0.018, 0.005, GOLD), disc(0.012, 0.0065, national ? tone(0x1d3270) : BLUE));
  }
  hang(root, 'HeadPivot', 'badge', badge, 0.6);
}

const BAND = tone(0xdfe4e2);
const LIME = tone(0xd8e81e);

/** Manga o pernera ceñida por una banda: sigue la tela alrededor del hueso, a la altura `y`. */
function strap(cloth: Shell, bone: THREE.Vector3, end: THREE.Vector3, y: number, tall: number, off: number, color: Paint, n = 18): THREE.BufferGeometry | null {
  const ring = (h: number): THREE.Vector3[] | null => {
    const k = (h - bone.y) / (end.y - bone.y);
    const [cx, cz] = [bone.x + (end.x - bone.x) * k, bone.z + (end.z - bone.z) * k];
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const hit = cloth.touch(h, cx, cz, Math.sin(a), Math.cos(a));
      const r = hit ? Math.hypot(hit.x - cx, hit.z - cz) : 0;
      if (r === 0 || r > 0.16) return null;
      out.push(new THREE.Vector3(cx + Math.sin(a) * (r + off), h, cz + Math.cos(a) * (r + off)));
    }
    return out;
  };
  const [low, high] = [ring(y - tall / 2), ring(y + tall / 2)];
  if (!low || !high) return null;
  return patchwork(low.map((p, i) => [p, low[(i + 1) % n]!, high[(i + 1) % n]!, high[i]!]), color);
}

/** Bandas reflectantes, 112 a la espalda, y siglas y cruz en el pecho. */
export function equipMedic(root: THREE.Object3D): void {
  root.updateWorldMatrix(true, true);
  const torso = new Shell(root, TORSO);
  const chest = sheet(torso, false, -0.13, 0.13, 1.1, 1.37);
  const back = sheet(torso, true, -0.13, 0.13, 1.1, 1.37);
  const signs = [1.235, 1.075].flatMap((y) => [hoop(torso, y, 0.062, 0.005, LIME).band, hoop(torso, y, 0.036, 0.0075, BAND).band]);
  signs.push(sewn(lettering('112', 0, 1.3, 0.05), back, true, INK));
  signs.push(sewn(lettering('SUA', -0.03, 1.292, 0.02), chest, false, INK));
  // Cruz blanca sobre azul, el emblema de la ambulancia.
  signs.push(sewn([rect(0.038, 1.278, 0.086, 1.326)], chest, false, BLUE), sewn([rect(0.0575, 1.285, 0.0665, 1.319), rect(0.045, 1.2975, 0.079, 1.3065)], chest, false, INK, 0.0065));
  hang(root, 'TorsoPivot', 'signs', signs, 0.55);
  const at = (name: string): THREE.Vector3 | null => {
    const node = root.getObjectByName(name);
    return node ? root.worldToLocal(node.getWorldPosition(new THREE.Vector3())) : null;
  };
  const sleeves = new Shell(root, /^(Shirt|ShirtF)$/);
  const legs = new Shell(root, /^Pants$/);
  for (const side of ['Left', 'Right']) {
    const [shoulder, elbow, hip, knee] = [at(`Arm${side}`), at(`Elbow${side}`), at(`Leg${side}`), at(`Knee${side}`)];
    if (!shoulder || !elbow || !hip || !knee) continue;
    const pair = (cloth: Shell, from: THREE.Vector3, to: THREE.Vector3, y: number): THREE.BufferGeometry[] =>
      [strap(cloth, from, to, y, 0.055, 0.005, LIME), strap(cloth, from, to, y, 0.032, 0.0075, BAND)].filter((g) => g !== null);
    hang(root, `Arm${side}`, `arm${side}`, pair(sleeves, shoulder, elbow, elbow.y + 0.07), 0.55);
    hang(root, `Elbow${side}`, `cuff${side}`, pair(sleeves, shoulder, elbow, elbow.y - 0.13), 0.55);
    hang(root, `Knee${side}`, `shin${side}`, pair(legs, hip, knee, knee.y - 0.14), 0.55);
  }
}
