import { beforeEach, describe, expect, it } from 'vitest';
import { Lift, type LiftCab, type LiftEnd, type LiftTrip } from './lift';

const DT = 1 / 30;
const LOW: LiftEnd = { at: { x: 0, y: 0, z: 0 }, stand: { x: 0, z: 1.4 }, face: 0, floor: 0 };
const HIGH: LiftEnd = { at: { x: 50, y: 40, z: 9 }, stand: { x: 51.4, z: 9 }, face: Math.PI / 2, floor: 17 };

describe('ascensor', () => {
  let pos: { x: number; y: number; z: number };
  let floor: number;
  let moving: boolean;
  let down: boolean;
  let ready: boolean;
  let films: (LiftEnd | null)[];
  let doors: number[];
  let lift: Lift;
  let trip: LiftTrip;
  const cab = (i: number): LiftCab => ({ place: () => {}, slide: (open) => { doors[i] = open; }, show: () => {} });
  const run = (seconds: number): void => { for (let t = 0; t < seconds; t += DT) lift.update(DT); };
  beforeEach(() => {
    pos = { x: 0, y: 0, z: 1.4 };
    floor = 0;
    moving = down = false;
    ready = true;
    films = [];
    doors = [0, 0];
    lift = new Lift({
      body: { position: pos, heed: null },
      walk: (dx, dz, dt) => { pos.x += dx * 1.4 * dt; pos.z += dz * 1.4 * dt; },
      shift: (x, z, end) => { Object.assign(pos, { x, z, y: end.at.y }); floor = end.floor; },
      moving: () => moving, down: () => down, gaze: () => {}, eyes: () => false, film: (end) => { films.push(end); }, sound: () => {},
    });
    trip = { from: LOW, to: HIGH, cabs: [cab(0), cab(1)], ready: () => ready, storeys: [0, 13] };
  });

  it('sube y deja en la puerta de arriba, con la cabina cerrada detrás', () => {
    lift.begin(trip);
    run(14);
    lift.idle(2);
    expect(lift.busy).toBe(false);
    expect(floor).toBe(17);
    expect(Math.hypot(pos.x - HIGH.stand.x, pos.z - HIGH.stand.z)).toBeLessThan(0.1);
    expect(doors).toEqual([0, 0]);
    expect(films.at(-1)).toBeNull();
  });

  it('solo cambia de planta con las puertas cerradas', () => {
    lift.begin(trip);
    for (let t = 0; t < 14; t += DT) {
      const before = floor;
      lift.update(DT);
      if (floor !== before) expect([lift.sealed, ...doors]).toEqual([true, 0, 0]);
    }
  });

  it('moverse antes de que se cierre lo deja donde estaba', () => {
    lift.begin(trip);
    run(1.1);
    moving = true;
    run(3);
    expect(lift.busy).toBe(false);
    expect(floor).toBe(0);
    expect(pos.z).toBeGreaterThan(1.2);
  });

  it('espera en marcha a que el ático esté montado', () => {
    ready = false;
    lift.begin(trip);
    run(20);
    expect([lift.busy, floor]).toEqual([true, 0]);
    ready = true;
    run(8);
    expect([lift.busy, floor]).toEqual([false, 17]);
  });

  it('si lo tumban a medio camino no se queda dentro del hueco', () => {
    lift.begin(trip);
    run(4);
    down = true;
    run(0.1);
    expect(lift.busy).toBe(false);
    expect([pos.x, pos.z]).toEqual([LOW.stand.x, LOW.stand.z]);
    expect(films.at(-1)).toBeNull();
  });
});
