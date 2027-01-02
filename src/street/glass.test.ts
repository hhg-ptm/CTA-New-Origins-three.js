import { beforeEach, describe, expect, it } from 'vitest';
import { Tipsy } from '../core/tipsy';
import { DRINKS } from '../game/drinks';
import { Glass } from './glass';

const [BEER] = DRINKS.home;

describe('vaso en la mano', () => {
  let busy = false;
  let moving = false;
  let tipsy: Tipsy;
  let glass: Glass;
  const run = (seconds: number): void => { for (let t = 0; t < seconds; t += 1 / 30) glass.update(1 / 30); };
  beforeEach(() => {
    busy = moving = false;
    tipsy = new Tipsy();
    glass = new Glass({ tipsy, busy: () => busy, moving: () => moving, pour: () => {}, sound: () => {}, note: () => {} });
  });

  it('se sirve, se bebe a sorbos y se acaba', () => {
    glass.serve(BEER!);
    expect(glass.held).toBeNull();
    run(1.3);
    expect(glass.held).toBe('beer');
    for (let n = 0; n < BEER!.sips; n += 1) { expect(glass.use()).toBe(true); run(2.1); }
    expect(glass.held).toBeNull();
    expect(tipsy.belly).toBeCloseTo(BEER!.units, 5);
    expect(glass.use()).toBe(false);
  });

  it('moverse mientras se sirve lo cancela; con el vaso ya en la mano se puede andar', () => {
    glass.serve(BEER!);
    moving = true;
    run(1.5);
    expect(glass.held).toBeNull();
    glass.take(BEER!);
    run(1);
    expect(glass.held).toBe('beer');
  });

  it('pulsar varias veces no da más de un sorbo', () => {
    glass.take(BEER!);
    for (let i = 0; i < 20; i += 1) { glass.use(); run(0.05); }
    run(2);
    expect(tipsy.belly).toBeCloseTo(BEER!.units / BEER!.sips, 5);
  });

  it('con las manos ocupadas se deja, y con demasiadas copas no se sirve más', () => {
    glass.take(BEER!);
    expect(glass.refusal).not.toBeNull();
    busy = true;
    run(0.1);
    expect(glass.held).toBeNull();
    tipsy.drink(8);
    expect(glass.refusal).toBe('Ya has bebido bastante');
    glass.take(BEER!);
    expect(glass.held).toBeNull();
  });
});
