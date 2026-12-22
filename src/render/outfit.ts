import * as THREE from 'three';
import { mist } from './mist';

/** Estampado de la camisa, calculado sobre la pose de reposo para que siga a la tela. */
export interface Pattern {
  kind: 'camo' | 'plaid';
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
  pattern?: Pattern;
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
  cap?: number;
  gloves?: boolean;
  longHair?: boolean;
  beard?: boolean;
}

export const PLAYER_OUTFIT: Outfit = {
  shirt: 0xb3a284,
  pants: 0x4b5160,
  hair: 0x5a3d2a,
  skin: 0xffffff,
  beard: true,
};

const PATTERNS = { camo: 1, plaid: 2 } as const;

function decorate(material: THREE.MeshStandardMaterial, pattern: Pattern | undefined, reflective: boolean): void {
  const kind = pattern ? PATTERNS[pattern.kind] : 0;
  const tint = material.color.clone();
  material.color.set(0xffffff);
  material.customProgramCacheKey = () => `cloth:${kind}:${reflective}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uTintA = { value: tint };
    shader.uniforms.uTintB = { value: new THREE.Color(pattern?.b ?? 0) };
    shader.uniforms.uTintC = { value: new THREE.Color(pattern?.c ?? 0) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform vec3 uTintC;
float clothHash(vec3 p) {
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
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 tint = uTintA;
#if ${kind} == 1
vec3 q = vRest * vec3(19.0, 30.0, 19.0);
float n1 = clothNoise(q) * 0.65 + clothNoise(q * 2.3) * 0.35;
float n2 = clothNoise(q * 1.25 + 31.0) * 0.65 + clothNoise(q * 2.9 + 7.0) * 0.35;
tint = mix(tint, uTintB, smoothstep(0.50, 0.54, n1));
tint = mix(tint, uTintC, smoothstep(0.585, 0.62, n2));
#elif ${kind} == 2
vec2 g = abs(fract(vec2(vRest.x + vRest.z * 0.6, vRest.y) / 0.085) - 0.5);
tint = mix(tint, uTintB, step(0.33, g.x) * 0.5);
tint = mix(tint, uTintB, step(0.33, g.y) * 0.5);
tint = mix(tint, uTintC, max(step(g.x, 0.045), step(g.y, 0.045)) * 0.6);
#endif
${reflective ? 'tint = mix(tint, vec3(0.78, 0.80, 0.62), step(abs(vRest.y - 1.16), 0.022));' : ''}
diffuseColor.rgb *= tint;`);
  };
}

/** Viste un clon del modelo; cada figura tiene sus propios materiales. */
export function dressFigure(root: THREE.Object3D, look: Outfit): void {
  const shirt = look.jacket === undefined ? look.shirt : undefined;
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
    Hair: look.longHair ? undefined : look.hair,
    LongHair: look.longHair ? look.hair : undefined,
    Beard: look.beard ? look.hair : undefined,
    Hat: look.hat,
    Beanie: look.beanie,
    Cap: look.cap,
  };
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    if (!(node.name in wardrobe)) return;
    const tint = wardrobe[node.name];
    node.visible = tint !== undefined;
    if (tint === undefined) return;
    const material = (node.material as THREE.MeshStandardMaterial).clone();
    material.color.set(tint);
    if (material.map) material.map.anisotropy = 8;
    const pattern = node.name.startsWith('Shirt') ? look.pattern : undefined;
    const reflective = node.name === 'Vest' && look.reflective === true;
    if (pattern || reflective) decorate(material, pattern, reflective);
    node.material = material;
  });
}
