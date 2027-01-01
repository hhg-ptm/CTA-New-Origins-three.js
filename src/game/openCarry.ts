import type { OwnedWeapon } from './weapons';

/** Lo que se ve de las armas del jugador: una larga de fuego colgada, o cualquiera sin licencia a la vista. */
export type Shown = 'legal' | 'illegal' | null;

export function shownOf(owned: readonly Pick<OwnedWeapon, 'weapon' | 'legal' | 'equipped'>[]): Shown {
  let shown: Shown = null;
  for (const { weapon, legal, equipped } of owned) {
    const slung = !equipped && weapon.twoHanded && weapon.ammoId !== undefined;
    if (!legal && (equipped || slung)) return 'illegal';
    if (slung) shown = 'legal';
  }
  return shown;
}

/** Qué hace un agente que lo ve: avisa, multa a quien no hizo caso o lo denuncia por llevarla sin licencia. */
export type Notice = 'warn' | 'fine' | 'illegal';

/** Cada cuánto se mira si lo ven: no hace falta en cada fotograma. */
const LOOK_S = 0.25;
/** Lo que se da para guardarla desde el aviso. */
export const GRACE_S = 15;
/** Guardada este rato, el aviso se olvida. */
export const FORGET_S = 25;
/** Tras la multa, lo que tardan en volver a avisar. */
export const TRUCE_S = 60;
/** Entre una denuncia y la siguiente por ir con un arma sin licencia. */
export const AGAIN_S = 10;

/**
 * Llevar un arma larga a la vista. Con licencia, el agente avisa y, si al acabar el plazo la sigue viendo,
 * multa; sin licencia es delito desde el primer momento. Las cortas enfundadas y el bate no cuentan.
 */
export class OpenCarry {
  /** Lleva colgada una larga de fuego: lo que ven los vecinos. */
  shown: Shown = null;
  private wait = 0;
  /** Plazo que queda desde el aviso; `null`, sin avisar. */
  private grace: number | null = null;
  private hidden = 0;
  private truce = 0;
  private again = 0;

  /** `watched`, cuántos agentes lo ven ahora mismo; solo se pregunta cuando importa. */
  constructor(private readonly look: () => Shown, private readonly watched: () => number) {}

  /** `out`, si va a pie y se le puede ver; `wanted`, las estrellas que ya lleva. */
  update(dt: number, out: boolean, wanted: number): { notice: Notice; seen: number } | null {
    this.truce = Math.max(0, this.truce - dt);
    this.again = Math.max(0, this.again - dt);
    if (this.shown === 'legal' && this.grace !== null) this.grace = Math.max(0, this.grace - dt);
    if (this.shown === null && this.grace !== null && (this.hidden += dt) > FORGET_S) this.grace = null;
    if (!out) {
      this.shown = null;
      return null;
    }
    if ((this.wait -= dt) > 0) return null;
    this.wait = LOOK_S;
    this.shown = this.look();
    if (this.shown === null) return null;
    this.hidden = 0;
    if (this.shown === 'illegal') return this.again > 0 ? null : this.tell('illegal');
    // A quien ya buscan no se le avisa: bastante tiene.
    if (wanted > 0 || this.truce > 0 || (this.grace ?? 0) > 0) return null;
    return this.tell(this.grace === null ? 'warn' : 'fine');
  }

  private tell(notice: Notice): { notice: Notice; seen: number } | null {
    const seen = this.watched();
    if (seen === 0) return null;
    if (notice === 'warn') this.grace = GRACE_S;
    else if (notice === 'illegal') this.again = AGAIN_S;
    else {
      this.grace = null;
      this.truce = TRUCE_S;
    }
    return { notice, seen };
  }

  /** Detenido o muerto: cuenta nueva. */
  reset(): void {
    this.shown = this.grace = null;
    this.hidden = this.truce = this.again = this.wait = 0;
  }
}

/** Ante un arma colgada, un vecino la mira, se aparta un poco o se va por otro lado. Nunca huye: nadie le apunta. */
export type Unease = 'look' | 'step' | 'cross';

export function unease(who: { courage: number; elder: boolean; posted: boolean }, luck: number): Unease {
  // Quien está en su puesto no lo deja por esto.
  if (who.posted) return 'look';
  const fear = (1 - who.courage) * 0.8 + (who.elder ? 0.15 : 0) + luck * 0.3;
  return fear > 0.78 ? 'cross' : fear > 0.45 ? 'step' : 'look';
}
