/** Lo que se ha bebido, en copas: una caña es algo menos y un combinado algo más. */
export const LIMIT = 7;
/** Copas por segundo que pasan del estómago a la cabeza. */
const SOAK = 0.16;
/** Copas que se pasan por hora del juego, despierto y durmiendo. */
const AWAKE = 0.5;
const ASLEEP = 0.9;

const smooth = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export interface Sway {
  roll: number;
  yaw: number;
  pitch: number;
}

/** La borrachera: sube poco a poco con cada copa y se pasa con las horas. */
export class Tipsy {
  /** Ya se nota, y aún por notar. */
  blood = 0;
  belly = 0;
  private t = 0;
  private wheel = 0;
  private readonly out: Sway = { roll: 0, yaw: 0, pitch: 0 };

  /** De 0, sereno, a 1, que apenas se tiene en pie. */
  get level(): number {
    return smooth(0.5, 5.5, this.blood);
  }

  /** 0 sereno, 1 contento, 2 bebido, 3 borracho. */
  get stage(): 0 | 1 | 2 | 3 {
    return this.level > 0.62 ? 3 : this.level > 0.22 ? 2 : this.level > 0.03 ? 1 : 0;
  }

  get full(): boolean {
    return this.blood + this.belly > LIMIT;
  }

  drink(units: number): void {
    this.belly += units;
  }

  update(dt: number, hours: number): void {
    this.t += dt;
    if (this.belly > 0) {
      const gone = Math.min(this.belly, SOAK * dt);
      this.belly -= gone;
      this.blood += gone;
    } else if (this.blood > 0) this.blood = Math.max(0, this.blood - AWAKE * hours);
  }

  sleep(hours: number): void {
    this.blood = Math.max(0, this.blood + this.belly - ASLEEP * hours);
    this.belly = 0;
  }

  sober(): void {
    this.blood = this.belly = 0;
  }

  private wave(speed: number, shift: number): number {
    const a = this.t * speed + shift;
    return (Math.sin(a) + 0.55 * Math.sin(a * 1.73 + 1.1)) / 1.55;
  }

  /** Andando hace eses: gira lo que se pide, sin cambiar cuánto. */
  stagger<T extends { x: number; z: number }>(input: T): T {
    const { level } = this;
    if (level === 0 || (input.x === 0 && input.z === 0)) return input;
    const a = level * 0.72 * this.wave(1.25, 0);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const { x, z } = input;
    input.x = x * c + z * s;
    input.z = z * c - x * s;
    return input;
  }

  /** Lo que se anda de lo normal. */
  get pace(): number {
    return 1 - 0.24 * this.level;
  }

  /** El volante: responde tarde y se va solo un poco a los lados. */
  steer(wanted: number, dt: number): number {
    const { level } = this;
    if (level === 0) return (this.wheel = wanted);
    const goal = Math.min(1, Math.max(-1, wanted + level * 0.34 * this.wave(0.95, 2)));
    this.wheel += (goal - this.wheel) * (1 - Math.exp(-dt / (0.04 + 0.42 * level)));
    return this.wheel;
  }

  /** El balanceo de la cámara, en radianes. */
  sway(): Sway {
    const { level, out } = this;
    out.roll = level * 0.075 * this.wave(0.8, 0.4);
    out.yaw = level * 0.05 * this.wave(0.55, 1.7);
    out.pitch = level * 0.03 * this.wave(0.7, 3.1);
    return out;
  }
}
