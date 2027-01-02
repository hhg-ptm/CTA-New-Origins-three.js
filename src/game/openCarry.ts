import type { OwnedWeapon } from './weapons';

/**
 * ¿Lleva a la vista un arma sin licencia, en la mano o colgada? Las que están a su nombre, colgadas o
 * enfundadas, no son asunto de nadie.
 */
export function illegalShown(owned: readonly Pick<OwnedWeapon, 'weapon' | 'legal' | 'equipped'>[]): boolean {
  return owned.some(({ weapon, legal, equipped }) => !legal && (equipped || (weapon.twoHanded && weapon.ammoId !== undefined)));
}

/** Cada cuánto se mira si lo ven: no hace falta en cada fotograma. */
const LOOK_S = 0.25;
/** Entre una denuncia y la siguiente por ir con un arma sin licencia. */
export const AGAIN_S = 10;

/** Llevar a la vista un arma sin licencia: es delito desde que un agente la ve. */
export class OpenCarry {
  /** Lleva una sin licencia a la vista: lo que ven los vecinos. */
  shown = false;
  private wait = 0;
  private again = 0;

  /** `watched`, cuántos agentes lo ven ahora mismo; solo se pregunta cuando importa. */
  constructor(private readonly look: () => boolean, private readonly watched: () => number) {}

  /** `out`, si va a pie y se le puede ver. Devuelve cuántos agentes la ven cuando toca denunciarlo; si no, 0. */
  update(dt: number, out: boolean): number {
    this.again = Math.max(0, this.again - dt);
    if (!out) {
      this.shown = false;
      return 0;
    }
    if ((this.wait -= dt) > 0) return 0;
    this.wait = LOOK_S;
    this.shown = this.look();
    if (!this.shown || this.again > 0) return 0;
    const seen = this.watched();
    if (seen > 0) this.again = AGAIN_S;
    return seen;
  }

  /** Detenido o muerto: cuenta nueva. */
  reset(): void {
    this.shown = false;
    this.again = this.wait = 0;
  }
}

/** Ante un arma sin licencia colgada, un vecino la mira, se aparta un poco o se va por otro lado. Nunca huye: nadie le apunta. */
export type Unease = 'look' | 'step' | 'cross';

export function unease(who: { courage: number; elder: boolean; posted: boolean }, luck: number): Unease {
  // Quien está en su puesto no lo deja por esto.
  if (who.posted) return 'look';
  const fear = (1 - who.courage) * 0.8 + (who.elder ? 0.15 : 0) + luck * 0.3;
  return fear > 0.78 ? 'cross' : fear > 0.45 ? 'step' : 'look';
}
