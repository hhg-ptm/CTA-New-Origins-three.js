import { beforeEach, describe, expect, it } from 'vitest';
import type { Spot } from '../world/estates/villa';
import { Repose } from './repose';

const DT = 1 / 30;
const spot = (kind: 'shower' | 'bath', y: number): Spot => ({ kind, floor: 0, stand: { x: 0, z: 1 }, at: { x: 0, y, z: 0 }, face: 0 });
const LAYERS = ['head', 'top', 'shoes', 'legs'];

describe('desvestirse para ducharse', () => {
  let moving: boolean;
  let down: boolean;
  let worn: number[];
  let water: boolean[];
  /** Prendas quitadas cuando empieza y cuando acaba el agua. */
  let offInWater: number[];
  const position = { x: 0, y: 0, z: 0 };
  let repose: Repose;
  const run = (seconds: number): void => { for (let t = 0; t < seconds; t += DT) repose.update(DT); };
  const off = (): number => worn.at(-1) ?? 0;

  beforeEach(() => {
    moving = down = false;
    worn = [];
    water = [];
    offInWater = [];
    Object.assign(position, { x: 0.2, z: 1.3 });
    repose = new Repose({
      body: { position, facingX: 0, facingZ: -1, blend() {}, settle() {}, rise() {} },
      stroll(dx, dz, dt) { position.x += dx * dt * 1.5; position.z += dz * dt * 1.5; },
      moving: () => moving, down: () => down, hunted: () => false, gaze() {}, tv() {}, zap: () => '',
      clothes: { layers: () => LAYERS, wear: (n) => worn.push(n) },
      bath(at) { water.push(at !== null); offInWater.push(off()); },
      hour: () => 12, sleep() {}, note() {},
    });
  });

  it('se quita todo de una en una antes del agua, y al salir se lo pone al revés', () => {
    for (const kind of ['shower', 'bath'] as const) {
      worn.length = water.length = offInWater.length = 0;
      repose.begin(kind, spot(kind, 0.1));
      run(6);
      expect(worn).toEqual([1, 2, 3, 4]);
      expect(water).toEqual([true]);
      expect(repose.bare).toBe(true);
      moving = true;
      run(0.1);
      moving = false;
      run(4);
      expect(water).toEqual([true, false]);
      expect(offInWater).toEqual([4, 4]);
      expect(worn).toEqual([1, 2, 3, 4, 3, 2, 1, 0]);
      expect([repose.busy, repose.bare, repose.dark]).toEqual([false, false, 0]);
    }
  });

  it('si se arrepiente, lo tiran o tiene prisa, acaba vestido sin haberse mojado de más', () => {
    for (const after of [0.3, 0.9, 1.5, 2.2, 3, 3.6, 3.9, 5]) for (const how of ['quit', 'hold', 'down'] as const) {
      worn.length = 0;
      repose.begin('shower', spot('shower', 0.1));
      run(after);
      if (how === 'down') down = true;
      else moving = true;
      // Un toque más corto se pierde mientras la imagen aclara, como siempre.
      run(how === 'hold' ? 5 : how === 'quit' ? 0.6 : 0.1);
      moving = down = false;
      run(how === 'down' ? 0 : 5);
      expect([off(), repose.busy, repose.bare], `${how} a los ${after} s`).toEqual([0, false, false]);
      expect(water.filter(Boolean).length).toBe(water.filter((on) => !on).length);
    }
  });

  it('mientras falte una prenda, está tapado', () => {
    repose.begin('shower', spot('shower', 0.1));
    for (let t = 0; t < 12; t += DT) {
      moving = t > 7 && t < 7.1;
      repose.update(DT);
      if (off() > 0) expect(repose.bare).toBe(true);
    }
    expect(off()).toBe(0);
  });
});
