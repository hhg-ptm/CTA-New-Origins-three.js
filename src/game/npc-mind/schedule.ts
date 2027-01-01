import { mulberry32 } from '../../core/rng';
import { personOf, type Job } from '../persona';

/**
 * Pilar 1: la rutina del día. De cada vecino sale un horario propio y completo:
 * a qué hora se levanta, trabaja, come, sale y se acuesta. Aquí no se mueve a
 * nadie: se dice qué toca y con cuánta fuerza, y `Crowd` lo traduce en planes.
 */
export const PHASES = ['sleep', 'home', 'work', 'meal', 'errands', 'social', 'leisure'] as const;
export type Phase = (typeof PHASES)[number];
/** Cuánto tira cada fase ahora mismo; suman 1. */
export type Pull = Record<Phase, number>;

export interface Block {
  phase: Phase;
  from: number;
  /** Puede pasar de 24: el sueño cruza la medianoche. */
  to: number;
}

type Shifts = readonly (readonly [number, number])[];
/** Turnos de cada oficio. Quien no sale aquí no tiene horario de trabajo. */
const SHIFTS: Partial<Record<Job, Shifts>> = {
  oficinista: [[8.25, 14.25], [16.5, 18.25]], estudiante: [[8.75, 13.75]], cartero: [[7.5, 14.5]], barrendero: [[6.25, 13.25]], camarero: [[12, 16.5], [20, 24]],
  obrero: [[8, 14], [15.5, 18]], deportista: [[11, 14.25], [16, 18]],
};
/** De los vecinos sin oficio conocido, los que atienden una tienda o cuidan una casa por la mañana. */
const PART_TIME: Shifts = [[9.5, 13.5]];

const STEP = 0.25;
const SLOTS = 24 / STEP;
/** Media anchura del cambio de una fase a otra, en horas. */
const BLEND_H = 0.35;
/** De camino al trabajo se está en la calle. */
const COMMUTE_H = 0.5;

const within = (hour: number, [from, to]: readonly [number, number]): boolean => (hour >= from && hour < to) || (hour + 24 >= from && hour + 24 < to);

function phaseOf(who: number, owl: boolean): (hour: number) => Phase {
  const { job, elder, chatty } = personOf(who);
  const rnd = mulberry32(who * 6277 + 19);
  rnd();
  const [early, late, lunch, dinner] = [rnd() - 0.5, rnd(), rnd() * 0.75, rnd() * 0.75];
  const works = job === 'vecino' ? (rnd() < 0.4 ? PART_TIME : []) : elder ? [] : SHIFTS[job] ?? [];
  const homebody = rnd() < 0.5;
  const bed = owl ? 26 + late * 0.9 : (elder ? 22.4 : 22.6) + late * 0.7;
  const wake = Math.max(works.length > 0 && works[0]![0] < 11 ? works[0]![0] - 1.25 : 7.75 + early, owl ? bed - 24 + 5 : 5);
  // Si a esa hora está trabajando, come al salir.
  const noon = works.find(([from, to]) => 13.5 + lunch >= from && 13.5 + lunch < to)?.[1] ?? 13.5 + lunch;
  return (hour) => {
    if (within(hour, [bed, 24 + wake])) return 'sleep';
    if (works.some((shift) => within(hour, shift))) return 'work';
    if (within(hour, [wake, wake + (elder ? 1.5 : 0.75)])) return 'home';
    if (within(hour, [noon, noon + 1.25]) || within(hour, [20.75 + dinner, 21.5 + dinner])) return 'meal';
    if (hour < noon && hour >= wake) return job === 'turista' || job === 'artista' ? 'leisure' : 'errands';
    // La siesta es de quien está en casa a esa hora.
    if (hour >= 14 && hour < 17) return elder || (homebody && job !== 'turista') ? 'home' : 'leisure';
    if (hour >= 14 && hour < 20.75 + dinner) return chatty > 0.45 ? (hour < 18 ? 'leisure' : 'social') : hour < 18.5 ? 'errands' : 'leisure';
    return owl ? 'social' : 'home';
  };
}

interface Day {
  slots: readonly Phase[];
  /** Come fuera de casa. */
  outside: boolean;
}
const days = new Map<number, Day>();

function dayFor(who: number, owl: boolean): Day {
  const key = who * 2 + Number(owl);
  let day = days.get(key);
  if (!day) {
    const at = phaseOf(who, owl);
    day = { slots: Array.from({ length: SLOTS }, (_, i) => at(i * STEP)), outside: personOf(who).job === 'turista' || mulberry32(who * 433 + 7)() < 0.45 };
    days.set(key, day);
  }
  return day;
}

const wrap = (hour: number): number => ((hour % 24) + 24) % 24;

/** Lo que le toca a esta hora. `owl` manda sobre lo que diga su ficha. */
export const phaseAt = (who: number, hour: number, owl = personOf(who).owl): Phase => dayFor(who, owl).slots[Math.floor(wrap(hour) / STEP) % SLOTS]!;

/** Lo que tira de cada fase: cerca de un cambio pesan las dos, y así nadie lo deja todo a la hora en punto. */
export function pullAt(who: number, hour: number, owl = personOf(who).owl): Pull {
  const pull = Object.fromEntries(PHASES.map((p) => [p, 0])) as Pull;
  const n = 6;
  for (let i = 0; i <= n; i += 1) pull[phaseAt(who, hour + (i / n - 0.5) * 2 * BLEND_H, owl)] += 1 / (n + 1);
  return pull;
}

/** El día entero, por tramos, desde que se levanta. */
export function dayOf(who: number, owl = personOf(who).owl): Block[] {
  const { slots } = dayFor(who, owl);
  const start = slots.findIndex((p, i) => p !== 'sleep' && slots[(i + SLOTS - 1) % SLOTS] === 'sleep');
  const out: Block[] = [];
  for (let i = 0; i < SLOTS; i += 1) {
    const phase = slots[(start + i) % SLOTS]!;
    const from = (start + i) * STEP;
    const last = out[out.length - 1];
    if (last?.phase === phase) last.to = from + STEP;
    else out.push({ phase, from, to: from + STEP });
  }
  return out;
}

/** Fases que se pasan bajo techo. */
const INDOORS: ReadonlySet<Phase> = new Set(['sleep', 'home', 'work']);
/** ¿Se queda dentro hasta que cambie lo que le toca? */
export const staysIn = (phase: Phase): boolean => INDOORS.has(phase);

/** ¿Es hora de verlo por la calle? */
export function isOut(who: number, hour: number): boolean {
  const { outside } = dayFor(who, personOf(who).owl);
  const phase = phaseAt(who, hour);
  if (phase === 'meal') return outside;
  if (phase === 'home') return phaseAt(who, hour + COMMUTE_H) === 'work';
  return !staysIn(phase);
}

/** Cuánta gente hay en la calle a cada hora, de 0 a 1 respecto a la mejor del día. */
export function bustle(hour: number, sample: readonly number[]): number {
  let table = tables.get(sample);
  if (!table) {
    const raw = Array.from({ length: SLOTS }, (_, i) => sample.filter((who) => isOut(who, i * STEP)).length);
    const most = Math.max(1, ...raw);
    tables.set(sample, table = raw.map((n) => n / most));
  }
  return table[Math.floor(wrap(hour) / STEP) % SLOTS]!;
}
const tables = new Map<readonly number[], readonly number[]>();

/** Lo que dice al darse cuenta de que toca otra cosa. */
export const TURN_LINES: Partial<Record<Phase, readonly string[]>> = {
  work: ['Me toca entrar. Luego seguimos.', 'Uy, que ficho en nada.', 'Venga, a ganarse el pan.'],
  meal: ['Ya va siendo hora de comer algo.', 'Me ruge la tripa. Me voy.'],
  home: ['Yo me recojo ya.', 'Bueno, para casa.'],
  sleep: ['Se me cierran los ojos. A dormir.', 'Mañana será otro día.', 'Me voy a la cama, que es tardísimo.'],
  social: ['Por fin libre. A ver a la gente.', 'Hora de dar una vuelta.'],
};
