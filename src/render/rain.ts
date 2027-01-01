import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

/** Caja de lluvia alrededor de lo que se mira, en metros, y gotas que caben. */
const BOX = new THREE.Vector3(34, 20, 34);
const DROPS = 2600;
const LEAVES = 46;

/** Lluvia: hilos que caen en la gráfica dentro de una caja que sigue a la cámara. No cuesta nada en la CPU. */
export class Rain {
  readonly root = new THREE.Group();
  private readonly uniforms = {
    uAt: { value: new THREE.Vector3() },
    uFall: { value: 0 },
    uTint: { value: new THREE.Color() },
    uAmount: { value: 0 },
  };
  private readonly streaks: THREE.Mesh;

  constructor() {
    const rnd = mulberry32(77);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(Float32Array.from({ length: DROPS * 4 }, () => rnd()), 4));
    const material = new THREE.ShaderMaterial({
      name: 'Rain',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: this.uniforms,
      vertexShader: `
attribute vec4 drop;
uniform vec3 uAt;
uniform float uFall;
varying float vShine;
varying vec2 vAcross;
const vec3 box = vec3(${BOX.x.toFixed(1)}, ${BOX.y.toFixed(1)}, ${BOX.z.toFixed(1)});
void main() {
  vec3 slant = normalize(vec3(0.12, -1.0, 0.07));
  float speed = 15.0 + drop.w * 5.0;
  vec3 p = drop.xyz * box + slant * uFall * speed;
  // La caja se mueve con la cámara, pero cada gota sigue cayendo donde caía.
  p = mod(p - uAt + box * 0.5, box) - box * 0.5 + uAt;
  vec3 side = normalize(cross(slant, cameraPosition - p));
  p += side * position.x * (0.006 + 0.003 * drop.w) - slant * position.y * (0.42 + drop.w * 0.4);
  vShine = 0.35 + 0.65 * drop.w;
  vAcross = vec2(position.x, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: `
uniform vec3 uTint;
uniform float uAmount;
varying float vShine;
varying vec2 vAcross;
void main() {
  gl_FragColor = vec4(uTint, uAmount * vShine * 0.34 * (1.0 - abs(vAcross.x)) * (1.0 - vAcross.y));
  #include <colorspace_fragment>
}`,
    });
    this.streaks = new THREE.Mesh(geometry, material);
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 6;
    this.root.add(this.streaks);
    this.root.visible = false;
  }

  update(dt: number, at: THREE.Vector3, amount: number, light: THREE.Color): void {
    this.root.visible = amount > 0.01;
    this.uniforms.uAt.value.copy(at).y += BOX.y * 0.3;
    this.uniforms.uFall.value = (this.uniforms.uFall.value + dt) % 2000;
    this.uniforms.uAmount.value = amount;
    this.uniforms.uTint.value.copy(light).lerp(WHITE, 0.45);
    // Un chispeo son menos gotas, no gotas más claras.
    (this.streaks.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(DROPS * Math.min(1, 0.15 + amount));
  }
}

const WHITE = new THREE.Color(0xffffff);

/** Hojas sueltas que arrastra el viento cerca de quien mira. */
export class DriftingLeaves {
  readonly mesh: THREE.InstancedMesh;
  private readonly seeds: { x: number; z: number; a: number; s: number; high: number }[];
  private readonly at = new THREE.Object3D();

  constructor(private readonly ground: (x: number, z: number) => number, private readonly green: (x: number, z: number) => boolean) {
    const rnd = mulberry32(191);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.07, 0.04, 0.012, 0, 0, 0, 0.075, -0.04, 0.012, 0], 3));
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    shape.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), LEAVES);
    this.mesh.frustumCulled = false;
    this.seeds = Array.from({ length: LEAVES }, () => ({ x: 0, z: 0, a: rnd() * 6.3, s: 0.6 + rnd() * 0.9, high: rnd() }));
    const tones = [0x9a7a34, 0x7d5626, 0xb0933f, 0x6d7434, 0x8f5a2a];
    this.seeds.forEach((_, i) => this.mesh.setColorAt(i, new THREE.Color(tones[i % tones.length]!)));
    for (const s of this.seeds) s.x = Infinity;
  }

  /** `clock` es el del viento que mueve los árboles. Solo salen donde hay árboles o jardín a mano. */
  update(dt: number, clock: number, at: THREE.Vector3, wet: number): void {
    const gust = Math.max(0, Math.sin(clock * 0.31) * 0.6 + Math.sin(clock * 0.113 + 2) * 0.6 + 0.2) * (1 - wet);
    this.seeds.forEach((s, i) => {
      const [dx, dz] = [s.x - at.x, s.z - at.z];
      if (!(dx * dx + dz * dz < 24 * 24)) {
        // Vuelve a entrar por barlovento, y si ahí no hay verde espera a la siguiente vuelta.
        const turn = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * 17;
        const [x, z] = [at.x + Math.cos(turn) * r, at.z + Math.sin(turn) * r];
        s.x = this.green(x, z) ? x : Infinity;
        s.z = z;
      }
      if (s.x === Infinity) this.at.scale.setScalar(0);
      else {
        const push = gust * (1.1 + s.high * 1.6);
        s.x += push * dt * (0.9 + 0.3 * Math.sin(clock + s.a));
        s.z += push * dt * 0.55 * Math.sin(clock * 0.8 + s.a * 3);
        const lift = gust * s.high * (0.35 + 0.35 * Math.sin(clock * 2.1 + s.a));
        this.at.position.set(s.x, this.ground(s.x, s.z) + 0.03 + Math.max(0, lift) * 1.3, s.z);
        this.at.rotation.set(lift * 4 * Math.sin(clock * 3 + s.a), s.a + clock * push * 0.8, lift * 5);
        this.at.scale.setScalar(s.s);
      }
      this.at.updateMatrix();
      this.mesh.setMatrixAt(i, this.at.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
