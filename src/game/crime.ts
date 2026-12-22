export type CrimeKind =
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
  | 'burglary';

export interface CrimeRecord {
  kind: CrimeKind;
  severity: number;
  witnesses: number;
  x: number;
  z: number;
  atSec: number;
}

const BASE_HEAT: Record<CrimeKind, number> = {
  trespass: 12,
  theft: 24,
  vandalism: 18,
  assault: 40,
  gunfire: 22,
  // 45 deja la búsqueda en nivel 2 el tiempo suficiente para que la policía
  // pueda llegar a confiscar antes de que el decaimiento la baje de 30.
  illegal_weapon: 45,
  run_over: 34,
  police_assault: 62,
  // Pasear un arma o encañonar a alguien.
  brandish: 14,
  threat: 26,
  // Atracar un comercio: vienen con refuerzos.
  robbery: 56,
  // Forzar la puerta de una casa.
  burglary: 30,
};

/** Lo grave que es un delito, para saber cuál cuenta primero un testigo. */
export function gravity(kind: CrimeKind): number {
  return BASE_HEAT[kind];
}

export class CrimeTracker {
  heat = 0;
  readonly records: CrimeRecord[] = [];

  get wantedLevel(): number {
    if (this.heat >= 90) return 5;
    if (this.heat >= 70) return 4;
    if (this.heat >= 50) return 3;
    if (this.heat >= 30) return 2;
    if (this.heat >= 12) return 1;
    return 0;
  }

  report(kind: CrimeKind, witnesses: number, x: number, z: number, atSec: number): number {
    if (witnesses <= 0) return 0;
    const base = BASE_HEAT[kind];
    const delta = Math.round(base * (1 + Math.min(witnesses - 1, 3) * 0.35));
    this.heat = Math.min(100, this.heat + delta);
    this.records.push({ kind, severity: delta, witnesses, x, z, atSec });
    return delta;
  }

  decay(dtSec: number, ratePerSec = 1.5): void {
    if (dtSec <= 0 || this.heat <= 0) return;
    this.heat = Math.max(0, this.heat - ratePerSec * dtSec);
  }
}
