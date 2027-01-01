import { isOut } from './npc-mind/schedule';
import { describe, expect, it } from 'vitest';
import { bondOf, inTown, lifeOf, NATURES, portrait, smallTalk, thought, TOWN, type Bond } from './life';
import { personOf } from './persona';

const town = Array.from({ length: TOWN.size }, (_, i) => TOWN.first + i);

describe('la vida de los vecinos', () => {
  it('cada temperamento tiene quien lo lleve y ninguno se come a los demás', () => {
    const count = new Map<string, number>();
    for (const who of town) count.set(lifeOf(who).nature, (count.get(lifeOf(who).nature) ?? 0) + 1);
    expect(count.size).toBe(Object.keys(NATURES).length);
    for (const [nature, n] of count) expect(n / town.length, nature).toBeLessThan(0.3);
  });

  it('la edad cuadra con el oficio y la historia con la persona', () => {
    for (const who of town) {
      const [p, l] = [personOf(who), lifeOf(who)];
      if (p.elder) expect(l.age).toBeGreaterThan(65);
      if (p.job === 'estudiante') expect(l.age).toBeLessThan(27);
      expect(l.story.fits(p, l.age)).toBe(true);
    }
  });

  it('los lazos valen en los dos sentidos y todos conocen a alguien', () => {
    const kinds = new Set<Bond>();
    for (const a of town) {
      let known = 0;
      for (const b of town) {
        const bond = bondOf(a, b);
        if (!bond) continue;
        known += 1;
        kinds.add(bond);
        if (a < b && a % 9 === 0) expect(bondOf(b, a)).toBe(bond);
      }
      expect(known).toBeGreaterThan(4);
    }
    expect(kinds.size).toBe(5);
  });

  it('de día hay más gente en la calle que de madrugada', () => {
    const out = (hour: number): number => town.filter((who) => isOut(who, hour)).length;
    expect(out(19)).toBeGreaterThan(town.length * 0.6);
    expect(out(4)).toBe(0);
  });

  it('las charlas, los pensamientos y las fichas salen completos', () => {
    let n = 0;
    const rnd = (): number => ((n += 1) * 0.379) % 1;
    for (const who of town.slice(0, 80)) {
      for (const bond of ['pareja', 'familia', 'amigos', 'vecinos', 'renidos'] as Bond[]) {
        const talk = smallTalk(who, who + 1, bond, 'Se ha caído un árbol.', rnd);
        expect(talk.length).toBeGreaterThan(1);
        for (const line of talk) expect(line).not.toMatch(/undefined|\{n\}|null/);
      }
      expect(thought(who, 11, 0, rnd)).not.toMatch(/undefined|null/);
      for (const told of [0, 1, 2]) expect(portrait(who, told)).not.toMatch(/undefined|null/);
    }
    expect(inTown(50_001)).toBe(false);
  });
});
