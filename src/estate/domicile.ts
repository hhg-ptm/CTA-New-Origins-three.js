import type { Flats } from '../flats/flats';
import type { Estate } from './estate';

/** Dónde vive el jugador. Casas y pisos guardan cada uno lo suyo, pero solo se vive en un sitio: aquí se pone de acuerdo a los dos. */
export class Domicile {
  constructor(private readonly estate: Estate, private readonly flats: Pick<Flats, 'main' | 'owned' | 'housed' | 'has' | 'turns'>) {
    flats.housed = () => estate.domicile !== null;
  }

  get id(): string | null {
    return this.estate.domicile?.id ?? this.flats.main;
  }

  /** Se muda a uno de sus pisos. */
  toFlat(id: string): boolean {
    if (!this.flats.has(id) || this.id === id) return false;
    this.flats.main = id;
    this.flats.turns += 1;
    this.estate.leave();
    return true;
  }

  /** Tras comprar, vender, mudarse o cargar: si manda una casa, deja de mandar el piso, y si no queda nada, se vuelve a lo que haya. */
  mend(): void {
    const { estate, flats } = this;
    if (estate.domicile) flats.main = null;
    else if (flats.main !== null) estate.leave();
    else if (!estate.comeBack()) flats.main = flats.owned[0]?.id ?? null;
  }
}
