import { describe, expect, it } from 'vitest';
import { isNational, unitKind } from '../game/carModels';
import { officerLook } from './officers';

const force = (national: boolean) => Array.from({ length: 120 }, (_, i) => officerLook(7000 + i, national));

describe('agentes de policía', () => {
  it('hay mujeres y hombres en los dos cuerpos', () => {
    for (const national of [false, true]) {
      const women = force(national).filter((o) => o.female).length;
      expect(women).toBeGreaterThan(25);
      expect(women).toBeLessThan(80);
    }
  });

  it('cada uno es siempre la misma persona, y distinta de las demás', () => {
    expect(officerLook(7003, true)).toEqual(officerLook(7003, true));
    const faces = new Set(force(false).map((o) => JSON.stringify([o.face, o.hair, o.skin, o.hairStyle])));
    expect(faces.size).toBeGreaterThan(100);
  });

  it('todos llevan el uniforme de su cuerpo, y ninguno prendas de calle', () => {
    const [local, national] = [force(false), force(true)];
    expect(new Set(local.map((o) => o.shirt)).size).toBe(1);
    expect(local[0]!.shirt).not.toBe(national[0]!.shirt);
    for (const o of [...local, ...national]) {
      expect(o.cap).toBeDefined();
      expect([o.jacket, o.skirt, o.backpack, o.scarf, o.pattern, o.hat]).toEqual(Array(6).fill(undefined));
      if (o.female) expect(o.beardStyle).toBeUndefined();
    }
  });

  it('salen primero los municipales y luego tres coches distintos de la Nacional', () => {
    const units = [1, 2, 3, 4, 5].map(unitKind);
    expect(units.map(isNational)).toEqual([false, false, true, true, true]);
    expect(new Set(units.slice(2)).size).toBe(3);
  });
});
