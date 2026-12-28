import { describe, expect, it } from 'vitest';
import { Footing } from './footing';
import { ANKLE_M, bodyPose, DUCK, ducked, gaitStep, HIP_M, legsPose, type LegPose } from './gait';

const BONE = 0.38;
/** Cinemática directa: tobillo respecto al suelo bajo la cadera e inclinación del pie. */
function ankle(leg: LegPose, drop: number): { x: number; y: number; pitch: number } {
  const shin = leg.hip + leg.knee;
  return {
    x: BONE * (Math.sin(leg.hip) + Math.sin(shin)),
    y: HIP_M - drop - BONE * (Math.cos(leg.hip) + Math.cos(shin)),
    pitch: shin + leg.foot,
  };
}
const cycle = (from: number, to: number): number[] => Array.from({ length: 21 }, (_, i) => Math.PI / 2 + Math.PI * 2 * (from + ((to - from) * i) / 20));

describe('marcha', () => {
  it('no arrastra el pie apoyado mientras el cuerpo avanza', () => {
    for (const [speed, run, from, to] of [[1.3, 0, 0.12, 0.29], [2, 0, 0.12, 0.29], [5.3, 1, 0.045, 0.085]] as const) {
      const spots = cycle(from, to).map((phase) => {
        const pose = legsPose(phase, speed, run);
        const foot = ankle(pose.left, pose.drop);
        expect(foot.pitch).toBeCloseTo(0, 5);
        expect(Math.abs(foot.y - ANKLE_M)).toBeLessThan(0.01);
        return foot.x + (phase / Math.PI) * gaitStep(speed, run);
      });
      expect(Math.max(...spots) - Math.min(...spots)).toBeLessThan(0.01);
    }
  });

  it('ningún pie atraviesa el suelo y las rodillas doblan hacia su lado', () => {
    for (const [speed, run] of [[1.3, 0], [2, 0], [5.3, 1]] as const) {
      for (const phase of cycle(0, 1)) {
        const pose = legsPose(phase, speed, run);
        for (const leg of [pose.left, pose.right]) {
          const foot = ankle(leg, pose.drop);
          const toe = foot.y + 0.13 * Math.sin(foot.pitch) - ANKLE_M * Math.cos(foot.pitch);
          expect(toe).toBeGreaterThan(-0.035);
          expect(leg.knee).toBeLessThanOrEqual(0);
          expect(leg.knee).toBeGreaterThan(-2.5);
        }
      }
    }
  });

  it('al correr el talón sube atrás, la rodilla va al frente y el pie acompaña a la espinilla', () => {
    const poses = cycle(0, 1).map((phase) => legsPose(phase, 5.3, 1)).map((pose) => ({ ...pose.left, ...ankle(pose.left, pose.drop) }));
    const heel = poses.reduce((a, b) => (b.y > a.y ? b : a));
    expect(heel.y).toBeGreaterThan(0.42);
    expect(heel.x).toBeLessThan(0);
    expect(Math.min(...poses.map((p) => p.knee))).toBeLessThan(-1.8);
    expect(Math.max(...poses.map((p) => p.hip))).toBeGreaterThan(0.8);
    // El tobillo no se dobla más de lo que da una persona.
    for (const p of poses) expect(Math.abs(p.foot)).toBeLessThan(0.95);
  });

  it('avanza sin saltos entre fotogramas ni entre andar y correr', () => {
    for (let phase = 0; phase < 6.3; phase += 0.02) {
      for (const [speed, run] of [[2, 0], [3.5, 0.5], [5.3, 1]] as const) {
        const a = legsPose(phase, speed, run);
        const b = legsPose(phase + 0.02, speed, run);
        expect(Math.abs(a.left.hip - b.left.hip)).toBeLessThan(0.08);
        expect(Math.abs(a.left.knee - b.left.knee)).toBeLessThan(0.14);
        expect(Math.abs(a.drop - b.drop)).toBeLessThan(0.006);
      }
    }
  });

  it('en la escalera cada pie pisa su huella, sin hundirse ni flotar', () => {
    for (const [run0, rise] of [[0.3, 0.15], [0.21, 0.1875]] as const) {
      for (const way of [1, -1]) {
        for (const [speed, run] of rise < 0.16 ? [[1.6, 0], [4.2, 1]] as const : [[1.24, 0], [3.3, 1]] as const) {
          // Peldaños hacia +x: la huella va por encima de la rampa.
          const tread = (x: number): number => -Math.floor(x / run0) * rise;
          const footing = new Footing(tread);
          let deepest = 0;
          let tallest = -Infinity;
          let lowestThigh = Infinity;
          let highest = -Infinity;
          let biggestStep = 0;
          let floating = 0;
          let samples = 0;
          let last: number | null = null;
          const dt = 1 / 75;
          for (let d = 0, phase = 0; d < 8; d += speed * dt, phase += (speed * dt * Math.PI) / (gaitStep(speed, run) * footing.shrink)) {
            const x = way * d;
            const y = -(x / run0) * rise;
            const pose = bodyPose(phase, speed, run, 1, 0, footing.place(x, y, 0, way, 0, dt, true));
            for (const side of ['Left', 'Right'] as const) {
              // La pierna no da la vuelta ni el pie sube por encima de la rodilla.
              tallest = Math.max(tallest, pose.bones[`Leg${side}`][0]);
              lowestThigh = Math.min(lowestThigh, pose.bones[`Leg${side}`][0]);
              const foot = ankle({ hip: pose.bones[`Leg${side}`][0], knee: pose.bones[`Knee${side}`][0], foot: 0 }, pose.drop);
              highest = Math.max(highest, foot.y - (HIP_M - pose.drop));
            }
            if (d < 1.5) continue;
            if (last !== null) biggestStep = Math.max(biggestStep, Math.abs(y - pose.drop - last));
            last = y - pose.drop;
            let lowest = Infinity;
            for (const side of ['Left', 'Right'] as const) {
              const foot = ankle({ hip: pose.bones[`Leg${side}`][0], knee: pose.bones[`Knee${side}`][0], foot: pose.bones[`Foot${side}`][0] }, pose.drop);
              for (const p of [-0.06, 0.13]) {
                const sx = foot.x + p * Math.cos(foot.pitch) + ANKLE_M * Math.sin(foot.pitch);
                const sy = foot.y + p * Math.sin(foot.pitch) - ANKLE_M * Math.cos(foot.pitch);
                // Un centímetro de canto no cuenta como hundirse.
                const gap = y + sy - Math.min(tread(x + way * sx - 0.015), tread(x + way * sx + 0.015));
                deepest = Math.min(deepest, gap);
                lowest = Math.min(lowest, gap);
              }
            }
            samples += 1;
            if (lowest > 0.05) floating += 1;
          }
          expect(tallest).toBeLessThan(1.95);
          expect(lowestThigh).toBeGreaterThan(-0.6);
          expect(highest).toBeLessThan(-0.2);
          expect(deepest).toBeGreaterThan(-0.05);
          expect(biggestStep / dt).toBeLessThan(6);
          if (run === 0) expect(floating / samples).toBeLessThan(0.4);
        }
      }
    }
  });
});

describe('de pie y quieto', () => {
  it('cambia el peso de una pierna a otra poco a poco, y nada si las piernas las lleva un gesto', () => {
    const tilts: number[] = [];
    for (let t = 0; t < 40; t += 1 / 60) {
      tilts.push(bodyPose(0, 0, 0, 0, t).bones.Hips[2]);
      expect(Math.abs(bodyPose(0, 0, 0, 0, t, null, 0).bones.Hips[2])).toBe(0);
    }
    expect(Math.max(...tilts)).toBeGreaterThan(0.04);
    expect(Math.min(...tilts)).toBeLessThan(-0.04);
    for (let i = 1; i < tilts.length; i += 1) expect(Math.abs(tilts[i]! - tilts[i - 1]!)).toBeLessThan(0.002);
  });
});

describe('Agachado', () => {
  it('visto desde los ojos no adelanta los brazos', () => {
    const pose = bodyPose(0, 0, 0, 0, 0);
    expect(ducked(pose, 1, 0.3).bones.ArmLeft[0]).toBeCloseTo(pose.bones.ArmLeft[0]);
    expect(ducked(pose, 1).bones.ArmLeft[0]).toBeGreaterThan(pose.bones.ArmLeft[0]);
  });

  it('baja la cadera y cada pie se queda a la altura que llevaba', () => {
    for (const [phase, speed, move] of [[0, 0, 0], [0.4, 1.2, 1], [1.6, 1.2, 1], [3, 1.2, 1], [5, 1.2, 1]] as const) {
      const pose = bodyPose(phase, speed, 0, move, 0);
      const low = ducked(pose, 1);
      expect(low.drop - pose.drop).toBeCloseTo(DUCK.hips);
      for (const side of ['Left', 'Right'] as const) {
        const foot = (p: typeof pose): { x: number; y: number; pitch: number } => ankle({ hip: p.bones[`Leg${side}`][0], knee: p.bones[`Knee${side}`][0], foot: p.bones[`Foot${side}`][0] }, p.drop);
        const [was, now] = [foot(pose), foot(low)];
        expect(Math.abs(now.y - was.y)).toBeLessThan(0.015);
        expect(Math.abs(now.x - was.x)).toBeLessThan(0.015);
        expect(now.pitch).toBeCloseTo(was.pitch, 5);
      }
      expect(ducked(pose, 0)).toBe(pose);
    }
  });
});
