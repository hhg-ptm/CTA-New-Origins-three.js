import { beforeEach, describe, expect, it } from 'vitest';
import { swimming } from '../core/swim';
import { basinOf, toWater, WATER_M } from '../world/estates/basin';
import type { Placed } from './repose';
import { Swim } from './swim';

const DT = 1 / 30;
/** Diez por cinco, con la escalerilla en z = 5. */
const BASIN = basinOf({ kind: 'piscina', deep: true, poly: [{ x: 0, z: 0 }, { x: 0, z: 5 }, { x: 10, z: 5 }, { x: 10, z: 0 }] });

describe('Piscina', () => {
  let wish = { x: 0, z: 0, run: false };
  let down = false;
  let caught = false;
  let mine = true;
  let last: Placed | null = null;
  let upright = true;
  const position = { x: 0, y: 2, z: 0 };
  let swim: Swim;
  const run = (seconds: number, each?: () => void): void => { for (let t = 0; t < seconds; t += DT) { swim.update(DT); each?.(); } };

  beforeEach(() => {
    wish = { x: 0, z: 0, run: false };
    down = caught = false;
    upright = mine = true;
    swim = new Swim({
      body: { position, facingX: 1, facingZ: 0, blend: () => {}, settle(at) { last = at; upright = false; }, rise() { upright = true; } },
      poolAt: (x, z, near) => (toWater(BASIN, x, z) <= near ? { basin: BASIN, y: 2 } : null),
      mine: () => mine, stow: () => {}, wish: () => wish, down: () => down, caught: () => caught, splash: () => {}, ring: () => {},
    });
  });
  const at = (x: number, z: number): void => { Object.assign(position, { x, z }); };

  it('se tira, flota, nada hasta la pared sin salirse y sale por la escalerilla', () => {
    at(2, -0.4);
    expect(swim.prompt(2, -0.4)).toBe('Tirarte al agua');
    expect(swim.enter()).toBe(true);
    run(3);
    expect(toWater(BASIN, position.x, position.z)).toBeLessThan(-0.3);
    expect(last!.y).toBeLessThan(2 + WATER_M);
    wish = { x: 1, z: 0.4, run: true };
    let flattest = 0;
    run(12, () => {
      expect(toWater(BASIN, position.x, position.z)).toBeLessThan(-0.3);
      flattest = Math.min(flattest, last!.lean);
    });
    expect(position.x).toBeGreaterThan(8.5);
    expect(flattest).toBeLessThan(-1);
    // Contra la pared se queda flotando.
    expect(last!.lean).toBeGreaterThan(-0.2);
    wish = { x: 0, z: 0, run: false };
    swim.use();
    run(25);
    expect(swim.busy).toBe(false);
    expect(upright).toBe(true);
    expect(toWater(BASIN, position.x, position.z)).toBeGreaterThan(0.4);
    expect(Math.hypot(position.x - BASIN.ladder.x, position.z - BASIN.ladder.z)).toBeLessThan(0.7);
  });

  it('en una piscina ajena no hay baño', () => {
    mine = false;
    at(2, -0.4);
    expect(swim.prompt(2, -0.4)).toBeNull();
    expect(swim.enter()).toBe(false);
  });

  it('junto a la escalerilla baja por ella', () => {
    at(BASIN.ladder.x + 0.4, BASIN.ladder.z - BASIN.n.z * 0.7);
    expect(swim.prompt(position.x, position.z)).toBe('Bajar al agua');
    swim.enter();
    run(4);
    expect(toWater(BASIN, position.x, position.z)).toBeLessThan(0);
    expect(swim.out).toBe('Salir por la escalerilla');
  });

  it('ir a la escalerilla se cancela al moverse', () => {
    at(8, 2);
    swim.watch(false);
    run(2);
    swim.use();
    run(0.5);
    wish = { x: 1, z: 0, run: false };
    run(0.1);
    expect(swim.out).toBe('Salir por la escalerilla');
  });

  it('caer de un salto también moja; en el aire, aún no', () => {
    at(5, 2.5);
    swim.watch(true);
    expect(swim.busy).toBe(false);
    swim.watch(false);
    expect(swim.busy).toBe(true);
  });

  it('si lo detienen acaba en la orilla', () => {
    at(5, 1.5);
    swim.watch(false);
    run(2);
    down = caught = true;
    run(0.1);
    expect(swim.busy).toBe(false);
    expect(toWater(BASIN, position.x, position.z)).toBeGreaterThan(0.4);
  });

  it('la cabeza queda fuera del agua, flotando y nadando', () => {
    for (const [go, fast] of [[0, 0], [1, 0], [1, 1]] as const) for (let c = 0; c < 1; c += 0.1) {
      const { hip, lean } = swimming(c * 3, c, go, fast);
      // Del centro de la cadera a los ojos.
      expect(hip + 0.62 * Math.cos(lean) + 0.12 * Math.sin(-lean)).toBeGreaterThan(0.02);
    }
  });
});
