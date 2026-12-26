import { describe, expect, it } from 'vitest';
import { Creative, freeSpot } from './creative';

describe('modo creativo', () => {
  it('solo se abre con la palabra', () => {
    const c = new Creative();
    expect(c.enter('fernando')).toBe(false);
    expect(c.on).toBe(false);
    expect(c.enter(' nando ')).toBe(true);
    expect(c.on).toBe(true);
  });

  it('la policía sigue haciendo su trabajo mientras no se pida otra cosa', () => {
    expect(new Creative().calm).toBe(false);
  });

  it('se recuerda hasta que se sale', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    new Creative(store).enter('NANDO');
    const again = new Creative(store);
    expect(again.on).toBe(true);
    again.leave();
    expect(new Creative(store).on).toBe(false);
  });

  it('al bajar hasta el suelo deja de volar', () => {
    const c = new Creative();
    c.altitude = 1;
    expect(c.climb(0.05, 1, false, 0)).toBe(false);
    expect(c.altitude).toBeGreaterThan(1);
    for (let i = 0; i < 40 && c.flying; i += 1) c.climb(0.05, -1, false, 0);
    expect(c.flying).toBe(false);
  });

  it('sigue el relieve sin meterse en la tierra', () => {
    const c = new Creative();
    c.altitude = 2;
    c.climb(0.05, 0, false, 6);
    expect(c.altitude).toBe(6);
    expect(c.flying).toBe(true);
  });

  it('busca sitio libre si el punto está ocupado', () => {
    expect(freeSpot(3, 4, () => false)).toEqual({ x: 3, z: 4 });
    const p = freeSpot(0, 0, (x, z) => Math.hypot(x, z) < 5)!;
    expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(5);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(6);
    expect(freeSpot(0, 0, () => true, 6)).toBeNull();
  });
});
