import { describe, expect, it } from 'vitest';
import { boardPlace, boardPose, BLOWS, BREAK_S, breakWork, type DoorWork, GATE_S, GATE_SHUT_S, gateShutWork, gateWork, HAUL_FROM, haulPose, LATCH_S, OPEN_S, openWork, PUSH, SHUT_S, shutWork, type Pose } from './ride';

const LIMB = 0.43;
/** Pie respecto a la cadera: hacia fuera, abajo y adelante. */
function footOf(pose: Pose, side: 'Left' | 'Right'): { out: number; down: number; ahead: number } {
  const [flex, , spread] = pose[`Leg${side}`]!;
  const knee = pose[`Knee${side}`]![0];
  const long = LIMB * Math.cos(flex) + LIMB * Math.cos(flex + knee);
  return { out: Math.sin(Math.abs(spread)) * long, down: Math.cos(spread) * long, ahead: LIMB * Math.sin(flex) + LIMB * Math.sin(flex + knee) };
}
const largest = (a: Pose, b: Pose): number => Math.max(...Object.keys(a).flatMap((k) => a[k as keyof Pose]!.map((v, i) => Math.abs(v - (b[k as keyof Pose]?.[i] ?? 0)))));

describe('subir y bajar del coche', () => {
  it('acaba en la postura de conducir, por la puerta que sea', () => {
    expect(largest(boardPose(1, 0, 0, 1), boardPose(1, 0, 0, -1))).toBeLessThan(1e-9);
    expect(largest(boardPose(1), boardPose(1.0001))).toBeLessThan(0.01);
  });

  it('mientras se sienta, el pie de fuera no se despega del suelo ni lo atraviesa', () => {
    for (let p = 0.32; p <= 0.68; p += 0.02) {
      const hip = LIMB * 2 - 0.42 * boardPlace(p).sink;
      const { down, ahead } = footOf(boardPose(p, 0, 0, 1), 'Left');
      expect(Math.abs(down - hip), `p ${p.toFixed(2)}`).toBeLessThan(0.09);
      expect(Math.abs(ahead)).toBeLessThan(0.1);
    }
  });

  it('nada da tirones: de un fotograma a otro los huesos se mueven poco', () => {
    const step = 1 / 60 / 1.35;
    for (let p = 0; p < 1 + PUSH; p += step) expect(largest(boardPose(p), boardPose(p + step)), `subir ${p.toFixed(2)}`).toBeLessThan(0.3);
    for (let p = 0; p < HAUL_FROM; p += step) expect(largest(boardPose(p, 0, 1), boardPose(p + step, 0, 1)), `a rastras ${p.toFixed(2)}`).toBeLessThan(0.45);
    for (let p = 0; p < 1; p += step) expect(largest(haulPose(p), haulPose(p + step))).toBeLessThan(0.3);
  });
});

describe('abrir, forzar y cerrar puertas', () => {
  const works: Record<string, [(t: number) => DoorWork, number]> = {
    abrir: [(t) => openWork(t, 1), OPEN_S], 'abrir ya forzada': [(t) => openWork(t, -1, true), OPEN_S], cerrar: [(t) => shutWork(t, 1), SHUT_S],
    forzar: [(t) => breakWork(t, 1), BREAK_S], portones: [gateWork, GATE_S], 'cerrar portones': [gateShutWork, GATE_SHUT_S],
  };

  it('nada da tirones y todo acaba suelto y donde empezó', () => {
    for (const [name, [work, long]] of Object.entries(works)) {
      for (let t = 0; t < long; t += 1 / 60) {
        const [a, b] = [work(t), work(t + 1 / 60)];
        expect(largest(a.pose, b.pose), `${name} ${t.toFixed(2)}`).toBeLessThan(0.3);
        expect(Math.abs(a.near - b.near), name).toBeLessThan(0.25);
        expect(Math.abs(a.grip - b.grip), name).toBeLessThan(0.25);
      }
      if (name === 'forzar') continue;
      expect(work(long).near, name).toBeCloseTo(0, 5);
      expect(work(long).grip, name).toBeCloseTo(0, 5);
    }
  });

  it('al ceder el pestillo la mano está en el tirador, y del robo se pasa a abrir sin soltarlo', () => {
    expect(openWork(LATCH_S, 1).grip).toBeGreaterThan(0.99);
    const [last, first] = [breakWork(BREAK_S, 1), openWork(0, 1, true)];
    expect(Math.abs(last.near - first.near)).toBeLessThan(1e-6);
    expect(Math.abs(last.grip - first.grip)).toBeLessThan(1e-6);
    expect(largest(last.pose, first.pose)).toBeLessThan(0.1);
  });

  it('los golpes llegan a la luna y luego la mano pasa por debajo de la cintura de la puerta', () => {
    for (const blow of BLOWS) expect(breakWork(blow, 1).spot[0]).toBeLessThan(0.8);
    const depths = Array.from({ length: 50 }, (_, i) => breakWork(1.2 + i * 0.012, 1).spot);
    expect(depths.some(([out, up]) => out < 0.65 && up < 0)).toBe(true);
  });
});
