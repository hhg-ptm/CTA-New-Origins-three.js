import type { Armoury } from '../game/armoury';
import type { Inventory } from '../game/inventory';
import { rivals } from '../game/loadout';
import { weaponById, type Arsenal } from '../game/weapons';
import type { ShopSpec } from '../ui/shop';
import { trunkScreen, type TrunkDesk } from '../ui/trunkScreen';
import type { Spot } from '../world/estates/villa';
import type { World } from '../world/world';
import { Repose, type ReposeGame, type RestKind } from './repose';

/** Lo que la vida en casa pide al juego. */
export interface HomeGame {
  world: Pick<World, 'villaAt' | 'mine'>;
  /** Propiedad que tiene ese número de casa. */
  siteOf(house: number): string | undefined;
  inventory: Inventory;
  arsenal: Arsenal;
  armoury: Armoury;
  money(): number;
  image(id: string): string;
  show(spec: ShopSpec): void;
  /** Ha cambiado lo que lleva encima. */
  rearmed(): void;
  /** Sentarse, tumbarse y ducharse. */
  repose: ReposeGame;
  /** Se prueba su ropa ante el armario. */
  wardrobe(): void;
  sound(what: 'latch' | 'rack'): void;
  closed(): void;
}

export interface Body {
  x: number;
  z: number;
  floor: number;
}

const REACH_M = 1;
const RESTS: Readonly<Record<RestKind, string>> = { sofa: 'Ver la tele', bed: 'Tumbarte', shower: 'Ducharte' };
const PROMPTS = { closet: 'Abrir el armario', armoury: 'Abrir el armero', ...RESTS } as const;
type Used = keyof typeof PROMPTS;
const rests = (kind: string): kind is RestKind => kind in RESTS;
const used = (kind: Spot['kind']): kind is Used => kind in PROMPTS;

/** Lo que se hace dentro de una casa propia: cada mueble que se usa, con su tecla. */
export class HomeLife {
  readonly repose: Repose;

  constructor(private readonly game: HomeGame) {
    this.repose = new Repose(game.repose);
  }

  /** El mueble que tiene a mano, si está en una casa suya. */
  private near({ x, z, floor }: Body): { spot: Spot & { kind: Used }; site: string } | null {
    const villa = this.game.world.villaAt(x, z);
    if (!villa || !this.game.world.mine(villa.def.id)) return null;
    let best: (Spot & { kind: Used }) | null = null;
    let least = REACH_M;
    for (const spot of villa.spots) {
      const away = Math.hypot(spot.stand.x - x, spot.stand.z - z);
      if (spot.floor !== floor || away > least || !used(spot.kind)) continue;
      least = away;
      best = spot as Spot & { kind: Used };
    }
    const site = this.game.siteOf(villa.def.id);
    return best && site ? { spot: best, site } : null;
  }

  prompt(at: Body): string | null {
    const here = this.near(at);
    return here && PROMPTS[here.spot.kind];
  }

  /** Atiende la tecla de usar; devuelve si aquí había algo que hacer. */
  interact(at: Body): boolean {
    const here = this.near(at);
    if (!here) return false;
    const { kind } = here.spot;
    if (rests(kind)) {
      const villa = this.game.world.villaAt(at.x, at.z)!;
      this.repose.begin(kind, here.spot, kind === 'sofa' ? villa.spots.find((s) => s.kind === 'tv' && s.floor === at.floor) ?? null : null);
      return true;
    }
    this.game.sound('latch');
    if (here.spot.kind === 'closet') this.game.wardrobe();
    else this.cabinet(here.site);
    return true;
  }

  private cabinet(site: string): void {
    const { game } = this;
    game.show({ ...trunkScreen('Armero', this.desk(site), () => `${game.armoury.gauge(site)}.`, game.money, game.closed), line: 'Solo lo abres tú.' });
  }

  /** Pasar armas y munición entre lo que lleva encima y el armero. */
  private desk(site: string): TrunkDesk {
    const { armoury, inventory, arsenal, image, sound, rearmed } = this.game;
    return {
      stored: () => armoury.in(site), carried: () => inventory.items().filter((s) => s.item.category !== 'goods'),
      space: (item) => armoury.room(site, item), pocket: (item) => inventory.room(item), has: (id) => inventory.count(id) > 0, image,
      lies: (item) => (item.category === 'weapon' ? 'En su sitio, limpia y engrasada.' : 'En el cajón de abajo.'),
      note: () => 'Se queda en casa. Aunque te detengan, aquí no la busca nadie.',
      store(id, most) {
        const before = inventory.count(id);
        arsenal.pack(inventory, id);
        const put = armoury.put(site, inventory, id, most);
        if (put === 0) return 'No cabe.';
        arsenal.prune(inventory);
        rearmed();
        sound('rack');
        return put < before && most === Infinity ? `Guardas ${put}; el resto no cabe.` : 'Guardado.';
      },
      take(slot, most) {
        const weapon = weaponById(slot.item.id);
        if (weapon && rivals(inventory, arsenal, weapon).length > 0) return 'No te cabe: guarda antes una de las que llevas.';
        const before = slot.qty;
        const got = armoury.take(site, inventory, slot, most);
        if (got === 0) return 'No te cabe.';
        if (weapon) arsenal.unpack(inventory, weapon.id);
        rearmed();
        sound('rack');
        return got < before && most === Infinity ? `Coges ${got}; el resto no te cabe.` : 'Lo llevas encima.';
      },
    };
  }
}
