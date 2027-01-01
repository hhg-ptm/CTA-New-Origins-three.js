import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIVERY_FRAGMENT, LIVERY_VERTEX, type Livery } from './livery';
import type { CarDoors } from './carDoor';
import { mist } from './mist';

/** Piezas fundidas de un modelo; las comparten todos los coches iguales. */
interface Parts {
  shell: THREE.BufferGeometry;
  /** Índices del principio de `shell` que bastan para la sombra. */
  shade: number;
  glass: THREE.BufferGeometry | null;
}

/** Piezas que cambian de color o se encienden: se marcan en cada vértice. */
const ROLES: Record<string, number> = { Indicator: 1, BeaconL: 2, BeaconR: 3, Rim: 4, Headlight: 5, TailLight: 6, Caliper: 7 };

const cache = new WeakMap<THREE.BufferGeometry, Parts>();

/** Lo que da silueta va primero: así la sombra dibuja solo ese tramo. En una moto, además, el motor y los asientos. */
const castsShade = (name: string): boolean => name === 'Paint' || name === 'Gap' || name === 'Tyre' || name === 'Engine' || name === 'Contrast' || name === 'Leather';
/** Partes de la carrocería que se mueven o se quitan por su cuenta: el volante o el manillar entero, la pata de cabra y las colas del escape. */
const PIVOTS: ReadonlySet<string> = new Set(['Steering', 'Stand', 'Exhaust']);

/** Una parte que se mueve por su cuenta: carrocería, cada rueda y el volante. */
interface Limb {
  root: THREE.Object3D;
  meshes: THREE.Mesh[];
}

/** Pasa una malla a los ejes de su parte; con `limb` lleva también color, acabado y a qué parte sigue. */
function bake(mesh: THREE.Mesh, inverse: THREE.Matrix4, limb: number | null): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setIndex(mesh.geometry.index!.clone());
  out.setAttribute('position', mesh.geometry.attributes.position!.clone());
  out.setAttribute('normal', mesh.geometry.attributes.normal!.clone());
  out.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
  if (limb === null) return out;
  const { name, color, roughness, metalness } = mesh.material as THREE.MeshStandardMaterial;
  const count = out.attributes.position!.count;
  const tint = new Float32Array(count * 3);
  const coat = new Float32Array(count * 4);
  const bone = new Uint8Array(count * 4);
  const weight = new Uint8Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    if (name === 'Paint') tint.fill(1, i * 3, i * 3 + 3);
    else color.toArray(tint, i * 3);
    coat.set([roughness, metalness, name === 'Paint' ? 1 : 0, ROLES[name] ?? 0], i * 4);
    bone[i * 4] = limb;
    weight[i * 4] = 255;
  }
  out.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  out.setAttribute('aCoat', new THREE.BufferAttribute(coat, 4));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  return out;
}

function partsOf(limbs: readonly Limb[]): Parts {
  const key = limbs[0]!.meshes[0]!.geometry;
  let parts = cache.get(key);
  if (parts) return parts;
  const nameOf = (m: THREE.Mesh): string => (m.material as THREE.Material).name;
  const pieces = limbs.flatMap(({ root, meshes }, limb) => {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    return meshes.map((mesh) => ({ mesh, inverse, limb, name: nameOf(mesh) }));
  });
  const solid = pieces.filter((p) => p.name !== 'Glass').sort((a, b) => Number(castsShade(b.name)) - Number(castsShade(a.name)));
  // Las lunas van todas en la carrocería.
  const panes = pieces.filter((p) => p.name === 'Glass');
  parts = {
    shell: mergeGeometries(solid.map((p) => bake(p.mesh, p.inverse, p.limb))),
    shade: solid.reduce((n, p) => n + (castsShade(p.name) ? p.mesh.geometry.index!.count : 0), 0),
    glass: panes.length > 0 ? mergeGeometries(panes.map((p) => bake(p.mesh, p.inverse, null))) : null,
  };
  cache.set(key, parts);
  return parts;
}

/** El esqueleto solo se recalcula si el coche o alguna de sus partes se ha movido. */
class CarFrame extends THREE.Skeleton {
  private readonly last: Float64Array;

  constructor(limbs: readonly THREE.Object3D[]) {
    // Cada parte ya está en sus propios ejes. Three.js solo mira la matriz de cada hueso.
    super(limbs as THREE.Bone[], limbs.map(() => new THREE.Matrix4()));
    this.last = new Float64Array(limbs.length * 16);
  }

  override update(): void {
    let moved = false;
    this.bones.forEach(({ matrixWorld: { elements } }, b) => {
      for (let k = 0; k < 16; k += 1) {
        if (this.last[b * 16 + k] === elements[k]) continue;
        this.last[b * 16 + k] = elements[k]!;
        moved = true;
      }
    });
    if (moved) super.update();
  }
}

/**
 * Coche intacto en dos mallas: las lunas y todo lo demás. Las ruedas y el volante
 * giran como huesos de la misma malla. El detallado, con piezas que se abollan y se
 * rompen por separado, solo hace falta cuando recibe el primer golpe.
 */
export class LiteCar {
  private readonly lite: THREE.Mesh[] = [];
  private readonly full: THREE.Mesh[] = [];
  /** Intermitentes y las dos mitades del puente de luces. */
  private readonly blink = { value: new THREE.Vector3() };
  /** Faros y pilotos. */
  private readonly lamps = { value: new THREE.Vector2() };
  private readonly rim = { value: new THREE.Color(0xffffff) };
  /** Pinzas de freno; en negativo, el color del modelo. */
  private readonly caliper = { value: new THREE.Vector3(-1, 0, 0) };
  /** Aspereza y metalizado de la pintura; −1 deja los del modelo. */
  private readonly coat = { value: new THREE.Vector2(-1, -1) };
  private readonly material: THREE.MeshStandardMaterial;

  constructor(body: THREE.Object3D, apart: readonly THREE.Object3D[], private readonly paint: THREE.Color, private readonly glass: THREE.Material | null, livery: Livery) {
    const tint = { value: paint };
    this.material = new THREE.MeshStandardMaterial({ name: 'Shell', vertexColors: true, side: THREE.DoubleSide });
    this.material.customProgramCacheKey = () => 'car-shell';
    this.material.onBeforeCompile = (shader) => {
      mist(shader);
      Object.assign(shader.uniforms, { uPaint: tint, uBlink: this.blink, uLamps: this.lamps, uRim: this.rim, uCoat: this.coat, uLivery: livery.map, uLiveryOn: livery.amount, uLiveryFit: livery.fit, uPearl: livery.pearl, uFlake: livery.flake, uCaliper: this.caliper });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aCoat;\nvarying vec4 vCoat;\n' + LIVERY_VERTEX.pars)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = aCoat;\n' + LIVERY_VERTEX.main);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vCoat;\nuniform vec3 uPaint;\nuniform vec3 uBlink;\nuniform vec2 uLamps;\nuniform vec3 uRim;\nuniform vec3 uCaliper;\nuniform vec2 uCoat;\n' + LIVERY_FRAGMENT.pars)
        .replace('#include <color_fragment>', `#include <color_fragment>
float bare = 0.0;
if (vCoat.z > 0.5) {
  ${LIVERY_FRAGMENT.main}
  diffuseColor.rgb = mix(diffuseColor.rgb * uPaint, livery.rgb, livery.a);
  bare = 1.0 - livery.a;
} else if (vCoat.w > 3.5 && vCoat.w < 4.5) diffuseColor.rgb *= uRim;
else if (vCoat.w > 6.5 && uCaliper.x >= 0.0) diffuseColor.rgb = uCaliper;`)
        .replace('#include <lights_physical_fragment>', 'if (vCoat.z > 0.5) diffuseColor.rgb = coated(diffuseColor.rgb, normal, bare);\n#include <lights_physical_fragment>')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCoat.z > 0.5 && uCoat.x >= 0.0 ? uCoat.x : vCoat.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCoat.z > 0.5 && uCoat.y >= 0.0 ? uCoat.y : vCoat.y;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vCoat.w > 0.5 && vCoat.w < 1.5) totalEmissiveRadiance += vec3(1.0, 0.254, 0.012) * uBlink.x;
else if (vCoat.w > 1.5 && vCoat.w < 3.5) totalEmissiveRadiance += vec3(0.02, 0.1, 1.0) * (vCoat.w < 2.5 ? uBlink.y : uBlink.z);
else if (vCoat.w > 5.5 && vCoat.w < 6.5) totalEmissiveRadiance += vec3(1.0, 0.03, 0.015) * uLamps.y;
else if (vCoat.w > 4.5 && vCoat.w < 5.5) totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * uLamps.x;`);
    };
    // Las ruedas y las pinzas van fuera de la carrocería: no se balancean con ella.
    const limbs = [body, ...apart].map((root): Limb => ({ root, meshes: [] }));
    for (const { root, meshes } of [...limbs]) {
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        // Con varios materiales, la pieza es un grupo y sus mallas cuelgan de él.
        const pivot = [node, node.parent].find((o) => o && PIVOTS.has(o.name));
        if (!pivot) meshes.push(node);
        else {
          const limb = limbs.find((o) => o.root === pivot);
          if (limb) limb.meshes.push(node);
          else limbs.push({ root: pivot, meshes: [node] });
        }
      });
    }
    this.full.push(...limbs.flatMap((limb) => limb.meshes));
    const { shell, shade, glass: panes } = partsOf(limbs);
    const mesh = new THREE.SkinnedMesh(shell, this.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 3.9);
    mesh.onBeforeShadow = () => shell.setDrawRange(0, shade);
    mesh.onAfterShadow = () => shell.setDrawRange(0, Infinity);
    mesh.bind(new CarFrame(limbs.map((limb) => limb.root)), new THREE.Matrix4());
    this.lite.push(mesh);
    if (panes && this.glass) this.lite.push(new THREE.Mesh(panes, this.glass));
    for (const lite of this.lite) lite.userData.lite = true;
    body.add(...this.lite);
    this.detail(false);
  }

  /** La carrocería fundida también se recorta para abrir las puertas. */
  cut(doors: CarDoors): void {
    doors.cut(this.material);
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

  /** Faros y pilotos encendidos, y cuánto. */
  lights(head: number, tail: number): void {
    this.lamps.value.set(head, tail);
  }

  /** Puente de luces: mitad izquierda y derecha, 0..1. */
  beacon(left: number, right: number): void {
    this.blink.value.y = left * 5;
    this.blink.value.z = right * 5;
  }

  /** Pintura, llantas y pinzas; `rough` y `metal` a −1 dejan el acabado de serie. */
  finish(paint: THREE.Color, rough: number, metal: number, rim: THREE.Color, caliper: THREE.Color | null): void {
    if (caliper) this.caliper.value.set(caliper.r, caliper.g, caliper.b);
    else this.caliper.value.x = -1;
    this.paint.copy(paint);
    this.coat.value.set(rough, metal);
    this.rim.value.copy(rim);
  }
}
