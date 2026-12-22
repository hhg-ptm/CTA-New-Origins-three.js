import * as THREE from 'three';
import { mist } from './mist';
import { makeSkirt, markBare, shapeBody, shapeHair, shapeHead, trimBeard, wear, type BeardStyle, type Build, type Face, type HairStyle } from './physique';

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
  cap?: number | undefined;
  gloves?: boolean;
  beard?: boolean;
  hairStyle?: HairStyle;
  beardStyle?: BeardStyle;
  build?: Build;
  face?: Face;
  /** Deja los brazos al aire. */
  shortSleeves?: boolean;
  /** Pantalón por la rodilla. */
  shorts?: boolean;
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
/** Piel y tela tal como están pintadas en el atlas: de una a otra por cociente. */
const PAINTED_SKIN = new THREE.Color(0xd9ab86);
const PAINTED_CLOTH = new THREE.Color(0xe2e2e2);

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
export const BARE_SKIN = 'float hem = smoothstep(0.03, 0.0, abs(vBare - 0.42));\ntint = mix(tint, uSkin, step(0.5, vBare)) * (1.0 - 0.25 * hem);';
export const BELL = 'float bell(float x, float c, float w) { float k = (x - c) / w; return exp(-k * k); }';
export const FACE_PAINT = `// Mismas medidas con las que \`create_character.py\` pinta la cara.
float grown = 1.0 + 0.09 * smoothstep(1.40, 1.464, vRest.y);
float m = abs(vRest.x) / grown;
float up = 1.42 + (vRest.y - 1.42) / grown;
float ahead = (-vRest.z + 0.010) / grown - 0.010;
float front = smoothstep(0.02, 0.055, ahead);
float ex = m - 0.034;
float ez = up - 1.576 - 0.10 * ex;
float eye = pow(ex / 0.0150, 2.0) + pow(ez / 0.0068, 2.0);
float iris = front * step(eye, 0.95) * smoothstep(0.0072, 0.0058, abs(ex));
diffuseColor.rgb = mix(diffuseColor.rgb, uEyes * 1.1, iris * step(0.0026, length(vec2(ex, ez))));
float brow = front * smoothstep(0.0215, 0.0165, abs(ex - 0.001)) * bell(up, 1.5975 - 10.0 * (ex - 0.002) * (ex - 0.002), 0.0032 * uMarks.y);
diffuseColor.rgb = mix(diffuseColor.rgb, uBrows, clamp(brow * 1.1, 0.0, 0.95));
float mouth = front * smoothstep(0.025, 0.018, m) * bell(up, 1.4935, 0.0070);
diffuseColor.rgb = mix(diffuseColor.rgb, uLips * 0.8, mouth * uMarks.x);
float grain = fract(sin(dot(floor(vRest.xy * 620.0), vec2(12.99, 78.23))) * 43758.5);
float jaw = smoothstep(1.535, 1.505, up - m * 0.35) * smoothstep(1.440, 1.452, up) * smoothstep(-0.02, 0.02, ahead) * (1.0 - mouth);
diffuseColor.rgb = mix(diffuseColor.rgb, uBrows * 0.8, jaw * uMarks.z * (0.45 + 0.35 * grain));
float fold = bell(m, 0.016 + (1.526 - up) * 0.42, 0.0022) * smoothstep(1.480, 1.488, up) * smoothstep(1.530, 1.520, up);
float brows2 = (bell(up, 1.6195, 0.0015) + bell(up, 1.6290, 0.0015)) * smoothstep(0.05, 0.03, m);
float bags = bell(up, 1.5625 - 6.0 * ex * ex, 0.0016) * smoothstep(0.017, 0.012, abs(ex));
diffuseColor.rgb *= 1.0 - 0.42 * uMarks.w * front * clamp(fold + brows2 + bags, 0.0, 1.0);
float spot = step(0.86, fract(sin(dot(floor(vRest.xy * 330.0), vec2(41.3, 17.7))) * 9731.1));
diffuseColor.rgb *= 1.0 - 0.28 * uFreckles * spot * front * bell(up, 1.545, 0.014) * smoothstep(0.066, 0.05, m);`;

export function patternUniforms(pattern: Pattern | undefined, bareSkin: number | undefined): Record<string, THREE.IUniform> {
  const skin = new THREE.Color(bareSkin ?? 0xffffff).multiply(PAINTED_SKIN);
  return {
    uTintB: { value: new THREE.Color(pattern?.b ?? 0) },
    uTintC: { value: new THREE.Color(pattern?.c ?? 0) },
    uSkin: { value: skin.setRGB(skin.r / PAINTED_CLOTH.r, skin.g / PAINTED_CLOTH.g, skin.b / PAINTED_CLOTH.b) },
  };
}

export function faceUniforms(face: Face | undefined): Record<string, THREE.IUniform> {
  return {
    uEyes: { value: new THREE.Color(face?.eyes ?? 0) },
    uBrows: { value: new THREE.Color(face?.brows ?? 0) },
    uLips: { value: new THREE.Color(face?.lips ?? 0xffffff) },
    // Labios, grosor de las cejas, sombra de barba, arrugas y pecas.
    uMarks: { value: new THREE.Vector4(face?.lips === undefined ? 0 : 0.75, face?.browWidth ?? 1, face?.stubble ?? 0, face?.wrinkles ?? 0) },
    uFreckles: { value: face?.freckles ?? 0 },
  };
}

function decorate(material: THREE.MeshStandardMaterial, pattern: Pattern | undefined, reflective: boolean, bareSkin?: number): void {
  const kind = pattern ? PATTERNS[pattern.kind] : 0;
  const tint = material.color.clone();
  material.color.set(0xffffff);
  material.customProgramCacheKey = () => `cloth:${kind}:${reflective}:${bareSkin !== undefined}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uTintA = { value: tint };
    Object.assign(shader.uniforms, patternUniforms(pattern, bareSkin));
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest;\nattribute vec3 rest;\n${bareSkin !== undefined ? 'attribute float bare;\nvarying float vBare;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = rest;\n${bareSkin !== undefined ? 'vBare = bare;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
${bareSkin !== undefined ? 'varying float vBare;' : ''}
uniform vec3 uSkin;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform vec3 uTintC;
${CLOTH_NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 tint = uTintA;
const int cloth = ${kind};
${CLOTH_PATTERN}${reflective ? REFLECTIVE : ''}
${bareSkin !== undefined ? BARE_SKIN : ''}
diffuseColor.rgb *= tint;`);
  };
}

/** Pinta sobre la cabeza ojos, cejas, labios, barba de días, arrugas y pecas propios. */
function paintFace(material: THREE.MeshStandardMaterial, face: Face): void {
  material.customProgramCacheKey = () => 'face';
  material.onBeforeCompile = (shader) => {
    mist(shader);
    Object.assign(shader.uniforms, faceUniforms(face));
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
uniform vec3 uEyes;
uniform vec3 uBrows;
uniform vec3 uLips;
uniform vec4 uMarks;
uniform float uFreckles;
${BELL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${FACE_PAINT}`);
  };
}

const HEADWEAR: ReadonlySet<string> = new Set(['Head', 'Hair', 'LongHair', 'Beard', 'Hat', 'Beanie', 'Cap']);
const GARMENTS: ReadonlySet<string> = new Set(['Shirt', 'ShirtF', 'Jacket', 'JacketF', 'Vest', 'Apron', 'Pants']);

/** Viste un clon del modelo; cada figura tiene sus propios materiales. */
export function dressFigure(root: THREE.Object3D, look: Outfit): void {
  const shirt = look.jacket === undefined ? look.shirt : undefined;
  const style = look.hairStyle ?? 'short';
  const flowing = style === 'long' || style === 'bob';
  const covered = look.hat ?? look.beanie ?? look.cap;
  const wardrobe: Record<string, number | undefined> = {
    Shirt: look.female ? undefined : shirt,
    ShirtF: look.female ? shirt : undefined,
    Jacket: look.female ? undefined : look.jacket,
    JacketF: look.female ? look.jacket : undefined,
    Vest: look.vest,
    Apron: look.apron,
    Pants: look.pants,
    Boots: look.boots ?? 0xffffff,
    Head: look.skin,
    Hand: look.gloves ? 0x4b4541 : look.skin,
    Hair: flowing || style === 'bald' ? undefined : look.hair,
    LongHair: flowing ? look.hair : undefined,
    Beard: look.beard || look.beardStyle ? look.hair : undefined,
    Hat: look.hat,
    Beanie: look.beanie,
    Cap: look.cap,
  };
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
    if (look.face && HEADWEAR.has(node.name)) {
      if (node.name === 'Hair' || node.name === 'LongHair') shapeHair(node, covered === undefined || style === 'cropped' || flowing ? style : 'short', covered !== undefined && flowing);
      if (node.name === 'Beard' && look.beardStyle) trimBeard(node, look.beardStyle);
      shapeHead(node, look.face);
    }
    if (look.build && skinned && GARMENTS.has(node.name)) shapeBody(skinned, look.build);
    const bare = skinned && look.shortSleeves && node.name.startsWith('Shirt') ? 'sleeves' : skinned && look.shorts && node.name === 'Pants' ? 'legs' : undefined;
    if (bare) markBare(skinned!, bare);
    const material = (node.material as THREE.MeshStandardMaterial).clone();
    material.color.set(tint);
    if (material.map) material.map.anisotropy = 8;
    const pattern = node.name.startsWith('Shirt') ? look.pattern : undefined;
    const reflective = node.name === 'Vest' && look.reflective === true;
    node.userData.tint = tint;
    node.userData.part = pattern ? PART.pattern : reflective ? PART.vest : node.name === 'Head' && look.face ? PART.face : PART.plain;
    if (pattern || reflective || bare) {
      // Sin cuerpo propio, la forma original es la que hay.
      if (!node.geometry.attributes.rest) node.geometry.setAttribute('rest', node.geometry.attributes.position!);
      decorate(material, pattern, reflective, bare ? look.skin : undefined);
    }
    if (node.name === 'Head' && look.face) paintFace(material, look.face);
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
  const { face, build } = look;
  if (look.glasses) wear(root, 'glasses', look.glasses === 'sun' ? 0x16161a : 0x2a2420, face, build, 0.4);
  if (look.glasses === 'sun') wear(root, 'shades', 0x0c0c10, face, build, 0.15);
  if (style === 'bun' && covered === undefined) wear(root, 'bun', look.hair, face, build);
  if (style === 'ponytail') wear(root, 'ponytail', look.hair, face, build);
  if (look.headphones !== undefined && covered === undefined) wear(root, 'headphones', look.headphones, face, build, 0.5);
  if (look.backpack !== undefined) wear(root, 'backpack', look.backpack, face, build);
  if (look.satchel !== undefined) wear(root, 'satchel', look.satchel, face, build);
  if (look.camera) wear(root, 'camera', 0x1c1c20, face, build, 0.5);
  if (look.scarf !== undefined) wear(root, 'scarf', look.scarf, face, build);
}
