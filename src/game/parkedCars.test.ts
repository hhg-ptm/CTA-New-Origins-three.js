import { describe, expect, it } from 'vitest';
import { ParkedCars } from './parkedCars';

const bays = Array.from({ length: 60 }, (_, i) => ({ x: i * 6.4, z: 0, heading: Math.PI / 2 }));

describe('los coches aparcados', () => {
  it('siempre están los mismos en las mismas plazas, y alguna queda libre', () => {
    const [a, b] = [new ParkedCars(bays, () => 0), new ParkedCars(bays, () => 0)];
    const full = bays.filter((p) => a.holds(p));
    expect(full).toEqual(bays.filter((p) => b.holds(p)));
    expect(full.length).toBeGreaterThan(40);
    expect(full.length).toBeLessThan(60);
  });

  it('chocan con su forma: por el costado se pasa a un metro', () => {
    const cars = new ParkedCars(bays, () => 0);
    const p = bays.find((q) => cars.holds(q))!;
    expect(cars.touches(p.x, p.z, 0.27)).toBe(true);
    expect(cars.touches(p.x, p.z + 1.3, 0.27)).toBe(false);
  });

  it('el que se tiene al lado se cambia por uno de verdad y deja su sitio', () => {
    const cars = new ParkedCars(bays, () => 0);
    const p = bays.find((q) => cars.holds(q))!;
    const car = cars.wanted(p.x, p.z + 1.5)!;
    expect(car).not.toBeNull();
    cars.yield(car.index, true);
    expect(cars.holds(car)).toBe(false);
    cars.yield(car.index, false);
    expect(cars.holds(car)).toBe(true);
  });

  it('el que no se dibuja no estorba, y vuelve en cuanto se va el que lo tapaba', () => {
    const cars = new ParkedCars(bays, () => 0);
    const p = bays.find((q) => cars.holds(q))!;
    let covered = true;
    const busy = (c: { x: number }): boolean => covered && c.x === p.x;
    cars.update(p.x, p.z, busy);
    expect(cars.touches(p.x, p.z, 0.27)).toBe(false);
    expect(cars.update(p.x, p.z, busy)).toBe(false);
    covered = false;
    expect(cars.update(p.x, p.z, busy)).toBe(true);
    expect(cars.touches(p.x, p.z, 0.27)).toBe(true);
  });
});
