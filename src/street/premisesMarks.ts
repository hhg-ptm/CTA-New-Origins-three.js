import type { Vec2 } from '../core/geom';
import { placeName, PREMISES, priceOf, type PremisesKind, type Site } from '../empire/catalog';
import type { Empire } from '../empire/empire';

/** Un negocio en los mapas. */
export interface PremisesMark extends Vec2 {
  id: string;
  /** Comprado o en venta: se dibujan distinto. */
  kind: 'business' | 'forsale';
  name: string;
  note: string;
  /** Le pasa algo: lleva un aviso encima. */
  warn: boolean;
  /** No puede esperar: en el plano pequeño se queda en el borde. */
  urgent: boolean;
}

export interface MarkGame {
  empire: Pick<Empire, 'sites' | 'of' | 'has'> & { war: Pick<Empire['war'], 'attack'>; law: Pick<Empire['law'], 'raid'> };
  /** La acera ante su puerta. */
  door(site: string): Vec2 | null;
}

const LOOK_S = 0.5;
const A: Readonly<Record<PremisesKind, string>> = { trastero: 'un trastero', cultivo: 'un cultivo', procesado: 'un taller de procesado', laboratorio: 'un laboratorio', centro: 'un centro de distribución' };

/** Los negocios que se ven en los mapas: los del jugador y los que puede comprar. Se miran dos veces por segundo. */
export class PremisesMarks {
  readonly owned: PremisesMark[] = [];
  readonly sale: PremisesMark[] = [];
  private readonly known = new Map<string, PremisesMark>();
  private lookIn = 0;

  constructor(private readonly game: MarkGame) {}

  update(dt: number): void {
    this.lookIn -= dt;
    if (this.lookIn > 0) return;
    this.lookIn = LOOK_S;
    this.look();
  }

  look(): void {
    const { empire } = this.game;
    this.owned.length = 0;
    this.sale.length = 0;
    for (const site of empire.sites) {
      const mark = this.markOf(site);
      if (!mark) continue;
      const mine = empire.of(site.id);
      mark.kind = mine ? 'business' : 'forsale';
      const trouble = mine ? this.trouble(site.id, mine) : null;
      mark.warn = trouble !== null;
      mark.urgent = trouble?.urgent ?? false;
      mark.note = mine ? trouble?.text ?? PREMISES[site.kind].name : this.offer(site);
      (mine ? this.owned : this.sale).push(mark);
    }
  }

  private markOf(site: Site): PremisesMark | null {
    const known = this.known.get(site.id);
    if (known) return known;
    const at = this.game.door(site.id);
    if (!at) return null;
    const mark: PremisesMark = { id: site.id, x: at.x, z: at.z, kind: 'forsale', name: placeName(site), note: '', warn: false, urgent: false };
    this.known.set(site.id, mark);
    return mark;
  }

  private trouble(site: string, b: { sealed: number; broken: number }): { text: string; urgent: boolean } | null {
    const { war, law } = this.game.empire;
    if (war.attack?.site === site) return { text: war.attack.stage === 'coming' ? 'Vienen a atacarlo' : 'Lo están atacando', urgent: true };
    if (law.raid?.site === site) return { text: law.raid.stage === 'coming' ? 'La policía viene a registrarlo' : 'La policía lo está registrando', urgent: true };
    if (b.sealed > 0) return { text: 'Precintado', urgent: false };
    return b.broken > 0 ? { text: 'La puerta está rota', urgent: false } : null;
  }

  private offer(site: Site): string {
    const { name, after } = PREMISES[site.kind];
    const price = `${name} · ${priceOf(site).toLocaleString('es-ES')} €`;
    return after && !this.game.empire.has(after) ? `${price} · antes hace falta ${A[after]}` : price;
  }
}
