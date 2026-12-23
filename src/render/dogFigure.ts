import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Medidas y pelaje de cada casta. `tall` es la alzada hasta la cruz. */
export interface Breed {
  tall: number;
  /** Largo respecto a la alzada, grosor del cuerpo y largo del hocico. */
  long: number;
  stout: number;
  snout: number;
  ears: 'floppy' | 'prick';
  tail: 'up' | 'curl' | 'low';
  coat: number;
  /** Pecho, morro y pies. */
  pale: number;
  /** Manchas en el lomo, si las tiene. */
  patch?: number;
}
export const BREEDS: readonly Breed[] = [
  { tall: 0.38, long: 1.12, stout: 1.02, snout: 1, ears: 'floppy', tail: 'up', coat: 0xa56a35, pale: 0xeee3cf, patch: 0x4b3527 },
  { tall: 0.52, long: 1.08, stout: 1.02, snout: 1.05, ears: 'floppy', tail: 'low', coat: 0xd2a45c, pale: 0xecd3a0 },
  { tall: 0.54, long: 1.14, stout: 0.94, snout: 1.2, ears: 'prick', tail: 'low', coat: 0x9c6d3e, pale: 0xc79a62, patch: 0x3d3029 },
  { tall: 0.27, long: 1.2, stout: 1.08, snout: 0.8, ears: 'prick', tail: 'curl', coat: 0xe6dccb, pale: 0xf5efe2, patch: 0xb07a45 },
  { tall: 0.56, long: 1.02, stout: 0.78, snout: 1.3, ears: 'floppy', tail: 'low', coat: 0xa79c8d, pale: 0xd9d0c0 },
  { tall: 0.32, long: 1.02, stout: 1.3, snout: 0.5, ears: 'prick', tail: 'up', coat: 0x57504b, pale: 0xe6e0d4 },
];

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
  /** Sentado, de 0 a 1. */
  sit: number;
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
    const { tall: t, long, stout, snout, ears, tail, coat, pale, patch } = breed;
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
      const fur = (_: number, y: number, z: number): number => {
        if (y < -t * 0.1) return pale;
        if (patch === undefined) return coat;
        return Math.sin(z / t * 7.3 + 1.1) + Math.sin(z / t * 3.1) * 0.6 + y / t * 2.4 > 0.55 ? patch : coat;
      };
      // Grupa, cintura recogida, costillar hondo y pecho.
      add('body', loft([
        [-L * 0.2, t * 0.06, w * 0.12, t * 0.04], [-L * 0.17, t * 0.05, w * 0.62, t * 0.12], [-L * 0.05, t * 0.045, w * 0.92, t * 0.165],
        [S * 0.3, t * 0.055, w * 0.86, t * 0.15], [S * 0.58, t * 0.02, w * 1.02, t * 0.19], [S * 0.88, -t * 0.005, w * 1.06, t * 0.215],
        [S + t * 0.07, t * 0.01, w * 0.9, t * 0.19], [S + t * 0.15, t * 0.03, w * 0.55, t * 0.12], [S + t * 0.18, t * 0.04, w * 0.12, t * 0.04],
      ]), fur);
      // Cuello: de la cruz a la nuca.
      add('neck', loft([[-t * 0.04, 0, w * 0.4, t * 0.1], [t * 0.06, 0, w * 0.82, t * 0.145], [t * 0.22, 0, w * 0.64, t * 0.11], [t * 0.4, 0, w * 0.56, t * 0.095], [t * 0.45, 0, w * 0.2, t * 0.04]]), (_, y) => (y < -t * 0.05 ? pale : patch ?? coat));
      add('neck', new THREE.TorusGeometry(1, 0.1, 6, 16).scale(w * 0.64, t * 0.115, t * 0.13).translate(0, 0, t * 0.27), 0xb3271f);
      add('neck', new THREE.SphereGeometry(t * 0.022, 8, 6).translate(this.collar.x, this.collar.y - t * 0.01, this.collar.z), 0xd9b04a);

      // Cabeza: cráneo, caída de la frente y hocico cuadrado.
      const h = t * 0.115 + 0.012;
      const nose = h * (0.95 + 0.82 * snout);
      add('head', loft([
        [-h * 1.05, h * 0.05, h * 0.25, h * 0.25], [-h * 0.8, h * 0.08, h * 0.75, h * 0.75], [-h * 0.2, h * 0.14, h * 0.96, h * 0.92], [h * 0.4, h * 0.05, h * 0.84, h * 0.78],
        [h * 0.78, -h * 0.16, h * 0.6, h * 0.56], [(h * 0.9 + nose) / 2, -h * 0.24, h * 0.5, h * 0.45], [nose - h * 0.12, -h * 0.26, h * 0.45, h * 0.38], [nose, -h * 0.26, h * 0.16, h * 0.14],
      ]), (x, y, z) => (z > h * 0.72 || (y < -h * 0.3 && z > 0) || (patch !== undefined && Math.abs(x) < h * 0.16 && z > h * 0.1) ? pale : patch ?? coat));
      // Boca entreabierta: mandíbula y lengua.
      add('head', new THREE.SphereGeometry(h, 10, 6).scale(0.32, 0.13, (nose - h * 0.6) / h * 0.5).translate(0, -h * 0.66, (h * 0.6 + nose) / 2 - h * 0.12), 0x3a2622);
      add('head', new THREE.SphereGeometry(h * 0.18, 8, 6).scale(0.95, 0.25, 1.9).translate(0, -h * 0.6, nose - h * 0.42), 0xd8737c);
      add('head', new THREE.SphereGeometry(h * 0.2, 9, 7).scale(1.05, 0.8, 0.8).translate(0, -h * 0.08, nose - h * 0.02), 0x1a1514);
      for (const s of [1, -1]) {
        add('head', new THREE.SphereGeometry(h * 0.15, 9, 7).translate(s * h * 0.47, h * 0.24, h * 0.62), 0x1b1310);
        add('head', new THREE.SphereGeometry(h * 0.045, 6, 5).translate(s * h * 0.5, h * 0.31, h * 0.75), 0xffffff);
        const ear = ears === 'prick'
          ? new THREE.ConeGeometry(h * 0.4, h * 1.15, 7).scale(1, 1, 0.45).rotateZ(-s * 0.22).translate(s * h * 0.56, h * 1.25, -h * 0.22)
          : new THREE.SphereGeometry(h * 0.62, 9, 7).scale(0.26, 1.15, 0.72).rotateZ(s * 0.2).translate(s * h * 0.98, -h * 0.05, -h * 0.14);
        add('head', ear, patch ?? new THREE.Color(coat).multiplyScalar(0.72).getHex());
      }

      const bow = tail === 'curl' ? 5.2 : tail === 'up' ? 1.6 : -0.7;
      const curl: THREE.Vector3[] = [];
      let [cy, cz, dir] = [0, 0, tail === 'low' ? -0.85 : 0.75];
      for (let i = 0; i <= 8; i += 1) {
        curl.push(new THREE.Vector3(0, cy, cz));
        cy += Math.sin(dir) * t * 0.065;
        cz -= Math.cos(dir) * t * 0.065;
        dir += (bow / 8) * (tail === 'low' ? -1.6 : 1);
      }
      const plume = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl), 9, t * 0.036, 7);
      taper(plume, 9, 7, 1.15, 0.45);
      add('tail', plume, (_, y, z) => (Math.hypot(y, z) > t * 0.34 ? pale : patch ?? coat));

      const [f1, f2] = this.fore;
      const [h1, h2, h3] = this.hind;
      const limb = (len: number, from: number, to: number, bulge = 1): THREE.BufferGeometry => loft([[-from * 0.9, 0, from * 0.4, from * 0.4], [0, 0, from * bulge, from * bulge * 1.2], [len * 0.45, 0, (from + to) / 2, (from + to) / 1.8], [len, 0, to, to * 1.1], [len + to * 0.8, 0, to * 0.4, to * 0.4]]).rotateX(Math.PI / 2);
      const foot = (len: number, r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 9, 7).scale(1, 0.72, 1.45).translate(0, -len - this.paw * 0.35, r * 0.4);
      const r = t * 0.05 * Math.sqrt(stout);
      for (const side of ['L', 'R'] as const) {
        add(`fore${side}`, limb(f1, r * 1.5, r * 0.92, 1.1), coat);
        add(`wrist${side}`, limb(f2, r * 0.92, r * 0.72), (_, y) => (y < -f2 * 0.4 ? pale : coat));
        add(`wrist${side}`, foot(f2, r * 1.02), pale);
        add(`thigh${side}`, limb(h1, r * 2.1, r * 1.15, 1.15), patch ?? coat);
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
    const chestY = t * (0.77 - 0.1 * p.sniff) + bob * 0.6;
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
      this.place(`fore${side}`, `wrist${side}`, S / 2 + fz, this.paw + fy, this.fore, -1, pitch);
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
