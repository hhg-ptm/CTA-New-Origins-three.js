import * as THREE from 'three';
import { pointInPolygon, rectPolygon, rotate, segmentHitsPrism, type Vec2 } from '../core/geom';
import { mergeStatic } from '../render/merge';
import type { Materials } from '../render/materials';
import type { StepsDef, Terrain } from './terrain';
import type { ArcadeDef, BlockDef, WallDef } from './zone';

/** Obstáculo vertical con huella poligonal. */
export interface Solid {
  poly: readonly Vec2[];
  top: number;
}

export const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 2 });
export const LAMP_HEIGHT = 3.3;

function box(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Prisma vertical con la huella `poly` entre `y0` e `y1`. */
function prism(poly: readonly Vec2[], y0: number, y1: number): THREE.BufferGeometry {
  // El plano XY de la forma se tumba sobre XZ: y de la forma = −z del mundo.
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y0, 0);
  return geometry;
}

/** Manzana maciza de huella irregular; se vuelve translúcida si tapa al jugador. */
export class Block {
  readonly root = new THREE.Group();
  readonly solids: Solid[];
  readonly id: number;
  private readonly body: THREE.Mesh;
  private readonly ghost = new THREE.Group();
  private readonly def: BlockDef;

  constructor(mats: Materials, def: BlockDef) {
    this.def = def;
    this.id = def.id;
    this.root.name = `block-${def.id}`;
    this.solids = [{ poly: def.poly, top: def.y1 }];
    const geometry = prism(def.poly, def.y0, def.y1);
    this.body = new THREE.Mesh(geometry, mats.plasterTinted(def.tint));
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    const shell = new THREE.Mesh(geometry, mats.fadeShell(def.tint));
    this.ghost.add(shell, new THREE.LineSegments(new THREE.EdgesGeometry(geometry), mats.outline));
    this.ghost.visible = false;
    this.root.add(this.body, this.ghost);
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    return segmentHitsPrism(from, camera, this.def.poly, this.def.y1);
  }

  setHidden(hidden: boolean): void {
    this.body.visible = !hidden;
    this.ghost.visible = hidden;
  }
}

/** Soportal: al tapar al jugador se quitan arcos y cubierta, y quedan los pilares. */
export class Arcade {
  readonly root = new THREE.Group();
  readonly solids: Solid[] = [];
  readonly id: number;
  private readonly upper = new THREE.Group();
  private readonly footprint: Vec2[];
  private readonly top: number;

  constructor(mats: Materials, def: ArcadeDef) {
    this.id = def.id;
    this.root.name = `arcade-${def.id}`;
    this.root.position.set(def.x, def.y, def.z);
    this.root.rotation.y = def.angle;
    this.top = def.y + def.height + 0.6;
    this.footprint = rectPolygon(def.x, def.z, def.length, def.depth, def.angle);

    const stone = mats.plasterTinted(def.tint);
    const pillar = 0.5;
    const front = def.depth / 2 - pillar / 2;
    const span = (def.length - pillar) / def.bays;
    const spring = def.height - (span - pillar) / 2 - 0.15;
    const pillars = new THREE.Group();
    for (let i = 0; i <= def.bays; i += 1) {
      const lx = -def.length / 2 + pillar / 2 + i * span;
      box(pillars, stone, pillar, spring, pillar, lx, spring / 2, front);
      box(pillars, stone, pillar + 0.14, 0.14, pillar + 0.14, lx, spring, front);
      const p = rotate(lx, front, def.angle);
      this.solids.push({
        poly: rectPolygon(def.x + p.x, def.z + p.z, pillar, pillar, def.angle),
        top: def.y + def.height,
      });
    }

    // Frente de arcos de medio punto recortados en un solo muro.
    const face = new THREE.Shape();
    face.moveTo(-def.length / 2, spring);
    for (let i = 0; i < def.bays; i += 1) {
      const a = -def.length / 2 + pillar + i * span;
      const b = a + span - pillar;
      face.lineTo(a, spring);
      face.absarc((a + b) / 2, spring, (b - a) / 2, Math.PI, 0, true);
    }
    face.lineTo(def.length / 2, spring);
    face.lineTo(def.length / 2, def.height + 0.3);
    face.lineTo(-def.length / 2, def.height + 0.3);
    face.closePath();
    const arches = new THREE.Mesh(
      new THREE.ExtrudeGeometry(face, { depth: pillar * 0.8, bevelEnabled: false, curveSegments: 14 }),
      stone,
    );
    arches.position.z = front - pillar * 0.4;
    arches.castShadow = true;
    arches.receiveShadow = true;
    this.upper.add(arches);
    const roof = box(this.upper, mats.surface('roofTile'), def.length + 0.3, 0.14, def.depth + 0.3, 0, def.height + 0.42, 0.1);
    roof.rotation.x = 0.06;
    mergeStatic(pillars);
    this.root.add(pillars, this.upper);
  }

  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    if (pointInPolygon(from.x, from.z, this.footprint)) return true;
    return segmentHitsPrism(from, camera, this.footprint, this.top);
  }

  setHidden(hidden: boolean): void {
    this.upper.visible = !hidden;
  }
}

export function addWall(parent: THREE.Object3D, mats: Materials, def: WallDef): void {
  const len = Math.hypot(def.b.x - def.a.x, def.b.z - def.a.z);
  const angle = Math.atan2(-(def.b.z - def.a.z), def.b.x - def.a.x);
  const strip = (thick: number, y0a: number, y0b: number, y1a: number, y1b: number, mat: THREE.Material): void => {
    const shape = new THREE.Shape([
      new THREE.Vector2(0, y0a),
      new THREE.Vector2(len, y0b),
      new THREE.Vector2(len, y1b),
      new THREE.Vector2(0, y1a),
    ]);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), mat);
    const offset = rotate(0, -thick / 2, angle);
    mesh.position.set(def.a.x + offset.x, 0, def.a.z + offset.z);
    mesh.rotation.y = angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  strip(def.thick, def.y0, def.y0, def.topA, def.topB, mats.surface('plaster'));
  // Albardilla de remate.
  strip(def.thick + 0.12, def.topA, def.topB, def.topA + 0.1, def.topB + 0.1, mats.surface('concrete'));
}

export function addSteps(parent: THREE.Object3D, mats: Materials, def: StepsDef): void {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.angle;
  const run = def.length / def.count;
  const rise = (def.yTop - def.yBottom) / def.count;
  for (let i = 0; i < def.count; i += 1) {
    const top = def.yTop - i * rise;
    const h = top - def.yBottom + 0.2;
    box(group, mats.surface('concrete'), def.width, h, run, 0, top - h / 2, -def.length / 2 + (i + 0.5) * run);
  }
  parent.add(group);
}

export function addLamp(parent: THREE.Object3D, mats: Materials, at: Vec2, y: number): void {
  const iron = mats.solid(0x23252a, 0.6, 0.4);
  box(parent, iron, 0.26, 0.4, 0.26, at.x, y + 0.2, at.z);
  box(parent, iron, 0.1, LAMP_HEIGHT, 0.1, at.x, y + LAMP_HEIGHT / 2, at.z);
  const glass = box(parent, lampGlow, 0.26, 0.32, 0.26, at.x, y + LAMP_HEIGHT, at.z);
  glass.castShadow = false;
  box(parent, iron, 0.38, 0.08, 0.38, at.x, y + LAMP_HEIGHT + 0.2, at.z);
}

export function addBench(parent: THREE.Object3D, mats: Materials, at: Vec2 & { angle: number }, y: number): void {
  const group = new THREE.Group();
  group.position.set(at.x, y, at.z);
  group.rotation.y = at.angle;
  const stone = mats.surface('concrete');
  box(group, stone, 1.8, 0.12, 0.5, 0, 0.44, 0);
  for (const s of [-0.65, 0.65]) box(group, stone, 0.22, 0.4, 0.42, s, 0.2, 0);
  parent.add(group);
}

export function propColliders(
  lamps: readonly Vec2[],
  benches: readonly (Vec2 & { angle: number })[],
  terrain: Terrain,
): Solid[] {
  return [
    ...lamps.map((p) => ({ poly: rectPolygon(p.x, p.z, 0.26, 0.26), top: terrain.heightAt(p.x, p.z) + LAMP_HEIGHT })),
    ...benches.map((p) => ({ poly: rectPolygon(p.x, p.z, 1.8, 0.5, p.angle), top: terrain.heightAt(p.x, p.z) + 0.5 })),
  ];
}
