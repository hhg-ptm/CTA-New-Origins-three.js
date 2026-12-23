import { describe, expect, it, vi } from 'vitest';

vi.mock('../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Signals } from '../core/signals';
import { Materials } from '../render/materials';
import { surfaceAt } from '../world/chunks';
import { signalsOf } from '../world/signalPosts';
import { World } from '../world/world';
import { isRoad } from '../world/zone';
import { CANOVAS } from '../world/zones/canovas';
import { Buses, type Bus } from './buses';
import type { NpcAgent } from './npc';
import { serviceOf } from './persona';
import { Traffic } from './traffic';
import type { Vehicle } from './vehicle';

const DT = 1 / 30;
const mats = new Materials();
const world = new World(mats, CANOVAS);
const player = { x: 0, z: 0, onFoot: false, aiming: false, dirX: 0, dirZ: 1 };

function line(ref: string, path: number, s = 0) {
  let fleet: Vehicle[] = [];
  const log = { alighted: [] as NpcAgent[], opened: [] as number[] };
  const traffic: Traffic = new Traffic(0, CANOVAS.roads, world, () => fleet, { honk: () => {}, bail: () => {}, struck: () => {}, crashed: () => {}, hidden: () => true, renew: () => {} });
  const signals = new Signals(signalsOf(CANOVAS).plan);
  traffic.signals = signals;
  const buses = new Buses(1, CANOVAS.roads, CANOVAS.buses!, traffic, world, mats, {
    hidden: () => false, struck: () => {}, honk: () => {}, stranger: () => 7, gone: () => {}, dropped: () => {},
    opened: (stop) => { log.opened.push(stop); return 0; },
    alight: (a) => { log.alighted.push(a); },
  });
  buses.launch(0, CANOVAS.buses!.lines.find((l) => l.ref === ref)!, path, s);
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

describe('líneas de autobús', () => {
  it('hace todas las paradas de su recorrido, arrimado al bordillo y sin salirse de la calle', () => {
    for (const ref of ['L1', 'L3']) {
      for (const path of [0, 1]) {
        const { bus, run, log } = line(ref, path);
        const due = bus.halts.map((h) => h.stop);
        let off = 0;
        let n = 0;
        run(400, (b) => {
          if (b.stage === 'dwell') {
            const stop = CANOVAS.buses!.stops[b.halts[b.next]!.stop]!;
            const door = b.toWorld({ x: -1.27, z: 4.75 });
            // La puerta queda junto al poste.
            expect(Math.hypot(door.x - stop.x, door.z - stop.z), stop.name).toBeLessThan(2.2);
          }
          for (const z of [-5.5, -2.9, 2.9, 5.5]) {
            const p = b.toWorld({ x: 0, z });
            n += 1;
            if (Math.abs(p.x) < 95 && p.z < 210 && !isRoad(surfaceAt(CANOVAS, p.x, p.z))) off += 1;
          }
        });
        expect(log.opened, `${ref}/${path}`).toEqual(due);
        expect(off / n, `${ref}/${path}`).toBeLessThan(0.02);
      }
    }
  }, 60000);

  it('no se salta ningún semáforo', () => {
    const { bus, t, signals, run } = line('L1', 1);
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
    run(400, (b) => {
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

  it('no abolla ni se puede robar', () => {
    const { bus } = line('L1', 0);
    bus.hurt();
    expect(bus.health).toBe(100);
    expect(bus.canEnter()).toBe(false);
  });
});
