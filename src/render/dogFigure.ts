import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Medidas y pelaje de cada raza. `tall` es la alzada hasta la cruz. */
export interface Breed {
  /** Con artículo, como se diría en la calle. */
  name: string;
  tall: number;
  /** Largo respecto a la alzada, grosor del cuerpo y largo del hocico. */
  long: number;
  stout: number;
  snout: number;
  ears: 'floppy' | 'prick' | 'bat' | 'long';
  tail: 'up' | 'curl' | 'low' | 'stub';
  coat: number;
  /** Pecho, morro y pies. */
  pale: number;
  /** Segundo color, y cómo se reparte: a manchas, en el lomo, a motas o de collar. */
  patch?: number;
  marks?: 'patches' | 'saddle' | 'spots' | 'collie';
  /** Hocico oscuro. */
  mask?: number;
  /** Tamaño de la cabeza y hondura del cuerpo, respecto a lo normal. */
  head?: number;
  deep?: number;
  /** Pelo largo, o rizado con pompones. */
  fur?: 'long' | 'curly';
}
export const BREEDS: readonly Breed[] = [
  { name: 'un sabueso', tall: 0.38, long: 1.12, stout: 1.1, snout: 1, ears: 'long', tail: 'up', coat: 0xa56a35, pale: 0xeee3cf, patch: 0x4b3527, marks: 'saddle' },
  { name: 'un labrador', tall: 0.55, long: 1.08, stout: 1.15, snout: 1, ears: 'floppy', tail: 'low', coat: 0xc7a473, pale: 0xe3d2ae },
  { name: 'un labrador negro', tall: 0.55, long: 1.08, stout: 1.15, snout: 1, ears: 'floppy', tail: 'low', coat: 0x26221f, pale: 0x37312c },
  { name: 'un pastor alemán', tall: 0.6, long: 1.16, stout: 0.98, snout: 1.2, ears: 'prick', tail: 'low', coat: 0xa8713a, pale: 0xc79a62, patch: 0x2a2320, marks: 'saddle', mask: 0x2a2320 },
  { name: 'un galgo', tall: 0.66, long: 1.02, stout: 0.66, snout: 1.5, ears: 'floppy', tail: 'low', coat: 0xa79c8d, pale: 0xd9d0c0, head: 0.82 },
  { name: 'un galgo', tall: 0.64, long: 1.02, stout: 0.66, snout: 1.5, ears: 'floppy', tail: 'low', coat: 0xc08a4c, pale: 0xefe4cf, head: 0.82 },
  { name: 'un bulldog francés', tall: 0.29, long: 1.1, stout: 1.65, snout: 0.3, ears: 'bat', tail: 'stub', coat: 0x4c4540, pale: 0xe6e0d4, head: 1.35, deep: 1.25 },
  { name: 'un teckel', tall: 0.23, long: 2.05, stout: 1.4, snout: 1.35, ears: 'long', tail: 'low', coat: 0x5a2f1b, pale: 0xa9622e, head: 1.12, deep: 1.35 },
  { name: 'un mastín', tall: 0.76, long: 1.14, stout: 1.3, snout: 0.95, ears: 'floppy', tail: 'low', coat: 0xb98d5a, pale: 0xd8bd8e, mask: 0x3b2d25, head: 1.12, deep: 1.12 },
  { name: 'un caniche', tall: 0.36, long: 0.98, stout: 0.95, snout: 1.1, ears: 'long', tail: 'up', coat: 0xf1ece2, pale: 0xf1ece2, fur: 'curly' },
  { name: 'un caniche', tall: 0.33, long: 0.98, stout: 0.95, snout: 1.1, ears: 'long', tail: 'up', coat: 0x9a5f3a, pale: 0x9a5f3a, fur: 'curly' },
  { name: 'un dálmata', tall: 0.57, long: 1.06, stout: 0.95, snout: 1.1, ears: 'floppy', tail: 'low', coat: 0xf4f0e8, pale: 0xf4f0e8, patch: 0x1f1c1b, marks: 'spots' },
  { name: 'un border collie', tall: 0.5, long: 1.12, stout: 1.05, snout: 1.05, ears: 'floppy', tail: 'low', coat: 0x24211f, pale: 0xf4f0e8, patch: 0xf4f0e8, marks: 'collie', fur: 'long' },
  { name: 'un yorkshire', tall: 0.23, long: 1.2, stout: 1.15, snout: 0.7, ears: 'prick', tail: 'up', coat: 0x5c6068, pale: 0xc08a4a, head: 1.3, deep: 1.1, fur: 'long' },
  { name: 'un podenco', tall: 0.52, long: 1.04, stout: 0.8, snout: 1.35, ears: 'bat', tail: 'curl', coat: 0xb8693a, pale: 0xf3ead9 },
  { name: 'un husky', tall: 0.56, long: 1.1, stout: 0.92, snout: 1, ears: 'prick', tail: 'curl', coat: 0x5b626b, pale: 0xf2f0ea, fur: 'long' },
  { name: 'un perro de aguas', tall: 0.45, long: 1.05, stout: 1.12, snout: 0.85, ears: 'floppy', tail: 'stub', coat: 0x3a2a22, pale: 0x4a372c, fur: 'curly' },
  { name: 'un ratonero', tall: 0.31, long: 1.05, stout: 0.95, snout: 0.95, ears: 'prick', tail: 'up', coat: 0xf3eee2, pale: 0xf3eee2, patch: 0x3a2a20, marks: 'patches' },
  { name: 'un mestizo', tall: 0.42, long: 1.12, stout: 1, snout: 1, ears: 'floppy', tail: 'curl', coat: 0xc8a271, pale: 0xefe3cb, patch: 0x7a5434, marks: 'patches' },
];
/** Raza del perro de cada vecino: siempre la misma. */
export const breedOf = (who: number): Breed => BREEDS[Math.floor((((who * 0.6180339887) % 1) + 1) % 1 * BREEDS.length)]!;

/** Mechones: mueve cada vértice hacia fuera o hacia dentro según dónde está, sin abrir las costuras. */
function ruffle(g: THREE.BufferGeometry, by: number, grain: number): THREE.BufferGeometry {
  const at = g.attributes.position!;
  const normal = g.attributes.normal!;
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const wave = Math.sin(x * grain + 1.3) * Math.sin(y * grain * 1.1 + 0.4) + Math.sin(z * grain * 0.9 + x * grain * 0.7);
    at.setXYZ(i, x + normal.getX(i) * wave * by, y + normal.getY(i) * wave * by, z + normal.getZ(i) * wave * by);
  }
  g.computeVertexNormals();
  return g;
}

/** Corte del cuerpo: a lo largo, altura y radios. */
type Ring = readonly [z: number, y: number, rx: number, ry: number];
const SIDES = 12;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const TURN = new THREE.Quaternion();

/** Huesos, en el orden de `skinIndex`. */
const PARTS = ['body', 'neck', 'head', 'tail', 'foreL', 'foreR', 'wristL', 'wristR', 'thighL', 'thighR', 'shankL', 'shankR', 'heelL', 'heelR'] as const;
type Part = (typeof PARTS)[number];

/** Dos articulaciones en el plano del cuerpo: ángulos para llegar de (0,0) a (z,y). */
function reach(z: number, y: number, a: number, b: number, bend: 1 | -1): [number, number] {
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, Math.hypot(z, y)));
  // Cero es colgando hacia abajo; girar en positivo lleva la pata hacia atrás.
  const line = Math.atan2(-z, -y);
  const first = line - bend * Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const inner = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  return [first, bend * inner];
}

export interface DogPose {
  /** Zancada: fase, amplitud de 0 a 1 y si va al galope. */
  phase: number;
  go: number;
  run: number;
  /** Sentado, de 0 a 1, y tumbado (además de sentado). */
  sit: number;
  lie: number;
  /** Olisqueando el suelo. */
  sniff: number;
  headYaw: number;
  headPitch: number;
  wag: number;
}

/** La malla de cada raza se hace una vez y la comparten todos los suyos. */
const MODELS = new Map<Breed, THREE.BufferGeometry>();

/** Perro de una pieza con huesos: patas que pisan el suelo, hocico, orejas y rabo. */
export class DogFigure {
  readonly root = new THREE.Group();
  private readonly bones = {} as Record<Part, THREE.Bone>;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly span: number;
  private readonly fore: readonly [number, number];
  private readonly hind: readonly [number, number, number];
  private readonly paw: number;
  private readonly half: number;
  private readonly collar = new THREE.Vector3();

  constructor(readonly breed: Breed, material: THREE.Material) {
    const { tall: t, long, stout, snout, ears, tail, coat, pale, patch, marks, mask, fur, head = 1, deep = 1 } = breed;
    const L = t * long;
    this.span = L * 0.68;
    this.fore = [t * 0.36, t * 0.36];
    this.hind = [t * 0.3, t * 0.31, t * 0.21];
    this.paw = t * 0.045;
    this.half = t * 0.115 * stout;
    const S = this.span;
    const w = t * 0.17 * stout;

    for (const name of PARTS) {
      const bone = new THREE.Bone();
      bone.name = name;
      this.bones[name] = bone;
    }
    const { body } = this.bones;
    const link = (parent: THREE.Object3D, child: Part, x: number, y: number, z: number): void => {
      this.bones[child].position.set(x, y, z);
      parent.add(this.bones[child]);
    };
    this.root.add(body);
    link(body, 'neck', 0, t * 0.07, S + t * 0.02);
    link(this.bones.neck, 'head', 0, 0, t * 0.47);
    link(body, 'tail', 0, t * 0.13, -L * 0.17);
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      link(body, `fore${side}`, s * this.half, -t * 0.03, S);
      link(this.bones[`fore${side}`], `wrist${side}`, 0, -this.fore[0], 0);
      link(body, `thigh${side}`, s * this.half * 0.95, 0, 0);
      link(this.bones[`thigh${side}`], `shank${side}`, 0, -this.hind[0], 0);
      link(this.bones[`shank${side}`], `heel${side}`, 0, -this.hind[1], 0);
    }

    this.collar.set(0, -t * 0.12, t * 0.27);
    const parts: THREE.BufferGeometry[] = [];
    const add = (part: Part, g: THREE.BufferGeometry, paint: number | ((x: number, y: number, z: number) => number)): void => {
      const n = g.attributes.position!.count;
      const at = g.attributes.position!;
      const colors = new Float32Array(n * 3);
      const index = new Uint8Array(n * 4);
      const weight = new Float32Array(n * 4);
      const color = new THREE.Color();
      for (let i = 0; i < n; i += 1) {
        color.setHex(typeof paint === 'number' ? paint : paint(at.getX(i), at.getY(i), at.getZ(i))).toArray(colors, i * 3);
        index[i * 4] = PARTS.indexOf(part);
        weight[i * 4] = 1;
      }
      const out = new THREE.BufferGeometry();
      out.setIndex(g.index ?? Array.from({ length: n }, (_, i) => i));
      out.setAttribute('position', at);
      out.setAttribute('normal', g.attributes.normal!);
      out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      out.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
      out.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
      parts.push(out);
    };

    const model = (): THREE.BufferGeometry => {
      // Pelo del tronco: manchas arriba y vientre claro.
      const spotted = (x: number, y: number, z: number): boolean => Math.sin((x * 31 + z * 9) * 1.7 + 2) * Math.sin((y * 27 - z * 13) * 1.9) * Math.sin(z * 41 + x * 23) > 0.22;
      const pelt = (x: number, y: number, z: number): number => {
        if (marks === 'spots') return spotted(x, y, z) ? patch! : coat;
        if (marks === 'collie') return z > S * 0.82 || y < -t * 0.09 ? patch! : coat;
        if (y < -t * 0.1) return pale;
        if (marks === 'saddle') return y > t * 0.05 && z > -L * 0.1 && z < S * 0.98 ? patch! : coat;
        if (marks === 'patches') return Math.sin(z / t * 7.3 + 1.1) + Math.sin(z / t * 3.1) * 0.6 + y / t * 2.4 > 0.55 ? patch! : coat;
        return coat;
      };
      /** Color de la nuca y las orejas. */
      const crown = marks === 'collie' ? coat : marks === 'saddle' ? coat : marks === 'spots' ? coat : patch ?? coat;
      const fluffy = fur !== undefined;
      const curl = (g: THREE.BufferGeometry): THREE.BufferGeometry => (fur === 'curly' ? ruffle(g, t * 0.016, 34 / t) : fluffy ? ruffle(g, t * 0.02, 17 / t) : g);
      /** El pelo abulta. */
      const puff = fur === 'curly' ? 1.22 : fluffy ? 1.28 : 1;
      // Grupa, cintura recogida, costillar hondo y pecho.
      add('body', curl(loft(([
        [-L * 0.2, t * 0.06, w * 0.12, t * 0.04], [-L * 0.17, t * 0.05, w * 0.62, t * 0.12], [-L * 0.05, t * 0.045, w * 0.92, t * 0.165],
        [S * 0.3, t * 0.055, w * 0.86, t * 0.15], [S * 0.58, t * 0.02, w * 1.02, t * 0.19], [S * 0.88, -t * 0.005, w * 1.06, t * 0.215],
        [S + t * 0.07, t * 0.01, w * 0.9, t * 0.19], [S + t * 0.15, t * 0.03, w * 0.55, t * 0.12], [S + t * 0.18, t * 0.04, w * 0.12, t * 0.04],
      ] as Ring[]).map(([z, y, rx, ry]): Ring => [z, y, rx * puff, ry * deep * (fluffy ? 1.14 : 1)]))), pelt);
      // Cuello: de la cruz a la nuca.
      add('neck', curl(loft(([[-t * 0.04, 0, w * 0.4, t * 0.1], [t * 0.06, 0, w * 0.82, t * 0.145], [t * 0.22, 0, w * 0.64, t * 0.11], [t * 0.4, 0, w * 0.56, t * 0.095], [t * 0.45, 0, w * 0.2, t * 0.04]] as Ring[]).map(([z, y, rx, ry]): Ring => [z, y, rx * puff, ry * (fluffy ? 1.15 : 1)]))), (x, y, z) => (marks === 'collie' ? pale : marks === 'spots' ? (spotted(x, y, z) ? patch! : coat) : y < -t * 0.05 ? pale : crown));
      add('neck', new THREE.TorusGeometry(1, 0.1, 6, 16).scale(w * 0.64 * (fluffy ? 1.12 : 1), t * 0.115 * (fluffy ? 1.05 : 1), t * 0.13).translate(0, 0, t * 0.27), 0xb3271f);
      add('neck', new THREE.SphereGeometry(t * 0.022, 8, 6).translate(this.collar.x, this.collar.y - t * 0.01, this.collar.z), 0xd9b04a);

      // Cabeza: cráneo, caída de la frente y hocico cuadrado.
      const h = (t * 0.115 + 0.012) * head;
      const nose = h * (0.95 + 0.82 * snout);
      add('head', loft([
        [-h * 1.05, h * 0.05, h * 0.25, h * 0.25], [-h * 0.8, h * 0.08, h * 0.75, h * 0.75], [-h * 0.2, h * 0.14, h * 0.96, h * 0.92], [h * 0.4, h * 0.05, h * 0.84, h * 0.78],
        [h * 0.78, -h * 0.16, h * 0.6, h * 0.56], [(h * 0.9 + nose) / 2, -h * 0.24, h * 0.5, h * 0.45], [nose - h * 0.12, -h * 0.26, h * 0.45, h * 0.38], [nose, -h * 0.26, h * 0.16, h * 0.14],
      ]), (x, y, z) => {
        if (marks === 'spots') return spotted(x, y, z) ? patch! : coat;
        const muzzle = z > h * 0.72 || (y < -h * 0.3 && z > 0);
        if (muzzle) return mask ?? pale;
        // Lista blanca entre los ojos.
        return (marks === 'patches' || marks === 'collie') && Math.abs(x) < h * 0.2 && z > h * 0.1 ? pale : crown;
      });
      // Boca entreabierta: mandíbula y lengua.
      add('head', new THREE.SphereGeometry(h, 10, 6).scale(0.32, 0.13, (nose - h * 0.6) / h * 0.5).translate(0, -h * 0.66, (h * 0.6 + nose) / 2 - h * 0.12), 0x3a2622);
      add('head', new THREE.SphereGeometry(h * 0.18, 8, 6).scale(0.95, 0.25, 1.9).translate(0, -h * 0.6, nose - h * 0.42), 0xd8737c);
      add('head', new THREE.SphereGeometry(h * 0.2, 9, 7).scale(1.05, 0.8, 0.8).translate(0, -h * 0.08, nose - h * 0.02), 0x1a1514);
      for (const s of [1, -1]) {
        add('head', new THREE.SphereGeometry(h * 0.15, 9, 7).translate(s * h * 0.47, h * 0.24, h * 0.62), 0x1b1310);
        add('head', new THREE.SphereGeometry(h * 0.045, 6, 5).translate(s * h * 0.5, h * 0.31, h * 0.75), 0xffffff);
        const ear = ears === 'bat'
          ? new THREE.ConeGeometry(h * 0.46, h * 1.7, 8).scale(1, 1, 0.4).rotateZ(-s * 0.3).translate(s * h * 0.68, h * 1.45, -h * 0.2)
          : ears === 'long'
          ? curl(new THREE.SphereGeometry(h * 0.62, 10, 8).scale(0.3, 1.65, 0.85).rotateZ(s * 0.14).translate(s * h * 1.02, -h * 0.45, -h * 0.16))
          : ears === 'prick'
          ? new THREE.ConeGeometry(h * 0.4, h * 1.15, 7).scale(1, 1, 0.45).rotateZ(-s * 0.22).translate(s * h * 0.56, h * 1.25, -h * 0.22)
          : new THREE.SphereGeometry(h * 0.62, 9, 7).scale(0.26, 1.15, 0.72).rotateZ(s * 0.2).translate(s * h * 0.98, -h * 0.05, -h * 0.14);
        add('head', ear, marks === 'spots' ? patch! : marks === 'patches' ? patch! : new THREE.Color(coat).multiplyScalar(fur === 'curly' ? 0.92 : 0.72).getHex());
      }

      if (fur === 'curly') {
        // Moño en la coronilla.
        add('head', curl(new THREE.SphereGeometry(h * 0.98, 14, 10).translate(0, h * 0.78, -h * 0.25)), coat);
      } else if (fluffy) {
        // Barbas y gola.
        add('head', curl(new THREE.SphereGeometry(h * 0.7, 12, 8).scale(1.25, 0.9, 0.8).translate(0, -h * 0.35, h * 0.12)), pale);
        add('neck', curl(new THREE.SphereGeometry(t * 0.2, 14, 10).scale(0.95, 1, 0.8).translate(0, -t * 0.05, t * 0.08)), pale);
      }

      const bow = tail === 'curl' ? 5.2 : tail === 'up' ? 1.6 : -0.7;
      const spine: THREE.Vector3[] = [];
      const curlAt = (i: number): THREE.Vector3 => spine[i]!;
      let [cy, cz, dir] = [0, 0, tail === 'low' ? -0.85 : 0.75];
      for (let i = 0; i <= 8; i += 1) {
        spine.push(new THREE.Vector3(0, cy, cz));
        cy += Math.sin(dir) * t * 0.065;
        cz -= Math.cos(dir) * t * 0.065;
        dir += (bow / 8) * (tail === 'low' ? -1.6 : 1);
      }
      const plume = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine), 9, t * 0.036, 7);
      taper(plume, 9, 7, 1.15 * (fur === 'long' ? 2.1 : 1), 0.45 * (fur === 'long' ? 2.4 : 1));
      if (tail === 'stub') add('tail', new THREE.SphereGeometry(t * 0.055, 9, 7).scale(1, 1, 1.3), coat);
      else add('tail', plume, (_, y, z) => (Math.hypot(y, z) > t * 0.34 ? pale : marks === 'patches' ? patch! : coat));
      if (fur === 'curly' && tail !== 'stub') add('tail', curl(new THREE.SphereGeometry(t * 0.1, 12, 9).translate(0, curlAt(6).y, curlAt(6).z)), coat);

      const [f1, f2] = this.fore;
      const [h1, h2, h3] = this.hind;
      const limb = (len: number, from: number, to: number, bulge = 1): THREE.BufferGeometry => loft([[-from * 0.9, 0, from * 0.4, from * 0.4], [0, 0, from * bulge, from * bulge * 1.2], [len * 0.45, 0, (from + to) / 2, (from + to) / 1.8], [len, 0, to, to * 1.1], [len + to * 0.8, 0, to * 0.4, to * 0.4]]).rotateX(Math.PI / 2);
      const foot = (len: number, r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 9, 7).scale(1, 0.72, 1.45).translate(0, -len - this.paw * 0.35, r * 0.4);
      const r = t * 0.05 * Math.sqrt(stout) * (fluffy ? 1.25 : 1);
      const sock = marks === 'saddle' && mask === undefined ? pale : marks === 'spots' ? coat : pale;
      for (const side of ['L', 'R'] as const) {
        add(`fore${side}`, limb(f1, r * 1.5, r * 0.92, 1.1), coat);
        add(`wrist${side}`, limb(f2, r * 0.92, r * 0.72), (_, y) => (y < -f2 * 0.4 ? sock : coat));
        if (fur === 'curly') {
          add(`wrist${side}`, curl(new THREE.SphereGeometry(r * 1.9, 11, 8).translate(0, -f2 * 0.72, 0)), coat);
          add(`heel${side}`, curl(new THREE.SphereGeometry(r * 1.8, 11, 8).translate(0, -h3 * 0.4, 0)), coat);
        }
        add(`wrist${side}`, foot(f2, r * 1.02), pale);
        add(`thigh${side}`, limb(h1, r * 2.1, r * 1.15, 1.15), marks === 'patches' ? patch! : coat);
        add(`shank${side}`, limb(h2, r * 1.2, r * 0.7), coat);
        add(`heel${side}`, limb(h3, r * 0.72, r * 0.66), pale);
        add(`heel${side}`, foot(h3, r), pale);
      }

      const geometry = mergeGeometries(parts);
      for (const g of parts) g.dispose();
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, t * 0.5, 0), t * 1.8);
      return geometry;
    };
    const geometry = MODELS.get(breed) ?? model();
    MODELS.set(breed, geometry);
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.boundingSphere = geometry.boundingSphere!.clone();
    this.root.add(this.mesh);
    // Cada pieza está medida desde su hueso: no hay postura de reposo que deshacer.
    this.mesh.bind(new THREE.Skeleton(PARTS.map((n) => this.bones[n]), PARTS.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  }

  /** Distancia del centro al morro. */
  get length(): number {
    return this.span / 2 + this.breed.tall * 0.6;
  }

  pose(p: DogPose): void {
    const { tall: t } = this.breed;
    const { body, neck, head, tail } = this.bones;
    const S = this.span;
    const swing = (0.17 + 0.13 * p.run) * t * p.go * (1 - p.sit);
    const bob = Math.sin(p.phase * 2) * 0.012 * t * p.go + p.run * p.go * Math.sin(p.phase) * 0.05 * t;
    // La grupa baja al sentarse; las manos siguen donde estaban y el lomo se inclina.
    const hipY = t * 0.77 * (1 - p.sit) + t * 0.245 * p.sit + bob;
    // Tumbado, el pecho baja hasta apoyar los codos.
    const chestY = t * (0.77 - 0.1 * p.sniff - 0.4 * p.lie) + bob * 0.6;
    const pitch = Math.asin(THREE.MathUtils.clamp((chestY - hipY) / S, -0.9, 0.9)) + p.run * p.go * Math.cos(p.phase) * 0.09;
    body.position.set(0, hipY, -S / 2 + p.sit * t * 0.06);
    body.rotation.x = -pitch;

    const foot = (offset: number): [number, number] => {
      const at = p.phase + offset;
      // Media zancada en el suelo hacia atrás y media por el aire hacia delante.
      return [Math.cos(at) * swing, Math.max(0, -Math.sin(at)) * t * (0.09 + 0.07 * p.run) * p.go * (1 - p.sit)];
    };
    for (const [side, s] of [['L', 0], ['R', 1]] as const) {
      // Al paso, en diagonal; al galope, las dos manos casi a la vez.
      const [fz, fy] = foot(s * Math.PI * (1 - 0.8 * p.run));
      this.place(`fore${side}`, `wrist${side}`, S / 2 + fz + p.lie * t * 0.14, this.paw + fy, this.fore, -1, pitch);
      const [hz, hy] = foot(Math.PI * (1 - s) * (1 - 0.8 * p.run) + p.run * 0.2 * Math.PI + p.run * Math.PI * 0.8);
      const lean = 0.18 + 1.25 * p.sit - (hz / t) * 0.8;
      const h3 = this.hind[2];
      // El corvejón queda por detrás y encima del pie.
      const ankleZ = -S / 2 - t * 0.05 + hz + p.sit * t * 0.24 - Math.sin(lean) * h3;
      const ankleY = this.paw + hy + Math.cos(lean) * h3;
      const turned = this.place(`thigh${side}`, `shank${side}`, ankleZ, ankleY, this.hind, 1, pitch);
      this.bones[`heel${side}`].rotation.x = -lean - turned;
      this.bones[`thigh${side}`].rotation.z = (s ? -1 : 1) * 0.3 * p.sit;
    }
    // El cuello baja hasta el suelo para olisquear; la cabeza lo compensa.
    const raise = -0.92 + p.sniff * 1.55 + pitch * 0.35;
    neck.rotation.x = raise;
    head.quaternion.setFromAxisAngle(X, pitch - raise).multiply(TURN.setFromAxisAngle(Y, p.headYaw)).multiply(TURN.setFromAxisAngle(X, p.headPitch + p.sniff * 0.8 + Math.sin(p.phase * 2) * 0.03 * p.go));
    tail.rotation.set(pitch * 0.9, p.wag, 0);
  }

  /** Lleva un pie a su sitio en el suelo; devuelve el giro acumulado de la caña. */
  private place(upper: Part, lower: Part, z: number, y: number, [a, b]: readonly [number, number, ...number[]], bend: 1 | -1, pitch: number): number {
    const { body } = this.bones;
    const hip = this.bones[upper].position;
    const [c, s] = [Math.cos(pitch), Math.sin(pitch)];
    const hipZ = body.position.z + hip.z * c - hip.y * s;
    const hipY = body.position.y + hip.y * c + hip.z * s;
    const [first, second] = reach(z - hipZ, y - hipY, a!, b!, bend);
    this.bones[upper].rotation.x = first + pitch;
    this.bones[lower].rotation.x = second;
    return first + second;
  }

  /** Argolla del collar, en el mundo. */
  ring(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.bones.neck.localToWorld(out.copy(this.collar));
  }

  dispose(): void {
    this.mesh.skeleton.dispose();
    this.root.removeFromParent();
  }
}

/** Piel lisa que pasa por varios cortes elípticos a lo largo de Z. */
function loft(rings: readonly Ring[]): THREE.BufferGeometry {
  // Dos cortes intermedios por tramo, para que no se vean aristas.
  const curve = [0, 1, 2, 3].map((k) => new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[0], r[k]!, 0))));
  const rows = (rings.length - 1) * 2;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i += 1) {
    const at = i / rows;
    const z = curve[0]!.getPoint(at).x;
    const [y, rx, ry] = [1, 2, 3].map((k) => curve[k]!.getPoint(at).y) as [number, number, number];
    for (let j = 0; j < SIDES; j += 1) {
      const angle = (j / SIDES) * Math.PI * 2;
      position.push(Math.cos(angle) * Math.max(0.0005, rx), y + Math.sin(angle) * Math.max(0.0005, ry), z);
      if (i === rows) continue;
      const [a, b] = [i * SIDES + j, i * SIDES + ((j + 1) % SIDES)];
      index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

/** Afina un tubo de la base a la punta. */
function taper(g: THREE.TubeGeometry, rows: number, sides: number, from: number, to: number): void {
  const at = g.attributes.position!;
  const { path } = g.parameters;
  for (let i = 0; i <= rows; i += 1) {
    const c = path.getPointAt(i / rows);
    const k = (from + (to - from) * (i / rows)) * (i === rows ? 0.3 : 1);
    for (let j = 0; j <= sides; j += 1) {
      const n = i * (sides + 1) + j;
      at.setXYZ(n, c.x + (at.getX(n) - c.x) * k, c.y + (at.getY(n) - c.y) * k, c.z + (at.getZ(n) - c.z) * k);
    }
  }
}
