import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Armoury } from '../game/armoury';
import { weaponById } from '../game/weapons';
import { createSlungModel } from '../game/weaponView';
import { ARMOURY } from '../world/estates/decor';
import type { Villa } from '../world/estates/villa';
import { GunRack } from './gunRack';

const SPOT = { kind: 'armoury', floor: 1, stand: { x: 0, z: 0 }, at: { x: 10, y: 4, z: 20 }, face: Math.PI / 2 } as const;

function rack(...ids: string[]) {
  const armoury = new Armoury();
  const put = (id: string): void => armoury.load('villa', [{ item: weaponById(id)!, qty: 1 }]);
  ids.forEach(put);
  const house = { def: { id: 7 }, spots: [SPOT], showing: (floor: number) => floor === 1 } as unknown as Villa;
  const now = { villa: house as Villa | null, mine: true };
  const made = new GunRack({ villaAt: () => now.villa, mine: () => now.mine }, armoury, () => 'villa');
  made.update(0, 0);
  /** Lo que ocupa cada arma en ejes del mueble. */
  const boxes = (): THREE.Box3[] => {
    made.root.updateMatrixWorld(true);
    const back = made.root.matrixWorld.clone().invert();
    return made.root.children.map((gun) => new THREE.Box3().setFromObject(gun).applyMatrix4(back));
  };
  return { made, armoury, put, now, boxes };
}

describe('armero a la vista', () => {
  it('enseña cada arma guardada y la quita al cogerla', () => {
    const { made, armoury, put } = rack('shotgun');
    expect(made.root.children).toHaveLength(1);
    expect(made.root.visible).toBe(true);
    put('pistol');
    made.update(0, 0);
    expect(made.root.children).toHaveLength(2);
    armoury.take('villa', { room: () => 1, add: () => true } as never, armoury.in('villa')[0]!);
    made.update(0, 0);
    expect(made.root.children).toHaveLength(1);
  });

  it('todas caben dentro del mueble, también las diez más grandes, y ninguna se cruza con otra', () => {
    const mixes = [['shotgun'], ['smg', 'pistol', 'pistol', 'knife'], ['shotgun', 'smg', 'bat', 'pistol', 'knife'], Array<string>(10).fill('shotgun'), Array<string>(10).fill('smg'), Array<string>(10).fill('pistol'),
      ['shotgun', 'shotgun', 'shotgun', 'smg', 'smg', 'smg', 'bat', 'pistol', 'pistol', 'knife']];
    for (const ids of mixes) {
      const all = rack(...ids).boxes();
      expect(all).toHaveLength(ids.length);
      all.forEach((b, i) => {
        expect(Math.max(-b.min.x, b.max.x), ids.join()).toBeLessThan(ARMOURY.w / 2 - 0.05);
        expect(b.min.y, ids.join()).toBeGreaterThan(0.5);
        expect(b.max.y, ids.join()).toBeLessThan(ARMOURY.h - 0.03);
        expect(b.min.z, ids.join()).toBeGreaterThan(-ARMOURY.d / 2 + 0.02);
        expect(b.max.z, ids.join()).toBeLessThan(ARMOURY.d / 2);
        for (const o of all.slice(i + 1)) expect(b.clone().expandByScalar(-0.002).intersectsBox(o), ids.join()).toBe(false);
      });
    }
  });

  it('da igual cómo lleve el jugador puesta la misma arma', () => {
    const worn = createSlungModel('shotgun');
    const plain = rack('shotgun').boxes()[0]!;
    worn.position.set(0.3, 1.2, -0.2);
    worn.rotation.set(0.5, 1, 2);
    worn.visible = false;
    const { made, boxes } = rack('shotgun');
    expect(made.root.children[0]!.visible).toBe(true);
    expect(boxes()[0]!.min.distanceTo(plain.min) + boxes()[0]!.max.distanceTo(plain.max)).toBeLessThan(1e-6);
  });

  it('no se ve si no se ve su planta, ni en una casa que no es suya', () => {
    const { made, now } = rack('shotgun');
    (now.villa as { showing: (floor: number) => boolean }).showing = () => false;
    made.update(0, 0);
    expect(made.root.visible).toBe(false);
    const other = new GunRack({ villaAt: () => now.villa, mine: () => false }, new Armoury(), () => undefined);
    other.update(0, 0);
    expect(other.root.visible).toBe(false);
  });

  it('solo se rehace al cambiar lo guardado', () => {
    const { made } = rack('shotgun');
    const [gun] = made.root.children;
    made.update(1, 1);
    expect(made.root.children[0]).toBe(gun);
  });
});
