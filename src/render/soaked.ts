import type { Outfit } from './outfit';

/** Lo que tarda la ropa en secarse, y cuánto aguanta empapada del todo. */
export const DRY_S = 120;
const SOAKED_S = 25;
/** Mientras está a más de la mitad, gotea. */
const DRIPS = 0.5;
/** Cada cuánto cambia el tono: más a menudo no se nota. */
const STEP = 0.02;

/** A quién se moja. */
export interface Bathed {
  /** Lo que lleva puesto, siempre el mismo objeto mientras no se cambie. */
  readonly clothes: Outfit;
  dress(outfit: Outfit): void;
  /** Cuánta agua lleva la ropa, de 0 a 1. */
  soak(level: number): void;
}

/** La tela mojada pierde el vuelo y se pega al cuerpo. */
export function clinging(look: Outfit): Outfit {
  return { ...look, build: { heft: (look.build?.heft ?? 0) - 0.5, shoulders: look.build?.shoulders ?? 0 } };
}

/** Ropa de calle en el agua: sale oscura y pegada, gotea un rato y se seca sola. Cambiarse la deja atrás. */
export class Soaked {
  /** Segundos que le quedan para estar seca. */
  private left = 0;
  private dry: Outfit | null = null;
  private worn: Outfit | null = null;
  private shown = 0;
  private dripIn = 0;

  /** `drip`: cae una gota. */
  constructor(private readonly body: Bathed, private readonly drip: () => void) {}

  get level(): number {
    return Math.min(1, this.left / (DRY_S - SOAKED_S));
  }

  /** `under`: está en el agua con la ropa puesta. */
  update(dt: number, under: boolean): void {
    const { body } = this;
    if (this.worn && body.clothes !== this.worn) this.forget();
    if (under) {
      if (!this.worn) {
        this.dry = body.clothes;
        this.worn = clinging(this.dry);
        body.dress(this.worn);
      }
      this.left = DRY_S;
    } else if (this.worn) this.left = Math.max(0, this.left - dt);
    if (!this.worn) return;
    const { level } = this;
    if (level === 0) {
      const { dry } = this;
      this.forget();
      body.dress(dry!);
      return;
    }
    if (Math.abs(level - this.shown) >= STEP || (level === 1 && this.shown < 1)) {
      this.shown = level;
      body.soak(level);
    }
    if (under || level < DRIPS) return;
    this.dripIn -= dt;
    if (this.dripIn > 0) return;
    this.dripIn = 0.1 + (1 - level) * 1.2;
    this.drip();
  }

  /** Se ha puesto otra cosa. */
  private forget(): void {
    this.left = this.shown = this.dripIn = 0;
    this.worn = this.dry = null;
  }
}
