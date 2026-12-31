import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bumperZone, extend, split } from './bumper';
import { FallenParts } from './fallenParts';

const shell = new THREE.Box3(new THREE.Vector3(-0.87, 0.19, -2.24), new THREE.Vector3(0.87, 1.43, 2.16));
const lamps = new THREE.Box3(new THREE.Vector3(-0.79, 0.62, 1.83), new THREE.Vector3(0.79, 0.74, 2.18));

describe('parachoques', () => {
  it('queda por delante de la rueda y por debajo de los faros', () => {
    const zone = bumperZone(true, shell, lamps, { z: 1.3, radius: 0.32 })!;
    expect(zone.z).toBeGreaterThan(1.62);
    expect(zone.top).toBeLessThan(0.62);
    expect(bumperZone(true, shell, new THREE.Box3(), { z: 1.3, radius: 0.32 })).toBeNull();
  });

  it('corta limpio y no pierde ni repite chapa', () => {
    const box = new THREE.BoxGeometry(1.7, 1.2, 4.4, 8, 12, 24).translate(0, 0.8, 0);
    const zone = bumperZone(false, shell, lamps, { z: -1.3, radius: 0.32 })!;
    const parts = split(box.index!.array, box.attributes.position!.array, zone)!;
    expect(parts.loose.length).toBeGreaterThan(0);
    const at = extend(box.attributes.position!.array, 3, parts.cuts);
    const area = (index: ArrayLike<number>): number => {
      let sum = 0;
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < index.length; i += 3) {
        a.fromArray(at, index[i]! * 3);
        sum += b.fromArray(at, index[i + 1]! * 3).sub(a).cross(c.fromArray(at, index[i + 2]! * 3).sub(a)).length() / 2;
      }
      return sum;
    };
    expect(area(parts.kept) + area(parts.loose)).toBeCloseTo(area(box.index!.array), 3);
    for (const i of parts.loose) {
      expect(at[i * 3 + 1]!).toBeLessThan(zone.top + 1e-4);
      expect(-at[i * 3 + 2]!).toBeGreaterThan(zone.z - 1e-4);
    }
  });
});

describe('piezas por el suelo', () => {
  it('cae, se queda quieta apoyada en el suelo y a su tiempo se retira', () => {
    const scene = new THREE.Scene();
    const parts = new FallenParts(scene);
    const piece = new THREE.Group();
    piece.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 0.3)));
    piece.position.set(0, 2.5, 0);
    piece.updateMatrixWorld(true);
    parts.toss(piece, 6, 2);
    for (let t = 0; t < 8; t += 1 / 60) parts.update(1 / 60, () => 2, () => false);
    const y = piece.position.y;
    expect(y).toBeGreaterThan(2);
    expect(y).toBeLessThan(2.35);
    parts.update(1 / 60, () => 2, () => false);
    expect(piece.position.y).toBe(y);
    for (let t = 0; t < 120; t += 1) parts.update(1, () => 2, () => false);
    expect(scene.children).toHaveLength(0);
  });
});
