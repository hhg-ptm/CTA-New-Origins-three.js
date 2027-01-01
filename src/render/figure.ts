import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mist } from './mist';
import {
  BELL, CLOTH_NOISE, CLOTH_PATTERN, FACE_PAINT, FACE_PIXEL, FACE_UNIFORMS, faceUniforms, JAW_DROP, PART, PATTERNS, patternUniforms, REFLECTIVE, type Outfit,
} from './outfit';
import { discard } from './physique';

/** Esfera que envuelve a una persona en cualquier postura, también tumbada. */
const REACH = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 2);

/**
 * Funde a una persona ya vestida en una sola malla con esqueleto: cuerpo, ropa,
 * pelo y complementos. Suelta gasta unas diez llamadas de dibujo, otras tantas de
 * sombra y un esqueleto por prenda. `body` debe estar en reposo. Lo que nombre
 * `keep` se queda aparte.
 */
export function fuseFigure(body: THREE.Object3D, look: Outfit, keep: ReadonlySet<string> = new Set()): THREE.SkinnedMesh | null {
  body.updateWorldMatrix(true, true);
  const worn: THREE.Mesh[] = [];
  const gone: THREE.Mesh[] = [];
  body.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || keep.has(node.name)) return;
    gone.push(node);
    if (node.visible) worn.push(node);
  });
  const lead = worn.find((mesh): mesh is THREE.SkinnedMesh => mesh instanceof THREE.SkinnedMesh);
  if (!lead) return null;
  const { bones, boneInverses } = lead.skeleton;
  const holder = lead.parent!;
  const toHolder = holder.matrixWorld.clone().invert();
  const parts = worn.map((mesh) => bake(mesh, toHolder, bones));
  const map = worn.map((mesh) => (mesh.material as THREE.MeshStandardMaterial).map).find((m) => m) ?? null;

  const figure = new THREE.SkinnedMesh(mergeGeometries(parts), figureMaterial(look, map, body));
  // Después de la silueta del jugador: pasar por delante no la hace salir.
  figure.renderOrder = 2;
  figure.name = 'Figure';
  figure.castShadow = true;
  figure.receiveShadow = true;
  figure.geometry.boundingSphere = REACH.clone();
  figure.boundingSphere = REACH.clone();
  figure.userData.own = true;
  figure.userData.dressed = true;
  holder.add(figure);
  figure.bind(new THREE.Skeleton(bones, boneInverses), new THREE.Matrix4());

  for (const mesh of gone) {
    discard(mesh);
    mesh.removeFromParent();
  }
  return figure;
}

/** Malla con todos los datos que pide el material común, en ejes de `holder`. */
function bake(mesh: THREE.Mesh, toHolder: THREE.Matrix4, bones: readonly THREE.Bone[]): THREE.BufferGeometry {
  const { attributes, index } = mesh.geometry;
  const { count } = attributes.position!;
  const material = mesh.material as THREE.MeshStandardMaterial;
  const out = new THREE.BufferGeometry();
  const floats = (name: string, size: number): THREE.BufferAttribute => {
    const array = new Float32Array(count * size);
    const from = attributes[name];
    if (from) for (let i = 0; i < count; i += 1) for (let k = 0; k < size; k += 1) array[i * size + k] = from.getComponent(i, k);
    return new THREE.BufferAttribute(array, size);
  };
  out.setAttribute('position', floats('position', 3));
  out.setAttribute('normal', floats('normal', 3));
  out.setAttribute('uv', floats('uv', 2));
  out.setAttribute('rest', floats('rest', 3));
  out.setIndex(index ? Array.from(index.array) : Array.from({ length: count }, (_, i) => i));

  const skinIndex = new Uint8Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  if (mesh instanceof THREE.SkinnedMesh) {
    for (let i = 0; i < count; i += 1) {
      for (let k = 0; k < 4; k += 1) {
        skinIndex[i * 4 + k] = attributes.skinIndex!.getComponent(i, k);
        skinWeight[i * 4 + k] = attributes.skinWeight!.getComponent(i, k);
      }
    }
  } else {
    // Pieza rígida: va entera con el hueso del que cuelga.
    out.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toHolder, mesh.matrixWorld));
    const bone = bones.indexOf(mesh.parent as THREE.Bone);
    for (let i = 0; i < count; i += 1) {
      skinIndex[i * 4] = Math.max(0, bone);
      skinWeight[i * 4] = 1;
    }
  }
  out.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));

  const tint = mesh.userData.tint === undefined ? material.color : new THREE.Color(mesh.userData.tint as number);
  const shade = attributes.color;
  const color = new Float32Array(count * 3);
  // Aspereza, si lleva dibujo y qué parte es.
  const trait = new Uint8Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    tint.toArray(color, i * 3);
    if (shade) for (let k = 0; k < 3; k += 1) color[i * 3 + k]! *= shade.getComponent(i, k);
    trait.set([material.roughness * 255, material.map ? 255 : 0, (mesh.userData.part as number | undefined) ?? PART.plain, 0], i * 4);
  }
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setAttribute('trait', new THREE.BufferAttribute(trait, 4, true));
  return out;
}

function figureMaterial(look: Outfit, map: THREE.Texture | null, body: THREE.Object3D): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  const uniforms = {
    ...patternUniforms(look.pattern),
    ...faceUniforms(look.face, body),
    uLit: { value: 0 },
    uCloth: { value: look.pattern ? PATTERNS[look.pattern.kind] : 0 },
  };
  material.userData.lit = uniforms.uLit;
  material.customProgramCacheKey = () => 'figure';
  material.onBeforeCompile = (shader) => {
    mist(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nattribute vec4 trait;\nvarying vec3 vRest;\nvarying vec4 vTrait;\nuniform vec4 uMouth;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = rest;\nvTrait = trait;\n${JAW_DROP}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
varying vec4 vTrait;
uniform float uLit;
uniform int uCloth;
uniform vec3 uTintB;
uniform vec3 uTintC;
${FACE_UNIFORMS}
${CLOTH_NOISE}
${BELL}`)
      .replace('#include <map_fragment>', `
if (vTrait.y > 0.5) diffuseColor.rgb *= texture2D(map, vMapUv).rgb;
${FACE_PIXEL}
int part = int(vTrait.z * 255.0 + 0.5);
vec3 tint = vColor.rgb;
if (part == ${PART.pattern}) {
int cloth = uCloth;
${CLOTH_PATTERN}}
if (part == ${PART.vest}) ${REFLECTIVE}
diffuseColor.rgb *= tint;
if (part == ${PART.face}) {
${FACE_PAINT}
}`)
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.68) * uLit;\n#ifdef USE_FOG\n// Orilla de luz del cielo: separa a la persona de lo que tiene detrás.\nfloat edge = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);\ntotalEmissiveRadiance += (diffuseColor.rgb * 0.7 + 0.06) * fogColor * edge * edge * edge * 0.55;\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTrait.x;');
  };
  return material;
}
