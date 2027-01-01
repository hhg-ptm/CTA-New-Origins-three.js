import type { Traits } from '../persona';
import { STIMULI, type Percept, type StimulusKind } from './perception';

/**
 * Pilar 3: personalidad y estado emocional. El carácter (`Traits`) no cambia; lo
 * que se mueve es el estado: el estrés sube con los sustos y baja con la calma,
 * el enfado con los roces y la expectación con lo que llama la atención. De los
 * dos salen la valentía, la agresividad y la curiosidad de este momento, y con
 * ellas se decide qué hace ante cada estímulo.
 */
export interface Emotion {
  stress: number;
  anger: number;
  /** Ganas de mirar; lo que se repite deja de llamar la atención. */
  thrill: number;
}

/** Cómo está ahora mismo, de 0 a 1 (la valentía y la agresividad pueden pasarse un poco). */
export interface Temper {
  courage: number;
  aggression: number;
  curiosity: number;
  stress: number;
}

export type Reaction = 'flee' | 'cower' | 'scream' | 'film' | 'watch' | 'confront' | 'avoid' | 'help' | 'ignore';

export const calm = (): Emotion => ({ stress: 0, anger: 0, thrill: 0 });
const unit = (v: number): number => Math.max(0, Math.min(1, v));

/** Segundos en quedarse en la mitad. */
const HALF_S: Emotion = { stress: 32, anger: 45, thrill: 25 };

export function stir(e: Emotion, by: Partial<Emotion>): void {
  for (const key of Object.keys(by) as (keyof Emotion)[]) e[key] = key === 'thrill' ? Math.max(-0.5, Math.min(0.5, e[key] + by[key]!)) : unit(e[key] + by[key]!);
}

/** Con el tiempo se le pasa. A quien tiene los nervios flojos le cuesta más. */
export function relax(e: Emotion, traits: Pick<Traits, 'brave' | 'temper'>, dt: number): void {
  e.stress *= 0.5 ** (dt / (HALF_S.stress * (1.4 - traits.brave * 0.8)));
  e.anger *= 0.5 ** (dt / (HALF_S.anger * (0.6 + traits.temper * 0.8)));
  e.thrill *= 0.5 ** (dt / HALF_S.thrill);
}

/** Lo que es más lo que siente. `allies`: gente suya al lado, que da valor. */
export function temperOf(t: Pick<Traits, 'brave' | 'temper' | 'curious'>, e: Emotion, allies = 0): Temper {
  return {
    courage: t.brave - e.stress * 0.45 + e.anger * 0.3 + Math.min(3, allies) * 0.07,
    aggression: t.temper + e.anger * 0.5 - e.stress * 0.15,
    curiosity: unit(t.curious + e.thrill - e.stress * 0.3),
    stress: e.stress,
  };
}

export interface Situation {
  kind: StimulusKind;
  percept: Percept;
  /** Multiplica lo que asusta: una pistola no es una navaja. */
  scale?: number;
  /** Lo expresivo que es: quien habla mucho también grita antes. */
  loud: number;
  /** De 0 a 1, para deshacer empates. */
  luck: number;
}

/**
 * Qué hace ante algo. Cada reacción puntúa por separado y gana la mayor, así que
 * una nueva se añade sin tocar las demás.
 */
export function decide(now: Temper, { kind, percept, scale = 1, loud, luck }: Situation): Reaction {
  const { hear, see, danger: base, dare, flight, gawk } = STIMULI[kind];
  const danger = base * scale;
  const { how, dist } = percept;
  const near = unit(1 - dist / Math.max(hear, see));
  const { courage, aggression, curiosity, stress } = now;
  const seen = how === 'seen';
  // Lo que solo se ha oído y no es grave hace mirar, no correr.
  const flee = flight === 'ignore' ? 0.42 : danger * (0.5 + near * 0.6) + stress * 0.25 - courage * 0.1 - (seen || danger > 0.8 ? 0 : 0.35);
  const score: Record<Reaction, number> = {
    flee: flight === 'flee' ? flee : flight === 'avoid' ? flee - 0.25 + stress * 0.5 : stress > 0.6 ? 0.6 : 0,
    avoid: flight === 'avoid' ? Math.max(0.42, flee) : 0,
    ignore: flight === 'ignore' ? flee : 0.2,
    cower: danger > 0.8 && dist < 9 ? flee + (0.42 - courage) * 1.1 + (luck - 0.35) * 0.3 : 0,
    scream: danger > 0.4 && kind !== 'weapon' && kind !== 'culprit' ? flee - 0.08 + (loud - 0.5) * 0.7 + (0.45 - courage) * 0.5 + stress * 0.2 : 0,
    confront: seen && dare < Infinity && dist < 12 ? 0.5 + (courage + aggression - dare) * 1.3 : 0,
    // Con el peligro encima no se saca el móvil.
    film: seen && dist > gawk && kind !== 'shot' ? 0.5 + (curiosity - 0.55) * 1.3 - danger * near * 0.2 : 0,
    watch: dist > gawk ? 0.5 + (curiosity - (danger > 0.8 ? 0.55 : seen ? 0.6 : 0.4)) * 1.3 : 0,
    help: kind === 'body' ? 0.55 + (courage - 0.4) * 1.5 : 0,
  };
  let best: Reaction = 'ignore';
  for (const key of Object.keys(score) as Reaction[]) if (score[key] > score[best]) best = key;
  return best;
}

/** Con el cuerpo así de revuelto, se va para casa. */
export const FRAYED = 0.6;
export const FRAYED_LINES = ['Tengo el cuerpo malo del susto. Me voy a casa.', 'Me tiemblan las piernas todavía.', 'Hoy ya no estoy para nada.'] as const;
