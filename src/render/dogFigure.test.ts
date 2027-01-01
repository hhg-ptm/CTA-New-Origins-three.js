import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BREEDS, DogFigure, type DogPose } from './dogFigure';

const REST: DogPose = { phase: 0, go: 0, run: 0, sit: 0, lie: 0, sniff: 0, headYaw: 0, headPitch: 0, wag: 0 };

describe('perros', () => {
  it.each(BREEDS.map((b, i) => [i, b] as const))('la raza %d pisa el suelo de pie, andando, corriendo, sentada y tumbada', (_, breed) => {
    const dog = new DogFigure(breed, new THREE.MeshBasicMaterial());
    const mesh = dog.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    const lowest = (pose: Partial<DogPose>): number => {
      dog.pose({ ...REST, ...pose });
      dog.root.updateMatrixWorld(true);
      mesh.skeleton.update();
      const v = new THREE.Vector3();
      let low = Infinity;
      for (let i = 0; i < mesh.geometry.attributes.position!.count; i += 1) low = Math.min(low, mesh.getVertexPosition(i, v).y);
      return low;
    };
    const poses: Partial<DogPose>[] = [{}, { sit: 1 }, { sit: 1, lie: 1 }, { sniff: 1 }, ...[0, 1, 2, 3, 4, 5].flatMap((phase) => [{ phase, go: 1 }, { phase, go: 1, run: 1 }])];
    for (const pose of poses) {
      const low = lowest(pose);
      expect(low, JSON.stringify(pose)).toBeGreaterThan(-0.035);
      expect(low, JSON.stringify(pose)).toBeLessThan(pose.run ? 0.09 : 0.03);
    }
    dog.dispose();
  });
});
