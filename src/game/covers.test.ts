import { describe, expect, it } from 'vitest';
import { SITES } from '../ui/phoneSites';
import { EMBLEM, HERO } from '../ui/webArt';
import { adFor, ADS, COVERS, SEARCHES } from './covers';
import { findSites } from '../ui/phoneSites';

describe('portadas de las webs', () => {
  it('cada web tiene portada, ilustración y emblema', () => {
    for (const { id } of SITES) {
      expect(COVERS[id], id).toBeDefined();
      expect(HERO[id], id).toContain('<');
      expect(EMBLEM[id], id).toContain('<');
      expect(COVERS[id]!.boasts, id).toHaveLength(3);
      expect(COVERS[id]!.reviews.length, id).toBeGreaterThan(0);
    }
    expect(Object.keys(COVERS)).toHaveLength(SITES.length);
  });

  it('los dibujos no llevan números rotos', () => {
    for (const art of [...Object.values(HERO), ...Object.values(EMBLEM)]) expect(art).not.toMatch(/NaN|undefined/);
  });

  it('ninguna web se anuncia a sí misma, y todos los anuncios llevan a alguna', () => {
    for (const { to } of ADS) expect(SITES.some((s) => s.id === to), to).toBe(true);
    for (const { id } of SITES) for (let n = 0; n < 12; n += 1) expect(adFor(id, n).to).not.toBe(id);
  });

  it('lo más buscado encuentra alguna web', () => {
    for (const word of SEARCHES) expect(findSites(word).length, word).toBeGreaterThan(0);
  });
});
