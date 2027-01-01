import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PLAYER } from '../config';
import type { CollisionWorld } from '../player/player';
import { Materials } from '../render/materials';
import { World } from '../world/world';
import { PROTOTIPO } from '../world/zones/prototipo';
import { CAR_KINDS } from './carModels';
import { footCollisionWorld, NUDGE, road, Vehicle } from './vehicle';

/** Mundo mínimo con un muro infinito en z = wallZ (ocupa z < wallZ). */
function wallAt(wallZ: number): CollisionWorld {
  return {
    collide: (_x, z, radius) => z - radius < wallZ,
    stairHeightAt: () => null,
    contains: () => false,
    maxFloorAt: () => 1,
      groundAt: () => 0,
  };
}

const DRIVE = { brake: false };

describe('Vehicle', () => {
  it('en mojado tarda más en parar y se abre en las curvas', () => {
    const free: CollisionWorld = { ...wallAt(-1e6), collide: () => false };
    const drive = (wet: number): { stop: number; turned: number } => {
      road.wet = wet;
      const car = new Vehicle();
      car.speed = 10;
      const z = car.z;
      for (let i = 0; i < 200 && car.speed > 0; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 0, steer: 0, brake: true }, free);
      const stop = car.z - z;
      const bend = new Vehicle();
      const from = bend.heading;
      bend.speed = 10;
      for (let i = 0; i < 60; i += 1) {
        bend.speed = 10;
        bend.update(1 / 60, { throttle: 1, steer: 1, brake: false }, free);
      }
      road.wet = 0;
      return { stop, turned: Math.abs(bend.heading - from) };
    };
    const [dry, wet] = [drive(0), drive(1)];
    expect(wet.stop / dry.stop).toBeGreaterThan(1.25);
    expect(wet.stop / dry.stop).toBeLessThan(1.6);
    expect(wet.turned / dry.turned).toBeLessThan(0.82);
  });

  it('el descarte rápido por distancia no se deja ningún trozo de carrocería', () => {
    for (const kind of CAR_KINDS) {
      const { bulk, reach } = new Vehicle({ x: 0, z: 0, heading: 0 }, kind);
      expect(Math.max(...bulk.spine.map(Math.abs)) + bulk.half, kind).toBeLessThanOrEqual(reach);
    }
  });

  it('bloquea al jugador a pie contra la carrocería esté donde esté aparcado', () => {
    const vehicle = new Vehicle();
    const free: CollisionWorld = { ...wallAt(-100), collide: () => false };
    const foot = footCollisionWorld(free, vehicle);

    // Entrar exige estar a 4,2 m o menos del centro del coche.
    const far = new Vehicle();
    expect(far.enter(far.x + 4.21, far.z)).toBe(false);
    expect(far.enter(far.x + 4.19, far.z)).toBe(true);

    // Aparcado en (12.425, -0.5) mirando a +Z: lateral, morro y centro chocan.
    expect(vehicle.collides(12.425, -0.5, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(13.5, -0.5, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(12.425, -2.2, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(12.425, 2.0, PLAYER.radius)).toBe(false);
    expect(vehicle.collides(14.0, -0.5, PLAYER.radius)).toBe(false);
    expect(foot.collide(13.5, -0.5, PLAYER.radius, 0)).toBe(true);
    expect(foot.collide(13.5, -0.5, PLAYER.radius, 1)).toBe(false);
    expect(foot.collide(14.0, -0.5, PLAYER.radius, 0)).toBe(false);
    expect(free.collide(13.5, -0.5, PLAYER.radius, 0)).toBe(false);

    // Girado 90°: el morro apunta a +X y el lateral queda libre.
    vehicle.heading = Math.PI / 2;
    expect(vehicle.collides(14.6, -0.5, PLAYER.radius)).toBe(true);
    expect(vehicle.collides(12.425, 1.4, PLAYER.radius)).toBe(false);

    // Al conducir, el coche no se estorba a sí mismo; al bajarse vuelve a bloquear
    // y sigue al coche allí donde se haya aparcado.
    vehicle.heading = 0;
    expect(vehicle.enter(14.0, -0.5)).toBe(true);
    expect(foot.collide(13.5, -0.5, PLAYER.radius, 0)).toBe(false);
    vehicle.speed = 2;
    expect(vehicle.exit(free)).toBeNull();
    vehicle.speed = 0;
    const exit = vehicle.exit(free);
    expect(exit).not.toBeNull();
    expect(vehicle.occupied).toBe(false);
    expect(Math.hypot(exit!.x - 12.425, exit!.z + 0.5)).toBeGreaterThan(1.2);
    expect(foot.collide(exit!.x, exit!.z, PLAYER.radius, 0)).toBe(false);
    vehicle.x = 5;
    vehicle.z = 2;
    expect(foot.collide(5, 2, PLAYER.radius, 0)).toBe(true);
    expect(foot.collide(12.425, -0.5, PLAYER.radius, 0)).toBe(false);
  });

  it('frena contra el muro con el parachoques, sin hundir morro ni trasera', () => {
    const world = wallAt(-4.91);

    const reversing = new Vehicle();
    for (let i = 0; i < 240; i += 1) reversing.update(1 / 60, { ...DRIVE, throttle: -1, steer: 0 }, world);
    expect(reversing.z).toBeGreaterThan(-2.87);
    expect(reversing.z - 2.05).toBeGreaterThanOrEqual(-4.91 - 1e-6);
    expect(reversing.speed).toBe(0);

    const forward = new Vehicle();
    forward.z = 0;
    for (let i = 0; i < 240; i += 1) forward.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
    // Con heading 0 avanza hacia +Z; el muro está en -4.91, así que acelera sin topar.
    expect(forward.speed).toBeGreaterThan(0);

    const frontWall: CollisionWorld = {
      collide: (_x, z, radius) => z + radius > 3.0,
      stairHeightAt: () => null,
      contains: () => false,
      maxFloorAt: () => 1,
      groundAt: () => 0,
    };
    const front = new Vehicle();
    front.z = 0;
    for (let i = 0; i < 240; i += 1) front.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, frontWall);
    expect(front.z).toBeLessThan(0.96);
    expect(front.z + 2.05).toBeLessThanOrEqual(3.0 + 1e-6);
    expect(front.speed).toBe(0);
  });

  it('sube la calle en cuesta apoyado en el terreno y más despacio que en llano', () => {
    const mats = new Materials();
    const world = new World(mats, PROTOTIPO);
    // Calle este: sube de z = 13 (0 m) a z = -8 (3 m). Rumbo π = hacia −Z.
    const car = new Vehicle({ x: 19.6, z: 11, heading: Math.PI });
    car.settle(world);
    let top = 0;
    for (let i = 0; i < 160; i += 1) {
      car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
      top = Math.max(top, car.speed);
      expect(Math.abs(car.y - world.groundAt(car.x, car.z))).toBeLessThan(0.25);
    }
    expect(car.y).toBeGreaterThan(1.2);
    expect(car.pitch).toBeGreaterThan(0.1);
    const flat = new Vehicle({ x: 0, z: 0, heading: 0 });
    for (let i = 0; i < 160; i += 1) flat.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, { ...wallAt(-1e6), collide: () => false });
    expect(top).toBeLessThan(flat.speed * 0.93);
    // Monta la zona entera: con el equipo ocupado tarda más de los cinco segundos de costumbre.
  }, 20_000);

  it('pisa a fondo sin más tecla que la de acelerar, y cada modelo corre lo suyo', () => {
    const free: CollisionWorld = { ...wallAt(-1e6), collide: () => false };
    const run = (kind: 'compact-car' | 'hypercar' | 'tajo', seconds: number): number => {
      const car = new Vehicle({ x: 0, z: 0, heading: 0 }, kind);
      for (let i = 0; i < seconds * 60; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, free);
      return car.speed * 3.6;
    };
    // De 0 a 50 en unos tres segundos; a los veinte, bastante más de cien.
    expect(run('compact-car', 1.5)).toBeLessThan(35);
    expect(run('compact-car', 4)).toBeGreaterThan(50);
    expect(run('compact-car', 25)).toBeGreaterThan(110);
    expect(run('hypercar', 25)).toBeGreaterThan(190);
    expect(run('tajo', 25)).toBeLessThan(run('compact-car', 25));
  });

  it('parado no aparta a quien pasa rozando el morro; a paso de persona, sí', () => {
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    const who = { x: 0.6, z: car.bulk.nose + 0.1, active: true };
    expect(car.strike([who], 0)).toHaveLength(0);
    expect(car.strike([who], 0.8)).toHaveLength(1);
  });

  it('a toda velocidad no atraviesa un muro ni se para lejos de él', () => {
    // Muro de un palmo en z = 60, con fotogramas de 20 por segundo.
    const thin: CollisionWorld = { ...wallAt(-1e6), collide: (_x, z, radius) => Math.abs(z - 60) < 0.1 + radius };
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    car.speed = 55;
    let crash = 0;
    for (let i = 0; i < 60; i += 1) {
      car.update(0.05, { ...DRIVE, throttle: 1, steer: 0 }, thin);
      crash = Math.max(crash, car.crash);
    }
    expect(crash).toBeGreaterThan(40);
    expect(60 - car.z).toBeLessThan(car.bulk.nose + 0.7);
    expect(60 - car.z).toBeGreaterThan(1);
  });

  it('gira describiendo el arco de las ruedas y no se mueve de sitio parado', () => {
    const flat: CollisionWorld = { ...wallAt(-1000), collide: () => false };
    const still = new Vehicle({ x: 0, z: 0, heading: 0 });
    for (let i = 0; i < 60; i += 1) still.update(1 / 60, { ...DRIVE, throttle: 0, steer: 1 }, flat);
    expect(still.heading).toBe(0);
    expect(still.steerAngle).toBeLessThan(-0.5);

    // El eje trasero no derrapa: solo avanza en la dirección del coche.
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    const rear = (): { x: number; z: number } => ({ x: car.x - Math.sin(car.heading) * 1.25, z: car.z - Math.cos(car.heading) * 1.25 });
    let top = 0;
    for (let i = 0; i < 240; i += 1) {
      const a = rear();
      const h = car.heading;
      car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 1 }, flat);
      const b = rear();
      const mid = (h + car.heading) / 2;
      expect(Math.abs((b.x - a.x) * Math.cos(mid) - (b.z - a.z) * Math.sin(mid))).toBeLessThan(1e-6);
      top = Math.max(top, (Math.abs(car.heading - h) * 60) * car.speed);
    }
    // Aceleración lateral dentro del agarre, con margen mientras vuelve el volante.
    expect(top).toBeLessThan(13);
    // En una calle de pueblo hay que poder dar la vuelta.
    let [left, right] = [Infinity, -Infinity];
    for (let i = 0; i < 400; i += 1) {
      car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 1 }, flat);
      left = Math.min(left, car.x);
      right = Math.max(right, car.x);
    }
    expect(right - left).toBeLessThan(8.5);
  });

  it('se estropea a tiros: ruedas, motor, fuego y explosión', () => {
    const flat: CollisionWorld = { ...wallAt(-1000), collide: () => false };
    const top = (car: Vehicle): number => {
      for (let i = 0; i < 300; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, flat);
      return car.speed;
    };
    const whole = top(new Vehicle({ x: 0, z: 0, heading: 0 }));
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    car.shot('tyre', 1.25, 30, 0);
    expect(car.flat).toEqual([true, false, false, false]);
    expect(top(car)).toBeLessThan(whole * 0.95);
    // La rueda delantera izquierda pinchada tira hacia la izquierda (+rumbo).
    expect(car.heading).toBeGreaterThan(0.1);

    const side = new Vehicle();
    const engine = new Vehicle();
    side.shot('body', -0.5, 30);
    engine.shot('body', 1.5, 30);
    expect(engine.health).toBeLessThan(side.health);
    let shots = 1;
    for (; engine.fuse < 0; shots += 1) engine.shot('body', 1.5, 30);
    expect(shots).toBeGreaterThan(5);
    expect(shots).toBeLessThan(20);
    expect(engine.canEnter(engine.x, engine.z)).toBe(false);
    let blasts = 0;
    for (let i = 0; i < 600; i += 1) if (engine.burn(1 / 60)) blasts += 1;
    expect(blasts).toBe(1);
    expect(engine.wrecked).toBe(true);
    // Los restos no se mueven ni pisando a fondo.
    const rest = { x: engine.x, z: engine.z };
    engine.speed = 6;
    for (let i = 0; i < 60; i += 1) engine.update(1 / 60, { throttle: 1, steer: 0.5, brake: false }, flat);
    expect({ x: engine.x, z: engine.z }).toEqual(rest);
    engine.renew({ x: 1, z: 2, heading: 0 });
    expect(engine.health).toBe(100);
    expect(engine.enter(1, 2)).toBe(true);
  });

  it('roza una pared de refilón sin quedarse clavado', () => {
    const wall: CollisionWorld = { ...wallAt(-1000), collide: (x, _z, radius) => x + radius > 2 };
    const car = new Vehicle({ x: 0, z: 0, heading: 0.3 });
    for (let i = 0; i < 180; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, wall);
    expect(car.z).toBeGreaterThan(8);
    expect(car.x).toBeLessThan(1.06);
    expect(car.health).toBe(100);
  });

  it('baja la escalinata despacio y no salta los muros de contención', () => {
    const mats = new Materials();
    const world = new World(mats, PROTOTIPO);
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    car.settle(world);
    for (let i = 0; i < 420; i += 1) {
      car.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
      if (car.z > 4.5 && car.z < 8.5) expect(car.speed).toBeLessThan(4.5);
    }
    expect(car.z).toBeGreaterThan(11);
    expect(car.y).toBeLessThan(0.1);

    // Por el muro de contención, a un lado de la escalinata, no baja.
    const side = new Vehicle({ x: 5.5, z: -1, heading: 0 });
    side.settle(world);
    for (let i = 0; i < 200; i += 1) side.update(1 / 60, { ...DRIVE, throttle: 1, steer: 0 }, world);
    expect(side.z).toBeLessThan(3);
  });

  it('retiene el coche parado en cuesta', () => {
    const mats = new Materials();
    const world = new World(mats, PROTOTIPO);
    const car = new Vehicle({ x: 19.6, z: 3, heading: Math.PI });
    car.settle(world);
    for (let i = 0; i < 120; i += 1) car.update(1 / 60, { ...DRIVE, throttle: 0, steer: 0 }, world);
    expect(car.z).toBeCloseTo(3, 3);
  });

  it('atropella con el morro, pero el costado solo empuja hacia fuera', () => {
    const free: CollisionWorld = { collide: () => false, groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0 };
    const hit = (x: number, z: number) => {
      const car = new Vehicle({ x: 0, z: 0, heading: 0 });
      car.speed = 6;
      return car.update(1 / 60, { throttle: 1, steer: 0, brake: false }, free, [{ x, z, active: true }])[0]!;
    };
    expect(hit(0.3, 2.2).impact).toBeGreaterThan(5);
    const flank = hit(0.9, -0.5);
    expect(flank.impact).toBeLessThanOrEqual(NUDGE);
    expect(flank.vx).toBeGreaterThan(0);
    expect(Math.abs(flank.vz)).toBeLessThan(0.01);
  });

  it('el banco para el coche, pero no salva a quien está sentado en él', () => {
    const bench: CollisionWorld = { collide: (x, z, r) => Math.abs(x) < 0.9 + r && Math.abs(z - 5) < 0.25 + r, groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0 };
    const charge = (z: number, pin?: { y?: number }, speed = 7): number => {
      const car = new Vehicle({ x: 0, z: 0, heading: 0 });
      car.speed = speed;
      let most = 0;
      for (let i = 0; i < 90; i += 1) for (const h of car.update(1 / 60, { throttle: 1, steer: 0, brake: false }, bench, [{ x: 0.45, z, active: true, ...(pin ? { pin } : {}) }])) most = Math.max(most, h.impact);
      expect(car.speed).toBeLessThan(1);
      return most;
    };
    expect(charge(4.98, {})).toBeGreaterThan(5);
    // De pie detrás, o al otro lado de un escaparate, no le llega.
    expect(charge(5.6)).toBe(0);
    expect(charge(4.98, { y: 0 })).toBe(0);
  });

  it('por una cuesta y deprisa, las ruedas van en el suelo', () => {
    for (const way of [1, -1]) {
      const slope: CollisionWorld = { ...wallAt(-1e6), collide: () => false, groundAt: (_x, z) => z * 0.12 * way };
      const car = new Vehicle({ x: 0, z: 0, heading: 0 }, 'hypercar');
      car.speed = 40;
      for (let i = 0; i < 90; i += 1) car.update(1 / 60, { throttle: 1, steer: 0, brake: false }, slope);
      expect(Math.abs(car.y - car.z * 0.12 * way)).toBeLessThan(0.02);
    }
  });

  it('roza igual una pared en diagonal que una recta, y de lleno se para', () => {
    for (const tilt of [0, 0.4, 0.79, 1.2]) {
      const [nx, nz] = [Math.sin(tilt), Math.cos(tilt)];
      const wall: CollisionWorld = { ...wallAt(-1e6), collide: (x, z, r) => x * nx + z * nz > -r };
      const go = (angle: number): { along: number; speed: number } => {
        // Hacia la pared con ese ángulo entre la marcha y ella.
        const heading = Math.atan2(nz * Math.cos(angle) + nx * Math.sin(angle), -nx * Math.cos(angle) + nz * Math.sin(angle));
        const car = new Vehicle({ x: -nx * 2.6, z: -nz * 2.6, heading });
        const [x, z] = [car.x, car.z];
        car.speed = 9;
        for (let i = 0; i < 60; i += 1) car.update(1 / 60, { throttle: 0.5, steer: 0, brake: false }, wall);
        return { along: (car.x - x) * nz - (car.z - z) * nx, speed: car.speed };
      };
      expect(go(0.25).along).toBeGreaterThan(6);
      expect(go(1.4).speed).toBeLessThan(1);
    }
  });

  describe('por el aire', () => {
    const open: CollisionWorld = { ...wallAt(-1e6), collide: () => false };
    /** Sube diez metros al 15 % y luego baja lo mismo. */
    const hump: CollisionWorld = { ...open, groundAt: (_x, z) => Math.max(0, 1.5 - Math.abs(z - 20) * 0.15) };
    const cross = (speed: number): { most: number; landed: number; car: Vehicle; flight: number } => {
      const car = new Vehicle({ x: 0, z: 0, heading: 0 });
      car.speed = speed;
      let [most, landed, flight] = [0, 0, 0];
      for (let i = 0; i < 1200 && car.z < 70; i += 1) {
        car.update(1 / 60, { throttle: 0.6, steer: 0, brake: false, top: speed }, hump);
        most = Math.max(most, car.aloft);
        landed = Math.max(landed, car.landed);
        if (car.aloft > 0.06) flight += 1 / 60;
      }
      return { most, landed, car, flight };
    };

    it('salta un montículo si va deprisa, y despacio no', () => {
      const fast = cross(30);
      expect(fast.most).toBeGreaterThan(0.8);
      expect(fast.flight).toBeGreaterThan(0.5);
      expect(fast.landed).toBeGreaterThan(3);
      expect([fast.car.aloft, fast.car.y]).toEqual([0, 0]);
      expect(cross(5).most).toBe(0);
    });

    it('en llano y en una cuesta igual no despega', () => {
      for (const slope of [0, 0.12, -0.12]) {
        const car = new Vehicle({ x: 0, z: 0, heading: 0 });
        const ground = { ...open, groundAt: (_x: number, z: number) => z * slope };
        car.settle(ground);
        car.speed = 30;
        let most = 0;
        for (let i = 0; i < 120; i += 1) {
          car.update(1 / 60, { throttle: 1, steer: 0, brake: false }, ground);
          most = Math.max(most, car.aloft);
        }
        expect(most).toBeLessThan(0.03);
      }
    });

    it('el del jugador se lanza por un desnivel; por un precipicio, no', () => {
      const fall = (deep: number, occupied: boolean): Vehicle => {
        const car = new Vehicle({ x: 0, z: 0, heading: 0 });
        car.occupied = occupied;
        car.speed = 15;
        for (let i = 0; i < 120; i += 1) car.update(1 / 60, { throttle: 1, steer: 0, brake: false }, { ...open, groundAt: (_x, z) => (z > 10 ? -deep : 0) });
        return car;
      };
      expect(fall(2, true).y).toBeCloseTo(-2, 1);
      expect(fall(2, false).z).toBeLessThan(10);
      expect(fall(6, true).z).toBeLessThan(10);
    });
  });

  it('con dos ruedas colgando de un muro no se hunde ni vuelca', () => {
    const edge: CollisionWorld = { ...wallAt(-1e6), collide: () => false, groundAt: (x) => (x > 0.6 ? -4 : 0) };
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    for (let i = 0; i < 60; i += 1) car.settle(edge, 1 / 60);
    expect([car.y, car.root.rotation.z].map((v) => Math.abs(v))).toEqual([0, 0]);
  });

  it('no se baja por un muro abajo si puede salir por el otro lado', () => {
    const ledge: CollisionWorld = { ...wallAt(-1e6), collide: () => false, groundAt: (x) => (x > 1.1 ? -3 : 0) };
    const car = new Vehicle({ x: 0, z: 0, heading: 0 });
    expect(car.doorway(ledge)!.x).toBeLessThan(0);
  });

  it('en diagonal y con los costados tapados, se sale por delante o por detrás', () => {
    const car = new Vehicle({ x: 0, z: 0, heading: Math.PI / 4 });
    car.enter(0, 0);
    // Estorbo a los dos lados: solo queda libre la franja del propio coche.
    const lane: CollisionWorld = {
      collide: (x, z, radius) => Math.abs(x * Math.cos(car.heading) - z * Math.sin(car.heading)) + radius > 1.2,
      groundAt: () => 0, contains: () => false, stairHeightAt: () => null, maxFloorAt: () => 0,
    };
    const at = car.exit(lane)!;
    expect(at).not.toBeNull();
    expect(car.collides(at.x, at.z, PLAYER.radius)).toBe(false);
  });
});
