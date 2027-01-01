import { callAt, HEARD_M, MAX_SIRENS, type Blare, type Call } from '../audio/siren';
import { isPolice, type CarKind } from './carModels';

/** Lo que hace falta saber de un coche del tráfico. */
export interface Unit {
  out: boolean;
  siren: boolean;
  car: { kind: CarKind; x: number; z: number; beacons: boolean; wrecked: boolean; occupied: boolean };
}

/** Elige, sin crear objetos, qué sirenas se oyen: las tres más cercanas. */
export class SirenWatch {
  readonly list: Blare[] = Array.from({ length: MAX_SIRENS }, () => ({ id: this, service: 'police', call: 'far', x: 0, z: 0 }));
  count = 0;
  private readonly gaps = new Float64Array(MAX_SIRENS);
  private clock = 0;
  /** Toque que ha puesto el jugador en la suya. */
  private mine: Call = 'far';

  /** Cambia el toque de la que conduce el jugador. */
  swap(): void {
    this.mine = this.mine === 'far' ? 'near' : 'far';
  }

  look(units: readonly Unit[], ear: { x: number; z: number }, dt: number): void {
    this.clock += dt;
    this.count = 0;
    for (const unit of units) {
      const { car } = unit;
      if (!unit.out || !car.beacons || car.wrecked || !(unit.siren || car.occupied)) continue;
      const police = isPolice(car.kind);
      if (!police && car.kind !== 'ambulancia') continue;
      const gap = Math.hypot(car.x - ear.x, car.z - ear.z);
      if (gap >= HEARD_M) continue;
      let at = this.count;
      while (at > 0 && this.gaps[at - 1]! > gap) at -= 1;
      if (at >= MAX_SIRENS) continue;
      if (this.count < MAX_SIRENS) this.count += 1;
      const seat = this.list[this.count - 1]!;
      for (let i = this.count - 1; i > at; i -= 1) {
        this.list[i] = this.list[i - 1]!;
        this.gaps[i] = this.gaps[i - 1]!;
      }
      this.list[at] = seat;
      this.gaps[at] = gap;
      // Cada una cambia de toque por su cuenta, no todas a la vez.
      const own = this.clock + (police ? 0 : 6);
      seat.call = car.occupied ? this.mine : callAt(own, gap);
      seat.id = car;
      seat.service = police ? 'police' : 'medic';
      seat.x = car.x;
      seat.z = car.z;
    }
  }
}
