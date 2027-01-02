import * as THREE from 'three';

/** De qué está hecho lo que recibe el disparo. */
export type Surface = 'stone' | 'wood' | 'metal' | 'glass' | 'earth';

const PUFFS = 460;
const SCRAPS = 90;
const HOLES = 72;
const STAINS = 28;
const TRACERS = 16;

const VERT = /* glsl */ `
attribute float size;
attribute vec4 tint;
varying vec4 vTint;
varying float vSeed;
uniform float uScale;
void main() {
  vTint = tint;
  vSeed = float(gl_VertexID) * 7.31;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  // La bocanada espesa se adelanta un poco: si no, el suelo la corta en rebanadas.
  if (tint.a < 0.0) mv.z += size * 0.3;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * uScale / gl_Position.w;
}`;
/**
 * Bocanada de borde irregular; con alfa > 1 es fuego o chispa: no recibe luz,
 * el borde se agita al consumirse y el centro sale más claro. Con alfa negativo
 * es humo espeso: cada bocanada se ilumina por arriba y se deshilacha al irse.
 */
const FRAG = /* glsl */ `
varying vec4 vTint;
varying float vSeed;
uniform vec3 uLight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
float lumps(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  bool hot = vTint.a > 1.0;
  float alpha = hot ? vTint.a - 1.0 : vTint.a;
  vec2 at = gl_PointCoord * 3.4 + vSeed + (hot ? vec2(0.0, alpha * 5.0) : vec2(0.0));
  float rough = lumps(at) * 0.65 + lumps(at * 2.3) * 0.35;
  float d = length(gl_PointCoord - 0.5) * 2.0 + (rough - 0.35) * (hot ? 0.75 : 0.5);
  float a = smoothstep(1.0, hot ? 0.55 : 0.3, d) * alpha;
  if (vTint.a < 0.0) {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    vec2 q = gl_PointCoord * 2.2 + vSeed;
    float n = lumps(q) * 0.5 + lumps(q * 2.3 + 5.0) * 0.3 + lumps(q * 5.1) * 0.2;
    // El relieve del ruido inclina la luz: sin él, muchas bocanadas juntas son una mancha.
    float below = lumps(q + vec2(0.0, 0.3)) * 0.6 + lumps(q * 2.3 + vec2(5.0, 5.5)) * 0.4;
    a = (1.0 - smoothstep(0.35, 0.85, length(c) + (0.5 - n) * 1.2)) * -vTint.a;
    if (a < 0.01) discard;
    float lit = clamp(0.8 - c.y * 0.45 + (n - below) * 1.5, 0.3, 1.3);
    gl_FragColor = vec4(vTint.rgb * uLight * lit, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (a < 0.01) discard;
  vec3 fire = vTint.rgb * mix(vec3(1.4, 1.7, 1.6), vec3(0.6, 0.26, 0.3), smoothstep(-0.05, 0.7, d));
  gl_FragColor = vec4(hot ? fire : vTint.rgb * uLight, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Puff { life: number; ttl: number; vx: number; vy: number; vz: number; grow: number; size: number; alpha: number; hot: boolean; thick: boolean; drag: number; fall: number }
interface Scrap {
  at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Euler; spin: THREE.Vector3; size: THREE.Vector3; ttl: number; ground: number; rest: boolean;
}
interface Mark { owner: THREE.Object3D | null; matrix: THREE.Matrix4; shown: boolean; grow: number; size: number }

/** Mancha pintada en un lienzo; se usa como agujero de bala o como sangre. */
function blot(kind: 'hole' | 'stain'): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const spot = (x: number, y: number, r: number, inner: string, outer: string): void => {
    const fill = g.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, inner);
    fill.addColorStop(kind === 'hole' ? 0.55 : 0.82, inner);
    fill.addColorStop(1, outer);
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
  };
  if (kind === 'hole') {
    // Desconchado claro alrededor y agujero oscuro en el centro.
    for (let i = 0; i < 7; i += 1) spot(32 + Math.cos(i * 2.4) * 11, 32 + Math.sin(i * 2.4) * 11, 13, 'rgba(196,186,170,0.75)', 'rgba(196,186,170,0)');
    spot(32, 32, 13, 'rgba(28,25,23,1)', 'rgba(28,25,23,0)');
  } else {
    spot(32, 32, 21, 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)');
    for (let i = 0; i < 9; i += 1) spot(32 + Math.cos(i * 2.1) * (13 + (i % 3) * 5), 32 + Math.sin(i * 2.1) * (13 + (i % 3) * 5), 5 + (i % 4) * 2.5, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const FORWARD = new THREE.Vector3(0, 0, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

function onScreen(object: THREE.Object3D | null): boolean {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

/**
 * Efectos de las armas con reservas fijas: humo y chispas en una nube de
 * puntos, vainas y esquirlas en una malla instanciada y marcas en otras dos.
 * Nada se crea al disparar, así no hay tirones.
 */
export class GunFx {
  readonly root = new THREE.Group();
  private readonly puffs: Puff[] = [];
  private readonly points: THREE.Points;
  private readonly positions = new Float32Array(PUFFS * 3);
  private readonly tints = new Float32Array(PUFFS * 4);
  private readonly sizes = new Float32Array(PUFFS);
  private nextPuff = 0;
  private readonly scraps: Scrap[] = [];
  private readonly scrapMesh: THREE.InstancedMesh;
  private nextScrap = 0;
  private readonly holes: THREE.InstancedMesh;
  private readonly holeMarks: Mark[] = [];
  private nextHole = 0;
  private readonly stains: THREE.InstancedMesh;
  private readonly stainMarks: Mark[] = [];
  private nextStain = 0;
  private readonly tracers: { mesh: THREE.Mesh; from: THREE.Vector3; dir: THREE.Vector3; length: number; gone: number }[] = [];
  private nextTracer = 0;
  private readonly flash: THREE.Group;
  private readonly light = new THREE.PointLight(0xffb45e, 0, 9, 1.6);
  private flashTime = 0;
  private daylight = 1;
  private readonly uniforms = { uScale: { value: 1000 }, uLight: { value: new THREE.Color(1, 1, 1) } };
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private readonly smokeTint = new THREE.Color();
  private readonly m2 = new THREE.Vector3();

  constructor(private readonly groundAt: (x: number, z: number, y: number) => number) {
    this.root.name = 'gunfx';
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('tint', new THREE.BufferAttribute(this.tints, 4));
    geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    for (let i = 0; i < PUFFS; i += 1) this.puffs.push({ life: 1, ttl: 0, vx: 0, vy: 0, vz: 0, grow: 0, size: 0, alpha: 0, hot: false, thick: false, drag: 0, fall: 0 });

    this.scrapMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.25 }), SCRAPS);
    for (let i = 0; i < SCRAPS; i += 1) {
      this.scraps.push({ at: new THREE.Vector3(), speed: new THREE.Vector3(), turn: new THREE.Euler(), spin: new THREE.Vector3(), size: new THREE.Vector3(), ttl: 0, ground: 0, rest: true });
      this.scrapMesh.setMatrixAt(i, HIDDEN);
      this.scrapMesh.setColorAt(i, this.color.set(0xffffff));
    }
    this.holes = this.decals(HOLES, blot('hole'), this.holeMarks);
    this.stains = this.decals(STAINS, blot('stain'), this.stainMarks);
    for (let i = 0; i < STAINS; i += 1) this.stains.setColorAt(i, this.color.set(0x4d0f0c));

    const hot = (opacity: number, tone: readonly [number, number, number]): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
      color: new THREE.Color(...tone), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, fog: false,
    });
    const beam = new THREE.BoxGeometry(0.018, 0.018, 1);
    const streak = hot(0.55, [1.6, 1.05, 0.5]);
    for (let i = 0; i < TRACERS; i += 1) {
      const mesh = new THREE.Mesh(beam, streak);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.tracers.push({ mesh, from: new THREE.Vector3(), dir: new THREE.Vector3(), length: 0, gone: 0 });
      this.root.add(mesh);
    }
    // Fogonazo: tres hojas cruzadas en punta y un núcleo.
    this.flash = new THREE.Group();
    const petal = new THREE.BufferGeometry();
    petal.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.055, 0, 0.09, 0, 0, 0.34, 0, 0, 0, 0, 0, 0.34, -0.055, 0, 0.09], 3));
    const fire = hot(0.8, [2.2, 1.05, 0.3]);
    for (let i = 0; i < 3; i += 1) {
      const mesh = new THREE.Mesh(petal, fire);
      mesh.rotation.z = (i * Math.PI) / 3;
      this.flash.add(mesh);
    }
    this.flash.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.05), fire));
    this.flash.visible = false;
    this.root.add(this.points, this.scrapMesh, this.holes, this.stains, this.flash, this.light);
    this.scrapMesh.frustumCulled = false;
  }

  private decals(count: number, map: THREE.Texture, marks: Mark[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
      map, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }), count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.receiveShadow = true;
    for (let i = 0; i < count; i += 1) {
      mesh.setMatrixAt(i, HIDDEN);
      marks.push({ owner: null, matrix: new THREE.Matrix4(), shown: false, grow: 1, size: 0 });
    }
    return mesh;
  }

  private puff(at: THREE.Vector3, color: number | THREE.Color, options: Partial<Puff> & { ttl: number; size: number; alpha: number }): void {
    const i = this.nextPuff;
    this.nextPuff = (i + 1) % PUFFS;
    Object.assign(this.puffs[i]!, { life: 0, vx: 0, vy: 0, vz: 0, grow: 0, hot: false, thick: false, drag: 3, fall: 0 }, options);
    this.color.set(color);
    this.positions.set([at.x, at.y, at.z], i * 3);
    this.tints.set([this.color.r, this.color.g, this.color.b, 0], i * 4);
  }

  private scrap(at: THREE.Vector3, vx: number, vy: number, vz: number, size: readonly [number, number, number], color: number | THREE.Color, ttl: number): void {
    const i = this.nextScrap;
    this.nextScrap = (i + 1) % SCRAPS;
    const scrap = this.scraps[i]!;
    scrap.at.copy(at);
    scrap.speed.set(vx, vy, vz);
    scrap.turn.set(rand(0, 6), rand(0, 6), 0);
    scrap.spin.set(rand(-18, 18), rand(-18, 18), rand(-9, 9));
    scrap.size.set(...size);
    scrap.ttl = ttl;
    scrap.rest = false;
    scrap.ground = this.groundAt(at.x, at.z, at.y);
    this.scrapMesh.setColorAt(i, this.color.set(color));
    if (this.scrapMesh.instanceColor) this.scrapMesh.instanceColor.needsUpdate = true;
  }

  /** Fogonazo, luz y humo en la boca; `power` 1 = pistola. */
  shot(muzzle: THREE.Vector3, dx: number, dz: number, power: number): void {
    this.v.set(dx, 0, dz).normalize();
    this.flash.position.copy(muzzle);
    this.flash.quaternion.setFromUnitVectors(FORWARD, this.v);
    this.flash.rotateZ(rand(0, 3));
    this.flash.scale.setScalar((0.75 + 0.45 * Math.min(2, power)) * rand(0.8, 1.15));
    this.flash.visible = true;
    this.flashTime = 0.045;
    this.light.position.copy(muzzle).addScaledVector(this.v, 0.25);
    // De día el fogonazo apenas ilumina.
    this.light.intensity = (7 + power * 4) * (1.15 - this.daylight);
    const count = Math.round(2 + power * 2);
    for (let i = 0; i < count; i += 1) {
      const push = rand(0.6, 2.2);
      this.puff(muzzle, 0xb9b4ac, {
        ttl: rand(0.5, 1), size: rand(0.06, 0.12), grow: rand(0.25, 0.45), alpha: 0.2, vx: this.v.x * push + rand(-0.2, 0.2), vy: rand(0.1, 0.5), vz: this.v.z * push + rand(-0.2, 0.2),
      });
    }
  }

  /** Vaina que salta a la derecha del arma. */
  casing(at: THREE.Vector3, dx: number, dz: number, shell: boolean): void {
    const push = rand(1.2, 2);
    const back = rand(-0.5, 0.1);
    this.scrap(at, -dz * push + dx * back, rand(1.4, 2.2), dx * push + dz * back, shell ? [0.021, 0.021, 0.062] : [0.0105, 0.0105, 0.025], shell ? 0x9c2b22 : 0xd2a745, 14);
  }

  /** Cargador vacío que cae al suelo. */
  magazine(at: THREE.Vector3): void {
    this.scrap(at, rand(-0.2, 0.2), -0.4, rand(-0.2, 0.2), [0.024, 0.034, 0.12], 0x2c2f33, 14);
  }

  /** Trazo de la bala: corre desde la boca hasta el impacto. */
  tracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const tracer = this.tracers[this.nextTracer]!;
    this.nextTracer = (this.nextTracer + 1) % TRACERS;
    tracer.dir.subVectors(to, from);
    tracer.length = tracer.dir.length();
    if (tracer.length < 0.8) return;
    tracer.dir.divideScalar(tracer.length);
    tracer.from.copy(from);
    tracer.gone = 0.3;
    tracer.mesh.quaternion.setFromUnitVectors(FORWARD, tracer.dir);
    tracer.mesh.visible = true;
  }

  /** Impacto en el mundo. `owner` decide si se ve la marca (muros que se ocultan). */
  impact(at: THREE.Vector3, normal: THREE.Vector3, surface: Surface, color: THREE.Color, owner: THREE.Object3D | null): void {
    const out = (k: number, spread: number): [number, number, number] => [
      normal.x * k + rand(-spread, spread), normal.y * k + rand(0, spread), normal.z * k + rand(-spread, spread),
    ];
    if (surface === 'metal' || surface === 'glass') {
      for (let i = 0; i < 7; i += 1) {
        const [vx, vy, vz] = out(rand(1.5, 4), 1.8);
        this.puff(at, surface === 'metal' ? new THREE.Color(5, 3, 1.2) : 0xdfeef2, { ttl: rand(0.12, 0.32), size: rand(0.012, 0.028), alpha: 1, hot: surface === 'metal', vx, vy, vz, fall: 9, drag: 1 });
      }
    } else {
      const dust = this.color.copy(color).lerp(new THREE.Color(0xcfc4b0), surface === 'stone' ? 0.45 : 0.1).clone();
      for (let i = 0; i < 6; i += 1) {
        const [vx, vy, vz] = out(rand(0.4, 1.9), 0.45);
        this.puff(at, dust, { ttl: rand(0.45, 1), size: rand(0.05, 0.1), grow: rand(0.3, 0.6), alpha: 0.5, vx, vy, vz, fall: 0.5 });
      }
      for (let i = 0; i < 4; i += 1) {
        const [vx, vy, vz] = out(rand(1, 2.6), 0.9);
        const size = rand(0.01, 0.024);
        this.scrap(at, vx, vy, vz, surface === 'wood' ? [size * 0.5, size * 0.5, size * 2.4] : [size, size * 0.8, size], dust, rand(3, 6));
      }
    }
    if (!owner) return;
    this.mark(this.holes, this.holeMarks, this.nextHole, at, normal, rand(0.075, 0.105), owner, 1);
    this.nextHole = (this.nextHole + 1) % HOLES;
  }

  /** Agua que salta, sobre todo hacia `dx, dz`. `power` 1 = una pisada fuerte. */
  splash(at: THREE.Vector3, power: number, dx = 0, dz = 0): void {
    const n = Math.min(20, Math.round(5 + power * 5));
    for (let i = 0; i < n; i += 1) {
      const turn = rand(0, Math.PI * 2);
      const out = rand(0.3, 1.1) * (0.6 + power * 0.5);
      this.puff(at, 0xc9dcdf, { ttl: rand(0.3, 0.6) + power * 0.06, size: rand(0.02, 0.05) * (0.8 + power * 0.3), alpha: 0.85, vx: dx + Math.cos(turn) * out, vy: rand(1, 2.1) * (0.6 + power * 0.45), vz: dz + Math.sin(turn) * out, fall: 9, drag: 0.8 });
    }
    // El polvo de agua que queda en el aire.
    if (power > 0.8) for (let i = 0; i < 3; i += 1) this.puff(at, 0xd5e2e4, { ttl: rand(0.4, 0.8), size: 0.14 + power * 0.05, grow: 0.35 + power * 0.3, alpha: 0.14 + power * 0.07, vx: dx * 0.7 + rand(-0.6, 0.6), vy: rand(0.4, 1), vz: dz * 0.7 + rand(-0.6, 0.6), fall: 1.2 });
  }

  /** Una gota que cae de la ropa mojada. */
  drip(at: THREE.Vector3): void {
    this.puff(at, 0xc9dcdf, { ttl: 0.34, size: rand(0.016, 0.026), alpha: 0.8, vx: rand(-0.1, 0.1), vy: -0.3, vz: rand(-0.1, 0.1), fall: 9, drag: 0.2 });
  }

  /** Esquirlas de una luna o un faro. */
  shatter(at: THREE.Vector3, normal: THREE.Vector3, count = 16): void {
    for (let i = 0; i < count; i += 1) {
      const size = rand(0.012, 0.04);
      this.scrap(this.m2.copy(at).add(this.v.set(rand(-0.25, 0.25), rand(-0.12, 0.12), rand(-0.25, 0.25))), normal.x * rand(0.2, 1.8) + rand(-0.7, 0.7), rand(0, 1.4), normal.z * rand(0.2, 1.8) + rand(-0.7, 0.7), [size, 0.005, size * rand(0.5, 1)], 0xc4d8da, rand(8, 14));
    }
  }

  /** Bocanada de humo; `dark` va de 0 (vapor) a 1 (goma quemada). */
  smoke(at: THREE.Vector3, dark: number, size = 1): void {
    this.puff(at, this.smokeTint.setScalar(0.62 - dark * 0.57), {
      ttl: rand(1.6, 2.8), size: rand(0.16, 0.3) * size, grow: rand(0.6, 1.1) * size, alpha: 0.24 + dark * 0.5, vx: rand(-0.2, 0.35), vy: rand(0.8, 1.5), vz: rand(-0.2, 0.2), drag: 0.5,
    });
  }

  /** Goma quemada: nace pegada al suelo, se hincha deprisa y se queda flotando. `vx` y `vz`, lo que arrastra el coche. */
  rubber(at: THREE.Vector3, color: number | null, force: number, vx: number, vz: number): void {
    this.smokeTint.set(color ?? 0xcfcdc8);
    this.smokeTint.multiplyScalar(rand(0.72, 1.08));
    this.puff(at, this.smokeTint, {
      ttl: rand(1.2, 2.8) * (0.7 + force * 0.6), size: rand(0.25, 0.5), grow: rand(1.4, 3) * (0.5 + force * 0.6), alpha: (color === null ? 0.8 : 0.95) * (0.35 + force * 0.65), thick: true,
      vx: vx + rand(-1.5, 1.5), vy: rand(0.35, 1.5), vz: vz + rand(-1.5, 1.5), drag: 1.5,
    });
  }

  /** Fogonazo del escape: una lengua corta que sale hacia atrás. */
  backfire(at: THREE.Vector3, dx: number, dz: number, carX: number, carZ: number): void {
    for (let i = 0; i < 4; i += 1) {
      this.puff(at, this.smokeTint.setRGB(rand(1.6, 2.4), rand(0.45, 0.9), i === 0 ? 1.2 : 0.12), {
        ttl: rand(0.07, 0.16), size: rand(0.12, 0.2) * (1 - i * 0.12), grow: -0.06, alpha: 1, hot: true, vx: carX + dx * rand(1.5, 4.5), vy: rand(0, 0.4), vz: carZ + dz * rand(1.5, 4.5), drag: 2,
      });
    }
    this.light.position.copy(at).setY(at.y + 0.2);
    this.light.intensity = Math.max(this.light.intensity, 6 * (1.15 - this.daylight * 0.7));
  }

  /** Llama y su resplandor. */
  flame(at: THREE.Vector3, size = 1): void {
    this.puff(at, this.smokeTint.setRGB(rand(1.7, 2.5), rand(0.3, 0.55), 0.05), {
      ttl: rand(0.45, 0.95), size: rand(0.42, 0.75) * size, grow: -0.3 * size, alpha: 1, hot: true, vx: rand(-0.25, 0.25), vy: rand(1.5, 2.8), vz: rand(-0.25, 0.25), drag: 0.8,
    });
    this.light.position.copy(at).setY(at.y + 0.5);
    this.light.intensity = Math.max(this.light.intensity, rand(7, 12) * size * (1.15 - this.daylight * 0.6));
  }

  /** Explosión: bola de fuego, humo negro y trozos por el aire. */
  blast(at: THREE.Vector3): void {
    for (let i = 0; i < 34; i += 1) {
      const a = rand(0, Math.PI * 2);
      const push = rand(1, 6);
      this.v.set(at.x + rand(-0.9, 0.9), at.y + rand(-0.3, 0.7), at.z + rand(-0.9, 0.9));
      this.puff(this.v, this.smokeTint.setRGB(rand(1.9, 3.2), rand(0.32, 0.65), 0.05), { ttl: rand(0.45, 1), size: rand(0.6, 1.3), grow: rand(0.8, 2), alpha: 1, hot: true, vx: Math.cos(a) * push, vy: rand(0.5, 5), vz: Math.sin(a) * push, drag: 3 });
    }
    for (let i = 0; i < 26; i += 1) {
      const a = rand(0, Math.PI * 2);
      const push = rand(0.4, 3);
      this.puff(at, 0x171412, { ttl: rand(2, 4), size: rand(0.5, 1), grow: rand(0.6, 1.2), alpha: 0.5, vx: Math.cos(a) * push, vy: rand(1, 3.4), vz: Math.sin(a) * push, drag: 1 });
    }
    for (let i = 0; i < 26; i += 1) {
      const a = rand(0, Math.PI * 2);
      const push = rand(2, 7);
      const size = rand(0.03, 0.13);
      this.scrap(at, Math.cos(a) * push, rand(2.5, 7), Math.sin(a) * push, [size, 0.012, size * rand(0.5, 1.6)], i % 3 === 0 ? 0x2f5668 : 0x1c1a19, rand(12, 20));
    }
    this.light.position.copy(at).setY(at.y + 1);
    this.light.intensity = 90;
  }

  /** Salpicadura y gotas en el suelo, en la dirección del golpe. */
  blood(at: THREE.Vector3, dx: number, dz: number, amount: number): void {
    for (let i = 0; i < Math.round(4 + amount * 5); i += 1) {
      const push = rand(0.3, 2.2);
      this.puff(at, 0x5e120e, {
        ttl: rand(0.25, 0.5), size: rand(0.02, 0.06), grow: 0.12, alpha: 0.8, vx: dx * push + rand(-0.5, 0.5), vy: rand(-0.2, 1), vz: dz * push + rand(-0.5, 0.5), fall: 7, drag: 1,
      });
    }
    this.v.set(at.x + dx * rand(0.3, 0.9), 0, at.z + dz * rand(0.3, 0.9));
    this.pool(this.v.x, this.v.z, at.y, rand(0.12, 0.26), 1);
  }

  /** Charco; con `grow` 0 se extiende poco a poco. */
  pool(x: number, z: number, y: number, size: number, grow = 0): void {
    const at = new THREE.Vector3(x, this.groundAt(x, z, y) + 0.012, z);
    const step = 0.2;
    const normal = new THREE.Vector3(
      this.groundAt(x - step, z, y) - this.groundAt(x + step, z, y), step * 2, this.groundAt(x, z - step, y) - this.groundAt(x, z + step, y),
    ).normalize();
    this.mark(this.stains, this.stainMarks, this.nextStain, at, normal, size, this.root, grow);
    this.nextStain = (this.nextStain + 1) % STAINS;
  }

  private mark(mesh: THREE.InstancedMesh, marks: Mark[], i: number, at: THREE.Vector3, normal: THREE.Vector3, size: number, owner: THREE.Object3D, grow: number): void {
    const mark = marks[i]!;
    this.q.setFromUnitVectors(FORWARD, normal).multiply(new THREE.Quaternion().setFromAxisAngle(FORWARD, rand(0, 6)));
    mark.matrix.compose(this.v.copy(at).addScaledVector(normal, 0.006), this.q, this.s.set(size, size, size));
    mark.owner = owner;
    mark.shown = true;
    mark.grow = grow;
    mark.size = size;
    mesh.setMatrixAt(i, grow < 1 ? HIDDEN : mark.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private updateMarks(mesh: THREE.InstancedMesh, marks: Mark[], dt: number): void {
    marks.forEach((mark, i) => {
      if (!mark.owner) return;
      const shown = onScreen(mark.owner);
      if (shown === mark.shown && mark.grow >= 1) return;
      mark.shown = shown;
      mark.grow = Math.min(1, mark.grow + dt / 5);
      this.m.copy(mark.matrix).scale(this.s.setScalar(Math.sqrt(mark.grow)));
      mesh.setMatrixAt(i, shown ? this.m : HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** `daylight` 0..1 oscurece el humo de noche; `scale` = alto en px / tan(fov/2). */
  update(dt: number, scale: number, daylight: number): void {
    this.daylight = daylight;
    this.uniforms.uScale.value = scale;
    this.uniforms.uLight.value.setScalar(0.12 + daylight * 0.75);
    this.flashTime -= dt;
    if (this.flashTime <= 0) this.flash.visible = false;
    this.light.intensity *= Math.exp(-32 * dt);
    if (this.light.intensity < 0.05) this.light.intensity = 0;

    let live = false;
    this.puffs.forEach((p, i) => {
      if (p.life >= 1) return;
      live = true;
      p.life = Math.min(1, p.life + dt / p.ttl);
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow - p.fall * dt;
      const o = i * 3;
      this.positions[o] = this.positions[o]! + p.vx * dt;
      this.positions[o + 1] = this.positions[o + 1]! + p.vy * dt;
      this.positions[o + 2] = this.positions[o + 2]! + p.vz * dt;
      this.sizes[i] = p.life >= 1 ? 0 : p.size + p.grow * Math.sqrt(p.life);
      const fade = (1 - p.life) * p.alpha;
      // El espeso no brota de golpe: coge cuerpo en el primer décimo de su vida.
      this.tints[i * 4 + 3] = p.hot ? 1 + fade : p.thick ? -fade * Math.min(1, p.life * 10) : fade;
    });
    this.points.visible = live;
    if (live) for (const name of ['position', 'tint', 'size']) this.points.geometry.getAttribute(name).needsUpdate = true;

    let moved = false;
    this.scraps.forEach((s, i) => {
      if (s.ttl <= 0) return;
      s.ttl -= dt;
      if (s.rest && s.ttl > 0) return;
      moved = true;
      if (!s.rest) {
        s.speed.y -= 9.8 * dt;
        s.at.addScaledVector(s.speed, dt);
        s.turn.x += s.spin.x * dt;
        s.turn.y += s.spin.y * dt;
        s.ground = this.groundAt(s.at.x, s.at.z, s.at.y);
        if (s.at.y < s.ground + s.size.x / 2 && s.speed.y < 0) {
          s.at.y = s.ground + s.size.x / 2;
          s.speed.set(s.speed.x * 0.5, -s.speed.y * 0.32, s.speed.z * 0.5);
          s.spin.multiplyScalar(0.5);
          if (s.speed.y < 0.35) {
            s.rest = true;
            s.turn.set(0, s.turn.y, 0);
          }
        }
      }
      this.m.compose(s.at, this.q.setFromEuler(s.turn), s.size);
      this.scrapMesh.setMatrixAt(i, s.ttl > 0 ? this.m : HIDDEN);
    });
    if (moved) this.scrapMesh.instanceMatrix.needsUpdate = true;

    for (const t of this.tracers) {
      if (!t.mesh.visible) continue;
      t.gone += dt * 95;
      const tail = Math.min(2.4, t.length * 0.5);
      if (t.gone - tail > t.length) {
        t.mesh.visible = false;
        continue;
      }
      const a = Math.max(0.1, t.gone - tail);
      const b = Math.min(t.length, t.gone);
      t.mesh.visible = b > a || t.gone < t.length;
      t.mesh.scale.set(1, 1, Math.max(0.01, b - a));
      t.mesh.position.copy(t.from).addScaledVector(t.dir, (a + b) / 2);
    }
    this.updateMarks(this.holes, this.holeMarks, dt);
    this.updateMarks(this.stains, this.stainMarks, dt);
  }
}
