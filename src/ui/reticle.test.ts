import { describe, expect, it } from 'vitest';
import { hitChance, spreadNow, steadied, weaponById } from '../game/weapons';
import { sightColor } from './reticle';

describe('mira de apuntado', () => {
  const pistol = weaponById('pistol')!;

  it('se cierra al apuntar quieto y se abre al moverse o al dejar de apuntar', () => {
    let steady = 0;
    for (let i = 0; i < 60; i += 1) steady = steadied(steady, 1 / 60, true, 0);
    expect(steady).toBe(1);
    expect(spreadNow(pistol, steady)).toBeCloseTo(pistol.aimSpreadRad, 6);
    for (let i = 0; i < 60; i += 1) steady = steadied(steady, 1 / 60, true, 2);
    expect(steady).toBeCloseTo(0.56, 2);
    for (let i = 0; i < 60; i += 1) steady = steadied(steady, 1 / 60, false, 0);
    expect(spreadNow(pistol, steady)).toBeCloseTo(pistol.spreadRad, 6);
  });

  it('cuanto más lejos o más abierta, menos acierto', () => {
    expect(hitChance(0.015, 5)).toBe(1);
    expect(hitChance(0.055, 12)).toBeCloseTo(0.4546, 3);
    expect(hitChance(0.055, 18)).toBeLessThan(hitChance(0.055, 12));
    expect(sightColor(null)).not.toBe(sightColor(0));
    expect(sightColor(1)).toBe('rgb(232 62 44)');
  });
});
