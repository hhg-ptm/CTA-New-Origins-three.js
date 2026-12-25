import { laneEnds, linksNear, type RoadNet } from './roads';
import type { Vec2 } from './geom';

/** Paso de peatones visto por el semáforo: centro, sentido de los coches y media anchura a cada lado. */
export interface Crossing extends Vec2 {
  angle: number;
  left: number;
  right: number;
  /** Tiene semáforo para quien va a pie. */
  lit?: boolean;
}

/** Línea de detención de un tramo. */
export interface StopLine extends Vec2 {
  link: number;
  along: number;
  angle: number;
  junction: number;
  phase: number;
}

export interface LitCrossing {
  zebra: Crossing;
  junction: number;
  /** Fases en las que ningún coche con luz verde pasa por aquí. */
  phases: readonly number[];
}

/** Un cruce regulado: las fases se turnan; la última puede ser solo de peatones. */
export interface Junction extends Vec2 {
  /** Segundos de verde de cada fase. */
  greens: readonly number[];
  cycle: number;
  /** Desfase para que no cambien todos a la vez. */
  offset: number;
}

export interface SignalPlan {
  junctions: readonly Junction[];
  stops: readonly StopLine[];
  crossings: readonly LitCrossing[];
}

export type CarLight = 'green' | 'amber' | 'red';
export type WalkLight = 'go' | 'flash' | 'stop';

export const AMBER_S = 3;
/** Todo en rojo entre una fase y la siguiente. */
export const CLEAR_S = 2;
const GREEN_S = 14;
/** En un paso suelto, los coches tienen más rato. */
const LONG_GREEN_S = 20;
const WALK_S = 12;
/** Lo que parpadea el verde de los peatones antes de cerrarse. */
export const FLASH_S = 4;
/** Del centro del paso a la línea de detención. */
const LINE_M = 3.6;
/** Un semáforo a menos de esto de un tramo lo regula. */
const LANE_M = 2.4;
/** Hasta dónde llega un cruce, siguiendo la calle. */
const REACH_M = 30;

interface Hop { link: number; from: number; to: number }

/**
 * Reparte en cruces y fases los semáforos de una zona a partir de sus puntos en
 * el mapa: nadie los coloca a mano. `lights` son los de los coches y `zebras`,
 * los pasos, algunos con semáforo.
 */
export function planSignals(net: RoadNet, lights: readonly Vec2[], zebras: readonly Crossing[]): SignalPlan {
  const node = (i: number): Vec2 => net.nodes[i]!;
  const lanes = net.links.map((_, i) => laneEnds(net, i));
  const lengths = lanes.map(([a, b]) => Math.hypot(b.x - a.x, b.z - a.z));
  const angleOf = (i: number): number => Math.atan2(node(net.links[i]!.to).x - node(net.links[i]!.from).x, node(net.links[i]!.to).z - node(net.links[i]!.from).z);
  // Por nudos: son miles de tramos y se pregunta por cada paso y cada semáforo.
  const [outOf, into] = [new Map<number, number[]>(), new Map<number, number[]>()];
  const keep = (map: Map<number, number[]>, key: number, i: number): void => { const list = map.get(key); if (list) list.push(i); else map.set(key, [i]); };
  net.links.forEach((l, i) => {
    keep(outOf, l.from, i);
    keep(into, l.to, i);
  });
  /** Tramos que pasan por un punto y a qué altura. */
  const over = (p: Vec2, room: number): { link: number; along: number }[] => linksNear(net, p, room).flatMap((link) => {
    const [[a, b], length] = [lanes[link]!, lengths[link]!];
    if (p.x < Math.min(a.x, b.x) - room || p.x > Math.max(a.x, b.x) + room || p.z < Math.min(a.z, b.z) - room || p.z > Math.max(a.z, b.z) + room) return [];
    const along = Math.max(0, Math.min(length, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / length));
    const off = Math.hypot(p.x - a.x - ((b.x - a.x) * along) / length, p.z - a.z - ((b.z - a.z) * along) / length);
    // En un nudo cuenta el tramo que llega, no los que salen.
    return off <= room && along > 0.6 ? [{ link, along }] : [];
  });
  /** Trozos de calle que se recorren desde un punto, en metros: hacia delante o hacia atrás. */
  const follow = (link: number, along: number, reach: number, back = false): Hop[] => {
    const out: Hop[] = [];
    const visit = (l: number, start: number, left: number, trail: readonly number[]): void => {
      const span = back ? start : lengths[l]! - start;
      out.push(back ? { link: l, from: Math.max(0, start - left), to: start } : { link: l, from: start, to: start + Math.min(left, span) });
      if (left <= span || trail.length > 6) return;
      for (const i of (back ? into.get(net.links[l]!.from) : outOf.get(net.links[l]!.to)) ?? []) {
        const o = net.links[i]!;
        if (trail.includes(i) || (back ? o.to !== net.links[l]!.from || o.from === net.links[l]!.to : o.from !== net.links[l]!.to || o.to === net.links[l]!.from)) continue;
        visit(i, back ? lengths[i]! : 0, left - span, [...trail, i]);
      }
    };
    visit(link, along, reach, [link]);
    return out;
  };
  /** Tramos que cruza un paso, vayan por el lado que vayan. */
  const crossed = new Map(zebras.map((zebra) => [zebra, over(zebra, Math.max(zebra.left, zebra.right)).filter(({ link, along }) => {
    const angle = angleOf(link);
    const [a] = lanes[link]!;
    const right = (a.z + Math.cos(angle) * along - zebra.z) * Math.sin(zebra.angle) - (a.x + Math.sin(angle) * along - zebra.x) * Math.cos(zebra.angle);
    return Math.abs(Math.cos(angle - zebra.angle)) > 0.8 && right > -zebra.left && right < zebra.right;
  })]));
  /** Alturas de los pasos de cada tramo. */
  const barred = new Map<number, number[]>();
  for (const hits of crossed.values()) for (const { link, along } of hits) keep(barred, link, along);
  const across = (zebra: Crossing): { link: number; along: number }[] => crossed.get(zebra)!;

  // Líneas de detención: donde está el semáforo, o antes del paso que tenga justo delante.
  const lines: { link: number; along: number }[] = [];
  const add = (link: number, along: number): void => {
    let at = along;
    for (const stripe of barred.get(link) ?? []) if (at > stripe - LINE_M && at < stripe + 8) at = stripe - LINE_M;
    at = Math.max(0.5, Math.min(lengths[link]! - 0.2, at));
    // Dos seguidos en la misma calle son el mismo.
    const twin = lines.find((o) => o.link === link && Math.abs(o.along - at) < 14);
    if (twin) twin.along = Math.min(twin.along, at);
    else lines.push({ link, along: at });
  };
  for (const p of lights) for (const { link, along } of over(p, LANE_M)) add(link, along);
  const lit = zebras.filter((z) => z.lit);
  for (const zebra of lit) {
    for (const { link, along } of across(zebra)) {
      // A la salida de un cruce manda el semáforo de la entrada.
      const ruled = follow(link, along, REACH_M, true).some((hop) => lines.some((l) => l.link === hop.link && l.along >= hop.from && l.along <= hop.to));
      if (!ruled) add(link, along);
    }
  }

  // Cruces: líneas cuyos recorridos se encuentran, y las que van una detrás de otra.
  const paths = lines.map((l) => follow(l.link, l.along, REACH_M));
  const meets = (a: number, b: number): boolean => paths[a]!.some((h) => paths[b]!.some((o) => h.link === o.link && h.from < o.to && o.from < h.to));
  const group = lines.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : root(group[i]!));
  lines.forEach((_, a) => lines.forEach((__, b) => { if (a < b && meets(a, b)) group[root(b)] = root(a); }));
  // Los que se paran ante el mismo paso van juntos, aunque sus calles no se toquen: el peatón los cruza a la vez.
  for (const zebra of lit) {
    const facing = lines.flatMap((l, i) => (follow(l.link, l.along, LINE_M + 2.4).some((h) => across(zebra).some((o) => o.link === h.link && o.along >= h.from && o.along <= h.to)) ? [i] : []));
    for (const i of facing.slice(1)) group[root(i)] = root(facing[0]!);
  }
  /** Se estorban si llegan al mismo tramo por sitios distintos; si uno está de camino del otro, no. */
  const clash = (a: number, b: number): boolean => meets(a, b)
    && !paths[a]!.some((h) => h.link === lines[b]!.link && h.from <= lines[b]!.along && h.to >= lines[b]!.along)
    && !paths[b]!.some((h) => h.link === lines[a]!.link && h.from <= lines[a]!.along && h.to >= lines[a]!.along);

  const junctions: Junction[] = [];
  const stops: StopLine[] = [];
  const crossings: LitCrossing[] = [];
  const taken = new Set<Crossing>();
  for (const head of new Set(lines.map((_, i) => root(i)))) {
    const mine = lines.flatMap((_, i) => (root(i) === head ? [i] : []));
    const phase = new Map<number, number>();
    for (const i of mine) {
      let p = 0;
      while (mine.some((o) => phase.get(o) === p && clash(i, o))) p += 1;
      phase.set(i, p);
    }
    const count = Math.max(...phase.values()) + 1;
    const walks: { zebra: Crossing; phases: number[] }[] = [];
    for (const zebra of lit) {
      if (taken.has(zebra)) continue;
      const hits = across(zebra);
      const busy = mine.filter((i) => paths[i]!.some((h) => hits.some((o) => o.link === h.link && o.along >= h.from && o.along <= h.to)));
      if (busy.length === 0) continue;
      taken.add(zebra);
      const used = new Set(busy.map((i) => phase.get(i)!));
      walks.push({ zebra, phases: Array.from({ length: count }, (_, k) => k).filter((k) => !used.has(k)) });
    }
    const greens: number[] = Array.from({ length: count }, () => (count === 1 ? LONG_GREEN_S : GREEN_S));
    // Si alguno no puede cruzar en ninguna, se añade una solo para peatones.
    if (walks.some((w) => w.phases.length === 0)) {
      for (const w of walks) w.phases.push(count);
      greens.push(WALK_S);
    }
    const at = mine.map((i) => {
      const { link, along } = lines[i]!;
      const angle = angleOf(link);
      const a = node(net.links[link]!.from);
      return { x: a.x + Math.sin(angle) * along, z: a.z + Math.cos(angle) * along, link, along, angle, junction: junctions.length, phase: phase.get(i)! };
    });
    stops.push(...at);
    crossings.push(...walks.map((w) => ({ ...w, junction: junctions.length })));
    const x = at.reduce((n, s) => n + s.x, 0) / at.length;
    const z = at.reduce((n, s) => n + s.z, 0) / at.length;
    // Con una sola fase nunca se cierra: aun así cambia, para que se pueda salir de las calles laterales.
    if (greens.length === 1) greens.push(WALK_S / 2);
    const cycle = greens.reduce((n, g) => n + g + AMBER_S + CLEAR_S, 0);
    junctions.push({ x, z, greens, cycle, offset: Math.abs(x * 0.37 + z * 0.23) % cycle });
  }
  return { junctions, stops, crossings };
}

/** El reloj de todos los semáforos de una zona. */
export class Signals {
  time = 0;
  private readonly byLink = new Map<number, StopLine[]>();

  constructor(readonly plan: SignalPlan) {
    for (const stop of plan.stops) this.byLink.set(stop.link, [...(this.byLink.get(stop.link) ?? []), stop].sort((a, b) => a.along - b.along));
  }

  advance(dt: number): void {
    this.time += dt;
  }

  /** Fase en curso de un cruce y segundos que lleva y le quedan de verde (negativo: ámbar o todo rojo). */
  private now(junction: number): { phase: number; since: number; left: number } {
    const { greens, cycle, offset } = this.plan.junctions[junction]!;
    let t = (this.time + offset) % cycle;
    for (let phase = 0; phase < greens.length; phase += 1) {
      const span = greens[phase]! + AMBER_S + CLEAR_S;
      if (t < span) return { phase, since: t, left: greens[phase]! - t };
      t -= span;
    }
    return { phase: 0, since: 0, left: greens[0]! };
  }

  light(stop: StopLine): CarLight {
    const { phase, left } = this.now(stop.junction);
    return phase !== stop.phase || left <= -AMBER_S ? 'red' : left <= 0 ? 'amber' : 'green';
  }

  walk(crossing: LitCrossing): WalkLight {
    const { phase, since, left } = this.now(crossing.junction);
    if (!crossing.phases.includes(phase) || since < 1 || left <= 0) return 'stop';
    return left < FLASH_S ? 'flash' : 'go';
  }

  /** Semáforos de un tramo, del primero al último. */
  on(link: number): readonly StopLine[] {
    return this.byLink.get(link) ?? NONE;
  }

  /** Paso con semáforo en el que cae un punto. */
  crossingAt(p: Vec2, margin = 0): LitCrossing | null {
    for (const c of this.plan.crossings) {
      const dx = p.x - c.zebra.x;
      const dz = p.z - c.zebra.z;
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const along = dx * Math.sin(c.zebra.angle) + dz * Math.cos(c.zebra.angle);
      const right = dz * Math.sin(c.zebra.angle) - dx * Math.cos(c.zebra.angle);
      if (Math.abs(along) < 2.6 + margin && right > -c.zebra.left - margin && right < c.zebra.right + margin) return c;
    }
    return null;
  }
}
const NONE: readonly StopLine[] = [];
