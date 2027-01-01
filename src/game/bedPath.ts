import type { Vec2 } from '../core/geom';
import type { PathGrid } from '../core/path';

/** Lo que mide la camilla a lo largo, en círculos desde su centro, y su media anchura. */
const LENGTH_M = [-0.72, 0, 0.72] as const;
const HALF_M = 0.3;
/** Lo que se aparta de los coches quien la empuja, además de lo que ocupa él. */
const WIDER_M = 0.3;
const SCAN = 0.2;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Por dónde cabe la camilla: no atraviesa coches ni paredes al empujarla ni al girarla. */
export class BedPath {
  private wide: PathGrid | null = null;

  /** `push` son los metros de quien la empuja al centro de la camilla; `passing`, si va a pasar un coche por un punto. */
  constructor(private readonly grid: PathGrid, private readonly push: number, private readonly passing: (x: number, z: number, radius: number) => boolean) {}

  /** La calle puede ser otra: se olvida lo mirado en el viaje anterior. */
  reset(): void {
    this.wide?.clear();
  }

  /** Camino con holgura para ella. */
  get roomy(): PathGrid {
    this.wide ??= this.grid.wider(WIDER_M);
    this.wide.shadow(this.grid, WIDER_M);
    return this.wide;
  }

  fits(at: Vec2, yaw: number): boolean {
    return LENGTH_M.every((s) => {
      const [x, z] = [at.x + Math.sin(yaw) * s, at.z + Math.cos(yaw) * s];
      return !this.grid.hit(x, z, HALF_M) && !this.passing(x, z, HALF_M);
    });
  }

  /** ¿Cabe delante de quien la empuja desde `from`? */
  private ahead(from: Vec2, yaw: number): boolean {
    return this.fits({ x: from.x + Math.sin(yaw) * this.push, z: from.z + Math.cos(yaw) * this.push }, yaw);
  }

  /** ¿Cabe ahora, pero no un paso más hacia `to`? */
  bumps(from: Vec2, to: Vec2, yaw: number): boolean {
    const far = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const step = Math.min(far, 0.25) / far;
    return this.ahead(from, yaw) && !this.ahead({ x: from.x + (to.x - from.x) * step, z: from.z + (to.z - from.z) * step }, yaw);
  }

  /** ¿Se puede barrer de un rumbo a otro hacia ese lado? */
  private sweep(from: Vec2, yaw: number, by: number): boolean {
    const steps = Math.max(1, Math.ceil(Math.abs(by) / SCAN));
    for (let i = 1; i <= steps; i += 1) if (!this.ahead(from, yaw + (by * i) / steps)) return false;
    return true;
  }

  /** Rumbo siguiente: gira hacia `want` por el lado que esté libre; si no cabe, se queda como va. */
  turn(from: Vec2, yaw: number, want: number, rate: number): number {
    const by = wrap(want - yaw);
    if (!this.ahead(from, yaw)) {
      // Se ha acercado a algo de frente: al hueco más próximo.
      for (let off = SCAN; off < Math.PI; off += SCAN) {
        for (const way of by >= 0 ? [1, -1] : [-1, 1]) if (this.ahead(from, yaw + way * off)) return yaw + way * Math.min(off, rate * 2);
      }
      return yaw + Math.max(-rate, Math.min(rate, by));
    }
    const around = by - Math.sign(by || 1) * Math.PI * 2;
    const go = this.sweep(from, yaw, by) ? by : Math.abs(by) > 0.6 && this.sweep(from, yaw, around) ? around : 0;
    if (go !== 0) return yaw + Math.max(-rate, Math.min(rate, go));
    // No llega del todo: lo que se pueda.
    const next = yaw + Math.max(-rate, Math.min(rate, by));
    return this.ahead(from, next) ? next : yaw;
  }
}
