import { describe, expect, it } from 'vitest';
import type { NpcAgent } from '../game/npc';
import type { LiftEnd } from './lift';
import { LiftSquad } from './liftSquad';

const LOW: LiftEnd = { at: { x: 0, y: 0, z: 0 }, stand: { x: 0, z: 1.6 }, face: 0, floor: 0 };
const HIGH: LiftEnd = { at: { x: 30, y: 40, z: 0 }, stand: { x: 30, z: 1.6 }, face: 0, floor: 17 };
const cop = (id: number): NpcAgent => ({ id, x: 0, z: 2, y: 0, floor: 0, active: true, alive: true, down: 0 }) as unknown as NpcAgent;

describe('agentes en el ascensor', () => {
  const walk = (a: NpcAgent, to: { x: number; z: number }): void => { a.x = to.x; a.z = to.z; };
  const make = (): LiftSquad => new LiftSquad({ walk, drop: () => {} }, () => {});

  it('suben de dos en dos a por quien está arriba, y bajan cuando ya no está', () => {
    const squad = make();
    const team = [cop(1), cop(2), cop(3)];
    for (let t = 0; t < 4; t += 0.1) squad.update(0.1, team, [LOW, HIGH], true);
    expect(team.map((a) => a.pin !== undefined)).toEqual([true, true, false]);
    for (let t = 0; t < 30; t += 0.1) squad.update(0.1, team, [LOW, HIGH], true);
    expect(team.map((a) => [a.floor, a.pin])).toEqual([[17, undefined], [17, undefined], [17, undefined]]);
    for (let t = 0; t < 30; t += 0.1) squad.update(0.1, team, [LOW, HIGH], false);
    expect(team.map((a) => a.floor)).toEqual([0, 0, 0]);
    expect(squad.busy).toBe(false);
  });

  it('no llama al ascensor si no hay nadie a quien buscar', () => {
    const squad = make();
    const team = [cop(1)];
    for (let t = 0; t < 10; t += 0.1) squad.update(0.1, team, [LOW, HIGH], false);
    expect([team[0]!.pin, squad.busy]).toEqual([undefined, false]);
  });
});
