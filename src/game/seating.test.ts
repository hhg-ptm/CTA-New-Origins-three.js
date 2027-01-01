import { describe, expect, it } from 'vitest';
import { CAR_KINDS, CAR_MODELS, isBike } from './carModels';
import { fitSeat } from './seating';
import { Vehicle } from './vehicle';

/** Lo que el techo real, medido en los `.glb`, queda por debajo de `cabin.top` donde va la cabeza. */
const SHELL = 0.09;
const HIP = 0.69;

describe('sentarse bajo un techo bajo', () => {
  it('nadie asoma por el techo de ningún coche, ni con pelo alto ni con gorra', () => {
    for (const kind of CAR_KINDS.filter((k) => !isBike(k) && !CAR_MODELS[k].open)) {
      const car = new Vehicle({ x: 0, z: 0, heading: 0 }, kind);
      for (const tall of [0.9, 1, 1.06]) for (const crown of [1.75, 1.79]) {
        const { scale, drop } = fitSeat(car.model, car.seat.y, crown * tall, tall);
        expect(car.seat.y + drop + crown * tall * scale, `${kind} ${tall} ${crown}`).toBeLessThan(CAR_MODELS[kind].cabin.top - SHELL);
      }
    }
  });

  it('las caderas siguen en el cojín, y donde sobra sitio no se toca a nadie', () => {
    const low = new Vehicle({ x: 0, z: 0, heading: 0 }, 'hypercar');
    const { scale, drop } = fitSeat(low.model, low.seat.y, 1.77);
    expect(scale).toBeGreaterThan(0.78);
    expect(HIP * scale + drop - HIP).toBeCloseTo(-0.06, 5);
    const van = new Vehicle({ x: 0, z: 0, heading: 0 }, 'van');
    expect(fitSeat(van.model, van.seat.y, 1.77)).toEqual({ scale: 1, drop: 0 });
  });
});
