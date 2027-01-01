import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { clearBody, clearHulk, Lying, Ragdoll, type Hulk, type RigBone } from './ragdoll';

/** Esqueleto como el de `person.glb`, de pie en el origen. */
function person(): { root: THREE.Group; body: THREE.Group; rig: Map<string, RigBone> } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const rig = new Map<string, RigBone>();
  const bone = (name: string, parent: THREE.Object3D, x: number, y: number, flip = false): THREE.Object3D => {
    const node = new THREE.Object3D();
    node.position.set(x, y, 0);
    if (flip) node.rotation.x = Math.PI;
    parent.add(node);
    rig.set(name, { node, rest: node.quaternion.clone() });
    return node;
  };
  const hips = bone('Hips', body, 0, 0.69);
  const torso = bone('TorsoPivot', body, 0, 0.94);
  bone('HeadPivot', torso, 0, 0.48);
  for (const [side, s] of [['Left', -1], ['Right', 1]] as const) {
    bone(`Foot${side}`, bone(`Knee${side}`, bone(`Leg${side}`, hips, s * 0.095, 0.18, true), 0, 0.38), 0, 0.38);
    bone(`Elbow${side}`, bone(`Arm${side}`, torso, s * 0.172, 0.395, true), 0, 0.236);
  }
  return { root, body, rig };
}

const run = (rag: Ragdoll, seconds: number, ground = (_x: number, _z: number): number => 0): void => {
  for (let t = 0; t < seconds; t += 1 / 60) rag.update(1 / 60, 0, 0, false, { ground });
};

describe('Cuerpo suelto', () => {
  it('cae al suelo, se queda quieto y no se estira', () => {
    for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-0.7, 0.7]] as const) {
      const { body, rig } = person();
      const rag = new Ragdoll(body, rig, new THREE.Vector3());
      const span = (a: number, b: number): number => rag.points[a]!.distanceTo(rag.points[b]!);
      const [thigh, arm] = [span(0, 2), span(6, 8)];
      rag.push('torso', x * 2, 0, z * 2);
      run(rag, 7.2);
      expect(rag.resting).toBe(true);
      for (const p of rag.points) {
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(0.75);
      }
      expect(rag.points[12]!.y).toBeLessThan(0.45);
      expect(span(0, 2) / thigh).toBeCloseTo(1, 1);
      expect(span(6, 8) / arm).toBeCloseTo(1, 1);
    }
  });

  it('despedido contra una pared, no mete en ella ni un brazo', () => {
    for (const v of [4, 9, 16]) for (const turn of [0, 1.2, 2.6]) {
      const { root, body, rig } = person();
      root.rotation.y = turn;
      const rag = new Ragdoll(body, rig, new THREE.Vector3(v, 2, 0));
      rag.push('legs', v * 0.3, 0.5, 0);
      const wall = 0.75;
      for (let t = 0; t < 4; t += 1 / 60) {
        rag.update(1 / 60, Math.min(wall - 0.22, v * t), 0, t < 0.5, { ground: () => 0, blocked: (x, _z, _y, thick) => x + thick > wall && x - thick < wall + 0.2 });
        for (const p of rag.points) expect(p.x, `${v} ${turn} ${t.toFixed(2)}`).toBeLessThan(wall);
      }
      expect(Math.min(...rag.points.map((p) => p.y))).toBeLessThan(0.2);
      expect(rag.points[12]!.y).toBeLessThan(0.9);
      expect(rag.points[0]!.distanceTo(rag.points[2]!)).toBeCloseTo(0.38, 1);
    }
  });

  it('un golpe en el pecho lo tumba en esa dirección', () => {
    const { body, rig } = person();
    const rag = new Ragdoll(body, rig, new THREE.Vector3());
    rag.push('torso', 0, 0, 3);
    run(rag, 7.2);
    expect(rag.lying().z).toBeGreaterThan(0.3);
  });

  it('los huesos siguen a los puntos', () => {
    const { body, rig } = person();
    const rag = new Ragdoll(body, rig, new THREE.Vector3(2, 2, 1));
    run(rag, 1.5);
    body.updateWorldMatrix(true, true);
    const at = new THREE.Vector3();
    for (const [name, i] of [['KneeLeft', 2], ['FootRight', 5], ['ElbowRight', 9], ['LegLeft', 0]] as const) {
      expect(rig.get(name)!.node.getWorldPosition(at).distanceTo(rag.points[i]!), name).toBeLessThan(0.08);
    }
  });

  it('en una cuesta descansa sobre el terreno', () => {
    const { body, rig } = person();
    const slope = (x: number): number => x * 0.2;
    const rag = new Ragdoll(body, rig, new THREE.Vector3());
    rag.push('head', 3, 0, 0);
    run(rag, 7.2, slope);
    for (const p of rag.points) expect(p.y - slope(p.x)).toBeGreaterThan(0.03);
  });

  it('en una escalera queda tendido sobre los peldaños, quieto y sin salir volando', () => {
    // Trece peldaños de 20 cm que suben hacia +x, entre dos paredes.
    const stair = (x: number): number => (x <= 0 ? 0 : Math.min(13, Math.floor(x / 0.2) + 1) * (2.45 / 13));
    const thick = [0.11, 0.11, 0.065, 0.065, 0.06, 0.06, 0.1, 0.1, 0.05, 0.05, 0.045, 0.045, 0.12];
    let [settled, falls] = [0, 0];
    for (const at of [0.3, 0.9, 1.7, 2.3]) for (const face of [0, 1.57, 3.14, 4.71]) for (const dir of [0, 1.57, 3.14, 4.71]) {
      const { root, body, rig } = person();
      root.position.set(at, stair(at), 0);
      root.rotation.y = face;
      root.updateMatrixWorld(true);
      const rag = new Ragdoll(body, rig, new THREE.Vector3());
      rag.push('torso', Math.sin(dir) * 3, 0.2, Math.cos(dir) * 3);
      let highest = 0;
      for (let t = 0; t < 6.9 && !rag.resting; t += 1 / 60) {
        rag.update(1 / 60, at, 0, false, { ground: (x) => stair(x), blocked: (_x, z, _y, r) => Math.abs(z) + r > 0.5 });
        highest = Math.max(highest, rag.points[0]!.y - stair(at));
      }
      const gaps = rag.points.map((p, i) => p.y - thick[i]! - stair(p.x));
      const how = `${at} ${face} ${dir}`;
      expect(highest, how).toBeLessThan(1.3);
      expect(Math.min(...gaps), how).toBeGreaterThan(-0.05);
      // Lo más alto, encogido contra la pared; nunca colgado.
      expect((gaps[0]! + gaps[1]!) / 2, how).toBeLessThan(0.5);
      falls += 1;
      settled += Number(rag.resting);
    }
    expect(settled / falls).toBeGreaterThan(0.8);
  });

  it('en plena caída no se queda parado en el aire', () => {
    const { body, rig } = person();
    const rag = new Ragdoll(body, rig, new THREE.Vector3());
    run(rag, 1.6, () => -40);
    // Cae por su peso: 9,8 · 1,6² / 2, menos el poco aire que lo frena.
    expect(rag.points[0]!.y).toBeLessThan(-8);
    expect(rag.resting).toBe(false);
  });

  it('al caer contra un coche no lo atraviesa', () => {
    const { body, rig } = person();
    const rag = new Ragdoll(body, rig, new THREE.Vector3(0, 0, 3));
    // Atravesado delante, a un palmo.
    const car: Hulk = { x: 0, y: 0, z: 1.3, heading: Math.PI / 2, nose: 2.2, half: 0.85, hood: 0.92, roof: 1.4, back: -1.5, front: 0.6 };
    let deepest = 0;
    for (let t = 0; t < 5; t += 1 / 60) {
      rag.update(1 / 60, 0, 0, false, { ground: () => 0, shove: (p, thick) => clearHulk(p, thick, car) });
      for (const p of rag.points) if (Math.abs(p.x) < 2.1 && p.y < 0.85) deepest = Math.max(deepest, p.z - 0.45);
    }
    expect(deepest).toBeLessThan(0.1);
    expect(rag.points.every((p) => Number.isFinite(p.x + p.y + p.z) && Math.hypot(p.x, p.z) < 5 && p.y < 2)).toBe(true);
  });

  it('dos cuerpos no quedan uno dentro del otro', () => {
    const [one, two] = [person(), person()];
    const below = new Ragdoll(one.body, one.rig, new THREE.Vector3());
    below.push('head', 3, 0, 0);
    run(below, 4);
    const above = new Ragdoll(two.body, two.rig, new THREE.Vector3());
    above.push('head', 3, 0, 0);
    for (let t = 0; t < 5; t += 1 / 60) above.update(1 / 60, 0, 0, false, { ground: () => 0, shove: (p, thick) => clearBody(p, thick, below.points) });
    const near = Math.min(...above.points.flatMap((p) => below.points.map((q) => p.distanceTo(q))));
    expect(near).toBeGreaterThan(0.08);
    expect(above.points.every((p) => p.y < 1.2 && Math.hypot(p.x, p.z) < 4)).toBe(true);
  });

  it('al girar el grupo para levantarse el cuerpo no se mueve del sitio', () => {
    const { root, body, rig } = person();
    body.position.set(0.3, 0.1, 0.8);
    body.rotation.set(1.2, 0.4, 0);
    body.updateWorldMatrix(true, true);
    const before = rig.get('HeadPivot')!.node.getWorldPosition(new THREE.Vector3());
    const lying = new Lying(body, rig).turned(0.9);
    root.rotation.y = 0.9;
    body.rotation.set(0, 0, 0);
    lying.blend(1);
    body.updateWorldMatrix(true, true);
    expect(rig.get('HeadPivot')!.node.getWorldPosition(new THREE.Vector3()).distanceTo(before)).toBeLessThan(1e-6);
  });
});
