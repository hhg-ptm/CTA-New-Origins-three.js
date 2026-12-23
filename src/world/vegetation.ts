import * as THREE from 'three';
import { rectPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { mergeStatic } from '../render/merge';
import { bakeMetricUv, type Materials } from '../render/materials';
import type { Solid } from './structures';
import type { TreeDef } from './zone';

interface Crown {
  /** Centro y radios de cada masa de hojas, en metros sobre el suelo. */
  at: THREE.Vector3;
  r: THREE.Vector3;
}

/** Tubo que se estrecha a lo largo de una curva. */
function limb(points: THREE.Vector3[], r0: number, r1: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const rows = 8;
  const geometry = new THREE.TubeGeometry(curve, rows, 1, 9, false);
  const p = geometry.getAttribute('position');
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    curve.getPointAt(t, centre);
    for (let i = 0; i < 10; i += 1) {
      const k = row * 10 + i;
      const knot = 1 + Math.sin(i * 2.1 + row * 1.7) * 0.08;
      v.fromBufferAttribute(p, k).sub(centre).multiplyScalar((r0 + (r1 - r0) * t) * knot).add(centre);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Copa de ramilletes recortados; las normales salen del centro de cada masa. */
function crownGeometry(crowns: readonly Crown[], cards: number, size: number, seed: number): THREE.BufferGeometry {
  const rnd = mulberry32(seed);
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const at = new THREE.Vector3();
  const lowest = Math.min(...crowns.map((c) => c.at.y - c.r.y));
  const highest = Math.max(...crowns.map((c) => c.at.y + c.r.y));
  for (const crown of crowns) {
    for (let i = 0; i < cards; i += 1) {
      const a = rnd() * Math.PI * 2;
      const h = rnd() * 2 - 1;
      const ring = Math.sqrt(1 - h * h);
      const depth = 0.62 + rnd() * 0.42;
      n.set(Math.cos(a) * ring, h, Math.sin(a) * ring);
      at.copy(n).multiplyScalar(depth).multiply(crown.r).add(crown.at);
      e.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
      q.setFromEuler(e);
      const s = size * (0.75 + rnd() * 0.5);
      // El fondo de la copa y su base quedan más oscuros: da volumen.
      const light = (0.5 + 0.5 * ((at.y - lowest) / (highest - lowest))) * (0.62 + 0.4 * depth) * (0.85 + rnd() * 0.3);
      n.y += 0.35;
      n.normalize();
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [cx, cy] = corners[k]!;
        v.set(cx * s * 0.5, cy * s * 0.5, 0).applyQuaternion(q).add(at);
        position.push(v.x, v.y, v.z);
        normal.push(n.x, n.y, n.z);
        uv.push((cx + 1) / 2, (cy + 1) / 2);
        color.push(light, light, light);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

/** Palma: nervio arqueado con foliolos a los dos lados. */
function frond(position: number[], normal: number[], uv: number[], color: number[], at: THREE.Vector3, a: number, lift: number, length: number, light: number): void {
  const dir = V(Math.cos(a), 0, Math.sin(a));
  const side = V(-dir.z, 0, dir.x);
  const rows = 7;
  const point = (t: number): THREE.Vector3 => at.clone().addScaledVector(dir, length * t * (1 - 0.18 * t)).add(V(0, length * (lift * t - (0.42 + lift * 0.75) * t * t), 0));
  for (let i = 0; i < rows; i += 1) {
    const p = point(i / rows);
    const q = point((i + 1) / rows);
    const wide = (t: number): number => length * 0.17 * Math.sin(Math.PI * Math.min(0.98, 0.16 + t * 0.84)) + 0.02;
    for (const s of [-1, 1]) {
      const p1 = p.clone().addScaledVector(side, s * wide(i / rows)).add(V(0, -wide(i / rows) * 0.55, 0));
      const q1 = q.clone().addScaledVector(side, s * wide((i + 1) / rows)).add(V(0, -wide((i + 1) / rows) * 0.55, 0));
      for (const [v, u, w] of [[p, 0.5, i / rows], [q, 0.5, (i + 1) / rows], [q1, 0.5 + s * 0.5, (i + 1) / rows], [p, 0.5, i / rows], [q1, 0.5 + s * 0.5, (i + 1) / rows], [p1, 0.5 + s * 0.5, i / rows]] as const) {
        position.push(v.x, v.y, v.z);
        normal.push(side.x * s * 0.35, 0.9, side.z * s * 0.35);
        uv.push(u, w);
        color.push(light, light, light);
      }
    }
  }
}

function palmCrown(top: number, s: number, seed: number): THREE.BufferGeometry {
  const rnd = mulberry32(seed);
  const [position, normal, uv, color]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let ring = 0; ring < 4; ring += 1) {
    const n = 9 + ring * 2;
    for (let i = 0; i < n; i += 1) {
      const a = ((i + ring * 0.5) / n) * Math.PI * 2 + rnd() * 0.25;
      frond(position, normal, uv, color, V(0, top, 0), a, 1.15 - ring * 0.42 + rnd() * 0.12, (2.5 + rnd() * 0.5) * s, 1.05 - ring * 0.17);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Árbol con alcorque. La copa se aclara cuando tapa al jugador. */
export class Tree {
  readonly root = new THREE.Group();
  readonly solids: Solid[];
  readonly id: number;
  private readonly crown: THREE.Mesh;
  private readonly fruit = new THREE.Group();
  private readonly full: THREE.Material;
  private readonly faded: THREE.Material;
  private readonly centre: THREE.Vector3;
  private readonly radius: number;

  constructor(mats: Materials, def: TreeDef, y: number) {
    this.id = def.id;
    this.root.name = `tree-${def.id}`;
    this.root.position.set(def.x, y, def.z);
    const rnd = mulberry32(def.id * 71);
    const s = def.size;
    this.root.rotation.y = rnd() * 6;
    const bark = mats.timber(def.kind === 'cypress' ? 0x6d5a45 : 0x75624c, 0.95);
    const wood = new THREE.Group();
    let crowns: Crown[];
    let cards: number;
    let size: number;
    if (def.kind === 'cypress') {
      wood.add(new THREE.Mesh(limb([V(0, -0.2, 0), V(0.03, 1, 0), V(0, 3.4 * s, 0)], 0.17 * s, 0.05), bark));
      crowns = [0.24, 0.42, 0.6, 0.77, 0.92].map((t, i) => ({
        at: V((rnd() - 0.5) * 0.12, 7.4 * s * t, (rnd() - 0.5) * 0.12),
        r: V(0.72, 1.15, 0.72).multiplyScalar(s * [1, 1.02, 0.88, 0.64, 0.36][i]!),
      }));
      cards = 90;
      size = 0.62 * s;
    } else if (def.kind === 'palm') {
      const top = 5.2 * s;
      wood.add(new THREE.Mesh(limb([V(0, -0.2, 0), V(0.06, top * 0.5, 0.04), V(0, top, 0)], 0.3, 0.24), mats.timber(0x7d6a50, 0.98)));
      // Anillos de las palmas cortadas y la piña de arriba.
      for (let y = 0.35; y < top - 0.2; y += 0.38) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.33 - y * 0.012, 0.27 - y * 0.01, 0.14, 9), mats.timber(0x6a5941, 0.98));
        collar.position.set(Math.sin((y / top) * Math.PI) * 0.06, y, Math.sin((y / top) * Math.PI) * 0.04);
        collar.rotation.y = y * 3;
        wood.add(collar);
      }
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), mats.timber(0x8a6f45, 0.95));
      heart.position.y = top - 0.08;
      wood.add(heart);
      crowns = [];
      cards = 0;
      size = s;
    } else {
      const top = 1.75 * s;
      wood.add(new THREE.Mesh(limb([V(0, -0.2, 0), V(0.05, 0.7 * s, 0.03), V(-0.03, top, 0)], 0.13 * s, 0.085 * s), bark));
      crowns = [{ at: V(0, 2.75 * s, 0), r: V(1, 0.85, 1).multiplyScalar(1.05 * s) }];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + rnd() * 0.6;
        const r = (0.72 + rnd() * 0.25) * s;
        const at = V(Math.cos(a) * r, (2.4 + rnd() * 0.65) * s, Math.sin(a) * r);
        crowns.push({ at, r: V(1, 0.82, 1).multiplyScalar((0.62 + rnd() * 0.2) * s) });
        wood.add(new THREE.Mesh(limb([V(-0.03, top - 0.15, 0), at.clone().multiplyScalar(0.55).setY(top + 0.3 * s), at], 0.06 * s, 0.018), bark));
      }
      cards = 74;
      size = 0.72 * s;
      if (def.kind === 'orange') this.addFruit(mats, crowns, rnd);
    }
    // Alcorque de granito con tierra.
    const stone = mats.surface('granite');
    for (const [w, d, x, z] of [[1.5, 0.16, 0, -0.67], [1.5, 0.16, 0, 0.67], [0.16, 1.18, -0.67, 0], [0.16, 1.18, 0.67, 0]] as const) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), stone);
      kerb.position.set(x, 0.03, z);
      wood.add(kerb);
    }
    const earth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 1.2), mats.solid(0x4b3a2a, 1));
    earth.position.y = 0.02;
    wood.add(earth);
    for (const m of wood.children) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    bakeMetricUv(wood);
    mergeStatic(wood, mats.paintwork);

    this.full = mats.foliage(def.kind === 'cypress' ? 'needle' : def.kind === 'palm' ? 'frond' : 'broad', def.kind === 'olive' ? 0xb4c0a4 : 0xffffff);
    (this.full as THREE.MeshStandardMaterial).vertexColors = true;
    this.faded = mats.faded(this.full as THREE.MeshStandardMaterial);
    this.crown = new THREE.Mesh(def.kind === 'palm' ? palmCrown(5.2 * s, s, def.id * 13) : crownGeometry(crowns, cards, size, def.id * 13), this.full);
    this.crown.castShadow = true;
    this.crown.receiveShadow = true;
    this.root.add(wood, this.crown, this.fruit);

    const box = new THREE.Box3().setFromBufferAttribute(this.crown.geometry.getAttribute('position') as THREE.BufferAttribute);
    this.centre = box.getCenter(new THREE.Vector3()).applyAxisAngle(V(0, 1, 0), this.root.rotation.y).add(this.root.position);
    this.radius = (box.max.x - box.min.x) * 0.46;
    this.solids = [{ poly: rectPolygon(def.x, def.z, 0.34, 0.34), top: y + 2 }];
  }

  private addFruit(mats: Materials, crowns: readonly Crown[], rnd: () => number): void {
    const skin = mats.solid(0xe38a22, 0.55);
    const geometry = new THREE.IcosahedronGeometry(0.06, 0);
    for (let i = 0; i < 34; i += 1) {
      const c = crowns[Math.floor(rnd() * crowns.length)]!;
      const a = rnd() * Math.PI * 2;
      const h = rnd() * 1.4 - 0.8;
      const ring = Math.sqrt(Math.max(0, 1 - h * h));
      const ball = new THREE.Mesh(geometry.clone(), skin);
      ball.position.set(Math.cos(a) * ring, h, Math.sin(a) * ring).multiply(c.r).multiplyScalar(1.02).add(c.at);
      ball.castShadow = false;
      this.fruit.add(ball);
    }
    mergeStatic(this.fruit, mats.paintwork);
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    const d = new THREE.Vector3().subVectors(camera, from);
    const t = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(this.centre, from).dot(d) / d.lengthSq(), 0, 1);
    return d.multiplyScalar(t).add(from).distanceTo(this.centre) < this.radius;
  }

  setHidden(hidden: boolean): void {
    this.crown.material = hidden ? this.faded : this.full;
    this.fruit.visible = !hidden;
  }
}

/** Matas sueltas de hierba agostada donde `accepts` lo permita. */
export function scatterGrass(
  parent: THREE.Object3D,
  mats: Materials,
  area: { x0: number; z0: number; x1: number; z1: number },
  density: number,
  seed: number,
  heightAt: (x: number, z: number) => number,
  accepts: (p: Vec2) => number,
  color = 0xffffff,
  tall = 1,
): void {
  const rnd = mulberry32(seed);
  const spots: { x: number; z: number; s: number }[] = [];
  const total = Math.round((area.x1 - area.x0) * (area.z1 - area.z0) * density);
  for (let i = 0; i < total; i += 1) {
    const p = { x: area.x0 + rnd() * (area.x1 - area.x0), z: area.z0 + rnd() * (area.z1 - area.z0) };
    const k = accepts(p);
    if (rnd() < k) spots.push({ ...p, s: 0.55 + rnd() * 0.7 });
  }
  if (!spots.length) return;
  const cards: THREE.BufferGeometry[] = [];
  const holder = new THREE.Group();
  for (let k = 0; k < 3; k += 1) {
    const g = new THREE.PlaneGeometry(0.62, 0.42);
    g.translate(0, 0.19, 0);
    g.rotateY((k * Math.PI) / 3);
    const n = g.getAttribute('normal');
    for (let i = 0; i < n.count; i += 1) n.setXYZ(i, 0, 1, 0);
    cards.push(g);
    holder.add(new THREE.Mesh(g, mats.foliage('grass', color)));
  }
  mergeStatic(holder, mats.paintwork);
  const tuft = holder.children[0] as THREE.Mesh;
  const mesh = new THREE.InstancedMesh(tuft.geometry, mats.foliage('grass', color), spots.length);
  const o = new THREE.Object3D();
  const tone = new THREE.Color();
  spots.forEach((p, i) => {
    o.position.set(p.x, heightAt(p.x, p.z), p.z);
    o.rotation.y = rnd() * Math.PI;
    o.scale.set(p.s, p.s * (0.7 + rnd() * 0.6) * tall, p.s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    const k = 0.75 + rnd() * 0.35;
    mesh.setColorAt(i, tone.setRGB(k, k, k * 0.92));
  });
  mesh.receiveShadow = true;
  mesh.name = 'grass';
  parent.add(mesh);
}

/** Encinar lejano: da fondo a la niebla. Copas instanciadas, sin sombra propia. */
export function distantTrees(mats: Materials, count: number, spot: (rnd: () => number) => { x: number; y: number; z: number } | null): THREE.Group {
  const group = new THREE.Group();
  group.name = 'distant-trees';
  const rnd = mulberry32(4021);
  const kinds = [
    { crown: crownGeometry([{ at: V(0, 3.4, 0), r: V(2.5, 1.5, 2.4) }, { at: V(1.2, 2.9, 0.6), r: V(1.5, 1, 1.4) }, { at: V(-1.1, 3, -0.7), r: V(1.5, 1.1, 1.5) }], 34, 1.9, 5), kind: 'broad' as const, trunk: 2.6 },
    { crown: crownGeometry([0.3, 0.55, 0.8].map((t) => ({ at: V(0, 8 * t, 0), r: V(1 - t * 0.6, 2, 1 - t * 0.6) })), 30, 1.1, 9), kind: 'needle' as const, trunk: 2 },
  ];
  const places = kinds.map(() => [] as THREE.Matrix4[]);
  const o = new THREE.Object3D();
  const tone = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const at = spot(rnd);
    if (!at) continue;
    o.position.set(at.x, at.y - 0.1, at.z);
    o.rotation.y = rnd() * 7;
    o.scale.setScalar(0.75 + rnd() * 0.7);
    o.updateMatrix();
    places[rnd() < 0.8 ? 0 : 1]!.push(o.matrix.clone());
  }
  kinds.forEach(({ crown, kind, trunk }, k) => {
    const leaves = mats.foliage(kind);
    leaves.vertexColors = true;
    const stem = new THREE.CylinderGeometry(0.14, 0.24, trunk, 7);
    stem.translate(0, trunk / 2, 0);
    for (const [geometry, material] of [[crown, leaves], [stem, mats.solid(0x54473a, 0.95)]] as const) {
      const mesh = new THREE.InstancedMesh(geometry, material, places[k]!.length);
      places[k]!.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        // Verdes variados y alguna copa de otoño.
        const pick = rnd();
        if (material === leaves) mesh.setColorAt(i, tone.set(kind === 'needle' || pick < 0.55 ? 0xd2e0d0 : pick < 0.82 ? 0xa9c4a4 : pick < 0.92 ? 0xffb45a : 0xffd070));
      });
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  });
  return group;
}
