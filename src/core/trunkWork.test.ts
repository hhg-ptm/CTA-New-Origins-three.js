import { describe, expect, it } from 'vitest';
import type { Pose } from './ride';
import { dig, lidMove, rummagePose, TRUNK_OPEN_S, TRUNK_SHUT_S, trunkOpen, trunkShut, type TrunkWork } from './trunkWork';

const MOVES = ['lift', 'side', 'drop'] as const;
const FRAME = 1 / 60;
const turns = (pose: Pose): number[] => Object.values(pose).flat();
const jump = (a: TrunkWork, b: TrunkWork): number => Math.max(...turns(a.pose).map((v, i) => Math.abs(v - turns(b.pose)[i]!)));

describe('el gesto del maletero', () => {
  for (const move of MOVES) {
    for (const [name, work, total] of [['abrir', trunkOpen, TRUNK_OPEN_S[move]], ['cerrar', trunkShut, TRUNK_SHUT_S[move]]] as const) {
      it(`${name} (${move}) no da tirones y acaba suelto`, () => {
        let last = work(move, 0);
        expect(last.level).toBeCloseTo(name === 'abrir' ? 0 : 1);
        for (let t = FRAME; t <= total; t += FRAME) {
          const now = work(move, t);
          expect(jump(now, last)).toBeLessThan(0.15);
          expect(Math.abs(now.near - last.near)).toBeLessThan(0.3);
          // La tapa solo va en un sentido, y no sale de su recorrido.
          expect((now.level - last.level) * (name === 'abrir' ? 1 : -1)).toBeGreaterThanOrEqual(-1e-9);
          expect(now.level).toBeGreaterThanOrEqual(0);
          expect(now.level).toBeLessThanOrEqual(1);
          last = now;
        }
        const end = work(move, total);
        expect(end.level).toBeCloseTo(name === 'abrir' ? 1 : 0);
        expect(end.hands.Left + end.hands.Right).toBeCloseTo(0);
        expect(end.near).toBeCloseTo(0);
      });
    }

    it(`la tapa no se mueve sin una mano encima (${move})`, () => {
      for (let t = FRAME; t <= TRUNK_OPEN_S[move]; t += FRAME) {
        const now = trunkOpen(move, t);
        if (now.level > 0.02 && now.level < 0.6) expect(Math.max(now.hands.Left, now.hands.Right)).toBeGreaterThan(0.6);
      }
    });
  }

  it('cuanto más lejos queda el borde, más se arrima', () => {
    expect(trunkOpen('lift', 0.3, 2).near).toBeGreaterThan(trunkOpen('lift', 0.3, 1).near);
    expect(rummagePose(1, 0, 2).near).toBeGreaterThan(rummagePose(1, 0, 1).near);
  });

  it('para llegar al fondo dobla la espalda y las rodillas', () => {
    const [up, down] = [rummagePose(0, 0), rummagePose(dig(1), 0)];
    expect(down.pose.TorsoPivot![0]).toBeLessThan(up.pose.TorsoPivot![0] - 0.4);
    expect(down.sink).toBeGreaterThan(up.sink);
  });

  it('cada tapa, con su gesto', () => {
    expect((['up', 'deck', 'winged', 'hood', 'side', 'drop'] as const).map(lidMove)).toEqual(['lift', 'lift', 'lift', 'lift', 'side', 'drop']);
  });
});
