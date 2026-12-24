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
      expect(inside, `perro ${breed}`).toBeLessThan(0.15);
      expect(far).toBeLessThan(2.4);
    }
  });

  it('con el dueño sentado se echa delante o al lado, nunca detrás del banco', () => {
    for (let who = 1; who <= 24; who += 1) {
      const npcs = new NpcManager();
      const a = npcs.spawn(1, [{ x: 0.45, z: 0.62 }]);
      a.dog = who;
      // Banco de 1,8 × 0,5 m que mira a +Z, con su respaldo.
      const dogs = new Dogs(() => 0, (x, z) => Math.abs(x) < 0.9 + 0.18 && Math.abs(z) < 0.25 + 0.18);
      a.face = 0;
      for (let t = 0; t < 2; t += DT) dogs.update(npcs.agents, { x: 30, z: 0 }, DT);
      Object.assign(a, { x: 0.45, z: -0.02, pin: { x: 0.45, z: -0.02 }, base: 'sit' });
      for (let t = 0; t < 16; t += DT) dogs.update(npcs.agents, { x: 30, z: 0 }, DT);
      const dog = dogs.pack.get(a)!;
      expect(dog.z, `perro ${who}`).toBeGreaterThan(0.3);
      expect(Math.hypot(dog.x - a.x, dog.z - a.z)).toBeLessThan(1.6);
      expect(dog.pose.lie, 'acaba tumbado').toBeGreaterThan(0.9);
    }
  });
});
