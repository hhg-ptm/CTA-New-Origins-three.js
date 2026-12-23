import { describe, expect, it } from 'vitest';
import { Dogs } from './dogs';
import { NpcManager } from './npc';

const DT = 1 / 30;

describe('perros de la correa', () => {
  it('van al lado del dueño sin meterse entre sus piernas, ni cuando da la vuelta', () => {
    for (const breed of [1, 2, 3, 5, 8, 9]) {
      const npcs = new NpcManager();
      const a = npcs.spawn(1, [{ x: 0, z: 0 }]);
      a.dog = breed;
      const dogs = new Dogs(() => 0, () => false);
      let [x, z, inside, far] = [0, 0, 0, 0];
      for (let t = 0; t < 40; t += DT) {
        // Va, vuelve, gira en redondo y se para.
        const yaw = Math.floor(t / 5) % 2 ? Math.PI : 0;
        const pace = t % 5 < 3.5 ? 1.4 : 0;
        x += Math.sin(yaw + t * 0.1) * pace * DT;
        z += Math.cos(yaw + t * 0.1) * pace * DT;
        Object.assign(a, { x, z });
        dogs.update(npcs.agents, { x: 30, z: 0 }, DT);
        const dog = dogs.pack.get(a)!;
        const [fx, fz] = [Math.sin(dog.yaw), Math.cos(dog.yaw)];
        const along = Math.max(-0.25, Math.min(0.25, (x - dog.x) * fx + (z - dog.z) * fz));
        if (Math.hypot(dog.x + fx * along - x, dog.z + fz * along - z) < 0.24) inside += DT;
        far = Math.max(far, Math.hypot(dog.x - x, dog.z - z));
      }
      expect(inside, `casta ${breed}`).toBeLessThan(0.15);
      expect(far).toBeLessThan(2.4);
    }
  });
});
