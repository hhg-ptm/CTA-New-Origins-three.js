import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { pathFor } from '../core/roads';
import { Signals } from '../core/signals';
import { createBus } from '../render/busModel';
import { Materials } from '../render/materials';
import { surfaceAt } from '../world/chunks';
import { signalsOf } from '../world/signalPosts';
import { World } from '../world/world';
import { isRoad } from '../world/zone';
import { CACERES } from '../world/zones/caceres';
import { Buses, busesAt, type Bus } from './buses';
import type { NpcAgent } from './npc';
import { serviceOf } from './persona';
import { Traffic } from './traffic';
import type { Vehicle } from './vehicle';

const DT = 1 / 30;
const mats = new Materials();
const world = new World(mats, CACERES);
const player = { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };

function line(ref: string, path: number, s = 0) {
  let fleet: Vehicle[] = [];
  const log = { alighted: [] as NpcAgent[], opened: [] as number[] };
  const traffic: Traffic = new Traffic(0, CACERES.roads, world, () => fleet, { honk: () => {}, bail: () => {}, struck: () => {}, crashed: () => {}, hidden: () => true, renew: () => {} });
  const signals = new Signals(signalsOf(CACERES).plan);
  traffic.signals = signals;
  const buses = new Buses(1, CACERES.roads, CACERES.buses!, traffic, world, mats, {
    hidden: () => false, struck: () => {}, honk: () => {}, stranger: () => 7, gone: () => {}, dropped: () => {},
    opened: (stop) => { log.opened.push(stop); return 0; },
    alight: (a) => { log.alighted.push(a); },
  });
  buses.launch(0, CACERES.buses!.lines.find((l) => l.ref === ref)!, path, s);
  const { bus, t } = buses.fleet[0]!;
  const run = (seconds: number, each?: (bus: Bus) => void): void => {
    for (let time = 0; time < seconds && t.out; time += DT) {
      fleet = [bus];
      Object.assign(player, { x: bus.x, z: bus.z + 30 });
      signals.advance(DT);
      buses.update(DT, 12, [], player);
      each?.(bus);
    }
  };
  return { buses, bus, t, signals, traffic, run, log };
}

describe('lunas del autobús', () => {
  it('llevan el nombre por el que una bala las atraviesa', () => {
    const { body } = createBus(new Materials());
    let panes = 0;
    body.traverse((node) => { if (node instanceof THREE.Mesh && (node.material as THREE.Material).name === 'Glass') panes += 1; });
    expect(panes).toBeGreaterThan(0);
  });
});

describe('líneas de autobús', () => {
  it('hace todas las paradas de su recorrido, arrimado al bordillo y sin salirse de la calle', () => {
    for (const ref of ['L1', 'L3']) {
      for (const path of CACERES.buses!.lines.find((l) => l.ref === ref)!.paths.keys()) {
        const { bus, run, log } = line(ref, path);
        const due = bus.halts.map((h) => h.stop);
        let off = 0;
        let n = 0;
        run(3600, (b) => {
          if (b.stage === 'dwell') {
            const stop = CACERES.buses!.stops[b.halts[b.next]!.stop]!;
            const door = b.toWorld({ x: -1.27, z: 4.75 });
            // La puerta queda junto al poste.
            expect(Math.hypot(door.x - stop.x, door.z - stop.z), stop.name).toBeLessThan(2.2);
          }
          for (const z of [-5.5, -2.9, 2.9, 5.5]) {
            const p = b.toWorld({ x: 0, z });
            n += 1;
            if (Math.abs(p.x) < 95 && p.z < 210 && !isRoad(surfaceAt(CACERES, p.x, p.z))) off += 1;
          }
        });
        expect(log.opened, `${ref}/${path}`).toEqual(due);
        expect(off / n, `${ref}/${path}`).toBeLessThan(0.02);
      }
    }
  }, 60000);

  it('no se salta ningún semáforo', () => {
    const { bus, t, signals, run } = line('L1', 0);
    let link = -1;
    let along = 0;
    let passed = 0;
    run(300, () => {
      const now = { link: t.route.link, along: t.route.along + 3.05 };
      if (now.link === link) {
        for (const stop of signals.on(link)) {
          if (along >= stop.along || now.along < stop.along) continue;
          passed += 1;
          expect(signals.light(stop)).not.toBe('red');
        }
      }
      ({ link, along } = now);
    });
    expect(passed).toBeGreaterThan(2);
    expect(bus.s).toBeGreaterThan(200);
  }, 30000);

  it('lleva conductor de uniforme, sube a quien espera y lo deja en otra parada', () => {
    const { buses, bus, t, run, log } = line('L3', 1);
    expect(serviceOf(t.driver!.who!)).toBe('conductor');
    let boarded: NpcAgent | null = null;
    run(1300, (b) => {
      if (boarded || b.stage !== 'dwell' || b.open < 1) return;
      const agent = { id: 1, active: true, alive: true, x: 0, z: 0, y: 0, who: 9 } as NpcAgent;
      const before = b.riders.length;
      expect(buses.board(b, agent)).not.toBeNull();
      expect(b.riders).toHaveLength(before + 1);
      boarded = agent;
    });
    expect(boarded).not.toBeNull();
    expect(log.alighted).toContain(boarded);
    expect(boarded!.seat).toBeUndefined();
    expect(bus.kind).toBe('bus');
  }, 30000);

  it('de línea no se abolla; se sube por la puerta de delante, no por la cola', () => {
    const { bus } = line('L1', 0);
    bus.hurt(500);
    expect(bus.health).toBe(100);
    const door = bus.toWorld({ x: -1.8, z: 4.75 });
    const tail = bus.toWorld({ x: -1.8, z: -5 });
    expect(bus.canEnter(door.x, door.z)).toBe(true);
    expect(bus.canEnter(tail.x, tail.z)).toBe(false);
  });

  it('robado deja la línea y el pasaje, asustado, escapa en cuanto se abren las puertas', () => {
    const { buses, bus, t, traffic, run, log } = line('L1', 0);
    let riders: NpcAgent[] = [];
    run(200, (b) => {
      if (riders.length === 0 && b.stage === 'run' && b.riders.length > 0 && Math.abs(b.speed) < 0.1) riders = [];
    });
    while (bus.riders.length < 3) {
      Object.assign(bus, { stage: 'dwell', open: 1, off: false });
      if (!buses.board(bus, { id: 50 + bus.riders.length, active: true, alive: true, x: 0, z: 0, y: 0, who: 9 } as NpcAgent)) break;
    }
    riders = bus.riders.map((rider) => rider.agent!);
    expect(riders.length).toBeGreaterThan(0);
    bus.speed = 0;
    expect(traffic.evict(bus, true)).not.toBeNull();
    expect(t.driver).toBeNull();
    buses.seize(bus);
    expect(riders.every((a) => a.mood === 'afraid')).toBe(true);
    // Con el jugador al volante y las puertas cerradas nadie sale.
    Object.assign(bus, { occupied: true, ajar: false, gate: 0, open: 0 });
    const inside = bus.riders.length;
    const at = { x: bus.x, z: bus.z };
    run(6);
    expect(bus.riders).toHaveLength(inside);
    expect(Math.hypot(bus.x - at.x, bus.z - at.z)).toBeLessThan(0.01);
    expect(buses.toggleDoors(bus)).toBe(true);
    run(25);
    expect(bus.riders).toHaveLength(0);
    for (const a of riders) expect(log.alighted).toContain(a);
  }, 30000);

  it('a las once se acaba el servicio: bajan todos y el autobús se retira', () => {
    expect(busesAt(22.9)).toBeGreaterThan(0);
    expect(busesAt(23)).toBe(0);
    expect(busesAt(3)).toBe(0);
    const { buses, bus, t, signals } = line('L1', 0);
    const stop = bus.halts.at(-2)!.stop;
    expect(buses.news(stop).next?.ref).toBe('L1');
    let stops = 0;
    let was = bus.stage;
    for (let time = 0; time < 300 && t.out; time += DT) {
      Object.assign(player, { x: bus.x, z: bus.z + 30 });
      signals.advance(DT);
      buses.update(DT, 23.1, [], player);
      if (bus.stage === 'dwell' && was !== 'dwell') stops += 1;
      was = bus.stage;
    }
    expect(stops).toBeLessThanOrEqual(1);
    expect(bus.riders).toHaveLength(0);
    expect(buses.news(stop).next).toBeNull();
  }, 30000);

  it('acabado el servicio pone «FS» y se va solo a las cocheras, sin dar saltos', () => {
    const { buses, bus, t, signals } = line('L4', 0);
    const last = CACERES.roads.links[CACERES.buses!.depot!]!;
    const yard = CACERES.roads.nodes[last.to]!;
    const show = vi.spyOn(bus.parts, 'show');
    let jump = 0;
    let near = Infinity;
    for (let time = 0; time < 2400 && t.out && bus.stage !== 'end'; time += DT) {
      Object.assign(player, { x: bus.x, z: bus.z + 30 });
      signals.advance(DT);
      const at = { x: bus.x, z: bus.z };
      buses.update(DT, 23.1, [], player);
      jump = Math.max(jump, Math.hypot(bus.x - at.x, bus.z - at.z));
      near = Math.min(near, Math.hypot(bus.x - yard.x, bus.z - yard.z));
    }
    expect(show).toHaveBeenCalledWith('FS', 'FUERA DE SERVICIO', expect.any(Number));
    expect(bus.riders).toHaveLength(0);
    expect(bus.stage).toBe('end');
    expect(near).toBeLessThan(4);
    expect(jump).toBeLessThan(0.6);
  }, 60000);

  it('desde cualquier línea hay camino a las cocheras', () => {
    const { roads, buses: net } = CACERES;
    for (const { ref, paths } of net!.lines) for (const path of paths) expect(pathFor(roads, path.links[0]!, net!.depot!), ref).not.toBeNull();
  }, 60000);
});
