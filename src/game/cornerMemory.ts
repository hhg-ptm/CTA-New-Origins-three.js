import type { Vec2 } from '../core/geom';

/** Cómo quedó algo que hizo el jugador: bien, ni fu ni fa, mal, a medias, sin meterse, o a las malas. */
export type Outcome = 'good' | 'meh' | 'bad' | 'lost' | 'missed' | 'scare' | 'harm' | 'death';

/** Quién lo recuerda y con qué palabras. */
export type Line = readonly [seat: number, text: string];

/** Lo que la gente de un rincón dice del jugador cuando vuelve. */
export interface Recall {
  /** Por incidente y por cómo acabó. */
  events: Readonly<Record<string, Partial<Record<Outcome, Line>>>>;
  /** Del encargo que se les hizo. */
  work?: Partial<Record<Outcome, Line>>;
  /** Saludos a quien les cae bien, y a quien no. */
  friend: readonly Line[];
  foe: readonly Line[];
  /** Detalle con un buen amigo: quién, qué dice y cuántos euros. */
  gift: readonly [seat: number, text: string, cash: number];
}

export interface Deed {
  /** Incidente, `encargo`, `charla` o `susto`. */
  id: string;
  how: Outcome;
  day: number;
  /** Visita en la que pasó: se comenta a partir de la siguiente. */
  visit: number;
  seat?: number;
  told: boolean;
}

/** Lo que se guarda de un rincón de una partida a otra. */
export interface SavedCorner {
  flags: Record<string, number>;
  deeds: Deed[];
  esteem: number;
  gift: number;
  /** Quién falta y hasta qué día. */
  out: [seat: number, day: number][];
}

export interface SavedCorners {
  day: number;
  bag: string[];
  corners: Record<string, SavedCorner>;
}

const WEIGHT: Record<Outcome, number> = { good: 1, meh: 0.1, bad: -1, lost: -0.3, missed: -0.1, scare: -1.2, harm: -2, death: -4 };
const KEPT = 14;

/** Memoria de la gente de un rincón sobre el jugador. */
export class CornerMemory {
  readonly flags: Record<string, number> = {};
  deeds: Deed[] = [];
  /** De −5 a 5: lo que les parece el jugador. */
  esteem = 0;
  /** Día del último detalle. */
  gift = -9;
  readonly out = new Map<number, number>();
  /** Veces que el jugador se ha acercado; cuenta desde la última carga. */
  visit = 0;
  /** Visita en la que ya lo han saludado. */
  hailed = -1;

  note(id: string, how: Outcome, day: number, seat?: number): void {
    this.esteem = Math.max(-5, Math.min(5, this.esteem + WEIGHT[how]));
    const again = this.deeds.find((d) => d.id === id && d.visit === this.visit);
    if (again) {
      // De un mismo rato se recuerda lo último; de lo grave, siempre lo peor.
      if (WEIGHT[how] < WEIGHT[again.how] || WEIGHT[again.how] > -1) again.how = how;
      again.told = false;
      return;
    }
    this.deeds.push({ id, how, day, visit: this.visit, told: false, ...(seat === undefined ? {} : { seat }) });
    if (this.deeds.length > KEPT) this.deeds.shift();
  }

  /** Lo último que pasó en otra visita y aún no se ha comentado; lo grave va primero. */
  get pending(): Deed | null {
    const fresh = this.deeds.filter((d) => !d.told && d.visit < this.visit);
    return fresh.find((d) => WEIGHT[d.how] <= -2) ?? fresh[fresh.length - 1] ?? null;
  }

  /** Días que hace que pasó algo así; infinito si nunca. */
  since(id: string, day: number): number {
    const last = [...this.deeds].reverse().find((d) => d.id === id);
    return last ? day - last.day : Infinity;
  }

  get bond(): 'amigo' | 'conocido' | 'enemigo' | null {
    if (this.esteem >= 2) return 'amigo';
    if (this.esteem <= -1.5) return 'enemigo';
    return this.deeds.some((d) => d.how === 'good' || d.how === 'meh') ? 'conocido' : null;
  }

  save(): SavedCorner {
    return { flags: this.flags, deeds: this.deeds, esteem: this.esteem, gift: this.gift, out: [...this.out] };
  }

  load(saved: SavedCorner): void {
    Object.assign(this.flags, saved.flags);
    this.deeds = saved.deeds.map((d) => ({ ...d, visit: 0 }));
    this.esteem = saved.esteem;
    this.gift = saved.gift;
    for (const [seat, day] of saved.out) this.out.set(seat, day);
  }
}

/** Lo que dice alguien al volver a ver al jugador después de aquello. */
export function recollect(recall: Recall | undefined, deed: Deed, nameOf: (seat: number) => string): Line | null {
  const seat = deed.seat ?? 0;
  if (deed.how === 'death') return [-1, `Por tu culpa ${nameOf(seat)} está en el hospital. No te queremos aquí.`];
  if (deed.how === 'harm') return [seat, '¡Tú! ¿Vienes a pegarme otra vez? ¡Que me acuerdo de tu cara!'];
  if (deed.how === 'scare') return [seat, 'Ese es el que sacó el arma. Tened cuidado.'];
  return (deed.id === 'encargo' ? recall?.work : recall?.events[deed.id])?.[deed.how] ?? null;
}

export interface Shift {
  from: number;
  to: number;
}

/** Turnos de un día: unas veces vienen y otras no, y casi nunca a la hora en punto. */
export function rollShifts(hours: readonly (readonly [number, number])[], chance: number, day: number, rnd: () => number): Shift[] {
  return hours.flatMap(([open, close]) => {
    if (rnd() >= chance) return [];
    const span = close - open;
    const stay = chance >= 1 ? span : Math.max(Math.min(span, 3.5), span * (0.75 + rnd() * 0.25));
    const from = day * 24 + open + rnd() * (span - stay);
    return [{ from, to: from + stay }];
  });
}

/** Una pieza del decorado que alguien está poniendo o quitando. */
export interface Job {
  part: number;
  at: Vec2;
  /** Segundos desde que la tiene asignada y desde que está en ello. */
  age: number;
  busy: number;
}
