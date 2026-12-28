import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bendWrist, gripHand, heelOf, wristSkin, type WristPath } from './gripHands';
import { weaponHold } from './weaponView';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

describe('manos sobre el arma', () => {
  it('la que va bajo el cañón se deforma sin cambiar de malla', () => {
    for (const id of ['smg', 'shotgun']) {
      const hand = gripHand(id, weaponHold(id).shape!, 'Left');
      const other = hand.morphAttributes.position![0]!;
      expect(other.count).toBe(hand.getAttribute('position').count);
      for (const at of [hand.getAttribute('position'), other]) for (let i = 0; i < at.count; i += 1) expect(Number.isFinite(at.getX(i) + at.getY(i) + at.getZ(i))).toBe(true);
    }
    expect(gripHand('pistol', weaponHold('pistol').shape!, 'Left').morphAttributes.position).toBeUndefined();
  });

  it('con el arma cruzada, el talón de la izquierda sale de lado y no a lo largo del cañón', () => {
    const { shape } = weaponHold('smg');
    const [behind, aside] = [0, 1].map((across) => v(...heelOf(shape!, 'Left', across).out).normalize());
    expect(behind!.y).toBeLessThan(-0.6);
    expect(aside!.x).toBeLessThan(-0.6);
    expect(aside!.y).toBeGreaterThan(0);
  });

  it('la muñeca va de la mano a la manga sin escalones ni caras del revés', () => {
    const skin = wristSkin();
    const path: WristPath = { heel: v(0, 0, 0), out: v(0, -1, 0), wide: v(1, 0, 0), wrist: v(0.02, -0.03, 0), elbow: v(0.25, -0.12, 0.05) };
    bendWrist(skin, path);
    const at = skin.getAttribute('position');
    const rings = at.count / 12;
    const middles = Array.from({ length: rings }, (_, i) => {
      const c = v(0, 0, 0);
      for (let j = 0; j < 12; j += 1) c.add(new THREE.Vector3().fromBufferAttribute(at, i * 12 + j));
      return c.divideScalar(12);
    });
    for (let i = 1; i < rings; i += 1) expect(middles[i]!.distanceTo(middles[i - 1]!)).toBeLessThan(0.025);
    // Acaba dentro de la manga, sobre el antebrazo.
    const sleeve = path.elbow.clone().sub(path.wrist).normalize();
    expect(middles[rings - 1]!.clone().sub(path.wrist).normalize().dot(sleeve)).toBeGreaterThan(0.99);
    // La cara y su normal miran al mismo lado.
    const index = skin.index!;
    const facing = skin.getAttribute('normal');
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, index.getX(t + k)));
      const face = b!.sub(a!).cross(c!.sub(a!));
      expect(face.dot(new THREE.Vector3().fromBufferAttribute(facing, index.getX(t)))).toBeGreaterThan(-1e-7);
    }
  });
});
