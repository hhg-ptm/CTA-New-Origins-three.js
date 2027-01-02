import { describe, expect, it } from 'vitest';
import { MOST_OUTFITS } from '../estate/estate';
import { Wallet } from '../game/economy';
import { GARMENTS, STARTING_GARMENTS } from '../game/style';
import type { Outfit } from '../render/outfit';
import type { Closet } from './counters';
import { dressedAs, wardrobeTabs } from './wardrobe';

const me: Outfit = { shirt: 1, pants: 2, hair: 3, skin: 4, beard: true };
const closetOf = (): Closet => ({ outfit: { ...me }, owned: new Set(STARTING_GARMENTS), show() {} });

describe('Armario', () => {
  it('solo enseña la ropa que ya se tiene', () => {
    const closet = closetOf();
    const [, ...racks] = wardrobeTabs(closet, new Wallet(1e6), [], '');
    const shown = racks.flatMap((t) => t.offers().map((o) => o.id));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThan(GARMENTS.length);
    for (const id of shown) expect(closet.owned.has(id)).toBe(true);
  });

  it('guarda un conjunto, lo repone y no cambia el pelo ni la barba', () => {
    const closet = closetOf();
    const outfits: { name: string; outfit: Outfit }[] = [];
    const sets = () => wardrobeTabs(closet, new Wallet(0), outfits, '')[0]!.offers();
    sets()[0]!.run();
    expect(sets()[0]!.blocked).toBeDefined();
    closet.outfit = { shirt: 9, pants: 9, hair: 7, skin: 4, cap: 1 };
    sets()[1]!.run();
    expect(closet.outfit).toEqual({ shirt: 1, pants: 2, hair: 7, skin: 4 });
    sets()[1]!.also!.run();
    expect(outfits).toHaveLength(0);
  });

  it('tiene un tope', () => {
    const closet = closetOf();
    const outfits = Array.from({ length: MOST_OUTFITS }, (_, i) => ({ name: `Conjunto ${i + 1}`, outfit: { ...me, shirt: 100 + i } }));
    expect(wardrobeTabs(closet, new Wallet(0), outfits, '')[0]!.offers()[0]!.blocked).toBeDefined();
  });

  it('lo que es de la persona se queda', () => {
    expect(dressedAs({ ...me, hair: 8 }, { ...me, shirt: 6 })).toEqual({ ...me, hair: 8, shirt: 6 });
  });
});
