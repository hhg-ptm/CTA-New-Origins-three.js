import type { Vec2 } from '../core/geom';

/** Cómo va el jugador: lo que la policía apunta y busca. */
export interface Guise {
  /** Ropa, y cómo la describiría alguien. */
  clothes: string;
  clothesText: string;
  /** Vehículo que lleva, o `null` a pie. */
  ride: string | null;
  rideText: string;
}

/** Segundos de búsqueda sin verlo, por nivel, si sigue por la zona. */
const SEARCH_S = [0, 30, 42, 58, 78, 100] as const;
/** Radio de la zona de búsqueda, por nivel, y lo que crece por segundo. */
const RADIUS_M = [0, 35, 50, 65, 85, 110] as const;
const SPREAD = 0.6;
const RADIUS_MOST = 170;
/** Fuera de la zona se cansan antes. */
const OUTSIDE = 2.6;
/** Con otra ropa o en otro coche, también. */
const UNKNOWN = 1.6;
/** Mientras los que acuden no han llegado, el tiempo apenas corre: nadie abandona una búsqueda sin empezarla. */
const COMING = 0.25;
/** Lo que dura una orden de busca tras escapar de algo grave. */
const WARRANT_S = 240;

/**
 * La búsqueda cuando lo pierden de vista: dónde peinan, cuánto les queda y a quién
 * creen que buscan. Cambiarse de ropa o de coche sin que lo vean hace que no lo reconozcan.
 */
export class Manhunt {
  /** Zona que se peina; `null` si no hay búsqueda. */
  zone: (Vec2 & { r: number }) | null = null;
  /** De 1 (acaban de perderlo) a 0 (lo dejan). */
  left = 0;
  seen = false;
  /** Orden de busca: segundos durante los que un agente puede reconocerlo por la calle. */
  warrant = 0;
  private known: Guise | null = null;

  /** Un testigo o un agente ha dado su descripción. */
  describe(guise: Guise): void {
    this.known = { ...guise };
  }

  /** Lo que se dice por la emisora. */
  get wantedFor(): string | null {
    return this.known && (this.known.ride ? this.known.rideText : `a alguien con ${this.known.clothesText}`);
  }

  /** ¿Coincide con lo que buscan? En coche cuenta el coche; a pie, la ropa. */
  recognised(now: Guise): boolean {
    if (!this.known) return true;
    // Quien se baja del coche buscado sigue llevando la misma ropa.
    return now.ride ? now.ride === this.known.ride : now.clothes === this.known.clothes;
  }

  /** Lo han visto o alguien ha dicho dónde está. */
  spot(at: Vec2, level: number): void {
    this.zone = { x: at.x, z: at.z, r: RADIUS_M[level] ?? 35 };
    this.left = 1;
  }

  /** Avanza la búsqueda; `true` cuando desisten. */
  update(dt: number, level: number, seen: boolean, at: Vec2, guise: Guise, coming = false): boolean {
    this.warrant = Math.max(0, this.warrant - dt);
    this.seen = level > 0 && seen;
    if (level <= 0) {
      this.zone = null;
      this.left = 0;
      if (this.warrant <= 0) this.known = null;
      return false;
    }
    if (seen) {
      this.spot(at, level);
      this.describe(guise);
      return false;
    }
    if (!this.zone) this.spot(at, level);
    const zone = this.zone!;
    zone.r = Math.min(RADIUS_MOST, Math.max(zone.r, RADIUS_M[level]!) + SPREAD * dt);
    const out = Math.hypot(at.x - zone.x, at.z - zone.z) > zone.r;
    this.left -= (dt / SEARCH_S[level]!) * (out ? OUTSIDE : coming ? COMING : 1) * (this.recognised(guise) ? 1 : UNKNOWN);
    if (this.left > 0) return false;
    if (level >= 3) this.warrant = WARRANT_S;
    this.zone = null;
    this.left = 0;
    return true;
  }

  /** Lo que la policía sabe de él, para la partida guardada. */
  get description(): Guise | null {
    return this.known;
  }

  load(warrant: number, known: Guise | null): void {
    this.warrant = Math.max(0, Math.min(WARRANT_S, warrant));
    this.known = known && { ...known };
  }

  /** Detenido, o con el asunto arreglado: nadie lo busca ya. */
  clear(): void {
    Object.assign(this, { zone: null, left: 0, seen: false, warrant: 0, known: null });
  }
}
