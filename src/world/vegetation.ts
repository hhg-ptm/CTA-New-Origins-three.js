import * as THREE from 'three';
import { rectPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { mergeStatic } from '../render/merge';
import type { Materials } from '../render/materials';
import { specimen, UP, V } from './flora';
import type { Solid } from './structures';
import type { TreeDef } from './zone';

interface Crown {
  /** Centro y radios de cada masa de hojas, en metros sobre el suelo. */
  at: THREE.Vector3;
  r: THREE.Vector3;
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

/** Alcorque: ancho y fondo de cada pieza de granito, y dónde va. */
const PIT = [[1.5, 0.16, 0, -0.67], [1.5, 0.16, 0, 0.67], [0.16, 1.18, -0.67, 0], [0.16, 1.18, 0.67, 0]] as const;

/** Árbol. La copa va suelta, para aclararla cuando tapa al jugador; el tronco se funde con el decorado de `statics`. */
export class Tree {
  readonly root = new THREE.Group();
  readonly solids: Solid[];
  readonly id: number;
  private readonly crown: THREE.Mesh;
  private readonly full: THREE.MeshStandardMaterial;
  private readonly faded: THREE.Material;
  private readonly centre: THREE.Vector3;
  private readonly radius: number;

  /** `pit`: en acera, con alcorque de granito; en césped o en el campo sale del suelo. */
  constructor(mats: Materials, def: TreeDef, y: number, statics: THREE.Object3D, pit = true) {
    this.id = def.id;
    const { size } = def;
    const { wood, crown, leaf, girth, centre, radius } = specimen(mats, def.kind, def.id);
    this.root.name = `tree-${def.id}`;
    this.root.position.set(def.x, y, def.z);
    this.root.rotation.y = (def.id * 2.399) % (Math.PI * 2);
    this.root.scale.setScalar(size);
    const trunk = new THREE.Group();
    trunk.position.copy(this.root.position);
    trunk.rotation.copy(this.root.rotation);
    trunk.scale.copy(this.root.scale);
    for (const part of wood) trunk.add(part.clone());
    statics.add(trunk);
    if (pit) {
      const tub = new THREE.Group();
      tub.position.copy(this.root.position);
      const stone = mats.surface('granite');
      for (const [w, d, x, z] of PIT) {
        const kerb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), stone);
        kerb.position.set(x, 0.03, z);
        tub.add(kerb);
      }
      const earth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 1.2), mats.solid(0x4b3a2a, 1));
      earth.position.y = 0.02;
      tub.add(earth);
      for (const m of tub.children) m.receiveShadow = m.castShadow = true;
      statics.add(tub);
    }

    this.full = mats.foliage(leaf);
    this.full.vertexColors = true;
    this.faded = mats.faded(this.full);
    this.crown = new THREE.Mesh(crown, this.full);
    this.crown.castShadow = true;
    this.crown.receiveShadow = true;
    this.root.add(this.crown);
    this.centre = centre.clone().multiplyScalar(size).applyAxisAngle(UP, this.root.rotation.y).add(this.root.position);
    this.radius = radius * size;
    const wide = girth * Math.min(1.3, size);
    this.solids = [{ poly: rectPolygon(def.x, def.z, wide, wide), top: y + 2 }];
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    const d = new THREE.Vector3().subVectors(camera, from);
    const t = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(this.centre, from).dot(d) / d.lengthSq(), 0, 1);
    return d.multiplyScalar(t).add(from).distanceTo(this.centre) < this.radius;
  }

  setHidden(hidden: boolean): void {
    this.crown.material = hidden ? this.faded : this.full;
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
  wide = 1,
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
    o.scale.set(p.s * wide, p.s * (0.7 + rnd() * 0.6) * tall, p.s * wide);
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
