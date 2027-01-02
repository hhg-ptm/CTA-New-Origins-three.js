import * as THREE from 'three';
import { wind } from './materials';
import { mist } from './mist';
import { RIPPLES } from './ripples';
import { wetness } from './wetness';

/** Ondas que levanta lo que toca el agua: dónde, cuándo y con qué fuerza. */
const WAVES = 16;
const uWaves = { value: Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, -99, 0)) };
let nextWave = 0;

/** Abre un anillo en el agua. */
export function ripple(x: number, z: number, strength: number): void {
  uWaves.value[nextWave]!.set(x, z, wind.value, Math.min(1.6, strength));
  nextWave = (nextWave + 1) % WAVES;
}

/** Metros por segundo a los que corre un arroyo. */
const CURRENT = 0.85;

/**
 * Agua con ondas, reflejo del cielo y anillos. La que corre lleva en cada vértice su
 * hondura (`aDepth`), el sentido de la corriente (`aFlow`) y dónde está del cauce (`aBed`).
 */
function water(kind: 'brook' | 'pond' | 'pool', color: number, opacity = 1): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.09, metalness: 0, transparent: kind === 'brook' || opacity < 1, opacity });
  const runs = kind === 'brook';
  const clear = opacity < 1;
  material.customProgramCacheKey = () => `water:${kind}${clear ? ':clear' : ''}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    Object.assign(shader.uniforms, { uWaves, uTide: wind, uRain: wetness.uRain, uRainClock: wetness.uRainClock, uPondSky: wetness.uPondSky });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vPool;
${runs ? 'attribute float aDepth;\nattribute vec2 aFlow;\nattribute vec3 aBed;\nvarying float vDepth;\nvarying vec2 vFlow;\nvarying vec3 vBed;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPool = (modelMatrix * vec4(position, 1.0)).xyz;
${runs ? 'vDepth = aDepth;\nvFlow = aFlow;\nvBed = aBed;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPool;
${runs ? 'varying float vDepth;\nvarying vec2 vFlow;\nvarying vec3 vBed;' : ''}
uniform vec4 uWaves[${WAVES}];
uniform float uTide;
uniform float uRain;
uniform float uRainClock;
uniform vec3 uPondSky;
float skim = 0.0;
float froth = 0.0;
${RIPPLES}
/** Alto del agua: dos trenes de ondas que se cruzan y se deshacen. */
float swell(vec2 p) {
${runs
    ? `  float t = uTide * ${CURRENT.toFixed(2)};
  return lattice(vec2(p.x * 2.6, (p.y - t) * 1.5)) * 0.6 + lattice(vec2(p.x * 6.5 + 3.0, (p.y - t * 1.35) * 4.0)) * 0.28 + lattice(vec2(p.x * 15.0, (p.y - t * 1.7) * 10.0)) * 0.1;`
    : `  return lattice(p * 1.7 + uTide * vec2(0.3, 0.17)) * 0.5 + lattice(p * 3.6 - uTide * vec2(0.24, 0.4)) * 0.3 + lattice(p * 8.0 + uTide * vec2(-0.5, 0.6)) * 0.09;`}
}`)
      .replace('#include <map_fragment>', runs ? `
float grain = lattice(vec2(vBed.x * 3.4, vBed.y * 2.1));
float deep = vDepth + (grain - 0.5) * 0.05;
diffuseColor.rgb = mix(vec3(0.21, 0.185, 0.105), diffuseColor.rgb, smoothstep(0.02, 0.24, deep));
diffuseColor.a = smoothstep(0.0, 0.05, deep) * mix(0.42, 0.86, smoothstep(0.02, 0.25, deep));
// Espuma: hilos que arrastra la corriente, más donde el cauce cae deprisa, y un filo en la orilla.
float threads = lattice(vec2(vBed.x * 5.5 + lattice(vBed.xy * 1.1) * 2.0, (vBed.y - uTide * ${CURRENT.toFixed(2)}) * 1.25)) * 0.65 + lattice(vec2(vBed.x * 14.0, (vBed.y - uTide * ${(CURRENT * 1.2).toFixed(2)}) * 6.0)) * 0.35;
froth = smoothstep(0.86 - vBed.z * 0.16, 1.0 - vBed.z * 0.1, threads) * vBed.z * 0.8;
froth += smoothstep(0.075, 0.02, deep) * smoothstep(0.0, 0.03, deep) * smoothstep(0.45, 0.7, threads) * 0.35;
` : kind === 'pool' ? `
// La red de luz que bailan las ondas en el fondo.
vec2 net = vPool.xz * 1.5 + vec2(lattice(vPool.xz * 1.3 + uTide * 0.35), lattice(vPool.xz * 1.3 - uTide * 0.3 + 7.0)) * 1.5;
float web = pow(1.0 - abs(lattice(net) * 2.0 - 1.0), 5.0) + 0.5 * pow(1.0 - abs(lattice(net * 1.9 + 5.0) * 2.0 - 1.0), 5.0);
diffuseColor.rgb = diffuseColor.rgb * (0.86 + 0.12 * lattice(vPool.xz * 0.5)) + vec3(0.2, 0.26, 0.24) * web * 0.6;
` : 'diffuseColor.rgb *= 0.75 + 0.5 * lattice(vPool.xz * 0.7);')
      .replace('#include <normal_fragment_maps>', `
{
  vec2 p = ${runs ? 'vBed.xy' : 'vPool.xz'};
  // De lejos las ondas pequeñas solo hacen ruido.
  float near = 1.0 / (1.0 + length(vViewPosition) * 0.035);
  float h = swell(p);
  vec2 lean = vec2(swell(p + vec2(0.05, 0.0)) - h, swell(p + vec2(0.0, 0.05)) - h) / 0.05 * ${runs ? '(0.05 + 0.06 * vBed.z)' : '0.045'} * near;
  ${runs ? 'vec2 way = normalize(vFlow);\n  lean = vec2(-way.y, way.x) * lean.x + way * lean.y;' : ''}
  for (int i = 0; i < ${WAVES}; i++) {
    vec4 w = uWaves[i];
    float age = uTide - w.z;
    if (age > 3.5 || w.w <= 0.0) continue;
    vec2 off = vPool.xz - w.xy;
    float r = length(off);
    float front = 0.12 + age * 0.95;
    float band = (r - front) * 9.0;
    float ring = exp(-band * band * 0.22) * w.w * exp(-age * 1.3) / (1.0 + front * 0.5);
    lean += off / max(r, 0.02) * sin(band * 1.7) * ring * 0.75;
    froth += ring * smoothstep(0.5, 1.0, w.w) * smoothstep(0.9, 0.1, age) * 0.6;
  }
  if (uRain > 0.01) lean += drops(vPool.xz, uRainClock) * uRain * 0.16;
  vec3 up = normalize(vec3(-lean.x, 1.0, -lean.y));
  normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
  froth = clamp(froth, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.75, 0.72), froth);
  vec3 gaze = normalize(vPool - cameraPosition);
  // Lo que refleja según lo rasante de la mirada.
  skim = 0.03 + 0.97 * pow(1.0 - clamp(dot(-gaze, up), 0.0, 1.0), 4.0);
  vec3 back = reflect(gaze, up);
  float haze = 0.8 + 0.3 * lattice(back.xz / max(back.y, 0.35) * 0.9 + 40.0);
  totalEmissiveRadiance += uPondSky * haze * (0.05 + 0.85 * skim) * (1.0 - froth);
  diffuseColor.rgb *= 1.0 - skim * 0.8;
  ${runs ? 'diffuseColor.a = max(diffuseColor.a, smoothstep(0.0, 0.07, deep) * max(skim, froth));' : clear ? 'diffuseColor.a = max(diffuseColor.a, max(skim, froth));' : ''}
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;');
  };
  return material;
}

/** Chorro que cae: hebras que corren hacia abajo. */
function spray(opacity: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: 0xeaf4f6, roughness: 0.3, transparent: true, opacity, depthWrite: false });
  material.customProgramCacheKey = () => 'water:spray';
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uTide = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPool;\nuniform float uTide;\n${RIPPLES}`)
      .replace('#include <map_fragment>', `
float strand = lattice(vec2((vPool.x + vPool.z * 0.7) * 26.0, vPool.y * 5.0 + uTide * 11.0)) * 0.6 + lattice(vec2((vPool.x - vPool.z) * 11.0, vPool.y * 2.2 + uTide * 6.0)) * 0.4;
diffuseColor.a *= 0.35 + 1.3 * smoothstep(0.25, 0.75, strand);`);
  };
  return material;
}

export const BROOK = water('brook', 0x35452f);
export const POND = water('pond', 0x33493a);
export const POOL_BLUE = water('pool', 0x3fa9cb);
/** La de nadar: deja ver el vaso y el cuerpo. */
export const POOL_CLEAR = water('pool', 0x3fa9cb, 0.5);
export const SPRAY = spray(0.55);
