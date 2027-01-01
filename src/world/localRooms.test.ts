import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { pointInPolygon } from '../core/geom';
import { isOpen } from '../game/hours';
import { shopkeeper } from '../game/shopLife';
import { personOf } from '../game/persona';
import { Materials } from '../render/materials';
import { carve, furnish } from './localRooms';
import { baysOf } from './structures';
import { Terrain } from './terrain';
import { CACERES } from './zones/caceres';

const terrain = new Terrain(CACERES.terrain, CACERES.steps);
const all = CACERES.blocks.flatMap((def) => (def.flats?.locals?.length ? [{ def, bays: baysOf(def, def.flats, (x, z) => terrain.heightAt(x, z), def.flats.base + 3.3) }] : []));

const area = (poly: readonly { x: number; z: number }[]): number => Math.abs(poly.reduce((n, p, i) => n + p.x * poly[(i + 1) % poly.length]!.z - poly[(i + 1) % poly.length]!.x * p.z, 0)) / 2;

describe('interiores tras los escaparates', () => {
  it('la mayoría de los locales tiene uno y no se sale de su casa', () => {
    const total = all.reduce((n, { def }) => n + def.flats!.locals!.length, 0);
    const open = all.reduce((n, { bays }) => n + bays.length, 0);
    expect(open).toBeGreaterThan(total * 0.6);
    for (const { def, bays } of all) for (const { hole } of bays) for (const p of hole.slice(1, 3)) expect(pointInPolygon(p.x, p.z, def.poly)).toBe(true);
  });

  it('el hueco se resta de la planta', () => {
    for (const { def, bays } of all) {
      const ring = def.flats!.notch?.poly ?? def.poly;
      const holes = bays.map(({ hole }) => hole);
      // El contorno viene redondeado al centímetro: en una fachada larga con varios locales se junta un cuarto de metro cuadrado.
      expect(Math.abs(area(ring) - area(carve(ring, holes)) - holes.reduce((n, h) => n + area(h), 0))).toBeLessThan(0.3);
    }
  });

  it('muebles y gente caben dentro', () => {
    const mats = new Materials();
    const seen = new Set<string>();
    for (const { bays } of all) for (const { room } of bays) {
      if (seen.has(room.local.kind)) continue;
      seen.add(room.local.kind);
      const work = furnish(mats, { ...room, holder: new THREE.Group() });
      let step = work.next();
      while (!step.done) step = work.next();
      const { root, spots } = step.value;
      expect(spots.length, room.local.kind).toBeGreaterThan(0);
      for (const s of spots) for (const [x, z] of [[s.x, s.z], s.to ?? [s.x, s.z]] as const) {
        expect.soft(x, room.local.kind).toBeGreaterThan(0.1);
        expect.soft(x, room.local.kind).toBeLessThan(room.wide - 0.1);
        expect.soft(z, room.local.kind).toBeLessThan(-0.1);
        expect.soft(z, `${room.local.kind} ${room.deep}`).toBeGreaterThan(-room.deep + 0.1);
      }
      root.position.set(0, 0, 0);
      root.rotation.y = 0;
      const box = new THREE.Box3().setFromObject(root);
      expect.soft(box.min.z, room.local.kind).toBeGreaterThan(-room.deep - 0.15);
      expect.soft(box.max.z, room.local.kind).toBeLessThan(0.05);
      let triangles = 0;
      root.traverse((o) => { if (o instanceof THREE.Mesh) triangles += (o.geometry.index?.count ?? 0) / 3; });
      expect.soft(triangles, room.local.kind).toBeLessThan(65_000);
    }
  });

  it('cada negocio tiene su horario y su dependiente', () => {
    expect(isOpen('pub', 1)).toBe(true);
    expect(isOpen('pub', 11)).toBe(false);
    expect(isOpen('bank', 18)).toBe(false);
    for (let seed = 0; seed < 400; seed += 7) expect(personOf(shopkeeper(seed)).job).toBe('vecino');
  });
});
