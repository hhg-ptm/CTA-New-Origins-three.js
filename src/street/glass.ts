import type { Tipsy } from '../core/tipsy';
import type { Drink } from '../game/drinks';

export interface GlassGame {
  tipsy: Tipsy;
  /** Las manos ocupadas o en otra cosa: el vaso se deja. */
  busy(): boolean;
  /** Se está andando: aún no servida, se cancela. */
  moving(): boolean;
  /** Echar la mano a la botella. */
  pour(seconds: number): void;
  sound(what: 'pour' | 'sip' | 'down'): void;
  note(text: string): void;
}

const POUR_S = 1.1;
export const SIP_S = 1.9;
const WORDS = ['', 'Empiezas a estar contento.', 'Estás bebido. Mejor no conduzcas.', 'Estás borracho: todo se mueve.'] as const;

/** El vaso en la mano: servirse, beber a sorbos y dejarlo. */
export class Glass {
  private drink: Drink | null = null;
  private pouring: { drink: Drink; left: number } | null = null;
  private left = 0;
  /** Segundos del sorbo en marcha; negativo, ninguno. */
  private at = -1;
  private felt = 0;

  constructor(private readonly game: GlassGame) {}

  /** El vaso que se ve en la mano. */
  get held(): Drink['glass'] | null {
    return this.drink?.glass ?? null;
  }

  /** Por dónde va el sorbo, de 0 a 1. */
  get sip(): number {
    return this.at < 0 ? 0 : Math.min(1, this.at / SIP_S);
  }

  get prompt(): string | null {
    return this.drink && this.left > 0 ? `Beber · ${this.drink.name.toLowerCase()}` : null;
  }

  /** Por qué no puede tomar otra. */
  get refusal(): string | null {
    return this.drink || this.pouring ? 'Acábate la que tienes' : this.game.tipsy.full ? 'Ya has bebido bastante' : null;
  }

  /** Se la dan ya servida. */
  take(drink: Drink): void {
    if (this.refusal) return;
    this.drink = drink;
    this.left = drink.sips;
    this.at = -1;
  }

  /** Se la sirve él. */
  serve(drink: Drink): void {
    if (this.refusal) return;
    this.pouring = { drink, left: POUR_S };
    this.game.pour(POUR_S);
    this.game.sound('pour');
  }

  /** La tecla: un sorbo. */
  use(): boolean {
    if (!this.drink || this.left === 0) return false;
    if (this.at < 0) this.at = 0;
    return true;
  }

  put(): void {
    if (this.drink) this.game.sound('down');
    this.drop();
  }

  private drop(): void {
    this.drink = this.pouring = null;
    this.at = -1;
  }

  update(dt: number): void {
    const { game, pouring } = this;
    const { stage } = game.tipsy;
    if (stage > this.felt) game.note(WORDS[stage]);
    else if (stage === 0 && this.felt > 0) game.note('Ya se te ha pasado.');
    this.felt = stage;
    if (!this.drink && !pouring) return;
    if (game.busy()) {
      this.drop();
      return;
    }
    if (pouring) {
      if (game.moving()) this.drop();
      else if ((pouring.left -= dt) <= 0) {
        this.pouring = null;
        this.take(pouring.drink);
      }
      return;
    }
    if (this.at < 0) return;
    const before = this.at;
    this.at += dt;
    if (before < SIP_S / 2 && this.at >= SIP_S / 2) {
      this.left -= 1;
      game.sound('sip');
      game.tipsy.drink(this.drink!.units / this.drink!.sips);
    }
    if (this.at < SIP_S) return;
    this.at = -1;
    if (this.left === 0) this.put();
  }
}
