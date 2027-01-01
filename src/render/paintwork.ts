import * as THREE from 'three';
import { mist } from './mist';
import { wetness } from './wetness';
import type { PaintedKind, PaintedSurface } from './textures';

/**
 * Un solo material para todo lo pintado: cada dibujo es una capa de la misma
 * textura y el color, el brillo y el relieve viajan en los vértices. Así una
 * casa entera se funde en una malla en vez de en una por material.
 */

/** Humedad y manchas de los muros exteriores: tono medio del dibujo, 0 si va limpio. El ladrillo se mancha con el dibujo de la cal, que el suyo agrandado haría cuadros. */
const WEATHERED: Partial<Record<PaintedKind, number>> = { lime: 0.87, brick: 0.87, rubble: 0.52, ashlar: 0.52, teja: 0.87 };
/** El suelo tiene su propio material. */
const GROUND: ReadonlySet<PaintedKind> = new Set(['slabs', 'paving', 'setts', 'soil']);
/** Lo que solo está a la intemperie y se moja con la lluvia, y cuánto. */
const SOAKS: Partial<Record<PaintedKind, number>> = { tar: 1, marking: 0.55, buttons: 0.9, kerbstone: 0.9, teja: 0.7 };
/** Marca de muro con humedad, sumada al número de capa. */
const DAMP = 128;

interface Coat {
  layer: number;
  damp: boolean;
}

export interface PaintSpot {
  kind: PaintedKind;
  metal: boolean;
  color: THREE.Color;
}

export class Paintwork {
  readonly material: THREE.MeshStandardMaterial;
  /** Lo mismo con luz propia, para los interiores que se ven tras un escaparate: local abierto y cerrado. */
  readonly bright: THREE.MeshStandardMaterial;
  readonly dark: THREE.MeshStandardMaterial;
  readonly lit = { value: 0.3 };
  readonly dim = { value: 0.05 };
  private readonly layers: PaintedKind[];
  private readonly coats = new WeakMap<THREE.Material, Coat>();

  constructor(surfaces: Partial<Record<PaintedKind, PaintedSurface>>) {
    this.layers = (Object.keys(surfaces) as PaintedKind[]).filter((kind) => !GROUND.has(kind));
    const sheets = this.layers.map((kind) => surfaces[kind]!);
    const paints = stack(sheets.map((sheet) => sheet.map));
    const bumps = stack(sheets.map((sheet) => sheet.normalMap));
    const scales = sheets.map((sheet) => 1 / sheet.tile);
    const means = this.layers.map((kind) => WEATHERED[kind] ?? 1);
    const soaks = this.layers.map((kind) => SOAKS[kind] ?? 0);
    const paint = (glow: THREE.IUniform<number>): THREE.MeshStandardMaterial => {
      const material = new THREE.MeshStandardMaterial({ name: '', vertexColors: true });
      material.customProgramCacheKey = () => 'paintwork';
      material.onBeforeCompile = (shader) => {
      mist(shader);
      Object.assign(shader.uniforms, { uPaints: { value: paints }, uBumps: { value: bumps }, uScales: { value: scales }, uMeans: { value: means }, uSoaks: { value: soaks }, uGlow: glow }, wetness);
      const count = this.layers.length;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 coat;
uniform float uScales[${count}];
uniform float uMeans[${count}];
uniform float uSoaks[${count}];
uniform float uWet;
varying float vSoak;
varying vec2 vMetres;
varying vec2 vPaintUv;
varying vec3 vFinish;
varying vec2 vLayer;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float code = floor(coat.x * 255.0 + 0.5);
float damped = step(${DAMP - 0.5}, code);
int layer = int(code - damped * ${DAMP}.0);
vMetres = uv;
vPaintUv = uv * uScales[layer];
vSoak = uSoaks[layer] * uWet;
vFinish = coat.yzw;
vLayer = vec2(float(layer), damped * uMeans[layer]);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uGlow;
varying float vSoak;
uniform highp sampler2DArray uPaints;
uniform highp sampler2DArray uBumps;
varying vec2 vMetres;
varying vec2 vPaintUv;
varying vec3 vFinish;
varying vec2 vLayer;
mat3 paintFrame(vec3 eye, vec3 N, vec2 at) {
  vec3 q0 = dFdx(eye);
  vec3 q1 = dFdy(eye);
  vec2 st0 = dFdx(at);
  vec2 st1 = dFdy(at);
  vec3 q1perp = cross(q1, N);
  vec3 q0perp = cross(N, q0);
  vec3 T = q1perp * st0.x + q0perp * st1.x;
  vec3 B = q1perp * st0.y + q0perp * st1.y;
  float det = max(dot(T, T), dot(B, B));
  float size = det == 0.0 ? 0.0 : inversesqrt(det);
  return mat3(T * size, B * size, N);
}`)
        .replace('#include <map_fragment>', `
float sheet = floor(vLayer.x + 0.5);
diffuseColor.rgb *= texture(uPaints, vec3(vPaintUv, sheet)).rgb;
diffuseColor.rgb *= 1.0 - 0.4 * vSoak;
vec2 alongX = dFdx(vMetres);
vec2 alongY = dFdy(vMetres);
if (vLayer.y > 0.1) {
  float grime = vLayer.y > 0.8 ? 0.0 : sheet;
  float large = textureGrad(uPaints, vec3(vMetres * 0.061 + 0.37, grime), alongX * 0.061, alongY * 0.061).g;
  vec2 drops = vec2(0.23, 0.03);
  float drip = textureGrad(uPaints, vec3(vMetres * drops, grime), alongX * drops, alongY * drops).g;
  large = large / vLayer.y - 1.0;
  drip = drip / vLayer.y - 1.0;
  diffuseColor.rgb *= clamp(1.0 + large * 0.8 + drip * 0.35, 0.72, 1.15);
  float damp = smoothstep(1.1, 0.0, vMetres.y + large * 3.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.67, 0.56), damp * 0.55);
}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, min(vFinish.x, 0.3), vSoak);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
        .replace('#include <normal_fragment_maps>', `
vec3 bump = texture(uBumps, vec3(vPaintUv, sheet)).xyz * 2.0 - 1.0;
bump.xy *= vFinish.z;
normal = normalize(paintFrame(-vViewPosition, normal, vPaintUv) * bump);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.68) * uGlow;');
      };
      return material;
    };
    this.material = paint({ value: 0 });
    this.bright = paint(this.lit);
    this.dark = paint(this.dim);
  }

  /** Apunta que ese material se puede fundir con los demás. */
  enrol(material: THREE.MeshStandardMaterial, kind: PaintedKind, damp = false): void {
    const layer = this.layers.indexOf(kind);
    if (layer >= 0) this.coats.set(material, { layer, damp });
  }

  /** Lo que brilla o cambia por su cuenta va aparte. */
  exclude(material: THREE.Material): void {
    this.coats.delete(material);
  }

  /** ¿Es el material común, en cualquiera de sus luces? */
  owns(material: THREE.Material): boolean {
    return material === this.material || material === this.bright || material === this.dark;
  }

  covers(material: THREE.Material): boolean {
    return this.coats.has(material);
  }

  /** Capa, brillo, metal y relieve de un material pintado, de 0 a 255: lo que lleva cada vértice en `coat`. */
  coatOf(material: THREE.MeshStandardMaterial): readonly [number, number, number, number] {
    const { layer, damp } = this.coats.get(material)!;
    return [layer + (damp ? DAMP : 0), material.roughness * 255, material.metalness * 255, material.normalScale.x * 255];
  }

  /** Pasa el aspecto de `material` a los vértices de `geometry`. */
  apply(geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial): void {
    const { count } = geometry.attributes.position!;
    const tint = new Float32Array(count * 3);
    const coat = new Uint8Array(count * 4);
    const row = this.coatOf(material);
    for (let i = 0; i < count; i += 1) {
      material.color.toArray(tint, i * 3);
      coat.set(row, i * 4);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    geometry.setAttribute('coat', new THREE.BufferAttribute(coat, 4, true));
  }

  /** De qué está hecho un vértice de una malla ya fundida. */
  spot(mesh: THREE.Mesh, vertex: number): PaintSpot | null {
    const { coat, color } = mesh.geometry.attributes;
    if (mesh.material !== this.material || !coat || !color) return null;
    return {
      kind: this.layers[Math.round(coat.getX(vertex) * 255) % DAMP]!,
      metal: coat.getZ(vertex) > 0.3,
      color: new THREE.Color().fromBufferAttribute(color as THREE.BufferAttribute, vertex),
    };
  }
}

/** Apila texturas del mismo tamaño como capas de una sola. */
function stack(textures: readonly THREE.Texture[]): THREE.DataArrayTexture {
  const first = textures[0] as THREE.DataTexture | undefined;
  if (!first) return new THREE.DataArrayTexture();
  const { width, height } = first.image;
  const size = width * height * 4;
  const data = new Uint8Array(size * textures.length);
  textures.forEach((texture, i) => data.set((texture as THREE.DataTexture).image.data as Uint8Array, i * size));
  const out = new THREE.DataArrayTexture(data, width, height, textures.length);
  out.colorSpace = first.colorSpace;
  out.wrapS = out.wrapT = THREE.RepeatWrapping;
  out.magFilter = THREE.LinearFilter;
  out.minFilter = THREE.LinearMipmapLinearFilter;
  out.generateMipmaps = true;
  out.anisotropy = first.anisotropy;
  out.needsUpdate = true;
  return out;
}
