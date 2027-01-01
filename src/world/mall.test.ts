import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import * as THREE from 'three';
import { PLAYER } from '../config';
import { from } from '../core/level';
import { pointInPolygon } from '../core/geom';
import { Materials } from '../render/materials';
import { Building } from './building';
import { Mall } from './mall';
import { mallBays, mallPoint, mallRing, slotsOf } from './mallPlan';
import { DOOR_WIDTH, doorOf, planOf } from './shops';
import { spotsOf } from './shopPlan';
import { World } from './world';
import { CACERES } from './zones/caceres';
import { RUTA, RUTA_BUILDINGS, RUTA_SHOPS, RUTA_VISITORS } from './zones/caceres-ruta';

const mats = new Materials();
let world: World;

/** Por dónde se llega andando desde la calle, con la altura a la que se pisa. */
const seen = new Map<string, number>();
const STEP = 0.4;
const reached = (u: number, v: number, y: number): boolean => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => {
  const h = seen.get(`${Math.round(u / STEP) + i},${Math.round(v / STEP) + j},${y > 4.2 ? 1 : 0}`);
  return h !== undefined && Math.abs(h - y) < 1;
}));

beforeAll(() => {
  world = new World(mats, CACERES);
  // Los trozos de alrededor se turnan: se junta todo lo que estorba yendo de punta a punta.
  const queue: [number, number, number][] = [[Math.round(202 / STEP), Math.round(-3 / STEP), 6.5]];
  const waiting = new Map<number, [number, number, number][]>();
  const lane = (i: number): number => Math.floor((i * STEP) / 30);
  waiting.set(lane(queue[0]![0]), queue);
  while (waiting.size > 0) {
    const [k, list] = [...waiting][0]!;
    waiting.delete(k);
    const c = mallPoint(RUTA, k * 30 + 15, 50);
    world.updateChunks(c.x, c.z);
    while (list.length > 0) {
      const [i, j, y0] = list.pop()!;
      const [u, v] = [i * STEP, j * STEP];
      if (u < -12 || u > 240 || v < -4 || v > 103) continue;
      if (lane(i) !== k) {
        const other = waiting.get(lane(i)) ?? [];
        other.push([i, j, y0]);
        waiting.set(lane(i), other);
        continue;
      }
      const p = mallPoint(RUTA, u, v);
      const y = from(y0, () => world.groundAt(p.x, p.z));
      if (Math.abs(y - y0) > 0.75) continue;
      const key = `${i},${j},${y > 4.2 ? 1 : 0}`;
      if (seen.has(key) || from(y, () => world.collide(p.x, p.z, PLAYER.radius, 0))) continue;
      seen.set(key, y);
      list.push([i + 1, j, y], [i - 1, j, y], [i, j + 1, y], [i, j - 1, y]);
    }
  }
}, 120_000);

describe('el centro comercial Ruta de la Plata', () => {
  it('se entra desde la calle Londres y se recorren las dos galerías y las dos plazas', () => {
    for (const [u, v] of [[202, 4], [202, 18], [204, 40], [160, 24.6], [118, 29.6], [109, 40], [80, 24.6], [48.5, 30], [56, 50], [80, 58.6], [150, 53.4], [192, 58.6]] as const) expect(reached(u, v, RUTA.floor), `${u}, ${v}`).toBe(true);
  });

  it('por la rampa mecánica se baja al aparcamiento, y de él se sale en coche a la calle', () => {
    for (const [u, v, y] of [[174, 39, 4.2], [156, 40, RUTA.cellar], [100, 32, RUTA.cellar], [24, 32, RUTA.cellar], [20, 90, RUTA.cellar], [200, 9, RUTA.cellar], [180, 88, RUTA.cellar], [4.5, 25, RUTA.cellar], [4.5, 9, 3], [4.5, 1, 4]] as const) expect(reached(u, v, y), `${u}, ${v}`).toBe(true);
    // Un coche cabe por la rampa.
    const at = mallPoint(RUTA, 4.5, 50);
    world.updateChunks(at.x, at.z);
    for (let v = -4; v < 27; v += 0.5) {
      const p = mallPoint(RUTA, 4.5, v);
      const y = v < 0 ? 4.05 : v < 18 ? RUTA.ramp.street - ((RUTA.ramp.street - RUTA.cellar) * v) / 18 : RUTA.cellar;
      expect(from(y, () => world.collide(p.x, p.z, 1.1, 0)), `rampa a ${v} m`).toBe(false);
    }
  });

  it('no se atraviesan las paredes: de los almacenes y de la calle no se cuela nadie', () => {
    for (const [u, v] of [[30, 10], [100, 10], [150, 10], [60, 95], [220, 30], [170, 48], [0, 90]] as const) expect(reached(u, v, RUTA.floor), `${u}, ${v}`).toBe(false);
    expect(reached(60, 70, RUTA.cellar)).toBe(false);
  });

  it('cada piso tiene su suelo en el mismo punto', () => {
    const p = mallPoint(RUTA, 100, 27);
    expect(from(RUTA.floor, () => world.groundAt(p.x, p.z))).toBeCloseTo(RUTA.floor, 5);
    expect(from(RUTA.cellar, () => world.groundAt(p.x, p.z))).toBeCloseTo(RUTA.cellar, 5);
    // Quien no dice a qué altura va, va por las tiendas.
    expect(world.groundAt(p.x, p.z)).toBeCloseTo(RUTA.floor, 5);
  });

  it('en el aparcamiento caben unos ochocientos coches, todos dentro y sin pisarse', () => {
    const slots = slotsOf(RUTA);
    expect(slots.length).toBeGreaterThan(700);
    const ring = mallRing(RUTA);
    for (const b of mallBays(RUTA)) expect(pointInPolygon(b.x, b.z, ring)).toBe(true);
    for (const [i, a] of slots.entries()) for (const b of slots.slice(i + 1)) expect(Math.abs(a.u - b.u) > 2.5 || Math.abs(a.v - b.v) > 4.7).toBe(true);
  });

  it('suelos, sótano y locales no se salen del contorno', () => {
    const out: string[] = [];
    for (const [what, list] of [['suelo', RUTA.floors], ['foso', RUTA.pits], ['macizo', RUTA.cores], ['local', RUTA.units.map((u) => u.box)]] as const) for (const [u0, v0, u1, v1] of list) {
      // Los macizos de un palmo son solo el muro del aparcamiento.
      if (v1 - v0 < 1) continue;
      for (let i = 0; i <= 10; i += 1) for (let j = 0; j <= 10; j += 1) {
        const [u, v] = [u0 + 0.5 + ((u1 - u0 - 1) * i) / 10, v0 + 0.5 + ((v1 - v0 - 1) * j) / 10];
        if (!pointInPolygon(u, v, RUTA.ring)) out.push(`${what} ${u0},${v0} en ${u.toFixed(1)}, ${v.toFixed(1)}`);
      }
    }
    expect(out).toEqual([]);
  });

  it('los locales no se pisan y todos tienen nombre propio', () => {
    const { units } = RUTA;
    for (const [i, a] of units.entries()) for (const b of units.slice(i + 1)) {
      const [w, d] = [Math.min(a.box[2], b.box[2]) - Math.max(a.box[0], b.box[0]), Math.min(a.box[3], b.box[3]) - Math.max(a.box[1], b.box[1])];
      expect(w > 0.01 && d > 0.01, `${a.name} con ${b.name}`).toBe(false);
    }
    const names = units.flatMap((u) => u.name ?? []);
    expect(names.length).toBeGreaterThan(45);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(RUTA_BUILDINGS.map((b) => [b.name!, b] as const))('en %s cabe todo y se llega al mostrador desde la galería', (name, real) => {
    const def = { ...real, x0: 0, z0: 0, angle: 0, y: 0 };
    const shop = new Building(mats, def);
    expect(shop.missed.flat()).toEqual([]);
    expect(spotsOf(RUTA_SHOPS.find((s) => s.name === name)!, def.w, def.d).length).toBeGreaterThan(6);
    const plan = planOf(def);
    const todo: [number, number][] = [[Math.round((doorOf(def) + DOOR_WIDTH / 2) / 0.1), Math.round((def.d - 0.5) / 0.1)]];
    const been = new Set<string>();
    while (todo.length > 0) {
      const [i, j] = todo.pop()!;
      const key = `${i},${j}`;
      if (been.has(key) || i < 0 || j < 0 || i * 0.1 > def.w || j * 0.1 > def.d || shop.collide(i * 0.1, j * 0.1, PLAYER.radius, 0)) continue;
      been.add(key);
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    expect(been.has(`${Math.round(plan.client.x / 0.1)},${Math.round(plan.client.z / 0.1)}`), 'mostrador').toBe(true);
    expect(shop.collide(plan.clerk.x, plan.clerk.z, 0.2, 0), 'sitio de quien atiende').toBe(false);
    const front = new Building(mats, real).doorstep(0.8);
    const local = { x: (front.x - RUTA.x) * Math.cos(RUTA.angle) - (front.z - RUTA.z) * Math.sin(RUTA.angle), z: (front.x - RUTA.x) * Math.sin(RUTA.angle) + (front.z - RUTA.z) * Math.cos(RUTA.angle) };
    expect(reached(local.x, local.z, RUTA.floor), 'puerta').toBe(true);
  });

  it('quien pasea lo hace por la galería, sin cruzar paredes ni bancos', () => {
    const wrong: string[] = [];
    for (const { id, waypoints } of RUTA_VISITORS) waypoints.forEach((a, i) => {
      const b = waypoints[i + 1];
      if (!b) return;
      world.updateChunks((a.x + b.x) / 2, (a.z + b.z) / 2);
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 0; s <= long; s += 0.3) if (world.collide(a.x + ((b.x - a.x) * s) / long, a.z + ((b.z - a.z) * s) / long, 0.26, 0)) wrong.push(`${id} a ${s.toFixed(1)} m`);
    });
    expect(wrong).toEqual([]);
  });

  it('dentro se quita la cubierta; desde abajo, además, la planta de tiendas', () => {
    const mall = new Mall(mats, RUTA, (x, z) => world.terrain.heightAt(x, z));
    mall.finish();
    const look = (u: number, v: number, y: number): void => {
      const p = mallPoint(RUTA, u, v);
      const eye = new THREE.Vector3(p.x, y + 0.2, p.z);
      mall.setHidden(mall.hides(eye, eye.clone().add(new THREE.Vector3(12, 18, 12))));
    };
    const [roof, upper] = mall.root.children as [THREE.Object3D, THREE.Object3D];
    look(202, -30, 6.5);
    expect([mall.sunk, roof.visible]).toEqual([false, true]);
    look(150, 27, RUTA.floor);
    expect([mall.sunk, roof.visible, upper.visible]).toEqual([false, false, true]);
    look(100, 32, RUTA.cellar);
    expect([mall.sunk, roof.visible, upper.visible]).toEqual([true, false, false]);
    expect(mall.rooms.length).toBeGreaterThan(55);
  });
});
