import * as THREE from 'three';
import type { CarDoors } from './carDoor';
import type { Livery } from './livery';
import { mist } from './mist';

/** Impactos que se recuerdan en cada luna; con uno más, se viene abajo. */
const CRACKS = 3;
const HOLES = 60;
/** Lo más que puede hundirse un punto de la chapa, en metros. */
const MAX_DENT = 0.3;
const FORWARD = new THREE.Vector3(0, 0, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

interface Pane {
  mesh: THREE.Mesh;
  count: number;
  hits: { value: THREE.Vector3[] };
  uCount: { value: number };
}

interface Sheet {
  mesh: THREE.Mesh;
  rest: Float32Array;
}

interface Tint {
  material: THREE.MeshStandardMaterial;
  color: THREE.Color;
  livery: number;
  rough: number;
  metal: number;
}

/** Agujero en la chapa: borde sin pintura y fondo negro. */
function holeTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const ring = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  ring.addColorStop(0, 'rgba(8,8,9,1)');
  ring.addColorStop(0.34, 'rgba(12,12,13,1)');
  ring.addColorStop(0.44, 'rgba(196,196,192,1)');
  ring.addColorStop(0.62, 'rgba(150,148,142,0.95)');
  ring.addColorStop(0.72, 'rgba(60,56,52,0.5)');
  ring.addColorStop(1, 'rgba(60,56,52,0)');
  g.fillStyle = ring;
  g.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Luna con grietas en estrella alrededor de cada impacto. */
function crackable(material: THREE.MeshStandardMaterial, sideways: boolean, pane: Pick<Pane, 'hits' | 'uCount'>): void {
  const plane = sideways ? 'vec2(p.z, p.y)' : 'vec2(p.x, p.y * 1.4)';
  material.customProgramCacheKey = () => `pane:${sideways}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uHits = pane.hits;
    shader.uniforms.uCount = pane.uCount;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPane;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPane;
uniform vec3 uHits[${CRACKS}];
uniform float uCount;
float crackHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float cracks(vec3 p, float seed) {
  vec2 d = ${plane};
  float r = length(d);
  float a = atan(d.y, d.x) / 6.28318 * 13.0;
  float ray = floor(a);
  // Cada rayo se tuerce un poco y llega hasta donde le toca.
  float bend = (crackHash(ray + seed) - 0.5) * 0.5 + sin(r * 40.0 + ray) * 0.08;
  float off = abs(fract(a) - 0.5 + bend) * r * 0.48;
  float reach = 0.14 + 0.34 * crackHash(ray + seed + 7.0);
  float line = smoothstep(0.0045, 0.0015, off) * step(r, reach);
  float web = smoothstep(0.004, 0.001, abs(r - 0.045 - 0.05 * crackHash(ray + 3.0))) + smoothstep(0.004, 0.001, abs(r - 0.13 - 0.05 * crackHash(ray + 5.0)));
  float core = smoothstep(0.034, 0.014, r);
  return clamp(max(max(line, web * 0.8), core), 0.0, 1.0);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float broken = 0.0;
for (int i = 0; i < ${CRACKS}; i++) if (float(i) < uCount) broken = max(broken, cracks(vPane - uHits[i], float(i) * 17.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.88, 0.88), broken);
diffuseColor.a = max(diffuseColor.a + uCount * 0.05, broken * 0.85);`);
  };
}

const noise = (x: number, y: number, z: number): number => {
  const n = Math.sin(Math.round(x * 14) * 12.99 + Math.round(y * 14) * 78.23 + Math.round(z * 14) * 37.72) * 43758.55;
  return n - Math.floor(n);
};

/**
 * Desgaste visible de un coche: agujeros, lunas que se astillan y caen, faros
 * rotos, chapa abollada y restos calcinados. Todo cuelga de la carrocería, así
 * que viaja con ella.
 */
export class CarWear {
  private readonly panes = new Map<THREE.Object3D, Pane>();
  private readonly sheets: Sheet[] = [];
  private readonly tints: Tint[] = [];
  private readonly lamps = new Map<THREE.Object3D, THREE.Material>();
  private readonly dead = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.85 });
  private readonly holes: THREE.InstancedMesh;
  private next = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();

  /** `body` es el grupo que se balancea y `root` el coche entero, con sus ruedas. */
  constructor(private readonly body: THREE.Object3D, root: THREE.Object3D) {
    const seen = new Set<THREE.Material>();
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.userData.lite) return;
      let material = node.material as THREE.MeshStandardMaterial;
      if (node.name.startsWith('Glass')) {
        const pane: Pane = {
          mesh: node, count: 0, uCount: { value: 0 }, hits: { value: Array.from({ length: CRACKS }, () => new THREE.Vector3()) },
        };
        material = material.clone();
        crackable(material, /[LR]$/.test(node.name), pane);
        (body.userData.doors as CarDoors | undefined)?.cut(material);
        node.material = material;
        this.panes.set(node, pane);
        return;
      }
      if (node.name.startsWith('Lamp')) this.lamps.set(node, material);
      if (!seen.has(material)) {
        seen.add(material);
        this.tints.push({ material, color: material.color.clone(), livery: (material.userData.livery as Livery | undefined)?.amount.value ?? 0, rough: material.roughness, metal: material.metalness });
      }
    });
    body.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.name === 'Steering' || node.parent?.name === 'Steering' || node.userData.lite) return;
      // La geometría es del modelo compartido: cada coche abolla la suya.
      node.geometry = node.geometry.clone();
      this.sheets.push({ mesh: node, rest: Float32Array.from(node.geometry.attributes.position!.array) });
    });
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
      map: holeTexture(), transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }), HOLES);
    this.holes.frustumCulled = false;
    this.holes.renderOrder = 2;
    for (let i = 0; i < HOLES; i += 1) this.holes.setMatrixAt(i, HIDDEN);
    body.add(this.holes);
  }

  /** Lo que el coche lleva ahora pasa a ser su estado de fábrica. */
  remember(): void {
    for (const tint of this.tints) {
      const { material } = tint;
      tint.color.copy(material.color);
      Object.assign(tint, { rough: material.roughness, metal: material.metalness, livery: (material.userData.livery as Livery | undefined)?.amount.value ?? 0 });
    }
  }

  /** Agujero de bala en la chapa; el punto y la normal vienen del mundo. */
  hole(at: THREE.Vector3, normal: THREE.Vector3): void {
    this.body.updateWorldMatrix(true, false);
    const inverse = this.m.copy(this.body.matrixWorld).invert();
    const spot = at.clone().applyMatrix4(inverse);
    const out = normal.clone().transformDirection(inverse);
    const size = 0.085 + Math.random() * 0.025;
    this.q.setFromUnitVectors(FORWARD, out);
    this.m.compose(spot.addScaledVector(out, 0.004), this.q, this.v.set(size, size, size));
    this.holes.setMatrixAt(this.next, this.m);
    this.holes.instanceMatrix.needsUpdate = true;
    this.next = (this.next + 1) % HOLES;
  }

  /** Impacto en una luna o un faro; true si salta en pedazos. */
  smash(mesh: THREE.Object3D, at: THREE.Vector3): boolean {
    const pane = this.panes.get(mesh);
    if (pane) {
      if (pane.count >= CRACKS) {
        pane.mesh.visible = false;
        return true;
      }
      pane.hits.value[pane.count]!.copy(pane.mesh.worldToLocal(at.clone()));
      pane.count += 1;
      pane.uCount.value = pane.count;
      return false;
    }
    if (this.lamps.has(mesh) && (mesh as THREE.Mesh).material !== this.dead) {
      (mesh as THREE.Mesh).material = this.dead;
      return true;
    }
    return false;
  }

  /** Salta la luna delantera, o la trasera. */
  shed(front: boolean): void {
    for (const { mesh } of this.panes.values()) if (mesh.name === (front ? 'GlassFront' : 'GlassBack')) mesh.visible = false;
  }

  /** ¿Falta ya la luna de una puerta delantera? */
  paneless(right: boolean): boolean {
    return !(this.doorPane(right)?.mesh.visible ?? false);
  }

  /** Golpe a la luna de una puerta: primero la astilla y al segundo se cae. */
  knock(right: boolean, at: THREE.Vector3): boolean {
    const pane = this.doorPane(right);
    if (!pane) return false;
    if (pane.count > 0) pane.count = CRACKS;
    return this.smash(pane.mesh, at);
  }

  private doorPane(right: boolean): Pane | undefined {
    return [...this.panes.values()].find((p) => p.mesh.name === `GlassDoor${right ? 'R' : 'L'}`);
  }

  /** Hunde la chapa alrededor de un punto (ejes del coche) hacia `way` en Z. */
  dent(x: number, y: number, z: number, way: number, force: number): string[] {
    const radius = 0.55 + force * 0.35;
    const depth = 0.05 + force * 0.17;
    for (const { mesh, rest } of this.sheets) {
      const position = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const { x: ox, y: oy, z: oz } = mesh.position;
      let touched = false;
      for (let i = 0; i < position.count; i += 1) {
        const rx = rest[i * 3]!;
        const ry = rest[i * 3 + 1]!;
        const rz = rest[i * 3 + 2]!;
        const d2 = ((rx + ox - x) ** 2 + (ry + oy - y) ** 2 * 0.6 + (rz + oz - z) ** 2) / radius ** 2;
        if (d2 >= 1) continue;
        const push = (1 - d2) ** 2 * depth * (0.45 + 1.1 * noise(rx + ox, ry + oy, rz + oz));
        const now = position.getZ(i) + way * push;
        position.setZ(i, THREE.MathUtils.clamp(now, rz - MAX_DENT, rz + MAX_DENT));
        // La chapa que cede también se arruga hacia arriba.
        position.setY(i, Math.min(ry + 0.09, position.getY(i) + push * 0.3 * noise(rz + oz, rx + ox, ry + oy)));
        touched = true;
      }
      if (!touched) continue;
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    }
    // Un golpe fuerte se lleva el faro de ese lado y raja el parabrisas.
    const gone: string[] = [];
    if (force < 0.45) return gone;
    for (const [lamp] of this.lamps) {
      if (Math.sign(lamp.name.startsWith('LampF') ? 1 : -1) !== -Math.sign(way)) continue;
      const side = lamp.name.endsWith('L') ? 0.49 : -0.49;
      if (Math.abs(side - x) < 0.6 && this.smash(lamp, this.v.set(0, 0, 0))) gone.push(lamp.name);
    }
    if (force > 0.6) {
      const pane = [...this.panes.values()].find((p) => p.mesh.name === (way < 0 ? 'GlassFront' : 'GlassBack'));
      if (pane) this.smash(pane.mesh, this.body.localToWorld(new THREE.Vector3(x * 0.6, 1.12, way < 0 ? 0.68 : -1.7)));
    }
    return gone;
  }

  /** Restos calcinados. */
  burnOut(): void {
    for (const { material } of this.tints) {
      material.color.set(material.name === 'Chrome' || material.name === 'Rim' ? 0x37302b : 0x14110f);
      const livery = material.userData.livery as Livery | undefined;
      if (livery) livery.amount.value *= 0.12;
      material.roughness = 0.95;
      material.metalness = 0.1;
    }
    for (const pane of this.panes.values()) pane.mesh.visible = false;
    for (const [lamp] of this.lamps) (lamp as THREE.Mesh).material = this.dead;
    this.holes.visible = false;
    for (const x of [-0.4, 0.4]) this.dent(x, 0.7, 1.6, -1, 0.9);
    this.dent(0, 0.8, -1.8, 1, 0.8);
  }

  /** Vuelve al estado de fábrica. */
  repair(): void {
    for (const { material, color, rough, metal, livery } of this.tints) {
      if (material.userData.livery) (material.userData.livery as Livery).amount.value = livery;
      material.color.copy(color);
      material.roughness = rough;
      material.metalness = metal;
    }
    for (const pane of this.panes.values()) {
      pane.mesh.visible = true;
      pane.count = 0;
      pane.uCount.value = 0;
    }
    for (const [lamp, material] of this.lamps) (lamp as THREE.Mesh).material = material;
    for (const { mesh, rest } of this.sheets) {
      (mesh.geometry.attributes.position!.array as Float32Array).set(rest);
      mesh.geometry.attributes.position!.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    for (let i = 0; i < HOLES; i += 1) this.holes.setMatrixAt(i, HIDDEN);
    this.holes.instanceMatrix.needsUpdate = true;
    this.holes.visible = true;
  }
}
