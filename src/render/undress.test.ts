import { describe, expect, it } from 'vitest';
import { citizenLook } from './citizens';
import type { Outfit } from './outfit';
import { swimwear } from './swimwear';
import { undressing } from './undress';

const MAN: Outfit = { shirt: 1, pattern: { kind: 'dots', b: 1, c: 2 }, jacket: 2, hood: true, pants: 3, hair: 4, skin: 0xffeedd, cap: 5, glasses: 'sun', beard: true };

describe('quitarse la ropa', () => {
  it('prenda a prenda, sin tocar lo que llevaba', () => {
    const before = structuredClone(MAN);
    const steps = undressing(MAN);
    expect(steps.map((s) => s.layer)).toEqual(['head', 'over', 'top', 'shoes', 'legs']);
    expect(steps[0]!.look).toMatchObject({ jacket: 2, hood: true, pants: 3 });
    expect(steps[0]!.look.cap).toBeUndefined();
    expect(steps[1]!.look).toMatchObject({ shirt: 1, pants: 3 });
    expect(steps[1]!.look.jacket).toBeUndefined();
    expect(steps[2]!.look.bareChest).toBe(true);
    expect(steps[3]!.look.barefoot).toBe(true);
    expect(MAN).toEqual(before);
  });

  it('debajo no hay nada que ver: siempre queda una malla lisa, y conserva cara y pelo', () => {
    for (let who = 0; who < 300; who += 1) {
      const look = citizenLook(who);
      const bare = undressing(look).at(-1)!.look;
      expect(bare.shorts).toBe(true);
      expect(bare.pants).toBeDefined();
      expect(bare.shirt).toBeDefined();
      expect(bare.pattern).toBeUndefined();
      if (look.female) expect(bare.bareChest).toBeUndefined();
      expect([bare.skin, bare.hair, bare.hairStyle, bare.face, bare.build]).toEqual([look.skin, look.hair, look.hairStyle, look.face, look.build]);
    }
  });

  it('en bañador solo se quita el bañador', () => {
    expect(undressing(swimwear(MAN)).map((s) => s.layer)).toEqual(['legs']);
  });
});
