import { describe, expect, it } from 'vitest';
import { CACERES } from '../world/zones/caceres';
import { Schedule } from './schedule';
import { headwayOf } from './timetable';

const net = CACERES.buses!;
const schedule = (): Schedule => new Schedule(CACERES.roads, net);
const refs = (hour: number): Set<string> => { const all = schedule(); return new Set(all.running(hour).map(({ trip }) => all.services[trip.service]!.line.ref)); };

describe('red de autobuses', () => {
  const named = (ref: string, path = 0): string[] => net.lines.find((l) => l.ref === ref)!.paths[path]!.stops.map((s) => net.stops[s]!.name);

  it('solo hay líneas urbanas, cada una de una pieza', () => {
    expect(net.lines.map((l) => l.ref).sort()).toEqual(['L1', 'L2', 'L3', 'L4', 'L40', 'L5', 'L6', 'L7', 'L8', 'LC', 'RM']);
    for (const ref of ['L1', 'L2', 'L4', 'L5', 'L6', 'L7', 'L8', 'LC']) expect(net.lines.find((l) => l.ref === ref)!.paths, ref).toHaveLength(1);
    for (const { ref, paths } of net.lines) {
      for (const { links } of paths) links.slice(1).forEach((l, i) => expect(CACERES.roads.links[links[i]!]!.to, ref).toBe(CACERES.roads.links[l]!.from));
    }
  });

  it('LC, L3 y RM paran donde dicen sus folletos', () => {
    const lc = named('LC').join('|');
    for (const [a, b] of [['Múltiples', 'Hernán Cortés, 36'], ['fte. Diocesano', 'Gasolinera'], ['fte. Empresariales', 'Guardia Civil'], ['Derecho', 'Filosofía'], ['Laboral', 'Las Candelas'], ['Las Candelas', 'Colegio Diocesano']]) {
      expect(lc.indexOf(a!), a).toBeGreaterThanOrEqual(0);
      expect(lc.indexOf(b!), b).toBeGreaterThan(lc.indexOf(a!));
    }
    // Por la mañana la RM va por Mejostilla y vuelve por la universidad; por la tarde, al revés.
    const [morning, evening] = [named('RM', 0).join('|'), named('RM', 1).join('|')];
    expect(morning.indexOf('Narbón')).toBeLessThan(morning.indexOf('Filosofía'));
    expect(morning.indexOf('Candelas')).toBeGreaterThan(morning.indexOf('Filosofía'));
    expect(evening.indexOf('Narbón')).toBeGreaterThan(evening.indexOf('Laboral'));
    expect(evening.indexOf('Gasolinera')).toBeGreaterThan(evening.indexOf('Narbón'));
    expect(named('L3').some((n) => n.includes('España'))).toBe(true);
  });

  it('la L6 tiene todas sus paradas, y ninguna lleva marca', () => {
    expect(named('L6').length).toBeGreaterThan(8);
    for (const { name } of net.stops) expect(name).not.toMatch(/Carrefour|Porcelanosa|Peugeot|Prosegur|Norba|Catelsa|Subus|Tuco|undefined/);
  });
});

describe('horario de autobuses', () => {
  it('toda la red circula de día, el refuerzo solo a sus horas y de noche nada', () => {
    expect([...refs(12)].sort()).toEqual(net.lines.map((l) => l.ref).filter((r) => r !== 'RM').sort());
    expect(refs(8)).toContain('RM');
    expect(refs(14.5)).toContain('RM');
    expect(refs(23.5).size).toBe(0);
  });

  it('avanza por su recorrido sin saltos y llega a la parada cuando dice', () => {
    const all = schedule();
    const { trip, s } = all.running(12).find(({ trip: t, s: at }) => all.services[t.service]!.line.ref === 'L3' && at > 300 && at < 3000)!;
    const { stops } = all.services[trip.service]!;
    const next = stops.find((h) => h.s > s + 200)!;
    const due = all.arrivals(next.stop, 12, []).find((o) => o.ref === 'L3')!.seconds;
    let at = all.where(trip, s);
    let arrived = -1;
    for (let time = 0; time < 1500 && arrived < 0; time += 1) {
      all.advance(1);
      const now = all.running(12).find((o) => o.trip.service === trip.service && o.trip.number === trip.number)!;
      const p = all.where(trip, now.s);
      expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThan(6);
      at = p;
      if (now.s >= next.s) arrived = time + 1;
    }
    // Puede haber otro de la línea por delante, pero nunca más tarde que él.
    expect(due).toBeLessThanOrEqual(arrived + 1);
    expect(arrived).toBeGreaterThan(0);
  });

  it('en cada parada pasa cada línea al menos una vez por intervalo', () => {
    const all = schedule();
    net.stops.forEach((stop, i) => {
      for (const { ref, seconds } of all.arrivals(i, 12, [])) expect(seconds, `${ref} en ${stop.name}`).toBeLessThanOrEqual(headwayOf(ref) + 1);
    });
  });

  it('el retenido llega más tarde; el que se deja de ver sigue desde donde iba, y el robado no vuelve', () => {
    const all = schedule();
    const of = ({ service, number }: { service: number; number: number }) => all.running(12).find((o) => o.trip.service === service && o.trip.number === number);
    const { trip, s } = all.running(12).find((o) => o.s > 1500 && o.s < 3000)!;
    all.hold(trip, 30);
    expect(of(trip)!.s).toBeLessThanOrEqual(s);
    all.resume(trip, 1000);
    expect(of(trip)!.s).toBeCloseTo(1000, 0);
    all.drop(trip);
    expect(of(trip)).toBeUndefined();
  });
});
