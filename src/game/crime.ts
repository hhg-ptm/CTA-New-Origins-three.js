export type CrimeKind =
  | 'dealing'
  | 'stash'
  | 'trespass'
  | 'theft'
  | 'vandalism'
  | 'assault'
  | 'gunfire'
  | 'illegal_weapon'
  | 'run_over'
  | 'police_assault'
  | 'brandish'
  | 'threat'
  | 'robbery'
  | 'burglary'
  | 'kidnap'
  | 'homicide'
  | 'police_homicide'
  | 'resisting'
  | 'reckless'
  | 'drunk_driving';

export interface CrimeRecord {
  kind: CrimeKind;
  severity: number;
  witnesses: number;
  x: number;
  z: number;
  atSec: number;
}

interface Offence {
  /** Lo que sube la búsqueda si lo ve una persona. */
  heat: number;
  /** Nivel del que no pasa por mucho que se repita: por colarse en sitios no vienen los antidisturbios. */
  most: number;
  /** Multa, y cómo figura en la denuncia. */
  fine: number;
  name: string;
}

const OFFENCES: Record<CrimeKind, Offence> = {
  // Vender mercancía delante de un agente.
  dealing: { heat: 24, most: 2, fine: 350, name: 'Tráfico' },
  // Que lo encuentren dentro de un local registrado, con la mercancía.
  stash: { heat: 45, most: 2, fine: 900, name: 'Almacenar mercancía' },
  trespass: { heat: 12, most: 1, fine: 60, name: 'Entrar donde no se debe' },
  theft: { heat: 32, most: 2, fine: 300, name: 'Robo' },
  vandalism: { heat: 18, most: 2, fine: 180, name: 'Daños' },
  assault: { heat: 40, most: 3, fine: 400, name: 'Agresión' },
  gunfire: { heat: 34, most: 3, fine: 600, name: 'Disparos en la vía pública' },
  illegal_weapon: { heat: 45, most: 2, fine: 500, name: 'Arma sin licencia' },
  run_over: { heat: 34, most: 3, fine: 700, name: 'Atropello' },
  police_assault: { heat: 62, most: 4, fine: 900, name: 'Atentado contra un agente' },
  // Pasear un arma o encañonar a alguien.
  brandish: { heat: 14, most: 2, fine: 150, name: 'Exhibir un arma' },
  threat: { heat: 30, most: 2, fine: 250, name: 'Amenazas' },
  // Atracar un comercio: vienen con refuerzos.
  robbery: { heat: 56, most: 4, fine: 1200, name: 'Atraco' },
  // Forzar la puerta de una casa.
  burglary: { heat: 32, most: 2, fine: 450, name: 'Allanamiento de morada' },
  // Llevarse a alguien contra su voluntad.
  kidnap: { heat: 58, most: 4, fine: 4000, name: 'Secuestro' },
  homicide: { heat: 60, most: 4, fine: 6000, name: 'Homicidio' },
  police_homicide: { heat: 90, most: 5, fine: 12000, name: 'Homicidio de un agente' },
  resisting: { heat: 24, most: 2, fine: 200, name: 'Desobediencia' },
  reckless: { heat: 14, most: 1, fine: 200, name: 'Conducción temeraria' },
  // Haciendo eses delante de una patrulla.
  drunk_driving: { heat: 16, most: 1, fine: 500, name: 'Conducir bebido' },
};

/** Alarma a partir de la que empieza cada nivel. */
const STEPS = [0, 12, 30, 50, 70, 90, 101] as const;

/** Lo grave que es un delito, para saber cuál cuenta primero un testigo. */
export function gravity(kind: CrimeKind): number {
  return OFFENCES[kind].heat;
}

/** Lo que hay que pagar por una lista de delitos: el mismo repetido suma cada vez menos. */
export function finesOf(charges: readonly CrimeKind[]): { name: string; times: number; euros: number }[] {
  const times = new Map<CrimeKind, number>();
  for (const kind of charges) times.set(kind, (times.get(kind) ?? 0) + 1);
  return [...times].map(([kind, n]) => ({ name: OFFENCES[kind].name, times: n, euros: Math.round((OFFENCES[kind].fine * (1 + Math.min(n - 1, 4) * 0.5)) / 10) * 10 }))
    .sort((a, b) => b.euros - a.euros);
}

export class CrimeTracker {
  heat = 0;
  readonly records: CrimeRecord[] = [];
  /** Lo que se le imputa y aún no ha pagado. */
  charges: CrimeKind[] = [];

  get wantedLevel(): number {
    let level = 0;
    while (this.heat >= STEPS[level + 1]!) level += 1;
    return level;
  }

  report(kind: CrimeKind, witnesses: number, x: number, z: number, atSec: number): number {
    if (witnesses <= 0) return 0;
    const { heat, most } = OFFENCES[kind];
    const delta = Math.round(heat * (1 + Math.min(witnesses - 1, 3) * 0.35));
    this.heat = Math.min(100, Math.max(this.heat, Math.min(this.heat + delta, STEPS[most + 1]! - 1)));
    this.records.push({ kind, severity: delta, witnesses, x, z, atSec });
    this.charges.push(kind);
    return delta;
  }

  decay(dtSec: number, ratePerSec = 1.5): void {
    if (dtSec <= 0 || this.heat <= 0) return;
    this.heat = Math.max(0, this.heat - ratePerSec * dtSec);
  }

  /** Cuentas saldadas: ni búsqueda ni denuncias pendientes. */
  clear(): void {
    this.heat = 0;
    this.charges = [];
  }
}
