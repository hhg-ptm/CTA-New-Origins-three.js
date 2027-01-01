import { describe, expect, it } from 'vitest';
import { deskOf, roomBlockers } from './hallRooms';
import { CACERES } from './zones/caceres';

const rooms = CACERES.halls!.filter((h) => h.kind === 'station' || h.kind === 'congress');

describe('salas públicas', () => {
  it('están la estación y el Palacio de Congresos', () => {
    expect(rooms.map((h) => h.kind)).toEqual(['station', 'congress', 'station']);
  });

  it('se llega andando de la puerta a quien atiende y al fondo', () => {
    for (const hall of rooms) {
      const blockers = roomBlockers(hall);
      const [cell, r] = [0.25, 0.3];
      const free = (x: number, z: number): boolean => Math.abs(x) < hall.w / 2 - 0.25 - r && z < -r && z > -hall.d + 0.25 + r
        && blockers.every(([bx, bz, w, d]) => Math.abs(x - bx) > w / 2 + r || Math.abs(z - bz) > d / 2 + r);
      const seen = new Set<string>();
      const queue: [number, number][] = [[0, -2]];
      while (queue.length > 0) {
        const [i, j] = queue.pop()!;
        const key = `${i},${j}`;
        if (seen.has(key) || !free(i * cell, j * cell)) continue;
        seen.add(key);
        queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      const reach = (x: number, z: number, near: number): boolean => [...seen].some((k) => { const [i, j] = k.split(',').map(Number) as [number, number]; return Math.hypot(i * cell - x, j * cell - z) < near; });
      const desk = deskOf(hall);
      expect(reach(desk.x, desk.z, 2.2), `${hall.name}: mostrador`).toBe(true);
      expect(reach(0, -hall.d + 4.6, 1), `${hall.name}: fondo`).toBe(true);
      for (const [x, z, w, d] of blockers) expect(Math.abs(x) + w / 2 <= hall.w / 2 && z - d / 2 >= -hall.d && z + d / 2 <= 0, `${hall.name}: ${x}, ${z}`).toBe(true);
    }
  });
});
