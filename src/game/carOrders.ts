import type { CarOnSale } from './tuning';

/** Lo apalabrado con los concesionarios: reservas hechas desde el móvil y el coche que se está probando. */

const DEPOSIT = 0.05;
const DEPOSIT_LEAST = 50;
/** Señal que se paga al reservar; luego se descuenta. */
export const depositOf = (price: number): number => Math.max(DEPOSIT_LEAST, Math.round((price * DEPOSIT) / 10) * 10);

export interface Reserved {
  sale: CarOnSale;
  /** Concesionario en el que espera. */
  dealer: number;
  paid: number;
}

export class CarOrders {
  readonly list: Reserved[] = [];

  /** `stock`, lo que vende cada concesionario. */
  constructor(private readonly stock: readonly (readonly CarOnSale[])[]) {}

  /** Dónde está ese modelo; −1 si en ninguno. */
  dealerOf(sale: CarOnSale): number {
    return this.stock.findIndex((sales) => sales.some((s) => s.id === sale.id));
  }

  of(sale: CarOnSale): Reserved | undefined {
    return this.list.find((r) => r.sale.id === sale.id);
  }

  /** Lo que falta por pagar. */
  left(sale: CarOnSale): number {
    return sale.price - (this.of(sale)?.paid ?? 0);
  }

  reserve(sale: CarOnSale): Reserved | null {
    const dealer = this.dealerOf(sale);
    if (dealer < 0 || this.of(sale)) return null;
    const made = { sale, dealer, paid: depositOf(sale.price) };
    this.list.push(made);
    return made;
  }

  /** Una reserva de una partida guardada. */
  resume(id: string, paid: number): void {
    const sale = this.stock.flat().find((s) => s.id === id);
    if (sale && !this.of(sale)) this.list.push({ sale, dealer: this.dealerOf(sale), paid });
  }

  /** Recogido o comprado por otro lado: deja de esperar. */
  settle(sale: CarOnSale): void {
    const at = this.list.findIndex((r) => r.sale.id === sale.id);
    if (at >= 0) this.list.splice(at, 1);
  }
}

/** Segundos de prueba desde que se sube, y los que se esperan de más. */
export const TRIAL_S = 150;
export const GRACE_S = 40;
/** Hasta dónde se da por devuelto. */
export const BACK_M = 45;

export type TrialNews = 'none' | 'start' | 'hurry' | 'late' | 'back' | 'gone';

/** La prueba de un coche: empieza al subirse y acaba al dejarlo cerca de donde estaba. */
export class Trial {
  left = TRIAL_S;
  started = false;

  constructor(readonly home: { x: number; z: number }) {}

  /** Qué ha pasado en este paso. `aboard`: el jugador va en él. */
  step(dt: number, car: { x: number; z: number; speed: number }, aboard: boolean, walked: number): TrialNews {
    if (!this.started) {
      if (!aboard) return walked > 90 ? 'back' : 'none';
      this.started = true;
      return 'start';
    }
    const near = Math.hypot(car.x - this.home.x, car.z - this.home.z) < BACK_M;
    // Al alejarse unos pasos del coche es cuando se da por devuelto: puede haberse bajado a mirarlo.
    if (!aboard && near && Math.abs(car.speed) < 0.1 && walked > 4) return 'back';
    const before = this.left;
    this.left -= dt;
    if (before > 30 && this.left <= 30) return 'hurry';
    if (before > 0 && this.left <= 0) return 'late';
    return this.left <= -GRACE_S ? 'gone' : 'none';
  }
}
