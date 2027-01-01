import type { Vec2 } from '../../core/geom';
import { gravity, type CrimeKind } from '../crime';

/**
 * Pilar 2: percepción y memoria. Todo lo que pasa en la calle es un estímulo;
 * cada persona lo ve, lo oye o no se entera según dónde esté, hacia dónde mire
 * y lo que esté haciendo. Lo que ha visto hacer al jugador lo recuerda, y se va
 * borrando tanto más despacio cuanto más grave fue.
 */
export type StimulusKind = 'shot' | 'blast' | 'crash' | 'fight' | 'scream' | 'weapon' | 'body' | 'culprit';

export interface StimulusDef {
  /** Hasta dónde se oye y hasta dónde se ve, en metros. */
  hear: number;
  see: number;
  /** Lo que asusta, de 0 a 1. */
  danger: number;
  /** Ánimo que hace falta para plantarle cara; `Infinity` si no hay a quién. */
  dare: number;
  /** Por menos de esto se aleja sin correr. */
  flight: 'flee' | 'avoid' | 'ignore';
  /** Se mira de lejos; a menos distancia que esta, ya no. */
  gawk: number;
  /** Da que hablar después. */
  news?: string;
}

/** Un estímulo nuevo es una entrada más. */
export const STIMULI: Record<StimulusKind, StimulusDef> = {
  shot: { hear: 26, see: 26, danger: 1, dare: 2.3, flight: 'flee', gawk: 15, news: 'Ha habido tiros aquí al lado.' },
  blast: { hear: 42, see: 42, danger: 1, dare: Infinity, flight: 'flee', gawk: 17, news: 'Ha explotado un coche. Se ha oído en todo el barrio.' },
  fight: { hear: 9, see: 13, danger: 0.55, dare: 1.35, flight: 'flee', gawk: 4 },
  crash: { hear: 24, see: 24, danger: 0.3, dare: Infinity, flight: 'ignore', gawk: 5, news: 'Se han dado un golpe con el coche ahí mismo.' },
  scream: { hear: 17, see: 0, danger: 0.3, dare: Infinity, flight: 'ignore', gawk: 5 },
  weapon: { hear: 0, see: 10, danger: 0.5, dare: 1.1, flight: 'avoid', gawk: 5 },
  body: { hear: 0, see: 9, danger: 0.45, dare: Infinity, flight: 'flee', gawk: 0 },
  // Alguien a quien se vio hacer algo.
  culprit: { hear: 0, see: 16, danger: 0.45, dare: 1.4, flight: 'avoid', gawk: 6 },
};

export interface Stimulus extends Vec2 {
  kind: StimulusKind;
  /** Lo ha provocado el jugador. */
  mine?: boolean;
}

/** Los sentidos de alguien en este momento. */
export interface Sensor extends Vec2 {
  /** Hacia dónde mira. */
  facing: number;
  /** Dormido, solo lo despierta el ruido fuerte. */
  asleep?: boolean;
  /** Habla, mira el móvil o lee: se le escapa lo que no hace ruido. */
  busy?: boolean;
  elder?: boolean;
}

export interface Air {
  raining: boolean;
  /** 0 de día, 1 de noche cerrada. */
  dark: number;
}

export interface Percept {
  how: 'seen' | 'heard';
  /** Lo claro que le llega, de 0 a 1: de lejos o de oído, menos. */
  clarity: number;
  dist: number;
}

/** Más cerca que esto se nota a cualquiera, aunque esté a la espalda. */
const AURA_M = 3;
/** Coseno del borde del campo de visión: unos 110° a cada lado. */
const FIELD = -0.34;

/** ¿Queda ese punto dentro de lo que abarca con la vista? */
export function inView(from: Sensor, at: Vec2, aura = AURA_M): boolean {
  const [dx, dz] = [at.x - from.x, at.z - from.z];
  const dist = Math.hypot(dx, dz);
  return dist < aura || (dx * Math.sin(from.facing) + dz * Math.cos(from.facing)) / dist > FIELD;
}

/** Lo que le llega de un estímulo. `clear` dice si hay algo en medio y solo se mira si hace falta. */
export function perceive(s: Stimulus, me: Sensor, clear: () => boolean, air: Air): Percept | null {
  const { hear, see } = STIMULI[s.kind];
  const dist = Math.hypot(s.x - me.x, s.z - me.z);
  const ear = hear * (air.raining ? 0.8 : 1) * (me.elder ? 0.85 : 1) * (me.asleep ? 0.45 : 1);
  const loud = dist <= ear;
  // Un ruido hace volver la cabeza: entonces da igual hacia dónde mirase.
  const eye = me.asleep ? 0 : see * (1 - 0.3 * air.dark) * (me.busy && !loud ? 0.6 : 1);
  if (dist <= Math.max(eye, loud ? see * (1 - 0.3 * air.dark) : 0) && !me.asleep && (loud || inView(me, s)) && clear()) return { how: 'seen', clarity: Math.max(0.3, 1 - (dist / see) * 0.6), dist };
  return loud ? { how: 'heard', clarity: Math.max(0.15, (1 - dist / ear) * 0.7), dist } : null;
}

// ---------------------------------------------------------------------- memoria

/** Cómo iba el jugador: por la ropa y el coche se le reconoce. */
export interface Guise {
  clothes: string;
  /** Cómo lo contaría quien lo vio. */
  text: string;
  ride: string | null;
}

/** Algo que hizo el jugador y que esta persona vio, sufrió o le han contado. */
export interface Deed extends Vec2 {
  kind: CrimeKind;
  /** Segundos de partida en que pasó. */
  at: number;
  times: number;
  /** Lo segura que está, de 0 a 1: verlo de cerca no es lo mismo que oírlo contar. */
  sure: number;
  guise: Guise;
  how: 'seen' | 'suffered' | 'told';
  /** La policía ya lo sabe. */
  reported: boolean;
}

/** No caben más: se queda con lo más grave. */
const KEEP = 5;
/** Segundos en olvidar la mitad: poco si fue una tontería, casi dos días de juego si fue un crimen. */
const halfLife = (kind: CrimeKind): number => 90 + (gravity(kind) / 90) * 1100;

/** Lo vivo que sigue el recuerdo, de 0 a 1. */
export const vividness = (d: Deed, now: number): number => d.sure * 0.5 ** (Math.max(0, now - d.at) / halfLife(d.kind));

/** Apunta algo en la memoria; lo repetido se refuerza en vez de ocupar otro hueco. */
export function record(deeds: Deed[], deed: Deed): void {
  const same = deeds.find((d) => d.kind === deed.kind && deed.at - d.at < 60);
  if (same) {
    const seen = same.how !== 'told' || deed.how === 'told';
    Object.assign(same, { at: deed.at, x: deed.x, z: deed.z, times: same.times + 1, sure: Math.min(1, Math.max(same.sure, deed.sure) + 0.1), guise: deed.guise, how: seen ? same.how : deed.how, reported: same.reported && deed.reported });
    return;
  }
  deeds.push(deed);
  if (deeds.length <= KEEP) return;
  const weight = (d: Deed): number => vividness(d, deed.at) * gravity(d.kind);
  deeds.splice(deeds.indexOf([...deeds].sort((a, b) => weight(a) - weight(b))[0]!), 1);
}

/** Lo que ya no se recuerda deja de ocupar sitio. */
export const fade = (deeds: Deed[], now: number): Deed[] => deeds.filter((d) => vividness(d, now) > 0.06);

/** Cuánto se parece quien tiene delante a quien vio, de 0 a 1. De cerca se reconoce la cara. */
export function likeness(d: Deed, now: Guise, dist: number, knowsFace = false): number {
  if (knowsFace || d.how === 'suffered') return 1;
  const face = d.how === 'told' ? 0 : Math.max(0, 1 - dist / 5) * 0.8;
  const same = d.guise.ride && now.ride ? d.guise.ride === now.ride : !now.ride && d.guise.clothes === now.clothes;
  return Math.max(face, same ? 1 : 0);
}

/** Lo que más pesa de lo que sabe de quien tiene delante, y con cuánta seguridad es él. */
export function recall(deeds: readonly Deed[], guise: Guise, dist: number, now: number, knowsFace = false): { deed: Deed; sure: number } | null {
  let best: { deed: Deed; sure: number } | null = null;
  let most = 0;
  for (const deed of deeds) {
    const sure = vividness(deed, now) * likeness(deed, guise, dist, knowsFace);
    const weight = sure * gravity(deed.kind);
    if (weight > most) [best, most] = [{ deed, sure }, weight];
  }
  return best;
}

/** Lo que se cuenta de boca en boca: llega con menos detalle. */
export function hearsayOf(deeds: readonly Deed[], now: number): Deed | null {
  const worst = [...deeds].filter((d) => vividness(d, now) > 0.35).sort((a, b) => gravity(b.kind) - gravity(a.kind))[0];
  return worst ? { ...worst, sure: worst.sure * 0.6, how: 'told', times: 1 } : null;
}

/** Cómo lo cuenta quien lo sabe. */
export const DEED_TEXT: Partial<Record<CrimeKind, string>> = {
  assault: 'le pegó a uno sin venir a cuento', run_over: 'atropelló a una persona', robbery: 'atracó a la gente', theft: 'se llevó un coche', gunfire: 'se puso a pegar tiros', brandish: 'iba con un arma en la mano',
  threat: 'encañonó a uno', burglary: 'forzó una casa', homicide: 'mató a una persona', police_assault: 'se lio a golpes con la policía', police_homicide: 'mató a un agente', vandalism: 'destrozó un coche', trespass: 'se coló en una casa',
};

export const MEMORY_LINES = {
  culprit: ['Yo a ese lo conozco… y no de bueno.', 'Es él. Es el del otro día.', 'Esa cara la tengo yo vista.', 'Disimula, que es ese.'],
  told: ['Ese encaja con lo que me contaron.', '¿No será ese del que hablan?', 'Va vestido como el que decían…'],
} as const;
