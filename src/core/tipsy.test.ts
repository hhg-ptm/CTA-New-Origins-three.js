import { describe, expect, it } from 'vitest';
import { Tipsy } from './tipsy';

const live = (t: Tipsy, seconds: number, hoursPerSecond = 0): void => { for (let i = 0; i < seconds * 30; i += 1) t.update(1 / 30, hoursPerSecond / 30); };

describe('borrachera', () => {
  it('sereno no cambia nada', () => {
    const t = new Tipsy();
    live(t, 5);
    expect(t.stagger({ x: 0, z: 1 })).toEqual({ x: 0, z: 1 });
    expect(t.steer(1, 0.01)).toBe(1);
    expect(t.pace).toBe(1);
    expect(Object.values(t.sway()).every((v) => Math.abs(v) === 0)).toBe(true);
  });

  it('sube poco a poco y más con cada copa', () => {
    const t = new Tipsy();
    const seen: number[] = [];
    for (let n = 0; n < 5; n += 1) {
      t.drink(1);
      const before = t.level;
      live(t, 0.5);
      expect(t.level - before).toBeLessThan(0.05);
      live(t, 8);
      seen.push(t.level);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    expect(seen[0]).toBeLessThan(0.1);
    expect(seen[4]).toBeGreaterThan(0.8);
  });

  it('se pasa con las horas, y antes durmiendo', () => {
    const [awake, asleep] = [new Tipsy(), new Tipsy()];
    for (const t of [awake, asleep]) { t.drink(4); live(t, 30); }
    live(awake, 10, 0.4);
    asleep.sleep(4);
    expect(awake.blood).toBeLessThan(4);
    expect(asleep.blood).toBeLessThan(awake.blood);
    live(awake, 60, 0.4);
    expect(awake.level).toBe(0);
  });

  it('borracho hace eses sin correr más, y el volante llega tarde', () => {
    const t = new Tipsy();
    t.drink(6);
    live(t, 45);
    const sides = new Set<number>();
    for (let i = 0; i < 300; i += 1) {
      t.update(1 / 30, 0);
      const go = t.stagger({ x: 0, z: 1 });
      expect(Math.hypot(go.x, go.z)).toBeCloseTo(1, 6);
      expect(go.z).toBeGreaterThan(0.6);
      if (Math.abs(go.x) > 0.3) sides.add(Math.sign(go.x));
    }
    expect(sides.size).toBe(2);
    t.steer(0, 10);
    expect(t.steer(1, 1 / 30)).toBeLessThan(0.6);
  });
});
