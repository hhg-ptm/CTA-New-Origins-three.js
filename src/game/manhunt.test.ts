import { describe, expect, it } from 'vitest';
import { CrimeTracker, finesOf } from './crime';
import { Manhunt, type Guise } from './manhunt';

const linen: Guise = { clothes: 'lino', clothesText: 'camisa de lino', ride: null, rideText: '' };
const black: Guise = { ...linen, clothes: 'negra', clothesText: 'camiseta negra' };
const inCar: Guise = { ...linen, ride: '3-sedan', rideText: 'un vehículo: berlina' };
const here = { x: 0, z: 0 };

/** Segundos que tardan en desistir. */
function escape(level: number, at: { x: number; z: number }, guise: Guise): number {
  const hunt = new Manhunt();
  hunt.update(0.1, level, true, here, linen);
  for (let t = 0; t < 400; t += 0.1) if (hunt.update(0.1, level, false, at, guise)) return t;
  return Infinity;
}

describe('búsqueda', () => {
  it('no se acaba mientras lo ven, y dura más cuanto más grave', () => {
    const hunt = new Manhunt();
    for (let i = 0; i < 2000; i += 1) expect(hunt.update(0.1, 2, true, here, linen)).toBe(false);
    expect(hunt.left).toBe(1);
    expect(escape(1, here, linen)).toBeLessThan(escape(3, here, linen));
    expect(escape(3, here, linen)).toBeLessThan(escape(5, here, linen));
  });

  it('fuera de la zona, o cambiado de ropa, se cansan antes', () => {
    const stay = escape(3, here, linen);
    expect(escape(3, { x: 300, z: 0 }, linen)).toBeLessThan(stay * 0.6);
    expect(escape(3, here, black)).toBeLessThan(stay * 0.75);
  });

  it('en coche buscan el coche y a pie, la ropa', () => {
    const hunt = new Manhunt();
    hunt.describe(inCar);
    expect(hunt.wantedFor).toContain('berlina');
    expect(hunt.recognised(inCar)).toBe(true);
    expect(hunt.recognised({ ...inCar, ride: '7-van' })).toBe(false);
    expect(hunt.recognised(linen)).toBe(true);
    expect(hunt.recognised(black)).toBe(false);
  });

  it('escapar de algo grave deja una orden de busca; de algo leve, no', () => {
    for (const [level, warrant] of [[2, false], [3, true]] as const) {
      const hunt = new Manhunt();
      hunt.update(0.1, level, true, here, linen);
      while (!hunt.update(0.1, level, false, here, linen));
      expect(hunt.warrant > 0).toBe(warrant);
      expect(hunt.zone).toBeNull();
    }
  });
});

describe('delitos', () => {
  it('cada delito tiene su tope por mucho que se repita', () => {
    const crime = new CrimeTracker();
    for (let i = 0; i < 20; i += 1) crime.report('trespass', 4, 0, 0, i);
    expect(crime.wantedLevel).toBe(1);
    for (let i = 0; i < 20; i += 1) crime.report('theft', 4, 0, 0, i);
    expect(crime.wantedLevel).toBe(2);
    crime.report('police_homicide', 4, 0, 0, 1);
    expect(crime.wantedLevel).toBe(5);
    // Algo leve después no la baja.
    crime.report('trespass', 1, 0, 0, 2);
    expect(crime.wantedLevel).toBe(5);
  });

  it('la multa junta lo repetido y pone primero lo más caro', () => {
    const fines = finesOf(['trespass', 'theft', 'trespass']);
    expect(fines.map((f) => [f.name, f.times])).toEqual([['Robo', 1], ['Entrar donde no se debe', 2]]);
    expect(fines[1]!.euros).toBe(90);
  });

  it('sin testigos no hay delito, y saldar cuentas lo borra todo', () => {
    const crime = new CrimeTracker();
    expect(crime.report('robbery', 0, 0, 0, 1)).toBe(0);
    expect(crime.charges).toEqual([]);
    crime.report('robbery', 1, 0, 0, 1);
    crime.clear();
    expect([crime.wantedLevel, crime.charges.length]).toEqual([0, 0]);
  });
});
