import { describe, expect, it } from 'vitest';
import { ROLES, type Role } from '../empire/staff';
import { citizenLook } from './citizens';
import { dressForWork } from './staffwear';

const roles = (Object.keys(ROLES) as Role[]).filter((r) => r !== 'seguridad');

describe('ropa de trabajo', () => {
  it('cada puesto se distingue de los demás y de la gente, y nadie pierde su cara', () => {
    for (let who = 0; who < 200; who += 1) {
      const own = citizenLook(who);
      const worn = roles.map((role) => dressForWork({ ...citizenLook(who) }, role));
      const cut = (o: typeof own): string => JSON.stringify([o.shirt, o.jacket, o.vest, o.pants, o.cap]);
      expect(new Set([cut(own), ...worn.map(cut)]).size).toBe(roles.length + 1);
      for (const w of worn) {
        expect([w.skin, w.hair, w.face, w.female, w.build]).toEqual([own.skin, own.hair, own.face, own.female, own.build]);
        expect([w.backpack, w.skirt, w.shorts, w.pattern]).toEqual([undefined, undefined, undefined, undefined]);
      }
    }
  });

  it('los vigilantes se quedan como estaban', () => {
    expect(dressForWork({ ...citizenLook(4) }, 'seguridad')).toEqual(citizenLook(4));
  });
});
