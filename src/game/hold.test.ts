import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HIT_AT, Hold, solveElbow, strikeStance } from './hold';
import { Inventory } from './inventory';
import { weaponHold } from './weaponView';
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

  it('desde los ojos el brazo se ve igual mirando al suelo, al frente o al cielo, y las manos llegan', () => {
    const eye = { x: 0, y: 1.6, z: -0.1, sight: false };
    for (const id of ['smg', 'shotgun', 'pistol']) {
      const seen = [0, -1, 1].map((pitch) => {
        const root = new THREE.Group();
        const chest = new THREE.Group();
        chest.position.y = 0.94;
        chest.rotation.y = -0.4;
        const holder = new THREE.Group();
        root.add(chest, holder);
        const hold = new Hold();
        const palms: THREE.Object3D[] = [];
        for (const [side, s] of [['Right', 1], ['Left', -1]] as const) {
          const [arm, elbow, palm] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
          arm.position.set(s * 0.17, 0.44, 0);
          elbow.position.set(0, -0.236, 0);
          palm.position.set(0, -0.32, 0);
          chest.add(arm);
          arm.add(elbow);
          elbow.add(palm);
          hold.attach(side, arm, elbow, palm.position.clone());
          palms.push(palm, elbow);
        }
        const spec = weaponHold(id);
        hold.equip(spec, null);
        const frame = { dt: 0.05, aiming: true, pitch, eye, swing: 0, move: 0 };
        for (let i = 0; i < 60; i += 1) hold.advance(frame);
        hold.apply(root, chest, holder, frame);
        root.updateWorldMatrix(true, true);
        const [right, , left] = palms.map((p) => p.getWorldPosition(new THREE.Vector3()));
        expect(right!.distanceTo(holder.position), id).toBeLessThan(0.02);
        const support = new THREE.Vector3(id === 'pistol' ? -0.028 : 0, ...spec.support!).applyMatrix4(holder.matrix);
        expect(left!.distanceTo(support), id).toBeLessThan(0.03);
        // Lo mismo, visto desde la cámara.
        return palms.map((p) => p.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(eye.x, eye.y, eye.z)).applyAxisAngle(new THREE.Vector3(1, 0, 0), -pitch));
      });
      for (const other of seen.slice(1)) other.forEach((p, i) => expect(p.distanceTo(seen[0]![i]!), id).toBeLessThan(0.02));
    }
  });

  it('sin apuntar, el arma larga va cruzada junto al cuerpo, con los dos codos doblados', () => {
    for (const id of ['smg', 'shotgun', 'pistol']) {
      const root = new THREE.Group();
      const chest = new THREE.Group();
      chest.position.y = 0.94;
      const holder = new THREE.Group();
      root.add(chest, holder);
      const hold = new Hold();
      const joints: Record<string, THREE.Object3D> = {};
      for (const [side, s] of [['Right', 1], ['Left', -1]] as const) {
        const [arm, elbow, palm] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
        arm.position.set(s * 0.17, 0.44, 0);
        elbow.position.set(0, -0.236, 0);
        palm.position.set(0, -0.32, 0);
        chest.add(arm);
        arm.add(elbow);
        elbow.add(palm);
        hold.attach(side, arm, elbow, palm.position.clone());
        joints[`elbow${side}`] = elbow;
        joints[`palm${side}`] = palm;
      }
      const spec = weaponHold(id);
      hold.equip(spec, null);
      const frame = { dt: 0.05, aiming: false, swing: 0, move: 0 };
      for (let i = 0; i < 60; i += 1) hold.advance(frame);
      chest.rotation.y = hold.twist;
      hold.apply(root, chest, holder, frame);
      root.updateWorldMatrix(true, true);
      const at = (name: string): THREE.Vector3 => joints[name]!.getWorldPosition(new THREE.Vector3());
      expect(at('palmRight').distanceTo(holder.position), id).toBeLessThan(0.02);
      // Ni en jarras ni levantado.
      expect(at('elbowRight').x, id).toBeLessThan(0.33);
      expect(at('elbowRight').y, id).toBeLessThan(1.3);
      // El cañón mira al suelo.
      expect(new THREE.Vector3(0, 1, 0).applyQuaternion(holder.quaternion).y, id).toBeLessThan(-0.5);
      if (id === 'pistol') continue;
      expect(at('palmLeft').distanceTo(new THREE.Vector3(0, ...spec.support!).applyMatrix4(holder.matrix)), id).toBeLessThan(0.03);
      // El brazo izquierdo no va estirado, y su codo queda por fuera de la barriga.
      expect(at('palmLeft').distanceTo(joints.elbowLeft!.parent!.getWorldPosition(new THREE.Vector3())), id).toBeLessThan(0.52);
      expect(at('elbowLeft').x, id).toBeLessThan(-0.2);
      const butt = new THREE.Vector3(0, -0.19, 0).applyMatrix4(holder.matrix);
      expect(butt.z, id).toBeGreaterThan(-0.2);
      expect(butt.x, id).toBeGreaterThan(0.17);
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
