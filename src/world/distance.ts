import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../core/geom';
import { standIn } from '../render/rehearsal';
import { mist, MIST_END_M, mistUniforms } from '../render/mist';
import { CHUNK_M } from './chunkSize';
import type { TreeDef, TreeKind } from './zone';

/** Hasta dónde se ven los árboles y de qué lado es la cuadrícula en la que se buscan. */
const TREES_M = 560;
/** Desde aquí basta con una copa de veinte caras. */
const PLAIN_M = 280;
const CELL = 64;
/** Lo que hay que moverse para volver a mirar cuáles tocan. */
const STEP_M = 20;
const MOST = 5000;
/** Más allá van quietos, por cuadros de este lado y uno de cada dos, algo mayor. */
const GROVE_M = 1024;
const THIN = 2;

/** Copa de cada especie en metros: alto de su centro, radio, medio alto y color. */
const CROWNS: Record<TreeKind, readonly [y: number, r: number, h: number, color: number]> = {
  orange: [2.7, 1.25, 1.1, 0x3f5a26], cypress: [4.6, 0.75, 4.2, 0x2c4027], plane: [6.2, 2.9, 3, 0x5d7434], palm: [7.4, 2, 0.9, 0x5a7236],
  olive: [2.9, 1.7, 1.3, 0x66754f], sophora: [4.8, 2.3, 2, 0x5b7332], privet: [3.2, 1.4, 1.3, 0x44602b], plum: [3, 1.4, 1.3, 0x5a2f35],
  cedar: [6.4, 2.6, 4.6, 0x3a5138], pine: [7.6, 2.9, 1.9, 0x47602f], holm: [3.8, 2.3, 1.8, 0x475a32], fanpalm: [4.4, 1.3, 1, 0x58713a],
};

/** Copa redonda con su tronco, de una pieza y en unidades: la copa va de −1 a 1 y el tronco baja hasta −2. */
function ball(detail: number): THREE.BufferGeometry {
  const crown = new THREE.IcosahedronGeometry(1, detail).toNonIndexed();
  const at = crown.getAttribute('position');
  const v = new THREE.Vector3();
  // Abollada, para que no parezca un globo.
  for (let i = 0; i < at.count; i += 1) {
    v.fromBufferAttribute(at, i);
    v.multiplyScalar(0.92 + Math.sin(v.x * 7 + v.y * 5) * 0.1 + Math.cos(v.z * 8 - v.y * 3) * 0.08);
    at.setXYZ(i, v.x, v.y, v.z);
  }
  crown.computeVertexNormals();
  const trunk = new THREE.CylinderGeometry(0.07, 0.1, 1.4, detail > 0 ? 5 : 3, 1, true).translate(0, -1.4, 0).toNonIndexed();
  const paint = (g: THREE.BufferGeometry, tone: (y: number) => readonly [number, number, number]): THREE.BufferGeometry => {
    g.deleteAttribute('uv');
    const p = g.getAttribute('position');
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => tone(p.getY(i))).flat(), 3));
    return g;
  };
  // Más oscura por abajo, donde no le da el cielo.
  return mergeGeometries([paint(crown, (y) => { const l = 0.72 + (y + 1) * 0.2; return [l, l, l]; }), paint(trunk, () => [0.75, 0.6, 0.5])]);
}

/**
 * Lo que se ve de la calle más allá de los trozos con detalle: los árboles, en dos llamadas de dibujo, y de noche
 * el punto de luz de cada farola.
 */
/** Copas del fondo: las que ya salen de cerca se encogen hasta desaparecer. */
function farCrowns(edge: THREE.IUniform<number>): THREE.MeshStandardMaterial {
  const leaves = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  leaves.customProgramCacheKey = () => 'arboleda';
  leaves.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uEdge = edge;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uEdge;\nuniform vec4 uMistFocus;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (distance(instanceMatrix[3].xz, uMistFocus.xz) < uEdge) transformed *= 0.0;');
  };
  return leaves;
}

interface Planted {
  row: Float32Array;
  tone: Float32Array;
}

export class Distance {
  readonly root = new THREE.Group();
  private readonly cells = new Map<number, TreeDef[]>();
  /** Los de media distancia y los del fondo. */
  private readonly trees: readonly [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly glow: THREE.Points;
  private at: Vec2 = { x: Infinity, z: Infinity };
  /** Desde dónde empiezan los del fondo. */
  private readonly edge = { value: TREES_M };
  private readonly crowns = farCrowns(this.edge);
  private readonly making: Generator<void, void, void>;
  private grown = false;
  private readonly planted = new Map<TreeDef, Planted>();

  constructor(trees: readonly TreeDef[], lamps: readonly { x: number; y: number; z: number }[], private readonly ground: (x: number, z: number) => number, halo: THREE.Texture) {
    this.root.name = 'distance';
    for (const t of trees) {
      const key = this.key(Math.floor(t.x / CELL), Math.floor(t.z / CELL));
      const list = this.cells.get(key);
      if (list) list.push(t);
      else this.cells.set(key, [t]);
    }
    const leaves = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    leaves.onBeforeCompile = mist;
    this.trees = [new THREE.InstancedMesh(ball(1), leaves, MOST), new THREE.InstancedMesh(ball(0), leaves, MOST)];
    for (const mesh of this.trees) {
      mesh.count = 0;
      mesh.frustumCulled = false;
    }

    this.making = this.groves(trees);

    const points = new THREE.BufferGeometry();
    points.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(({ x, y, z }) => [x, y, z]), 3));
    // Las de cerca ya llevan su halo.
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uMistFocus: mistUniforms.uMistFocus, uMap: { value: halo }, uForce: { value: 0 }, uHigh: { value: 900 } },
      vertexShader: `uniform vec4 uMistFocus; uniform float uHigh; varying float vFar;
void main() {
  vec4 at = viewMatrix * vec4(position, 1.0);
  float off = distance(position.xz, uMistFocus.xz);
  vFar = smoothstep(82.0, 92.0, off) * (1.0 - smoothstep(${(MIST_END_M * 0.5).toFixed(1)}, ${(MIST_END_M * 0.9).toFixed(1)}, off));
  gl_Position = projectionMatrix * at;
  gl_PointSize = vFar > 0.0 ? clamp(uHigh * 4.2 / max(1.0, -at.z), 5.0 - 2.5 * smoothstep(500.0, 1500.0, off), 64.0) : 0.0;
  if (vFar <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
      fragmentShader: `uniform sampler2D uMap; uniform float uForce; varying float vFar;
void main() { gl_FragColor = vec4(vec3(1.0, 0.76, 0.45) * texture2D(uMap, gl_PointCoord).r * uForce * vFar, 1.0); }`,
    });
    this.glow = new THREE.Points(points, material);
    this.glow.frustumCulled = false;
    this.glow.visible = false;
    // Las del fondo se plantan con el juego en marcha; su sombreador se compila al cargar, con los demás.
    const crown = standIn(this.crowns, { many: true, tinted: true });
    crown.visible = false;
    this.root.add(...this.trees, this.glow, crown);
  }

  private key(i: number, j: number): number {
    return (j + 2048) * 4096 + i + 2048;
  }

  /** Planta los del fondo, cuadro a cuadro. */
  private *groves(trees: readonly TreeDef[]): Generator<void, void, void> {
    const plots = new Map<number, TreeDef[]>();
    trees.forEach((t, n) => {
      if (n % THIN) return;
      const key = this.key(Math.floor(t.x / GROVE_M), Math.floor(t.z / GROVE_M));
      const list = plots.get(key);
      if (list) list.push(t);
      else plots.set(key, [t]);
    });
    yield;
    const crown = new THREE.OctahedronGeometry(1);
    crown.deleteAttribute('uv');
    const [m, tone] = [new THREE.Matrix4(), new THREE.Color()];
    for (const list of plots.values()) {
      const mesh = new THREE.InstancedMesh(crown, this.crowns, list.length);
      for (let n = 0; n < list.length; n += 1) {
        const t = list[n]!;
        const [y, r, h, color] = CROWNS[t.kind];
        const s = t.size * 1.25;
        m.makeScale(r * s, h * s, r * s).setPosition(t.x, this.ground(t.x, t.z) + y * t.size, t.z);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, tone.set(color).multiplyScalar(0.78 + ((t.id * 37) % 30) / 100));
        if (n % 200 === 199) yield;
      }
      mesh.computeBoundingSphere();
      mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
      yield;
    }
  }

  /** Sigue plantando el fondo hasta la hora dicha. */
  grow(until: number): void {
    while (!this.grown && performance.now() < until) this.grown = this.making.next().done === true;
  }

  /** De noche, la fuerza de las farolas; `high`, los píxeles que mide de alto un metro a un metro. */
  shine(night: number, high: number): void {
    const { uniforms } = this.glow.material as THREE.ShaderMaterial;
    uniforms.uForce!.value = night * 1.5;
    uniforms.uHigh!.value = high;
    this.glow.visible = night > 0.05;
  }

  /** Vuelve a repartir los árboles si se ha andado un trecho. `detailed` dice dónde están ya los de verdad. */
  update(x: number, z: number, changed: boolean, detailed: (x: number, z: number) => boolean): void {
    if (!changed && Math.hypot(x - this.at.x, z - this.at.z) < STEP_M) return;
    this.at = { x, z };
    const [i, j, n] = [Math.floor(x / CELL), Math.floor(z / CELL), Math.ceil(TREES_M / CELL)];
    let count = 0;
    // Muchos árboles comparten trozo: se pregunta una vez por cada uno.
    const known = new Map<number, boolean>();
    const hidden = (t: Vec2): boolean => {
      const key = this.key(Math.floor(t.x / CHUNK_M), Math.floor(t.z / CHUNK_M));
      let is = known.get(key);
      if (is === undefined) known.set(key, is = detailed(t.x, t.z));
      return is;
    };
    const [rows, tones] = [this.trees.map((mesh) => mesh.instanceMatrix.array), this.trees.map((mesh) => this.tones(mesh).array)];
    let edge = TREES_M;
    for (const mesh of this.trees) mesh.count = 0;
    // Del centro hacia fuera: si no cupieran todos, faltarían los más lejanos.
    for (let ring = 0; ring <= n; ring += 1) for (let b = -ring; b <= ring; b += 1) for (let a = -ring; a <= ring; a += Math.abs(b) === ring ? 1 : Math.max(1, ring * 2)) {
      for (const t of this.cells.get(this.key(i + a, j + b)) ?? []) {
        const off = Math.hypot(t.x - x, t.z - z);
        if (count >= MOST) edge = Math.min(edge, off);
        if (off > edge || hidden(t)) continue;
        const far = off > PLAIN_M ? 1 : 0;
        const mesh = this.trees[far];
        const { row, tone } = this.plant(t);
        rows[far]!.set(row, mesh.count * 16);
        tones[far]!.set(tone, mesh.count * 3);
        mesh.count += 1;
        count += 1;
      }
    }
    this.edge.value = edge;
    for (const mesh of this.trees) {
      mesh.instanceMatrix.needsUpdate = true;
      this.tones(mesh).needsUpdate = true;
    }
  }

  private tones(mesh: THREE.InstancedMesh): THREE.InstancedBufferAttribute {
    return mesh.instanceColor ??= new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3).fill(1), 3);
  }

  /** Matriz y color de un árbol. No se mueven: se calculan la primera vez. */
  private plant(t: TreeDef): Planted {
    let made = this.planted.get(t);
    if (made) return made;
    const [y, r, h, color] = CROWNS[t.kind];
    const s = t.size;
    // El tronco mide dos medios altos: se estira hasta el suelo hundiendo lo que sobra.
    const turn = t.id * 2.4;
    const [c, d] = [Math.cos(turn) * r * s, Math.sin(turn) * r * s];
    const tone = new THREE.Color(color).multiplyScalar(0.85 + ((t.id * 37) % 30) / 100);
    made = { row: new Float32Array([c, 0, -d, 0, 0, Math.max(h, y / 2) * s, 0, 0, d, 0, c, 0, t.x, this.ground(t.x, t.z) + y * s, t.z, 1]), tone: new Float32Array(tone.toArray()) };
    this.planted.set(t, made);
    return made;
  }
}
