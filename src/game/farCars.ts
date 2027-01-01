import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../core/geom';
import { blindAlley, laneEnds, Route, type RoadNet } from '../core/roads';
import { mulberry32 } from '../core/rng';
import { mist } from '../render/mist';

/** Coche visto de lejos: carrocería, luneta y ruedas en un centenar de triángulos. La pintura la pone cada uno. */
export function farCar(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  /** Tronco de pirámide: medidas abajo y arriba. */
  const block = (w: number, w1: number, y0: number, y1: number, z0: number, z1: number, in0: number, in1: number, tone: readonly [number, number, number]): void => {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const up = p.getY(i) > 0;
      const front = p.getZ(i) > 0;
      p.setXYZ(i, Math.sign(p.getX(i)) * (up ? w1 : w) / 2, up ? y1 : y0, front ? z1 - (up ? in1 : 0) : z0 + (up ? in0 : 0));
    }
    g.computeVertexNormals();
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => tone).flat(), 3));
    parts.push(g);
  };
  const [paint, glass, rubber] = [[1, 1, 1], [0.05, 0.06, 0.07], [0.04, 0.04, 0.04]] as const;
  block(1.76, 1.7, 0.28, 0.86, -2.02, 2.05, 0.05, 0.12, paint);
  block(1.62, 1.28, 0.86, 1.36, -1.72, 1.02, 0.42, 0.68, glass);
  block(1.3, 1.22, 1.35, 1.44, -1.3, 0.36, 0.06, 0.08, paint);
  for (const z of [-1.28, 1.3]) block(1.8, 1.8, 0.02, 0.6, z - 0.31, z + 0.31, 0.1, 0.1, rubber);
  return mergeGeometries(parts);
}

export function farPaint(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name: 'FarCar', vertexColors: true, roughness: 0.4, metalness: 0.15 });
  material.onBeforeCompile = mist;
  return material;
}

/** Entre qué distancias circulan: más cerca son coches de verdad y más lejos no se distinguen. */
const NEAR_M = 150;
const FAR_M = 520;
const MOST = 70;
const PAINTS = [0xe4e2dc, 0xb9bcbe, 0x26282b, 0xe4e2dc, 0x6d7278, 0x2b3f66, 0x8c2f2a, 0xc9c4b6] as const;

interface Runner { route: Route; paint: THREE.Color; speed: number }

/**
 * El tráfico de las calles que solo se ven al fondo: recorren su carril sin física ni conductor, en una llamada de
 * dibujo. Al acercarse, el que cabe pasa a ser un coche de verdad por el mismo carril.
 */
export class FarTraffic {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly lights: THREE.Points;
  private readonly runners: Runner[] = [];
  private readonly rnd = mulberry32(77);
  private readonly mids: Float32Array;
  private readonly usable: Uint8Array;
  private readonly close: number[] = [];
  private at: Vec2 = { x: Infinity, z: Infinity };

  constructor(private readonly net: RoadNet, private readonly ground: (x: number, z: number) => number) {
    this.root.name = 'far-traffic';
    this.mids = new Float32Array(net.links.length * 2);
    this.usable = new Uint8Array(net.links.length);
    net.links.forEach((link, i) => {
      const [a, b] = laneEnds(net, i);
      this.mids.set([(a.x + b.x) / 2, (a.z + b.z) / 2], i * 2);
      this.usable[i] = link.bus ? 0 : 1;
    });
    this.mesh = new THREE.InstancedMesh(farCar(), farPaint(), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color());
    // Dos faros y dos pilotos por coche.
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 6), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: MOST }, () => [1, 0.93, 0.75, 1, 0.08, 0.04]).flat(), 3));
    this.lights = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }));
    this.lights.frustumCulled = false;
    this.lights.visible = false;
    this.root.add(this.mesh, this.lights);
  }

  /** Calles de la corona en la que circulan; se mira otra vez cada cien metros. */
  private around(x: number, z: number): void {
    if (Math.hypot(x - this.at.x, z - this.at.z) < 100) return;
    this.at = { x, z };
    this.close.length = 0;
    for (let i = 0; i < this.usable.length; i += 1) {
      const d = Math.hypot(this.mids[i * 2]! - x, this.mids[i * 2 + 1]! - z);
      if (this.usable[i] && d > NEAR_M && d < FAR_M && !blindAlley(this.net, i)) this.close.push(i);
    }
  }

  /** `share`, cuántos circulan a esta hora, de 0 a 1. `adopt` convierte uno en coche de verdad y dice si ha podido. */
  update(dt: number, x: number, z: number, share: number, night: number, adopt: (route: Route) => boolean): void {
    this.around(x, z);
    const most = Math.round(MOST * share);
    if (this.close.length > 0) for (let n = 0; n < 4 && this.runners.length < most; n += 1) {
      const route = new Route(this.net, this.close[Math.floor(this.rnd() * this.close.length)]!, this.rnd);
      route.along = route.length() * this.rnd();
      this.runners.push({ route, speed: Math.min(13, route.speed) * (0.8 + this.rnd() * 0.3), paint: new THREE.Color(PAINTS[Math.floor(this.rnd() * PAINTS.length)]!) });
    }
    const [m, spin] = [new THREE.Matrix4(), new THREE.Euler(0, 0, 0, 'YXZ')];
    const lights = this.lights.geometry.getAttribute('position') as THREE.BufferAttribute;
    let count = 0;
    for (let i = this.runners.length - 1; i >= 0; i -= 1) {
      const o = this.runners[i]!;
      const going = o.route.travel(Math.min(o.speed, o.route.speed * 1.1) * dt);
      const at = o.route.at(0);
      const d = Math.hypot(at.x - x, at.z - z);
      if (!going || d > FAR_M * 1.15 || i >= most || (d < NEAR_M - 8 && (adopt(o.route) || d < NEAR_M - 30))) {
        this.runners.splice(i, 1);
        continue;
      }
      const [sin, cos] = [at.dx, at.dz];
      const [front, back] = [this.ground(at.x + sin * 1.3, at.z + cos * 1.3), this.ground(at.x - sin * 1.3, at.z - cos * 1.3)];
      m.makeRotationFromEuler(spin.set(-Math.atan2(front - back, 2.6), Math.atan2(sin, cos), 0)).setPosition(at.x, (front + back) / 2, at.z);
      this.mesh.setMatrixAt(count, m);
      this.mesh.setColorAt(count, o.paint);
      lights.setXYZ(count * 2, at.x + sin * 2.15, front + 0.65, at.z + cos * 2.15);
      lights.setXYZ(count * 2 + 1, at.x - sin * 2.12, back + 0.75, at.z - cos * 2.12);
      count += 1;
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.lights.visible = night > 0.2;
    this.lights.geometry.setDrawRange(0, count * 2);
    lights.needsUpdate = true;
  }
}
