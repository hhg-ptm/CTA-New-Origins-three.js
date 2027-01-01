import { describe, expect, it } from 'vitest';
import type { RoadNet } from './roads';
import { planSignals, Signals, type Crossing } from './signals';
import { CACERES } from '../world/zones/caceres';

/** Cruce en cruz: dos calles de sentido único y un paso al otro lado de cada una. */
const net: RoadNet = {
  nodes: [{ x: 0, z: -40 }, { x: 0, z: 0 }, { x: 0, z: 40 }, { x: -40, z: 0 }, { x: 40, z: 0 }],
  links: [{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 3, to: 1 }, { from: 1, to: 4 }],
};
const zebras: Crossing[] = [{ x: 0, z: 12, angle: 0, left: 3, right: 3, lit: true }, { x: 12, z: 0, angle: Math.PI / 2, left: 3, right: 3, lit: true }];

describe('semáforos', () => {
  it('en un cruce no hay dos calles en verde a la vez, y todas lo tienen alguna vez', () => {
    const plan = planSignals(net, [{ x: 0, z: -6 }, { x: -6, z: 0 }], zebras);
    expect(plan.junctions).toHaveLength(1);
    expect(plan.stops).toHaveLength(2);
    const signals = new Signals(plan);
    const seen = new Set<number>();
    for (let t = 0; t < plan.junctions[0]!.cycle; t += 0.25) {
      const open = plan.stops.filter((s) => signals.light(s) !== 'red');
      expect(open.length).toBeLessThan(2);
      for (const s of open) seen.add(s.link);
      signals.advance(0.25);
    }
    expect(seen.size).toBe(2);
  });

  it('nadie cruza a pie por donde pasan coches con el verde', () => {
    for (const plan of [planSignals(net, [{ x: 0, z: -6 }, { x: -6, z: 0 }], zebras), planSignals(CACERES.roads, CACERES.signals!, CACERES.zebras!)]) {
      const signals = new Signals(plan);
      const walked = new Set<object>();
      // La línea que está justo antes del paso tiene que estar en rojo.
      const before = new Map(plan.crossings.map((c) => [c, plan.stops.filter((stop) => {
        const ahead = (c.zebra.x - stop.x) * Math.sin(stop.angle) + (c.zebra.z - stop.z) * Math.cos(stop.angle);
        const side = Math.abs((c.zebra.x - stop.x) * Math.cos(stop.angle) - (c.zebra.z - stop.z) * Math.sin(stop.angle));
        return ahead > 0 && ahead < 6 && side < 2.5;
      })]));
      for (let t = 0; t < 140; t += 0.5) {
        for (const c of plan.crossings) {
          if (signals.walk(c) === 'stop') continue;
          walked.add(c);
          for (const stop of before.get(c)!) expect(signals.light(stop)).toBe('red');
        }
        signals.advance(0.5);
      }
      expect(walked.size).toBe(plan.crossings.length);
    }
  }, 20000);

  it('los de Cánovas salen todos del mapa, sin colocar ninguno a mano', () => {
    const plan = planSignals(CACERES.roads, CACERES.signals!, CACERES.zebras!);
    expect(plan.stops.length).toBeGreaterThan(20);
    expect(plan.crossings.length).toBeGreaterThan(12);
  });
});
