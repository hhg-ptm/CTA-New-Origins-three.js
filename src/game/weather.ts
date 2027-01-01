import { mulberry32 } from '../core/rng';

export type Sky = 'clear' | 'cloudy' | 'rain';

/** Segundos reales de cada cielo, y cuánto tarda en cambiar, en mojarse la calle y en secarse. */
const LASTS: Record<Sky, readonly [number, number]> = { clear: [420, 900], cloudy: [70, 160], rain: [110, 230] };
const TURN_S = 14;
const SOAK_S = 22;
const DRY_S = 110;

/**
 * Tiempo que hace. Cáceres es seca: lo normal es el cielo despejado, con ratos nublados que a veces acaban en
 * lluvia. Nunca se pasa del sol al chaparrón de golpe.
 */
export class Weather {
  sky: Sky = 'clear';
  /** De 0 a 1: nubes, lluvia que cae ahora y agua en el suelo. */
  cloud = 0;
  rain = 0;
  wet = 0;
  /** Lo ha puesto alguien a mano: no cambia solo. */
  held = false;
  private left: number;
  private readonly roll: () => number;

  constructor(seed = Math.floor(Math.random() * 1e9)) {
    this.roll = mulberry32(seed);
    this.left = this.span('clear');
  }

  /** ¿Llueve lo bastante para sacar el paraguas? */
  get pouring(): boolean {
    return this.rain > 0.35;
  }

  /** Fija el cielo; con `at` llega de una vez. Sin cielo, vuelve a cambiar solo. */
  hold(sky: Sky | null, at = false): void {
    this.held = sky !== null;
    if (!sky) return;
    this.turn(sky);
    if (!at) return;
    this.cloud = sky === 'clear' ? 0 : sky === 'cloudy' ? 0.75 : 1;
    this.rain = this.wet = sky === 'rain' ? 1 : 0;
  }

  /** Sigue con el tiempo que hacía en una partida guardada. */
  load({ sky, cloud, rain, wet }: Pick<Weather, 'sky' | 'cloud' | 'rain' | 'wet'>): void {
    this.turn(sky);
    Object.assign(this, { cloud, rain, wet });
  }

  update(dt: number): void {
    if (!this.held) {
      this.left -= dt;
      if (this.left <= 0) this.turn(this.sky === 'cloudy' ? (this.roll() < 0.62 && this.rain < 0.05 && this.wet < 0.2 ? 'rain' : 'clear') : 'cloudy');
    }
    const near = (now: number, goal: number, seconds: number): number => now + Math.max(-dt / seconds, Math.min(dt / seconds, goal - now));
    this.cloud = near(this.cloud, this.sky === 'clear' ? 0 : this.sky === 'cloudy' ? 0.75 : 1, TURN_S);
    // No cae una gota hasta que está cubierto.
    this.rain = near(this.rain, this.sky === 'rain' && this.cloud > 0.9 ? 1 : 0, TURN_S);
    this.wet = this.rain > 0.1 ? near(this.wet, 1, SOAK_S / this.rain) : near(this.wet, 0, DRY_S * (this.cloud > 0.4 ? 1.7 : 1));
  }

  private turn(sky: Sky): void {
    this.sky = sky;
    this.left = this.span(sky);
  }

  private span(sky: Sky): number {
    const [a, b] = LASTS[sky];
    return a + this.roll() * (b - a);
  }
}
