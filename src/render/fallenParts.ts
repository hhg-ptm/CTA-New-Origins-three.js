import * as THREE from 'three';

/** Piezas que puede haber a la vez por el suelo, y segundos que se quedan. */
const MOST = 10;
const LASTS_S = 90;
const GRAVITY = 9.8;

interface Piece {
  group: THREE.Group;
  /** De su centro a lo que toca el suelo. */
  rest: number;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  left: number;
  still: boolean;
}

const TURN = new THREE.Quaternion();
const FLAT = new THREE.Quaternion();
const EULER = new THREE.Euler();
const AXIS = new THREE.Vector3();

/** Piezas que un coche ha perdido: caen, dan un par de botes, resbalan y se quedan en la calle un rato. */
export class FallenParts {
  private readonly pieces: Piece[] = [];

  constructor(private readonly scene: THREE.Object3D) {}

  /** Suelta una pieza que ya está colocada en el mundo, con la velocidad que llevaba el coche. */
  toss(group: THREE.Group, vx: number, vz: number): void {
    // Solo cuentan los vértices de sus triángulos: los comparte con el coche entero.
    let low = 0;
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const { index, attributes } = node.geometry as THREE.BufferGeometry;
      for (const i of index?.array ?? []) low = Math.min(low, node.position.y + attributes.position!.getY(i));
    });
    this.scene.add(group);
    const side = Math.sign(vx * 0.7 + vz) || 1;
    this.pieces.push({ group, rest: Math.max(0.03, -low), v: new THREE.Vector3(vx, 1.4, vz), spin: new THREE.Vector3(2.2 * side, 1.6, 0.8 * side), left: LASTS_S, still: false });
    while (this.pieces.length > MOST) this.drop(0);
  }

  private drop(i: number): void {
    const [piece] = this.pieces.splice(i, 1);
    piece!.group.removeFromParent();
  }

  /** Retira una pieza antes de tiempo, porque su coche se ha arreglado. */
  recall(group: THREE.Object3D): void {
    const i = this.pieces.findIndex((p) => p.group === group);
    if (i >= 0) this.drop(i);
  }

  update(dt: number, ground: (x: number, z: number, y: number) => number, blocked: (x: number, z: number, y: number) => boolean): void {
    for (let i = this.pieces.length - 1; i >= 0; i -= 1) {
      const p = this.pieces[i]!;
      p.left -= dt;
      if (p.left <= 0) {
        this.drop(i);
        continue;
      }
      if (p.still) continue;
      const step = Math.min(dt, 0.05);
      const { position: at, quaternion: q } = p.group;
      p.v.y -= GRAVITY * step;
      const [nx, nz] = [at.x + p.v.x * step, at.z + p.v.z * step];
      // Contra una pared rebota poco.
      if (blocked(nx, nz, at.y)) {
        p.v.x *= -0.25;
        p.v.z *= -0.25;
      } else {
        at.x = nx;
        at.z = nz;
      }
      at.y += p.v.y * step;
      const speed = p.spin.length();
      if (speed > 1e-4) q.premultiply(TURN.setFromAxisAngle(AXIS.copy(p.spin).divideScalar(speed), speed * step));
      const floor = ground(at.x, at.z, at.y) + p.rest;
      if (at.y > floor) continue;
      at.y = floor;
      if (p.v.y < -1.2) {
        p.v.y *= -0.28;
        p.spin.multiplyScalar(0.55);
      } else p.v.y = 0;
      const drag = Math.exp(-4.5 * step);
      p.v.x *= drag;
      p.v.z *= drag;
      p.spin.multiplyScalar(drag);
      // Ya en el suelo se tiende: guarda hacia dónde mira y pierde lo que tenga de ladeada.
      EULER.setFromQuaternion(q, 'YXZ');
      q.slerp(FLAT.setFromEuler(EULER.set(0, EULER.y, 0, 'YXZ')), 1 - Math.exp(-9 * step));
      if (p.v.y === 0 && Math.hypot(p.v.x, p.v.z) < 0.08 && q.angleTo(FLAT) < 0.02) p.still = true;
    }
  }
}
