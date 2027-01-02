import type { Vec2 } from '../core/geom';
import { priceOf, typeOf, type EstateSite } from '../estate/catalog';
import type { Listing } from '../flats/listings';

/** Una casa, un piso o un garaje en venta, en el mapa grande. */
export interface SaleMark extends Vec2 {
  id: string;
  kind: 'homesale' | 'flatsale' | 'lockupsale';
  name: string;
  note: string;
}

export interface SaleGame {
  sites: readonly EstateSite[];
  listings: readonly Pick<Listing, 'id' | 'name' | 'price' | 'door'>[];
  owns(site: string): boolean;
  has(listing: string): boolean;
  /** La acera ante su puerta. */
  door(site: string): Vec2 | null;
}

const LOOK_S = 0.5;
const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;

/** Casas, pisos y garajes que aún se pueden comprar. Se miran dos veces por segundo. */
export class SaleMarks {
  readonly sale: SaleMark[] = [];
  private all: { mark: SaleMark; flat: boolean }[] | null = null;
  private lookIn = 0;

  constructor(private readonly game: SaleGame) {}

  update(dt: number): void {
    this.lookIn -= dt;
    if (this.lookIn > 0) return;
    this.lookIn = LOOK_S;
    this.look();
  }

  look(): void {
    this.all ??= this.gather();
    this.sale.length = 0;
    for (const { mark, flat } of this.all) if (!(flat ? this.game.has(mark.id) : this.game.owns(mark.id))) this.sale.push(mark);
  }

  private gather(): { mark: SaleMark; flat: boolean }[] {
    const { sites, listings } = this.game;
    return [
      ...sites.flatMap((site) => {
        const at = this.game.door(site.id);
        const kind = site.class === 'lockup' ? 'lockupsale' as const : 'homesale' as const;
        return at ? [{ flat: false, mark: { id: site.id, kind, x: at.x, z: at.z, name: site.name, note: `${typeOf(site).name} · ${euros(priceOf(site))}` } }] : [];
      }),
      ...listings.map((l) => ({ flat: true, mark: { id: l.id, kind: 'flatsale' as const, x: l.door.x, z: l.door.z, name: l.name, note: `Piso · ${euros(l.price)}` } })),
    ];
  }
}
