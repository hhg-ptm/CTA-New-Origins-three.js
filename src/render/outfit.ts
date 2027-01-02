import * as THREE from 'three';
import type { Countenance } from '../core/expression';
import { mist } from './mist';
import { bareSkin, coverHair, lowerTail, makeSkirt, pressHair, shapeBody, tuckHair, shapeHead, trimBeard, wear, type BeardStyle, type Build, type Face, type HairStyle } from './physique';

/** Estampado de la camisa, calculado sobre la pose de reposo para que siga a la tela. */
export interface Pattern {
  kind: 'camo' | 'plaid' | 'stripes' | 'pinstripe' | 'dots';
  b: number;
  c: number;
}

/**
 * Vestuario de una figura. `person.glb` lleva todas las prendas horneadas en
 * gris claro, con pliegues y costuras pintados: aquí se eligen y se tiñen.
 */
export interface Outfit {
  /** Torso femenino. */
  female?: boolean;
  /** Bajo una chaqueta, que va cerrada, no se ve. */
  shirt?: number;
  pattern?: Pattern | undefined;
  pants: number;
  hair: number;
  /** Multiplica la piel pintada. */
  skin: number;
  boots?: number;
  vest?: number;
  /** Banda reflectante del chaleco. */
  reflective?: boolean;
  jacket?: number;
  apron?: number;
  hat?: number;
  beanie?: number;
  /** Suele ir en moto: el pelo, aplastado, para que quepa en el casco. */
  helmeted?: boolean;
  cap?: number | undefined;
  gloves?: boolean;
  beard?: boolean;
  hairStyle?: HairStyle;
  beardStyle?: BeardStyle;
  build?: Build;
  face?: Face;
  /** Capucha a la espalda; solo con chaqueta. */
  hood?: boolean | undefined;
  /** Deja los brazos al aire. */
  shortSleeves?: boolean;
  /** Pantalón por la rodilla. */
  shorts?: boolean;
  /** Sin calcetines ni zapatos. */
  barefoot?: boolean;
  /** El torso al aire, para el bañador. */
  bareChest?: boolean;
  /** Los pantalones pasan a ser medias. */
  skirt?: number;
  glasses?: 'clear' | 'sun';
  backpack?: number;
  satchel?: number | undefined;
  camera?: boolean;
  scarf?: number;
  headphones?: number | undefined;
}

export const PLAYER_OUTFIT: Outfit = {
  shirt: 0xb3a284,
  pants: 0x4b5160,
  hair: 0x5a3d2a,
  skin: 0xffffff,
  beard: true,
};

export const PATTERNS = { camo: 1, plaid: 2, stripes: 3, pinstripe: 4, dots: 5 } as const;
/** Qué se pinta encima de cada prenda: `userData.part` de su malla. */
export const PART = { plain: 0, pattern: 1, vest: 2, face: 3 } as const;
/**
 * Trozos de sombreado de la ropa y la cara. Trabajan sobre `tint` y
 * `diffuseColor` a partir de la forma original, `vRest`; los usan tanto las
 * prendas sueltas como la figura fundida de `figure.ts`.
 */
export const CLOTH_NOISE = `float clothHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float clothNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(clothHash(i), clothHash(i + vec3(1, 0, 0)), f.x), mix(clothHash(i + vec3(0, 1, 0)), clothHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(clothHash(i + vec3(0, 0, 1)), clothHash(i + vec3(1, 0, 1)), f.x), mix(clothHash(i + vec3(0, 1, 1)), clothHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}`;
export const CLOTH_PATTERN = `if (cloth == 1) {
vec3 q = vRest * vec3(19.0, 30.0, 19.0);
float n1 = clothNoise(q) * 0.65 + clothNoise(q * 2.3) * 0.35;
float n2 = clothNoise(q * 1.25 + 31.0) * 0.65 + clothNoise(q * 2.9 + 7.0) * 0.35;
tint = mix(tint, uTintB, smoothstep(0.50, 0.54, n1));
tint = mix(tint, uTintC, smoothstep(0.585, 0.62, n2));
} else if (cloth == 2) {
vec2 g = abs(fract(vec2(vRest.x + vRest.z * 0.6, vRest.y) / 0.085) - 0.5);
tint = mix(tint, uTintB, step(0.33, g.x) * 0.5);
tint = mix(tint, uTintB, step(0.33, g.y) * 0.5);
tint = mix(tint, uTintC, max(step(g.x, 0.045), step(g.y, 0.045)) * 0.6);
} else if (cloth == 3) {
tint = mix(tint, uTintB, step(0.5, fract(vRest.y / 0.062)));
} else if (cloth == 4) {
tint = mix(tint, uTintB, step(0.84, fract((vRest.x + vRest.z * 0.7) / 0.026)) * 0.7);
} else if (cloth == 5) {
vec2 cell = vec2(vRest.x + vRest.z * 0.7, vRest.y) / 0.045;
cell.x += 0.5 * mod(floor(cell.y), 2.0);
tint = mix(tint, uTintB, 1.0 - smoothstep(0.17, 0.22, length(fract(cell) - 0.5)));
}
`;
export const REFLECTIVE = 'tint = mix(tint, vec3(0.78, 0.80, 0.62), step(abs(vRest.y - 1.16), 0.022));';
export const BELL = 'float bell(float x, float c, float w) { float k = (x - c) / w; return exp(-k * k); }';
export const FACE_PAINT = `// Mismas medidas con las que \`create_character.py\` pinta la cara.
float grown = 1.0 + 0.09 * smoothstep(1.40, 1.464, vRest.y);
float m = abs(vRest.x) / grown;
float up = 1.42 + (vRest.y - 1.42) / grown;
float ahead = (-vRest.z + 0.010) / grown - 0.010;
float front = smoothstep(0.02, 0.055, ahead);
float side = vRest.x < 0.0 ? -1.0 : 1.0;
float soft = clamp(facePx * 0.8, 0.0003, 0.004);
float frown = max(uLids.w, 0.0);
float grief = max(-uLids.w, 0.0);
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 0.62, 0.56), uMouth.w * front * bell(m, 0.046, 0.024) * bell(up, 1.541, 0.022));
// Ojos: el párpado de arriba baja hasta lid y el de abajo sube hasta low.
float ex = m - 0.034;
float ez = up - 1.576 - 0.10 * ex;
float arch = sqrt(max(0.0, 1.0 - pow(ex / 0.0155, 2.0)));
float high = 0.0074 * arch * (1.0 + 0.38 * uLids.y);
float low = -0.0070 * arch * (1.0 + 0.15 * uLids.y - 0.62 * uLids.z);
float lid = mix(high, low, uLids.x);
lid -= frown * clamp(0.0030 - ex * 0.17, 0.0, 0.0058) + grief * clamp(0.0012 + ex * 0.17, 0.0, 0.0045);
lid = max(lid, low);
float socket = front * smoothstep(0.0165, 0.0150, abs(ex));
float ball = socket * smoothstep(-soft, soft, ez - low) * smoothstep(soft, -soft, ez - lid) * smoothstep(0.0, 0.0016, lid - low);
diffuseColor.rgb *= 1.0 - 0.16 * socket * smoothstep(soft, -soft, ez - high) * smoothstep(-soft, soft, ez - low);
vec2 pupil = vec2(ex * side - uGaze.x * 0.0058, ez - uGaze.y * 0.0026 - 0.0002);
float ring = length(pupil);
vec3 globe = vec3(0.60, 0.54, 0.47) * mix(vec3(1.0), tint, 0.35);
globe = mix(globe, uEyes * 1.25, smoothstep(0.0063 + soft, 0.0063 - soft, ring));
globe *= 1.0 - 0.85 * smoothstep(0.0031 + soft, 0.0031 - soft, ring);
globe = mix(globe, vec3(0.9), 0.85 * smoothstep(0.0013 + soft, 0.0013 - soft, length(pupil - vec2(0.0022, 0.0024))));
globe *= 1.0 - 0.35 * smoothstep(0.0040, 0.0, lid - ez);
diffuseColor.rgb = mix(diffuseColor.rgb, globe, ball);
float lash = front * smoothstep(0.0180, 0.0150, abs(ex)) * bell(ez, lid + 0.0004, 0.0019);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.033, 0.015, 0.011), 0.9 * lash);
float arc = 1.5975 - 10.0 * (ex - 0.002) * (ex - 0.002) + uGaze.z * 0.0062 + uLids.w * (ex * 0.34 - 0.0030);
float brow = front * smoothstep(0.0215, 0.0165, abs(ex - 0.001)) * bell(up, arc, 0.0035 * uMarks.y);
diffuseColor.rgb = mix(diffuseColor.rgb, uBrows, clamp(brow * 1.1, 0.0, 0.95));
// Boca: comisuras, abertura con dientes y lengua, y labios alrededor.
float grin = max(uMouth.x, 0.0);
float width = 0.0235 * (1.0 + 0.24 * grin - 0.42 * uMouth.z + 0.10 * uGaze.w);
float u = m / width;
float bow = max(0.0, 1.0 - u * u);
float seam = 1.4950 + 3.0 * m * m + uMouth.x * (min(u * u, 1.3) * 0.0085 - 0.0026);
float above = seam + (0.0022 * uMouth.y + 0.0020 * uGaze.w) * bow;
float below = seam - (0.0165 * uMouth.y + 0.0042 * uGaze.w) * sqrt(bow);
float parted = smoothstep(0.04, 0.16, uMouth.y + uGaze.w);
float within = front * smoothstep(1.02, 0.96, u);
float inside = within * parted * smoothstep(soft, -soft, up - above) * smoothstep(-soft, soft, up - below);
float edge = front * smoothstep(1.08, 0.80, u);
float mouth = edge * max(smoothstep(0.0050, 0.0032, up - above) * step(above, up), smoothstep(0.0066, 0.0044, below - up) * step(up, below));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.392, 0.115, 0.080) * tint, 0.62 * mouth);
diffuseColor.rgb = mix(diffuseColor.rgb, uLips * 0.8, mouth * uMarks.x);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.107, 0.028, 0.021) * tint, 0.9 * edge * (1.0 - parted) * bell(up, seam, 0.0020));
vec3 throat = mix(vec3(0.045, 0.008, 0.007), vec3(0.36, 0.09, 0.08), smoothstep(0.0050, 0.0030, up - below) * smoothstep(0.35, 0.6, uMouth.y));
float bite = max(smoothstep(0.0040, 0.0034, above - up) * clamp(0.25 + 3.0 * uGaze.w + grin, 0.0, 1.0), smoothstep(0.25, 0.55, uGaze.w - uMouth.y));
throat = mix(throat, vec3(0.74, 0.68, 0.57) * (1.0 - 0.45 * bell(up, seam - 0.0010, 0.0007)), bite);
diffuseColor.rgb = mix(diffuseColor.rgb, throat, inside);
mouth = max(mouth, inside);
float grain = fract(sin(dot(floor(vRest.xy * 620.0), vec2(12.99, 78.23))) * 43758.5);
float jaw = smoothstep(1.535, 1.505, up - m * 0.35) * smoothstep(1.440, 1.452, up) * smoothstep(-0.02, 0.02, ahead) * (1.0 - mouth);
diffuseColor.rgb = mix(diffuseColor.rgb, uBrows * 0.8, jaw * uMarks.z * (0.45 + 0.35 * grain));
float fold = bell(m, 0.016 + (1.526 - up) * 0.42, 0.0022) * smoothstep(1.480, 1.488, up) * smoothstep(1.530, 1.520, up);
fold *= max(uMarks.w, max(grin, uGaze.w) * 0.8);
float brows2 = (bell(up, 1.6195, 0.0015) + bell(up, 1.6290, 0.0015)) * smoothstep(0.05, 0.03, m) * max(uMarks.w, uGaze.z * 0.8);
brows2 += bell(m, 0.0050 + (up - 1.594) * 0.12, 0.0013) * smoothstep(1.586, 1.592, up) * smoothstep(1.614, 1.604, up) * frown;
float bags = bell(up, 1.5625 - 6.0 * ex * ex, 0.0016) * smoothstep(0.017, 0.012, abs(ex)) * max(uMarks.w, uLids.z * 0.7);
diffuseColor.rgb *= 1.0 - 0.42 * front * clamp(fold + brows2 + bags, 0.0, 1.0);
float spot = step(0.86, fract(sin(dot(floor(vRest.xy * 330.0), vec2(41.3, 17.7))) * 9731.1));
diffuseColor.rgb *= 1.0 - 0.28 * uFreckles * spot * front * bell(up, 1.545, 0.014) * smoothstep(0.066, 0.05, m);`;

/** Lo que declara el sombreador para pintar la cara. */
export const FACE_UNIFORMS = `uniform vec3 uEyes;
uniform vec3 uBrows;
uniform vec3 uLips;
uniform vec4 uMarks;
uniform float uFreckles;
uniform vec4 uLids;
uniform vec4 uGaze;
uniform vec4 uMouth;`;
/** Tamaño de un píxel sobre la cara: suaviza los bordes finos de lejos. */
export const FACE_PIXEL = 'float facePx = max(fwidth(vRest.x), fwidth(vRest.y));';
/** Al abrir la boca baja la barbilla, y la barba con ella. */
export const JAW_DROP = `float jawUp = 1.42 + (rest.y - 1.42) / 1.09;
transformed.y -= 0.011 * uMouth.y * smoothstep(1.525, 1.462, jawUp) * smoothstep(1.430, 1.450, jawUp) * smoothstep(-0.01, 0.05, -rest.z);`;

/** Expresión de una cara, en los datos que leen sus materiales. */
export interface FaceMotion {
  /** Párpado, ojos muy abiertos, guiño y ceño. */
  lids: THREE.Vector4;
  /** Mirada, cejas y dientes. */
  gaze: THREE.Vector4;
  /** Sonrisa, abertura, morro y rubor. */
  mouth: THREE.Vector4;
}

const motionOf = (root: THREE.Object3D): FaceMotion => (root.userData.motion ??= { lids: new THREE.Vector4(), gaze: new THREE.Vector4(), mouth: new THREE.Vector4() }) as FaceMotion;

/** Pone en la cara de una figura vestida la expresión calculada. */
export function setExpression(root: THREE.Object3D, { shape: s, gaze }: Pick<Countenance, 'shape' | 'gaze'>): void {
  const motion = motionOf(root);
  motion.lids.set(s.closed, s.wide, s.squint, s.anger);
  motion.gaze.set(gaze[0], gaze[1], s.raise, s.teeth);
  motion.mouth.set(s.smile, s.open, s.pucker, s.flush);
}

/** Rasgos de quien no tiene los suyos. */
const PLAIN_FACE: Face = {
  width: 0, jaw: 0, length: 0, nose: 0, droop: 0, cheeks: 0, chin: 0, eyes: 0x3a2415, brows: 0x35241a, browWidth: 1.2, lips: undefined, stubble: 0, wrinkles: 0, freckles: 0,
};

export function patternUniforms(pattern: Pattern | undefined): Record<string, THREE.IUniform> {
  return {
    uTintB: { value: new THREE.Color(pattern?.b ?? 0) },
    uTintC: { value: new THREE.Color(pattern?.c ?? 0) },
  };
}

export function faceUniforms(face: Face = PLAIN_FACE, root: THREE.Object3D): Record<string, THREE.IUniform> {
  const motion = motionOf(root);
  return {
    uLids: { value: motion.lids },
    uGaze: { value: motion.gaze },
    uMouth: { value: motion.mouth },
    uEyes: { value: new THREE.Color(face.eyes) },
    uBrows: { value: new THREE.Color(face.brows) },
    uLips: { value: new THREE.Color(face.lips ?? 0xffffff) },
    // Labios, grosor de las cejas, sombra de barba, arrugas y pecas.
    uMarks: { value: new THREE.Vector4(face.lips === undefined ? 0 : 0.75, face.browWidth, face.stubble, face.wrinkles) },
    uFreckles: { value: face.freckles },
  };
}

function decorate(material: THREE.MeshStandardMaterial, pattern: Pattern | undefined, reflective: boolean): void {
  const kind = pattern ? PATTERNS[pattern.kind] : 0;
  const tint = material.color.clone();
  material.color.set(0xffffff);
  material.customProgramCacheKey = () => `cloth:${kind}:${reflective}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uTintA = { value: tint };
    Object.assign(shader.uniforms, patternUniforms(pattern));
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nattribute vec3 rest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform vec3 uTintC;
${CLOTH_NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 tint = uTintA;
const int cloth = ${kind};
${CLOTH_PATTERN}${reflective ? REFLECTIVE : ''}
diffuseColor.rgb *= tint;`);
  };
}

/** Pinta sobre la cabeza ojos, cejas, labios, barba de días, arrugas y pecas propios. */
function paintFace(material: THREE.MeshStandardMaterial, face: Face, root: THREE.Object3D): void {
  material.customProgramCacheKey = () => 'face';
  material.onBeforeCompile = (shader) => {
    mist(shader);
    Object.assign(shader.uniforms, faceUniforms(face, root));
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nvarying vec3 vRest;\nuniform vec4 uMouth;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = rest;\n${JAW_DROP}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
${FACE_UNIFORMS}
${BELL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 tint = diffuse;
${FACE_PIXEL}
${FACE_PAINT}`);
  };
}

/** La barba suelta acompaña a la barbilla. */
function followJaw(material: THREE.MeshStandardMaterial, root: THREE.Object3D): void {
  material.customProgramCacheKey = () => 'beard';
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uMouth = { value: motionOf(root).mouth };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nuniform vec4 uMouth;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${JAW_DROP}`);
  };
}

/** Malla de cada peinado, y lo que se le cuelga detrás. */
const HAIRDO: Record<HairStyle, readonly string[]> = {
  short: ['Hair'], cropped: ['Crop'], quiff: ['Quiff'], curly: ['Curls'], bald: [], long: ['LongHair'], bob: ['Bob'], bun: ['Tied', 'Bun'], ponytail: ['Tied', 'Ponytail'],
};
const HAIR_PARTS: ReadonlySet<string> = new Set(Object.values(HAIRDO).flat());
/** Lo que cabe bajo un sombrero: lo corto queda rapado y del recogido solo asoma lo de atrás. */
const UNDER_HAT: Partial<Record<HairStyle, readonly string[]>> = { short: ['Crop'], quiff: ['Crop'], curly: ['Crop'], bun: ['Crop'], ponytail: ['Crop', 'Ponytail'] };
const HEADWEAR: ReadonlySet<string> = new Set(['Head', ...HAIR_PARTS, 'Beard', 'Hat', 'Beanie', 'Cap']);
const GARMENTS: ReadonlySet<string> = new Set(['Shirt', 'ShirtF', 'Tee', 'TeeF', 'Arms', 'Jacket', 'JacketF', 'Hood', 'Vest', 'Apron', 'Pants', 'Shorts', 'Legs', 'Socks']);
/** La piel pintada del modelo, vista de lejos. */
const BARE = 0xd2a583;
/** El pelo brilla un poco; la tela, no. */
const SHEEN = 0.58;

/** Viste un clon del modelo; cada figura tiene sus propios materiales. */
export function dressFigure(root: THREE.Object3D, look: Outfit): void {
  const face = look.face ?? { ...PLAIN_FACE, brows: look.hair };
  const shirt = look.jacket === undefined ? look.shirt : undefined;
  const style = look.hairStyle ?? 'short';
  const covered = look.hat ?? look.beanie ?? look.cap ?? (look.helmeted ? 0 : undefined);
  const hairdo = (covered === undefined ? undefined : UNDER_HAT[style]) ?? HAIRDO[style];
  const long = look.shortSleeves ? undefined : shirt;
  const tee = look.shortSleeves ? shirt : undefined;
  // Con falda, los pantalones hacen de medias.
  const shorts = look.shorts && look.skirt === undefined;
  const wardrobe: Record<string, number | undefined> = {
    Shirt: look.female ? undefined : long,
    ShirtF: look.female ? long : undefined,
    Tee: look.female ? undefined : tee,
    TeeF: look.female ? tee : undefined,
    Arms: tee === undefined ? undefined : look.skin,
    Hood: look.hood && look.backpack === undefined && look.scarf === undefined ? look.jacket : undefined,
    Jacket: look.female ? undefined : look.jacket,
    JacketF: look.female ? look.jacket : undefined,
    Vest: look.vest,
    Apron: look.apron,
    Pants: shorts ? undefined : look.pants,
    Shorts: shorts ? look.pants : undefined,
    Legs: shorts ? look.skin : undefined,
    Socks: shorts ? (look.barefoot ? look.skin : 0xffffff) : undefined,
    Boots: look.barefoot ? look.skin : look.boots ?? 0xffffff,
    Head: look.skin,
    Hand: look.gloves ? 0x4b4541 : look.skin,
    Beard: look.beard || look.beardStyle ? look.hair : undefined,
    Hat: look.hat,
    Beanie: look.beanie,
    Cap: look.cap,
  };
  for (const part of HAIR_PARTS) wardrobe[part] = hairdo.includes(part) ? look.hair : undefined;
  let pants: THREE.SkinnedMesh | undefined;
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    if (!(node.name in wardrobe)) return;
    const tint = wardrobe[node.name];
    node.visible = tint !== undefined;
    if (tint === undefined) return;
    const skinned = node instanceof THREE.SkinnedMesh ? node : undefined;
    if (node.name === 'Pants') pants = skinned;
    if (HEADWEAR.has(node.name)) {
      const hair = HAIR_PARTS.has(node.name);
      if (hair && covered !== undefined) {
        const gear = look.hat !== undefined ? 'hat' : look.beanie !== undefined ? 'beanie' : look.cap !== undefined ? 'cap' : undefined;
        if (node.name === 'Ponytail') lowerTail(node);
        else if (gear) coverHair(node, gear);
        else pressHair(node);
      }
      if (node.name === 'Beard' && look.beardStyle) trimBeard(node, look.beardStyle);
      shapeHead(node, face);
      if (look.helmeted && (hair || node.name === 'Head')) tuckHair(node);
    }
    if (look.build && skinned && GARMENTS.has(node.name)) shapeBody(skinned, look.build);
    const material = (node.material as THREE.MeshStandardMaterial).clone();
    material.color.set(tint);
    if (material.map) material.map.anisotropy = 8;
    if (HAIR_PARTS.has(node.name)) material.roughness = SHEEN;
    if ((look.barefoot && (node.name === 'Boots' || node.name === 'Socks')) || (look.bareChest && node.name === 'Tee')) {
      // Sin el dibujo de la tela ni el del zapato: piel lisa, del tono que la del modelo.
      if (skinned && node.name !== 'Socks') bareSkin(skinned);
      material.map = null;
      material.color.set(BARE).multiply(new THREE.Color(look.skin));
    }
    const pattern = /^(Shirt|Tee)/.test(node.name) ? look.pattern : undefined;
    const reflective = node.name === 'Vest' && look.reflective === true;
    node.userData.tint = tint;
    node.userData.part = pattern ? PART.pattern : reflective ? PART.vest : node.name === 'Head' ? PART.face : PART.plain;
    if (pattern || reflective) {
      // Sin cuerpo propio, la forma original es la que hay.
      if (!node.geometry.attributes.rest) node.geometry.setAttribute('rest', node.geometry.attributes.position!);
      decorate(material, pattern, reflective);
    }
    if (node.name === 'Head') paintFace(material, face, root);
    if (node.name === 'Beard') followJaw(material, root);
    node.material = material;
    node.userData.dressed = true;
  });
  if (pants && look.skirt !== undefined) {
    const skirt = makeSkirt(pants, new THREE.MeshStandardMaterial({ color: look.skirt, roughness: 0.94, side: THREE.DoubleSide }));
    if (look.build) shapeBody(skirt, look.build);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    pants.parent!.add(skirt);
  }
  const { build } = look;
  if (look.glasses) wear(root, 'glasses', look.glasses === 'sun' ? 0x16161a : 0x2a2420, face, build, 0.4);
  if (look.glasses === 'sun') wear(root, 'shades', 0x0c0c10, face, build, 0.15);
  if (look.headphones !== undefined && covered === undefined) wear(root, 'headphones', look.headphones, face, build, 0.5);
  const pad = look.jacket !== undefined || look.vest !== undefined ? 0.015 : 0;
  if (look.backpack !== undefined) wear(root, 'backpack', look.backpack, face, build, 0.88, pad);
  if (look.satchel !== undefined) wear(root, 'satchel', look.satchel, face, build, 0.8, pad);
  if (look.camera) wear(root, 'camera', 0x1c1c20, face, build, 0.5);
  if (look.scarf !== undefined) wear(root, 'scarf', look.scarf, face, build);
}
