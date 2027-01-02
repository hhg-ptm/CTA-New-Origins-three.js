import type { Business } from './business';
import { PREMISES, type PremisesKind } from './catalog';
import { SHIFT_S, TICK_S } from './clock';
import type { Employee } from './staff';
import type { Trade } from './trade';
import { holdS, noiseRate, noticeS } from './upgrades';

/** Lo que da que hablar cada local en una jornada, a pleno trabajo. */
const TALK: Readonly<Record<PremisesKind, number>> = { trastero: 2, cultivo: 4.5, procesado: 4.5, laboratorio: 7, centro: 6 };
/** Lo que se olvida por jornada, y de más si dentro no hay nada. */
const FORGET = 4;
const FORGET_EMPTY = 10;
/** A partir de aquí lo vigilan; por debajo de `CALM` lo dejan; con `WARRANT` hay orden de registro. */
export const WATCH = 40;
export const CALM = 30;
export const WARRANT = 75;
/** Jornadas entre un registro y otro, y las que queda cerrado el local. */
export const RAID_GAP = 3;
export const SEAL_SHIFTS = 2;
/** Jornadas que un empleado detenido espera a que lo saquen. */
export const HELD_SHIFTS = 6;
/** Lo que hace cada cosa que se ve desde fuera. */
export const SIGNS = { visit: 1.5, deal: 14, shots: 9, arrest: 8 } as const;
/** Lo que baja una abogada, y su minuta, como parte de lo que vale el local. */
export const LAWYER_EASES = 30;
const LAWYER_SHARE = 0.01;
const FINE_SHARE = 0.04;
/** Con esto, un encargado llama a la abogada sin esperar a nadie. */
const WORRIES = 60;

export type LawNews =
  | { what: 'watched'; business: Business }
  | { what: 'dropped'; business: Business }
  | { what: 'warrant'; business: Business; left: number }
  | { what: 'entering'; business: Business; left: number }
  | { what: 'searched'; business: Business; found: number; fine: number; held: Employee | null }
  | { what: 'advised'; business: Business; fee: number }
  | { what: 'unsealed'; business: Business };

/** Registro en marcha: viene de camino o ya está en la puerta. Solo hay uno a la vez. */
export interface Raid {
  site: string;
  stage: 'coming' | 'door';
  left: number;
}

export interface SavedLaw {
  raid: Raid | null;
  /** Segundos que faltan para que pueda haber otro. */
  rest: number;
}

/**
 * Lo que la policía sabe de los locales. Sube con lo que se hace en ellos y baja con el tiempo. Aquí solo se echan
 * cuentas: los coches y los agentes son los de siempre, y quien los manda es `src/street/raid.ts`.
 */
export class Law {
  raid: Raid | null = null;
  rest = 0;
  onNews: ((news: LawNews) => void) | null = null;
  /** ¿Han llegado a la puerta? Si el jugador lo está viendo, se espera a los agentes. */
  arrived: () => boolean = () => true;

  constructor(private readonly businesses: readonly Business[], private readonly trade: Trade, private readonly rnd: () => number = Math.random) {}

  /** Lo que sube en una jornada tal como está el local ahora; negativo si baja. */
  drift(b: Business): number {
    const making = b.batch >= 0 && b.work === 'working';
    const busy = making ? 1 : b.stored > 0 ? 0.3 + 0.5 * Math.min(1, b.stored / b.room) : 0;
    if (b.sealed > 0 || busy === 0) return -FORGET - FORGET_EMPTY;
    const crew = this.trade.at(b.site.id).filter((e) => e.role !== 'distribuidor').length;
    return (TALK[b.kind] * busy + crew * 0.25 + (b.levels.ampliacion ?? 0) * 1.5) * noiseRate(b.levels) - FORGET;
  }

  /** Alguien ha visto algo en un local. */
  sign(b: Business, what: keyof typeof SIGNS): void {
    // Con un coche delante, lo que se ve cuenta más.
    if (b.sealed === 0) this.raise(b, SIGNS[what] * noiseRate(b.levels) * (b.watched ? 1.5 : 1));
  }

  private raise(b: Business, by: number): void {
    b.suspicion = Math.max(0, Math.min(100, b.suspicion + by));
    if (!b.watched && b.suspicion >= WATCH) {
      b.watched = true;
      this.onNews?.({ what: 'watched', business: b });
    } else if (b.watched && b.suspicion < CALM) {
      b.watched = false;
      this.onNews?.({ what: 'dropped', business: b });
    }
  }

  lawyerPrice(b: Business): number {
    return Math.max(100, Math.round((PREMISES[b.kind].price * LAWYER_SHARE) / 10) * 10);
  }

  /** Por qué no puede hacer nada una abogada, si no puede. */
  lawyerBusy(b: Business): string | null {
    return this.raid?.site === b.site.id ? 'Ya hay orden firmada' : b.sealed > 0 ? 'Está precintado' : b.suspicion < 10 ? 'Nadie pregunta por el local' : null;
  }

  advise(b: Business): boolean {
    if (this.lawyerBusy(b)) return false;
    this.raise(b, -LAWYER_EASES);
    return true;
  }

  /** Pasan `TICK_S` segundos. */
  tick(): void {
    for (const b of this.businesses) {
      if (b.sealed > 0 && (b.sealed = Math.max(0, b.sealed - TICK_S)) === 0) this.onNews?.({ what: 'unsealed', business: b });
      this.raise(b, (this.drift(b) * TICK_S) / SHIFT_S);
      // Un encargado no se queda mirando, pero antes van los sueldos, el gasto y el material.
      const fee = this.lawyerPrice(b);
      const crew = b.suspicion >= WORRIES ? this.trade.at(b.site.id) : [];
      const needs = 2 * (b.upkeep + crew.reduce((sum, e) => sum + e.wage, 0)) + (b.type.feed?.price ?? 0) * b.feedRoom * 0.5;
      if (crew.some((e) => e.role === 'encargado') && b.cash >= fee + needs && this.advise(b)) {
        b.cash -= fee;
        b.spent += fee;
        this.onNews?.({ what: 'advised', business: b, fee });
      }
    }
    this.rest = Math.max(0, this.rest - TICK_S);
    if (this.raid) this.advance(this.raid);
    else if (this.rest === 0) {
      const worst = this.businesses.filter((b) => b.sealed === 0 && b.watched && b.suspicion >= WARRANT).sort((a, b) => b.suspicion - a.suspicion)[0];
      if (worst) {
        const left = noticeS(worst.levels);
        this.raid = { site: worst.site.id, stage: 'coming', left };
        this.onNews?.({ what: 'warrant', business: worst, left });
      }
    }
  }

  private advance(raid: Raid): void {
    const b = this.businesses.find((o) => o.site.id === raid.site);
    if (!b) {
      this.raid = null;
      return;
    }
    raid.left -= TICK_S;
    if (raid.left > 0) return;
    if (raid.stage === 'coming') {
      if (!this.arrived()) return;
      raid.stage = 'door';
      raid.left = holdS(b.levels);
      this.onNews?.({ what: 'entering', business: b, left: raid.left });
      return;
    }
    this.search(b);
  }

  /** Entran. La multa sale de la caja y nunca queda a deber: un registro duele, pero no hunde el negocio. Si no encuentran nada, se van; si lo hay, se lo llevan, multan, detienen a alguien y cierran. */
  private search(b: Business): void {
    this.raid = null;
    this.rest = RAID_GAP * SHIFT_S;
    this.trade.evict(b.site.id);
    const found = b.stored + (b.batch >= 0 ? b.type.recipe?.batch ?? 0 : 0);
    b.watched = false;
    if (found === 0) {
      b.suspicion = 10;
      this.onNews?.({ what: 'searched', business: b, found, fine: 0, held: null });
      return;
    }
    const fine = Math.max(200, Math.round((PREMISES[b.kind].price * FINE_SHARE) / 10) * 10);
    const paid = b.seize(fine);
    b.suspicion = 15;
    b.sealed = SEAL_SHIFTS * SHIFT_S;
    const crew = this.trade.at(b.site.id).filter((e) => e.role !== 'distribuidor');
    const held = crew[Math.floor(this.rnd() * crew.length)] ?? null;
    if (held) this.trade.detain(held);
    this.onNews?.({ what: 'searched', business: b, found, fine: paid, held });
  }

  save(): SavedLaw {
    return { raid: this.raid && { ...this.raid }, rest: this.rest };
  }

  /** Un registro a medias sigue donde estaba: recargar no lo evita ni lo repite. */
  load(saved: SavedLaw | undefined): void {
    this.raid = saved?.raid && this.businesses.some((b) => b.site.id === saved.raid!.site && b.sealed === 0) ? { ...saved.raid } : null;
    this.rest = Math.max(0, saved?.rest ?? 0);
  }
}

export const suspicionText = (b: Business): string => (b.sealed > 0 ? 'Precintado' : b.suspicion >= WARRANT ? 'Van a entrar' : b.watched ? 'Lo vigilan' : b.suspicion >= 20 ? 'Se comenta algo' : 'Nadie pregunta');
