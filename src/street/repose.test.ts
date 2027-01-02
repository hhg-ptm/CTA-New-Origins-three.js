import { beforeEach, describe, expect, it } from 'vitest';
import type { Spot } from '../world/estates/villa';
import { Repose, type Placed, type RestKind } from './repose';

const DT = 1 / 30;
const spot = (kind: RestKind, y: number, stand: { x: number; z: number }): Spot => ({ kind, floor: 0, stand, at: { x: 0, y, z: 0 }, face: 0 });
const SOFA = spot('sofa', 0.49, { x: 0, z: 0.6 });
const BED = spot('bed', 0.62, { x: 0.9, z: 0 });
const SHOWER = spot('shower', 0.05, { x: 0, z: 1 });
const BATH = spot('bath', 0.13, { x: 0.8, z: 0 });

describe('Sofá, cama y ducha', () => {
  let moving = false;
  let down = false;
  let hunted = false;
  let slept: number[] = [];
  let bathed: boolean[] = [];
  let tv = false;
  let last: Placed | null = null;
  let upright = true;
  const position = { x: 0, y: 0, z: 0 };
  let repose: Repose;

  const run = (seconds: number): void => { for (let t = 0; t < seconds; t += DT) repose.update(DT); };
  const begin = (at: Spot): void => {
    Object.assign(position, { x: at.stand.x + 0.3, z: at.stand.z + 0.4 });
    repose.begin(at.kind as RestKind, at, null);
  };

  beforeEach(() => {
    moving = down = hunted = tv = false;
    upright = true;
    slept = [];
    bathed = [];
    last = null;
    repose = new Repose({
      body: { position, facingX: 0, facingZ: -1, blend: () => {}, settle(at) { last = at; upright = false; }, rise() { upright = true; } },
      stroll(dx, dz, dt) { position.x += dx * dt * 1.5; position.z += dz * dt * 1.5; },
      moving: () => moving, down: () => down, hunted: () => hunted, gaze: () => {}, tv: () => { tv = !tv; }, zap: () => 'otra', bath: (at) => bathed.push(at !== null),
      hour: () => 23, sleep: (hours) => slept.push(hours), note: () => {},
    });
  });

  it('se sienta, enciende la tele y se levanta al moverse', () => {
    begin(SOFA);
    run(4.5);
    expect(tv).toBe(true);
    expect(last!.y).toBeCloseTo(0.56);
    expect(repose.prompts().use).toBe('Cambiar de canal');
    moving = true;
    run(0.1);
    moving = false;
    expect(tv).toBe(false);
    run(2.5);
    expect(repose.busy).toBe(false);
    expect(upright).toBe(true);
  });

  it('moverse lo deja en cualquier momento', () => {
    for (const at of [SOFA, BED, SHOWER]) for (const after of [0.05, 0.5, 1, 1.6, 2.4, 3.5, 5]) {
      begin(at);
      run(after);
      moving = true;
      run(0.6);
      moving = false;
      run(4);
      expect(repose.busy, `${at.kind} a los ${after} s`).toBe(false);
      expect(upright).toBe(true);
      expect(repose.dark).toBe(0);
    }
    expect(bathed.filter(Boolean).length).toBe(bathed.filter((on) => !on).length);
  });

  it('duerme las horas elegidas, una sola vez, y sigue tumbado', () => {
    begin(BED);
    run(6);
    expect(repose.prompts().use).toBe('Dormir 8 horas, hasta las 07:00');
    repose.other();
    expect(repose.prompts().use).toBe('Dormir 2 horas, hasta las 01:00');
    repose.use();
    run(6);
    expect(slept).toEqual([2]);
    expect(last!.lean).toBeCloseTo(1.5);
    expect(repose.busy).toBe(true);
  });

  it('con la policía detrás no se duerme, y si llega a medias despierta', () => {
    begin(BED);
    run(6);
    hunted = true;
    repose.use();
    run(4);
    expect(slept).toEqual([]);
    hunted = false;
    repose.use();
    run(0.4);
    hunted = true;
    run(4);
    expect(slept).toEqual([]);
    expect(repose.dark).toBe(0);
  });

  it('en la bañera se recuesta en el agua, no se queda de pie, y sale vestido', () => {
    begin(BATH);
    run(5);
    expect(bathed).toEqual([true]);
    expect(last!.lean).toBeGreaterThan(0.5);
    expect(last!.y).toBeLessThan(0.4);
    expect(repose.prompts()).toEqual({ move: 'Salir de la bañera' });
    moving = true;
    run(0.1);
    moving = false;
    run(2);
    expect(bathed).toEqual([true, false]);
    expect(repose.busy).toBe(false);
    expect(upright).toBe(true);
  });

  it('el brazo que saca de la bañera es el del lado por el que entra, no el de la pared', () => {
    for (const [x, out, wet] of [[0.8, 'ArmLeft', 'ArmRight'], [-0.8, 'ArmRight', 'ArmLeft']] as const) {
      begin(spot('bath', 0.13, { x, z: 0 }));
      run(5);
      expect(Math.abs(last!.bones[out]![2])).toBeGreaterThan(1);
      expect(Math.abs(last!.bones[wet]![2])).toBeLessThan(0.3);
      repose.drop();
    }
  });

  it('si lo tumban se acaba todo, y la ropa vuelve', () => {
    begin(SHOWER);
    run(4);
    expect(bathed).toEqual([true]);
    down = true;
    run(0.1);
    expect(bathed).toEqual([true, false]);
    expect(repose.busy).toBe(false);
    expect(repose.dark).toBe(0);
  });
});
