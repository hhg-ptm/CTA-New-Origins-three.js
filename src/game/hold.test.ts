import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HIT_AT, solveElbow, strikeStance } from './hold';
import { Inventory } from './inventory';
import { ammoById, Arsenal, weaponById, WeaponRegistry } from './weapons';

describe('brazos', () => {
  it('conserva el largo de los huesos y acerca la mano si no alcanza', () => {
    const shoulder = new THREE.Vector3(0.17, 1.33, 0);
    const pole = new THREE.Vector3(0.5, -1, 0.2);
    for (const target of [[0.03, 1.37, -0.47], [0.2, 1, -0.2], [0.17, 1.2, -0.1], [0, 1.3, -2]]) {
      const hand = new THREE.Vector3(...(target as [number, number, number]));
      const elbow = solveElbow(shoulder, hand, pole, 0.236, 0.32, new THREE.Vector3());
      expect(elbow.distanceTo(shoulder)).toBeCloseTo(0.236, 4);
      expect(elbow.distanceTo(hand)).toBeCloseTo(0.32, 4);
      // El codo cuelga: nunca queda por encima de la recta hombro-mano.
      expect(elbow.y).toBeLessThan(Math.max(shoulder.y, hand.y) + 0.01);
    }
  });

  it('los golpes son continuos y llegan delante en el impacto', () => {
    for (const kind of ['knife', 'bat', 'fists'] as const) {
      let last = strikeStance(kind, 0);
      for (let t = 0.01; t <= 1; t += 0.01) {
        const next = strikeStance(kind, t);
        for (let i = 0; i < 3; i += 1) expect(Math.abs(next.at[i]! - last.at[i]!)).toBeLessThan(0.05);
        last = next;
      }
      expect(strikeStance(kind, HIT_AT).at[2]).toBeLessThan(-0.4);
    }
  });
});

describe('cargador', () => {
  it('pasa munición del bolsillo al arma sin crear ni perder', () => {
    const inv = new Inventory();
    const arsenal = new Arsenal(new WeaponRegistry());
    const pistol = weaponById('pistol')!;
    const ammo = ammoById(pistol.ammoId)!;
    inv.add(pistol, 1);
    inv.add(ammo, 15);
    expect(arsenal.spend('pistol')).toBe(false);
    expect(arsenal.load(inv, pistol)).toBe(12);
    expect(inv.count(ammo.id)).toBe(3);
    for (let i = 0; i < 12; i += 1) expect(arsenal.spend('pistol')).toBe(true);
    expect(arsenal.load(inv, pistol)).toBe(3);
    expect(arsenal.missing(inv, pistol)).toBe(0);
    arsenal.unload(inv, pistol);
    expect(inv.count(ammo.id)).toBe(3);
    expect(arsenal.loaded('pistol')).toBe(0);
  });
});
