import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Materials } from '../render/materials';
import { CACERES } from '../world/zones/caceres';
import { TRAIN, Train } from './train';

const paint = new THREE.MeshStandardMaterial();
const mats = new Proxy({ paintwork: { covers: () => false } }, { get: (known: Record<string, unknown>, key: string) => known[key] ?? (() => paint) }) as unknown as Materials;
const flat = CACERES.railway!.service!;
const line = Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2]!, z: flat[i * 2 + 1]! }));
const far = { x: -650, z: 1010 };

/** Avanza hasta que se cumpla algo, o hasta pasar los segundos dichos. */
function until(train: Train, seconds: number, things: { x: number; z: number }[], done: () => boolean): number {
  let t = 0;
  while (t < seconds && !done()) {
    train.update(1 / 60, far, things);
    t += 1 / 60;
  }
  return t;
}

describe('El regional', () => {
  it('llega al andén, para un rato y se va', () => {
    const train = new Train(mats, line, () => 0, () => 0);
    train.call();
    expect(until(train, 300, [], () => train.stage === 'stopped')).toBeLessThan(300);
    expect(train.solids).toHaveLength(3);
    expect(until(train, 60, [], () => train.stage === 'leaving')).toBeCloseTo(TRAIN.dwell, 0);
    expect(until(train, 300, [], () => train.stage === 'away')).toBeLessThan(300);
    expect(train.root.visible).toBe(false);
  });

  it('se detiene antes de quien está en la vía y sigue cuando se aparta', () => {
    const train = new Train(mats, line, () => 0, () => 0);
    const who = { x: line.at(-2)!.x, z: line.at(-2)!.z };
    train.call();
    until(train, 300, [who], () => false);
    expect(train.stage).toBe('arriving');
    expect(train.speed).toBeLessThan(0.05);
    for (const s of train.solids) for (const p of s.poly) expect(Math.hypot(p.x - who.x, p.z - who.z)).toBeGreaterThan(3);
    until(train, 90, [], () => train.stage === 'stopped');
    expect(train.stage).toBe('stopped');
  });
});
