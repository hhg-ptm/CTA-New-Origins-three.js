import type { Wallet } from '../game/economy';
import { priceOf, type EstateSite, type HomeSite } from './catalog';

/**
 * Cómo está puesta una casa. Hoy siempre va vacío: los muebles y la decoración llegarán aquí, con su propia versión
 * para no tener que cambiar la de la partida cada vez que se añada uno.
 */
export interface Decor {
  version: number;
  pieces: Record<string, string | number | boolean | null>[];
}
export const bareDecor = (): Decor => ({ version: 1, pieces: [] });

/** Una propiedad del jugador. */
export interface Deed {
  readonly site: EstateSite;
  /** Lo que costó. */
  paid: number;
  /** Solo en las casas. */
  decor: Decor | null;
}

export interface SavedEstate {
  /** La casa en la que vive, o nada si no tiene ninguna. */
  domicile: string | null;
  owned: { site: string; paid: number; decor: Decor | null }[];
}
export const noEstate = (): SavedEstate => ({ domicile: null, owned: [] });

/** Por qué no se puede comprar. */
export type Refusal = { why: 'owned' } | { why: 'money'; missing: number };

/** Garajes y casas del jugador. No sabe nada del mapa, de los coches ni de la pantalla. */
export class Estate {
  readonly deeds: Deed[] = [];
  private lives: string | null = null;
  /** Vive en un piso, que lleva su propia cuenta (`src/flats`). */
  private elsewhere = false;

  constructor(readonly sites: readonly EstateSite[]) {}

  of(site: string): Deed | undefined {
    return this.deeds.find((d) => d.site.id === site);
  }

  owns(site: string): boolean {
    return this.of(site) !== undefined;
  }

  /** El domicilio. */
  get domicile(): HomeSite | null {
    const site = this.lives === null || this.elsewhere ? undefined : this.of(this.lives)?.site;
    return site?.class === 'home' ? site : null;
  }

  refusal(site: EstateSite, wallet: Pick<Wallet, 'balance'>): Refusal | null {
    if (this.owns(site.id)) return { why: 'owned' };
    const missing = priceOf(site) - wallet.balance;
    return missing > 0 ? { why: 'money', missing } : null;
  }

  /** Cobra y apunta la propiedad a la vez, o no hace ninguna de las dos cosas. La primera casa pasa a ser el domicilio. */
  buy(site: EstateSite, wallet: Wallet): Deed | null {
    if (!this.sites.includes(site) || this.refusal(site, wallet) || !wallet.spend(priceOf(site))) return null;
    const deed: Deed = { site, paid: priceOf(site), decor: site.class === 'home' ? bareDecor() : null };
    this.deeds.push(deed);
    if (site.class === 'home' && !this.domicile && !this.elsewhere) this.lives = site.id;
    return deed;
  }

  /** Se muda a otra de sus casas. */
  settle(site: string): boolean {
    if (this.of(site)?.site.class !== 'home' || this.domicile?.id === site) return false;
    this.lives = site;
    this.elsewhere = false;
    return true;
  }

  /** Se va a vivir a un piso. */
  leave(): void {
    this.elsewhere = true;
  }

  /** Deja de vivir en un piso: vuelve a su casa de antes o a la primera que tenga. Devuelve si hay alguna. */
  comeBack(): boolean {
    this.elsewhere = false;
    if (!this.domicile) this.lives = this.deeds.find((d) => d.site.class === 'home')?.site.id ?? null;
    return this.domicile !== null;
  }

  save(): SavedEstate {
    return { domicile: this.domicile?.id ?? null, owned: this.deeds.map(({ site, paid, decor }) => ({ site: site.id, paid, decor: decor && { version: decor.version, pieces: decor.pieces.map((p) => ({ ...p })) } })) };
  }

  /** Lo que ya no está en el mapa, o sale repetido, se descarta; lo demás sigue. Un domicilio que no es suyo pasa a la primera casa. */
  load(saved: SavedEstate): void {
    this.deeds.length = 0;
    this.elsewhere = false;
    for (const { site: id, paid, decor } of saved.owned) {
      const site = this.sites.find((s) => s.id === id);
      if (site && !this.owns(id)) this.deeds.push({ site, paid, decor: site.class === 'home' ? decor ?? bareDecor() : null });
    }
    const homes = this.deeds.filter((d) => d.site.class === 'home').map((d) => d.site.id);
    this.lives = homes.find((id) => id === saved.domicile) ?? homes[0] ?? null;
  }
}
