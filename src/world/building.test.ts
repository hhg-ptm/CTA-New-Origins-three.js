import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { FLOOR_M, PLAYER } from '../config';
import { Materials } from '../render/materials';
import { Building, localToWorld, type BuildingDef } from './building';
import { DOOR_WIDTH, doorOf, isShop, planOf } from './shops';
import { World } from './world';
import { PROTOTIPO } from './zones/prototipo';

const HOUSE_2: BuildingDef = {
  id: 2,
  x0: -9.5,
  z0: -11.5,
  w: 6,
  d: 6.5,
  floors: 3,
  doorSide: 'zmax',
  tint: 0xd9d3c6,
};

describe('Lo que estorba a una cámara dentro de una casa', () => {
  const b = new Building(new Materials(), HOUSE_2);
  const lens = (x: number, z: number, y: number): boolean => b.blocksLens(x, z, 0.17, b.baseY + y);

  it('para en el techo y en el suelo de cada planta, salvo por el hueco de la escalera', () => {
    const room = { x: -7.6, z: -6.8 };
    expect(lens(room.x, room.z, 2)).toBe(false);
    for (const y of [2.3, 2.45]) expect(lens(room.x, room.z, y)).toBe(true);
    const well = b.flights()[0]!;
    const mid = { x: (well.foot.x + well.head.x) / 2, z: (well.foot.z + well.head.z) / 2 };
    expect(lens(mid.x, mid.z, 2.4)).toBe(false);
    // Los peldaños son macizos por debajo.
    expect(lens(mid.x, mid.z, 0.6)).toBe(true);
  });

  it('por la puerta de un tabique se pasa, pero no por el dintel', () => {
    const door = { x: -9.5 + 3.85, z: -9.4 };
    expect(b.blocksLens(door.x, door.z, 0.1, b.baseY + FLOOR_M + 1.5)).toBe(false);
    expect(b.blocksLens(door.x, door.z, 0.1, b.baseY + FLOOR_M + 2.08)).toBe(true);
  });

  it('el techo de quien sube la escalera es el de la planta de arriba', () => {
    expect(b.lensCeiling(b.baseY)).toBeLessThan(b.baseY + 2.28);
    expect(b.lensCeiling(b.baseY + 1.2)).toBeGreaterThan(b.baseY + FLOOR_M + 1.8);
    expect(b.lensCeiling(b.baseY + FLOOR_M + 0.04)).toBeCloseTo(b.lensCeiling(b.baseY) + FLOOR_M, 5);
  });
});

describe('Building & Furniture', () => {
  it('permite cruzar la puerta exterior y la puerta interior sin bloqueo de muebles', () => {
    const mats = new Materials();
    const b = new Building(mats, HOUSE_2);

    // Puerta de calle en planta 0: x0 + 1.0..2.2 => centro en x = -7.9, z = -5.0
    expect(b.collide(-7.9, -5.0, PLAYER.radius, 0)).toBe(false);
    // Justo dentro del umbral
    expect(b.collide(-7.9, -5.6, PLAYER.radius, 0)).toBe(false);

    // Puerta interior planta 0: splitX = -9.5 + 6 * 0.62 = -5.78, z = -11.5 + 3.25 + 0.55 = -7.7
    expect(b.collide(-5.78, -7.7, PLAYER.radius, 0)).toBe(false);
    // Planta 1: pasillo de la escalera y puerta a cada habitación, en z = -11.5 + 2.1.
    expect(b.collide(-7, -9.9, PLAYER.radius, 1)).toBe(false);
    expect(b.collide(-9.5 + 1.65, -9.4, PLAYER.radius, 1)).toBe(false);
    expect(b.collide(-9.5 + 3.85, -9.4, PLAYER.radius, 1)).toBe(false);
  });

  it('mantiene despejado el arranque y desembarco de cada escalera', () => {
    const mats = new Materials();
    const b = new Building(mats, HOUSE_2);

    // Arranca a un metro del muro oeste, con sitio para ponerse delante del primer peldaño.
    expect(b.collide(-9.0, -10.88, PLAYER.radius, 0)).toBe(false);
    expect(b.stairHeightAt(-9.0, -10.88, 0)).toBeNull();
    const h0 = b.stairHeightAt(-8.49, -10.88, 0);
    expect(h0).not.toBeNull();
    expect(h0!).toBeCloseTo(0, 1);

    // Desembarco en planta 1: x = -9.5 + 1 + 2.6 = -5.9.
    expect(b.collide(-5.6, -10.88, PLAYER.radius, 1)).toBe(false);
    const h1 = b.stairHeightAt(-5.91, -10.88, FLOOR_M);
    expect(h1).not.toBeNull();
    expect(h1!).toBeCloseTo(FLOOR_M, 1);
  });

  it('responde igual girado y elevado que sin girar', () => {
    const mats = new Materials();
    const flat = new Building(mats, HOUSE_2);
    const def: BuildingDef = { ...HOUSE_2, angle: 0.6, y: 3 };
    const turned = new Building(mats, def);
    for (const [x, z] of [[-7.9, -5], [-9.5, -8], [-5.78, -7.7], [-6, -5], [-9.0, -10.88]] as const) {
      const p = localToWorld(def, x, z);
      expect(turned.collide(p.x, p.z, PLAYER.radius, 0)).toBe(flat.collide(x, z, PLAYER.radius, 0));
    }
    const foot = localToWorld(def, -8.49, -10.88);
    expect(turned.stairHeightAt(foot.x, foot.z, 3)!).toBeCloseTo(3, 1);
    // La malla coincide con la colisión: mismo giro y cota en el grafo de escena.
    turned.root.updateMatrixWorld(true);
    const corner = new THREE.Vector3(-9.5, 0, -11.5).applyMatrix4(turned.root.matrixWorld);
    const expected = localToWorld(def, -9.5, -11.5);
    expect(corner.x).toBeCloseTo(expected.x, 5);
    expect(corner.y).toBeCloseTo(3, 5);
    expect(corner.z).toBeCloseTo(expected.z, 5);
  });

  it('con cualquier giro de cámara corta las fachadas cercanas y deja las lejanas', () => {
    const mats = new Materials();
    const def: BuildingDef = { ...HOUSE_2, angle: 0.35 };
    const b = new Building(mats, def);
    const c = localToWorld(def, -6.5, -8.25);
    const eye = new THREE.Vector3(c.x, 1.15, c.z);
    for (let deg = 0; deg < 360; deg += 15) {
      const yaw = (deg * Math.PI) / 180;
      const camera = new THREE.Vector3(c.x + Math.cos(yaw) * 22, 20, c.z + Math.sin(yaw) * 22);
      const cuts = b.updateCutaway(true, 0, eye, camera);
      expect(cuts).toBeGreaterThan(0);
      expect(b.roof.visible).toBe(false);
      for (const piece of b.floors[0]!.pieces) {
        if (!piece.out) continue;
        const n = localToWorld({ ...def, x0: -def.w / 2, z0: -def.d / 2 }, piece.out.x, piece.out.z);
        const toward = n.x * Math.cos(yaw) + n.z * Math.sin(yaw);
        if (toward > 0.3) expect(piece.object.visible).toBe(false);
        if (toward < 0.1) expect(piece.object.visible).toBe(true);
      }
    }
  });

  // Construir el mapa cuesta unos segundos: las dos pruebas de cámara comparten uno.
  let shared: World | undefined;
  const open = (): World => (shared ??= new World(new Materials(), PROTOTIPO));

  it('atenúa el edificio que tapa al jugador según dónde esté la cámara', () => {
    const world = new World(new Materials(), PROTOTIPO);
    // Detrás de la armería (z < −21), con la cámara al sur, la armería tapa.
    const south = new THREE.Vector3(-2.25, 18, 0);
    world.updateCutaway(-2.25, -22, 0, south);
    expect(world.ghostIds).toContain(4);
    const shop = world.gunShop!;
    expect(shop.roof.visible).toBe(false);
    expect(shop.ghostOutline.visible).toBe(true);

    // En la placita, con la cámara al sureste, nada estorba.
    const fresh = open();
    expect(fresh.updateCutaway(3, -2, 0, new THREE.Vector3(18, 23, 13))).toBe(0);
    expect(fresh.ghostIds).toEqual([]);
  }, 20_000);

  it('bajo el soportal se quita la cubierta', () => {
    const world = open();
    world.updateCutaway(-7.8, -3, 0, new THREE.Vector3(10, 23, 13));
    expect(world.ghostIds).toContain(201);
  }, 20_000);

  it('lo colgado de un muro desaparece con él', () => {
    const world = open();
    const bar = world.buildingAt(-4, 24.6)!;
    expect(bar.def.kind).toBe('bar');
    bar.load();
    const hung = bar.hangings(0);
    expect(hung.length).toBeGreaterThan(0);
    bar.updateCutaway(true, 0, new THREE.Vector3(-4, 1, 24.6), new THREE.Vector3(20, 25, 44));
    const seen = (node: THREE.Object3D | null): boolean => node === null || (node.visible && seen(node.parent));
    expect(hung.some(({ object }) => !seen(object))).toBe(true);
    for (const { object, piece } of hung) expect(seen(object)).toBe(seen(piece));
  }, 20_000);

  it('en cada local cabe todo lo que se ha previsto y se llega al mostrador y a la escalera', () => {
    const world = open();
    const shops = [4, 6, 7, 8, 9].map((id) => world.buildings.find((b) => b.def.id === id)!);
    for (const shop of shops) {
      const { def } = shop;
      for (const missed of shop.missed) expect(missed, def.name).toEqual([]);
      const plan = planOf(def);
      // De la puerta al mostrador, y rodeándolo hasta la escalera.
      const free = (x: number, z: number): boolean => {
        const p = localToWorld(def, def.x0 + x, def.z0 + z);
        return !shop.collide(p.x, p.z, PLAYER.radius, 0);
      };
      const step = 0.1;
      const seen = new Set<string>();
      const queue: [number, number][] = [[Math.round((doorOf(def) + DOOR_WIDTH / 2) / step), Math.round((def.d - 0.5) / step)]];
      while (queue.length > 0) {
        const [i, j] = queue.pop()!;
        const key = `${i},${j}`;
        if (seen.has(key) || i < 0 || j < 0 || i * step > def.w || j * step > def.d || !free(i * step, j * step)) continue;
        seen.add(key);
        queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      const reached = (x: number, z: number): boolean => seen.has(`${Math.round(x / step)},${Math.round(z / step)}`);
      expect(reached(plan.client.x, plan.client.z), `mostrador de ${def.name}`).toBe(true);
      // Delante del primer peldaño.
      const { wall, climb, from } = plan.stair;
      const foot = wall === 'north' ? [climb === 'east' ? from - 0.35 : from + 2.95, 0.6] : [wall === 'west' ? 0.6 : def.w - 0.6, from + 2.95];
      expect(reached(foot[0]!, foot[1]!), `escalera de ${def.name}`).toBe(true);
    }
  }, 20_000);

  it('el interior no existe hasta que se entra, y se desmonta al irse lejos', () => {
    const world = new World(new Materials(), PROTOTIPO);
    const meshes = (b: Building): number => { let n = 0; for (const { group } of b.floors) group.traverse((o) => { if (o instanceof THREE.Mesh) n += 1; }); return n; };
    const quiet = (): void => {};
    for (const id of [3, 6]) {
      const b = world.buildings.find((o) => o.def.id === id)!;
      expect(b.loaded).toBe(false);
      expect(meshes(b)).toBe(0);
      const street = { ...b.doorstep(0.55), floor: 0 };
      for (let i = 0; i < 20; i += 1) world.updateDoors(1 / 30, street, [], quiet);
      // La tienda se monta al acercarse; la casa espera a que ceda la cerradura.
      expect(b.loaded).toBe(isShop(b.def.kind));
      b.locked = false;
      world.updateDoors(1 / 30, street, [], quiet);
      expect(meshes(b)).toBeGreaterThan(20);
      const spot = b.doorstep(-1.2);
      const before = world.collide(spot.x, spot.z, PLAYER.radius, 0);
      world.updateDoors(1 / 30, { x: b.door.x + 45, z: b.door.z, floor: 0 }, [], quiet);
      expect(b.loaded).toBe(false);
      expect(meshes(b)).toBe(0);
      expect(world.collide(spot.x, spot.z, PLAYER.radius, 0)).toBe(before);
    }
  }, 20_000);

  it('las casas están cerradas con llave por fuera, pero de dentro se sale', () => {
    const world = new World(new Materials(), PROTOTIPO);
    const quiet = (): void => {};
    for (const house of world.buildings) {
      const home = !isShop(house.def.kind);
      expect(house.locked).toBe(home);
      const street = { ...house.doorstep(0.55), floor: 0 };
      const hall = { ...house.doorstep(-0.6), floor: 0 };
      expect(world.lockedAt(street.x, street.z, 0)).toBe(home ? house : null);
      if (!home) continue;
      // Desde la acera no cede aunque se insista; los vecinos no la notan.
      for (let i = 0; i < 60; i += 1) world.updateDoors(1 / 30, street, [], quiet);
      const sill = house.doorstep(0.2);
      expect(world.lockBlocks(sill.x, sill.z, PLAYER.radius, 0)).toBe(true);
      expect(world.collide(sill.x, sill.z, PLAYER.radius, 0)).toBe(false);
      // Un vecino que llega la abre, y detrás de él se puede pasar.
      for (let i = 0; i < 30; i += 1) world.updateDoors(1 / 30, null, [{ ...house.doorstep(0.3), floor: 0, active: true }], quiet);
      expect(world.lockBlocks(sill.x, sill.z, PLAYER.radius, 0)).toBe(false);
      for (let i = 0; i < 30; i += 1) world.updateDoors(1 / 30, null, [], quiet);
      expect(world.doorBlocks(sill.x, sill.z, PLAYER.radius, 0)).toBe(true);
      // De dentro afuera se abre sola y sigue abierta mientras se cruza el umbral.
      for (let i = 0; i < 30; i += 1) world.updateDoors(1 / 30, hall, [], quiet);
      expect(house.locked).toBe(false);
      for (let out = -0.6; out < 0.6; out += 0.05) {
        const p = { ...house.doorstep(out), floor: 0 };
        world.updateDoors(1 / 30, p, [], quiet);
        expect(world.lockBlocks(p.x, p.z, PLAYER.radius, 0)).toBe(false);
      }
      // Al irse lejos vuelve a tener llave.
      world.updateDoors(1 / 30, { x: house.door.x + 45, z: house.door.z, floor: 0 }, [], quiet);
      expect(house.locked).toBe(true);
    }
  }, 20_000);

  it('ni cuadros ni espejos tapan una ventana', () => {
    const world = open();
    let seen = 0;
    for (const [x, z] of [[-12.5, -3], [-12.5, -17.7], [-9.5, 8], [-2.2, -17.7], [9.2, 8], [-12.6, 24.6], [-4, 24.6], [-12.5, 49], [-4.6, 49]] as const) {
      const b = world.buildingAt(x, z)!;
      b.load();
      const window = b.def.z0 + b.def.d * 0.45 + 0.5;
      for (let floor = 0; floor < b.def.floors; floor += 1) {
        // La armería no tiene ventanas a los lados.
        if (floor === 0 && b.def.kind === 'gunshop') continue;
        for (const { object } of b.hangings(floor)) {
          if (!object.name) continue;
          seen += 1;
          expect(Math.abs(object.position.z - window), `${object.name} en ${b.def.id}`).toBeGreaterThan(0.5 + (object.name === 'Mirror' ? 0.4 : 0.57));
        }
      }
    }
    expect(seen).toBeGreaterThan(5);
  }, 20_000);
});

describe('lo que cae dentro de un edificio', () => {
  it('descansa en el peldaño o el forjado que tiene debajo, nunca en el de arriba', () => {
    const b = new Building(new Materials(), HOUSE_2);
    let steps = 0;
    for (let x = b.door.x - 16; x < b.door.x + 16; x += 0.25) for (let z = b.door.z - 16; z < b.door.z + 16; z += 0.25) {
      if (!b.contains(x, z)) continue;
      const stair = b.treadAt(x, z, b.baseY + 1.5);
      if (stair < b.baseY + 0.1 || stair > b.baseY + 2.9) {
        expect(b.restAt(x, z, b.baseY + 1)).toBeLessThan(b.baseY + 1.46);
        continue;
      }
      steps += 1;
      // Un cuerpo sobre el tramo, a un palmo de la huella: ni flota ni se cuela.
      const rest = b.restAt(x, z, stair + 0.25);
      expect(Math.abs(rest - stair)).toBeLessThan(0.25);
    }
    expect(steps).toBeGreaterThan(10);
  });

  it('la barandilla para a quien cae por la escalera, pero no a lo que pasa por encima', () => {
    const b = new Building(new Materials(), HOUSE_2);
    const { foot, head } = b.flights()[0]!;
    const [dx, dz] = [head.x - foot.x, head.z - foot.z];
    const len = Math.hypot(dx, dz);
    const mid = { x: (foot.x + head.x) / 2, z: (foot.z + head.z) / 2 };
    const y = b.stairHeightAt(mid.x, mid.z, b.baseY + FLOOR_M / 2)!;
    const hit = (up: number): number[] => Array.from({ length: 41 }, (_, i) => (i - 20) * 0.05).filter((d) => b.railBlocks(mid.x - (dz / len) * d, mid.z + (dx / len) * d, y + up, 0.1));
    // A un solo lado, y el centro queda libre.
    for (const up of [0.1, 0.5, 0.85]) {
      expect(hit(up).length).toBeGreaterThan(2);
      expect(new Set(hit(up).map(Math.sign)).size).toBe(1);
      expect(Math.min(...hit(up).map(Math.abs))).toBeGreaterThan(0.2);
    }
    expect(hit(1.2)).toEqual([]);
  });

  it('ni el techo ni el aire de encima del edificio sujetan a nadie', () => {
    const b = new Building(new Materials(), HOUSE_2);
    const roof = b.baseY + HOUSE_2.floors * FLOOR_M + 0.04;
    for (let x = b.door.x - 16; x < b.door.x + 16; x += 0.5) for (let z = b.door.z - 16; z < b.door.z + 16; z += 0.5) {
      if (!b.contains(x, z)) continue;
      // La cabeza de quien salta bajo el forjado no se sube a él.
      const under = b.baseY + FLOOR_M - 0.35;
      expect(b.restAt(x, z, under)).toBeLessThan(under + 0.46);
      for (const up of [3, 10, 60]) expect(b.restAt(x, z, roof + up)).toBeLessThanOrEqual(roof + 1e-6);
    }
  });
});
