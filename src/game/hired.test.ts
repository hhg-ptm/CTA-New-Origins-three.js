import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../core/path';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { Crowd, type Presence } from './mind';
import { NpcManager } from './npc';

const DT = 1 / 30;
const WHO = 4321;
const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 20);
const grid = new PathGrid(world, PROTOTIPO.bounds);

/** Alguien citado en la calle y el jugador delante, a tres metros y a la vista. */
function scene(hired: boolean) {
  const npcs = new NpcManager();
  const crowd = new Crowd(npcs, grid, { sees: () => true, punch() {}, calling() {}, reported() {} }, 5);
  crowd.guests = { expected: () => true, hired: () => hired, perform(m, p) { m.self.face = Math.atan2(p.x - m.self.x, p.z - m.self.z); } };
  const p: Presence = { x: 0, z: 17, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: -1, inCar: false, alive: true, hour: 12, sees: () => true };
  const m = crowd.summon(WHO, { x: 0, z: 14 }, p, false)!;
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += DT) {
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
    }
  };
  run(2);
  return { crowd, m, p, run };
}

describe('empleados del jugador', () => {
  it('a otro citado, un arma en la mano o apuntarle sí lo altera', () => {
    for (const aiming of [false, true]) {
      const { m, p, run } = scene(false);
      Object.assign(p, { weapon: 'gun', aiming });
      run(6);
      expect(m.act, `apuntando: ${aiming}`).not.toBe('deal');
    }
  });

  it('el empleado ni se inmuta: sigue a lo suyo, no levanta las manos ni lo denuncia', () => {
    const { crowd, m, p, run } = scene(true);
    for (const aiming of [false, true]) {
      Object.assign(p, { weapon: 'gun', aiming });
      for (let n = 0; n < 20; n += 1) {
        run(0.5);
        expect(m.act).toBe('deal');
        expect(m.mustCall).toBe(false);
      }
    }
    expect(crowd.mark({ ...p, z: 15.5 })).toBeNull();
  });

  it('un tiro al lado sí lo asusta, y si le hacen daño deja de ser de los suyos', () => {
    const shot = scene(true);
    Object.assign(shot.p, { weapon: 'gun', aiming: true });
    shot.crowd.sense({ kind: 'shot', x: 0, z: 17, mine: true });
    expect(shot.m.act).not.toBe('deal');
    const hurt = scene(true);
    hurt.m.self.health -= 20;
    hurt.run(0.2);
    expect(hurt.m.wronged).toBe(true);
    expect(hurt.m.act).not.toBe('deal');
  });
});
