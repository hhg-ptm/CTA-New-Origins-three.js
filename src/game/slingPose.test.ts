import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { along, beat, detour, type Flank, type Frame, girthOf, lean, longPlace, shortPlace, type Sway, sway } from './slingPose';

const back = (x: number, y: number): number => 0.13 - x * x * 0.8 - Math.abs(y - 1.2) * 0.05;
const frame = (extra: Partial<Frame> = {}): Frame => ({ back, belly: () => -0.13, hip: () => 0.17, pack: false, satchel: false, ...extra });
const SIDES: readonly Flank[] = [1, -1];
const LONG = ['shotgun', 'smg', 'bat'];
const axis = (turn: THREE.Quaternion, x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyQuaternion(turn);

describe('dónde se cuelgan las armas', () => {
  it('la recta de la espalda deja todos los puntos por dentro', () => {
    const points: [number, number][] = [[0.9, 0.1], [1.1, 0.14], [1.3, 0.12], [1.45, 0.08]];
    const { a, b } = lean(points);
    for (const [y, z] of points) expect(a + b * y).toBeGreaterThanOrEqual(z - 1e-9);
    expect(Math.min(...points.map(([y, z]) => a + b * y - z))).toBeLessThan(1e-9);
  });

  it('las largas van a la espalda, cada una a su lado, con el cañón arriba y sin meterse en el cuerpo', () => {
    for (const id of LONG) for (const side of SIDES) {
      const size = girthOf(id);
      const { at, turn, bone } = longPlace(side, size, frame());
      expect(bone).toBe('TorsoPivot');
      expect(Math.sign(at.x)).toBe(side);
      const barrel = axis(turn, 0, 1, 0);
      expect(barrel.y).toBeGreaterThan(0.9);
      for (let d = -size.down; d <= size.up; d += 0.05) {
        const p = at.clone().addScaledVector(barrel, d);
        if (p.y > 0.91 && p.y < 1.43) expect(p.z - size.half).toBeGreaterThanOrEqual(back(p.x, p.y) - 0.003);
      }
    }
  });

  it('dos largas no se cruzan', () => {
    const [a, b] = SIDES.map((side) => longPlace(side, girthOf('shotgun'), frame()));
    for (const d of [-0.2, 0, 0.3, 0.6]) {
      const x = (p: typeof a): number => p!.at.x + axis(p!.turn, 0, 1, 0).x * d;
      expect(x(a) - x(b)).toBeGreaterThan(0.08);
    }
  });

  it('con mochila se apartan a los lados de ella', () => {
    for (const id of LONG) for (const side of SIDES) {
      const size = girthOf(id);
      const { at } = longPlace(side, size, frame({ pack: true }));
      expect(Math.abs(at.x) - size.half).toBeGreaterThan(0.172);
    }
  });

  it('la corta va en la cadera con la boca abajo, por fuera del cuerpo', () => {
    for (const side of SIDES) {
      const { at, turn, bone } = shortPlace(side, frame());
      expect(bone).toBe('Hips');
      expect(at.x * side).toBeGreaterThan(0.17);
      expect(axis(turn, 0, 1, 0).y).toBeCloseTo(-1);
    }
  });

  it('con bandolera, la funda de la derecha pasa delante', () => {
    const { at } = shortPlace(1, frame({ satchel: true }));
    expect(at.z).toBeLessThan(-0.13);
    expect(shortPlace(-1, frame({ satchel: true })).at.x).toBeLessThan(-0.17);
  });
});

describe('el gesto', () => {
  it('empieza en las manos y acaba en su sitio, sin saltos', () => {
    const out = { move: 0, spin: 0, lead: 0, help: 0, slide: 0 };
    expect(beat(0, out)).toMatchObject({ move: 0, spin: 0, lead: 1, help: 1 });
    expect(beat(1, out)).toMatchObject({ move: 1, spin: 1, lead: 0, help: 0 });
    let last = 0;
    for (let p = 0; p <= 1; p += 0.02) {
      const { move } = beat(p, out);
      expect(move).toBeGreaterThanOrEqual(last);
      expect(move - last).toBeLessThan(0.06);
      last = move;
    }
  });

  it('el arma rodea el cuerpo por el lado en el que va', () => {
    const from = new THREE.Vector3(0.1, 1.1, -0.3);
    const p = new THREE.Vector3();
    for (const side of SIDES) {
      const to = longPlace(side, girthOf('shotgun'), frame()).at;
      const [b, c] = detour(true, side);
      for (let u = 0; u <= 1; u += 0.02) {
        along(u, from, b, c, to, p);
        // A la altura del cuerpo ha de ir por fuera del tronco.
        if (Math.abs(p.z) < 0.08) expect(p.x * side).toBeGreaterThan(0.2);
      }
      expect(p.distanceTo(to)).toBeLessThan(0.05);
    }
  });

  it('el cuerpo acompaña, sin saltos, y vuelve a su postura', () => {
    const lean: Sway = { chest: [0, 0, 0], head: [0, 0, 0], strap: 0 };
    for (const side of SIDES) {
      for (const long of [true, false]) {
        let last = [0, 0, 0, 0, 0, 0, 0];
        for (let p = 0; p <= 1.0001; p += 0.02) {
          const { chest, head, strap } = sway(p, long, side, lean);
          const now = [...chest, ...head, strap / 4];
          now.forEach((v, i) => expect(Math.abs(v - last[i]!)).toBeLessThan(0.05));
          last = now;
        }
        last.forEach((v) => expect(v).toBeCloseTo(0));
        // El hombro de ese lado va hacia atrás.
        expect(sway(0.5, long, side, lean).chest[1] * side).toBeLessThan(0);
      }
    }
  });
});
