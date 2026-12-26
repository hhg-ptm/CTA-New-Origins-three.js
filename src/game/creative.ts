const WORD = 'NANDO';
const STORE_KEY = 'cta-creativo';

/** Metros por segundo al volar, y con la tecla de correr. */
export const FLY = { speed: 13, fast: 32, climb: 9, ceiling: 220 };

/** Modo creativo: se abre con una palabra y se queda abierto hasta que se sale. */
export class Creative {
  private active: boolean;
  /** No le hacen daño. */
  tough = true;
  /** La policía no lo busca. Hay que pedirlo: si no, parecería que la policía no hace nada. */
  calm = false;
  /** Cota a la que vuela; `null` con los pies en el suelo. */
  altitude: number | null = null;

  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem'> | null = null) {
    this.active = store?.getItem(STORE_KEY) === '1';
  }

  get on(): boolean {
    return this.active;
  }

  get flying(): boolean {
    return this.altitude !== null;
  }

  /** Da igual con mayúsculas o sin ellas. */
  enter(word: string): boolean {
    if (word.trim().toUpperCase() !== WORD) return false;
    this.active = true;
    this.store?.setItem(STORE_KEY, '1');
    return true;
  }

  leave(): void {
    this.active = false;
    this.altitude = null;
    this.store?.setItem(STORE_KEY, '0');
  }

  /** Sube o baja; devuelve true al tocar el suelo. */
  climb(dt: number, lift: number, fast: boolean, ground: number): boolean {
    if (this.altitude === null) return false;
    // Sobre un cerro no se mete en la tierra: lo sigue por encima.
    this.altitude = Math.min(ground + FLY.ceiling, Math.max(ground, this.altitude + lift * FLY.climb * (fast ? 2.2 : 1) * dt));
    if (lift >= 0 || this.altitude > ground + 0.02) return false;
    this.altitude = null;
    return true;
  }
}

/** El punto pedido o, si está ocupado, el libre más cercano en espiral. */
export function freeSpot(x: number, z: number, busy: (x: number, z: number) => boolean, reach = 40): { x: number; z: number } | null {
  if (!busy(x, z)) return { x, z };
  for (let r = 0.75; r <= reach; r += 0.75) {
    const n = Math.max(8, Math.ceil((r * Math.PI * 2) / 1.2));
    for (let i = 0; i < n; i += 1) {
      const p = { x: x + Math.cos((i / n) * Math.PI * 2) * r, z: z + Math.sin((i / n) * Math.PI * 2) * r };
      if (!busy(p.x, p.z)) return p;
    }
  }
  return null;
}
