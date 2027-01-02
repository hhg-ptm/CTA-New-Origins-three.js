import { BARRIOS } from './barrios';
import { GANG_IDS, GANGS, type GangId } from './gangs';

/** Quién puede mandar en una zona; lo que no es de nadie es lo que falta hasta cien. */
export type Side = 'you' | GangId;
export const SIDES: readonly Side[] = ['you', ...GANG_IDS];
export type Shares = Record<Side, number>;

/** Con esto, y por delante de los demás, se manda en una zona. */
export const RULES = 40;
const round = (v: number): number => Math.round(v * 100) / 100;

/** Reparto de la influencia: cien puntos por zona entre el jugador, las bandas y nadie. */
export class Turf {
  private readonly shares = new Map<string, Shares>();

  constructor() {
    this.reset();
  }

  private reset(): void {
    for (const { name } of BARRIOS) this.shares.set(name, { you: 0, ...(Object.fromEntries(GANG_IDS.map((id) => [id, GANGS[id].home[name] ?? 0])) as Record<GangId, number>) });
  }

  of(zone: string): Readonly<Shares> | undefined {
    return this.shares.get(zone);
  }

  share(zone: string | null, side: Side): number {
    return (zone === null ? undefined : this.shares.get(zone)?.[side]) ?? 0;
  }

  /** Lo que no es de nadie. */
  free(zone: string): number {
    const s = this.shares.get(zone);
    return s ? Math.max(0, 100 - SIDES.reduce((sum, side) => sum + s[side], 0)) : 0;
  }

  ruler(zone: string): Side | null {
    const s = this.shares.get(zone);
    if (!s) return null;
    const best = [...SIDES].sort((a, b) => s[b] - s[a])[0]!;
    return s[best] >= RULES ? best : null;
  }

  rules(side: Side): string[] {
    return BARRIOS.filter((b) => this.ruler(b.name) === side).map((b) => b.name);
  }

  total(side: Side): number {
    return BARRIOS.reduce((sum, b) => sum + this.share(b.name, side), 0);
  }

  /** Alguien gana sitio: sale de los demás y de lo que no es de nadie, según lo que tenga cada uno. Devuelve lo que pierde cada cual. */
  push(zone: string, side: Side, points: number): Partial<Shares> {
    const s = this.shares.get(zone);
    const lost: Partial<Shares> = {};
    if (!s || points <= 0) return lost;
    const rest = 100 - s[side];
    const won = Math.min(points, rest);
    if (won <= 0) return lost;
    for (const other of SIDES) if (other !== side && s[other] > 0) {
      const part = (s[other] / rest) * won;
      s[other] -= part;
      lost[other] = part;
    }
    s[side] += won;
    return lost;
  }

  /** Lo que se pierde pasa a otro o, sin él, a nadie. */
  yield(zone: string, side: Side, points: number, to: Side | null = null): number {
    const s = this.shares.get(zone);
    const gone = s ? Math.min(points, s[side]) : 0;
    if (!s || gone <= 0) return 0;
    s[side] -= gone;
    if (to) s[to] += gone;
    return gone;
  }

  /** Lo que se vende en una zona según quién mande: de 0,75 a 1,25. */
  draw(zone: string | null): number {
    const s = zone === null ? undefined : this.shares.get(zone);
    return s ? 1 + (0.25 * (s.you - Math.max(...GANG_IDS.map((id) => s[id])))) / 100 : 1;
  }

  save(): Record<string, number[]> {
    return Object.fromEntries([...this.shares].map(([zone, s]) => [zone, SIDES.map((side) => round(s[side]))]));
  }

  /** Una zona que falte se queda como al principio; si suman más de cien, se encogen. */
  load(saved: Record<string, readonly number[]> | undefined): void {
    this.reset();
    for (const [zone, list] of Object.entries(saved ?? {})) {
      const s = this.shares.get(zone);
      if (!s) continue;
      const values = SIDES.map((_, i) => Math.max(0, Math.min(100, list[i] ?? 0)));
      const sum = values.reduce((a, b) => a + b, 0);
      SIDES.forEach((side, i) => { s[side] = values[i]! * (sum > 100 ? 100 / sum : 1); });
    }
  }
}
