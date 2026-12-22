import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIVERY_FRAGMENT, LIVERY_VERTEX, type Livery } from './livery';
import { mist } from './mist';

/** Piezas fundidas de un modelo; las comparten todos los coches iguales. */
interface Parts {
  shell: THREE.BufferGeometry;
  /** Índices del principio de `shell` que bastan para la sombra. */
  shade: number;
  glass: THREE.BufferGeometry | null;
}

/** Piezas que cambian de color o se encienden: se marcan en cada vértice. */
const ROLES: Record<string, number> = { Indicator: 1, BeaconL: 2, BeaconR: 3, Rim: 4 };

const cache = new WeakMap<THREE.BufferGeometry, Parts>();

/** Lo que da silueta va primero: así la sombra dibuja solo ese tramo. */
const castsShade = (name: string): boolean => name === 'Paint' || name === 'Gap' || name === 'Tyre';

function bake(mesh: THREE.Mesh, inverse: THREE.Matrix4, finish: boolean): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setIndex(mesh.geometry.index!.clone());
  out.setAttribute('position', mesh.geometry.attributes.position!.clone());
  out.setAttribute('normal', mesh.geometry.attributes.normal!.clone());
  out.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
  if (!finish) return out;
  const { name, color, roughness, metalness } = mesh.material as THREE.MeshStandardMaterial;
  const count = out.attributes.position!.count;
  const tint = new Float32Array(count * 3);
  const coat = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    if (name === 'Paint') tint.fill(1, i * 3, i * 3 + 3);
    else color.toArray(tint, i * 3);
    coat.set([roughness, metalness, name === 'Paint' ? 1 : 0, ROLES[name] ?? 0], i * 4);
  }
  out.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  out.setAttribute('aCoat', new THREE.BufferAttribute(coat, 4));
  return out;
}

function partsOf(root: THREE.Object3D, meshes: readonly THREE.Mesh[]): Parts {
  const key = meshes[0]!.geometry;
  let parts = cache.get(key);
  if (parts) return parts;
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const nameOf = (m: THREE.Mesh): string => (m.material as THREE.Material).name;
  const solid = meshes.filter((m) => nameOf(m) !== 'Glass').sort((a, b) => Number(castsShade(nameOf(b))) - Number(castsShade(nameOf(a))));
  const panes = meshes.filter((m) => nameOf(m) === 'Glass');
  parts = {
    shell: mergeGeometries(solid.map((m) => bake(m, inverse, true))),
    shade: solid.reduce((n, m) => n + (castsShade(nameOf(m)) ? m.geometry.index!.count : 0), 0),
    glass: panes.length > 0 ? mergeGeometries(panes.map((m) => bake(m, inverse, false))) : null,
  };
  cache.set(key, parts);
  return parts;
}

/**
 * Coche intacto en pocas mallas: la carrocería entera va en una, las lunas en
 * otra y cada rueda en la suya. El detallado, con piezas que se abollan y se
 * rompen por separado, solo hace falta cuando recibe el primer golpe.
 */
export class LiteCar {
  private readonly lite: THREE.Mesh[] = [];
  private readonly full: THREE.Mesh[] = [];
  /** Intermitentes y las dos mitades del puente de luces. */
  private readonly blink = { value: new THREE.Vector3() };
  private readonly rim = { value: new THREE.Color(0xffffff) };
  /** Aspereza y metalizado de la pintura; −1 deja los del modelo. */
  private readonly coat = { value: new THREE.Vector2(-1, -1) };
  private readonly material: THREE.MeshStandardMaterial;

  constructor(body: THREE.Object3D, wheels: readonly THREE.Object3D[], private readonly paint: THREE.Color, private readonly glass: THREE.Material | null, livery: Livery) {
    const tint = { value: paint };
    this.material = new THREE.MeshStandardMaterial({ name: 'Shell', vertexColors: true, side: THREE.DoubleSide });
    this.material.customProgramCacheKey = () => 'car-shell';
    this.material.onBeforeCompile = (shader) => {
      mist(shader);
      Object.assign(shader.uniforms, { uPaint: tint, uBlink: this.blink, uRim: this.rim, uCoat: this.coat, uLivery: livery.map, uLiveryOn: livery.amount });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aCoat;\nvarying vec4 vCoat;\n' + LIVERY_VERTEX.pars)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = aCoat;\n' + LIVERY_VERTEX.main);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vCoat;\nuniform vec3 uPaint;\nuniform vec3 uBlink;\nuniform vec3 uRim;\nuniform vec2 uCoat;\n' + LIVERY_FRAGMENT.pars)
        .replace('#include <color_fragment>', `#include <color_fragment>
if (vCoat.z > 0.5) {
  ${LIVERY_FRAGMENT.main}
  diffuseColor.rgb = mix(diffuseColor.rgb * uPaint, livery.rgb, livery.a);
} else if (vCoat.w > 3.5) diffuseColor.rgb *= uRim;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCoat.z > 0.5 && uCoat.x >= 0.0 ? uCoat.x : vCoat.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCoat.z > 0.5 && uCoat.y >= 0.0 ? uCoat.y : vCoat.y;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vCoat.w > 0.5 && vCoat.w < 1.5) totalEmissiveRadiance += vec3(1.0, 0.254, 0.012) * uBlink.x;
else if (vCoat.w > 1.5 && vCoat.w < 3.5) totalEmissiveRadiance += vec3(0.02, 0.1, 1.0) * (vCoat.w < 2.5 ? uBlink.y : uBlink.z);`);
    };
    this.fuse(body);
    for (const wheel of wheels) this.fuse(wheel);
    this.detail(false);
  }

  private fuse(root: THREE.Object3D): void {
    const meshes: THREE.Mesh[] = [];
    // El volante gira por su cuenta.
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && node.name !== 'Steering') meshes.push(node);
    });
    if (meshes.length === 0) return;
    const { shell, shade, glass } = partsOf(root, meshes);
    const mesh = new THREE.Mesh(shell, this.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.onBeforeShadow = () => shell.setDrawRange(0, shade);
    mesh.onAfterShadow = () => shell.setDrawRange(0, Infinity);
    this.lite.push(mesh);
    if (glass && this.glass) this.lite.push(new THREE.Mesh(glass, this.glass));
    for (const lite of this.lite) lite.userData.lite = true;
    root.add(...this.lite.filter((m) => !m.parent));
    this.full.push(...meshes);
  }

  /** Cambia entre las piezas sueltas y las fundidas. */
  detail(on: boolean): void {
    for (const mesh of this.full) mesh.visible = on;
    for (const mesh of this.lite) mesh.visible = !on;
  }

  /** Intermitentes, 0..1. */
  flash(level: number): void {
    this.blink.value.x = level * 2.4;
  }

  /** Puente de luces: mitad izquierda y derecha, 0..1. */
  beacon(left: number, right: number): void {
    this.blink.value.y = left * 5;
    this.blink.value.z = right * 5;
  }

  /** Pintura y llantas; `rough` y `metal` a −1 dejan el acabado de serie. */
  finish(paint: THREE.Color, rough: number, metal: number, rim: THREE.Color): void {
    this.paint.copy(paint);
    this.coat.value.set(rough, metal);
    this.rim.value.copy(rim);
  }
}
