import type { Armoury } from '../game/armoury';
import type { Inventory } from '../game/inventory';
import { rivals } from '../game/loadout';
import { weaponById, type Arsenal } from '../game/weapons';
import type { ShopSpec, ShopTab } from '../ui/shop';
import { trunkScreen, type TrunkDesk } from '../ui/trunkScreen';
import type { Spot } from '../world/estates/villa';
import type { World } from '../world/world';
import { Lift, type LiftGame } from './lift';
import type { Lifts } from './lifts';
import { Repose, type ReposeGame, type RestKind } from './repose';
import { Swim, type SwimGame } from './swim';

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
  swim: SwimGame;
  lift: LiftGame;
  lifts: Pick<Lifts, 'trip'>;
  note(text: string): void;
  /** Lo que hay en el mueble bar. */
  cellar(): ShopTab[];
  /** Ya tiene un vaso en la mano: la tecla es para beber. */
  holding(): boolean;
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
export const RESTS: Readonly<Record<RestKind, string>> = { sofa: 'Ver la tele', seat: 'Sentarte', bed: 'Tumbarte', shower: 'Ducharte', bath: 'Bañarte' };
const PROMPTS = { closet: 'Abrir el armario', armoury: 'Abrir el armero', bar: 'Servirte una copa', ...RESTS } as const;
type Used = keyof typeof PROMPTS;
const rests = (kind: string): kind is RestKind => kind in RESTS;
const used = (kind: Spot['kind']): kind is Used => kind in PROMPTS;

/** Lo que se hace dentro de una casa propia: cada mueble que se usa, con su tecla. */
export class HomeLife {
  private readonly repose: Repose;
  private readonly swim: Swim;
  private readonly lift: Lift;

  constructor(private readonly game: HomeGame) {
    this.repose = new Repose(game.repose);
    this.swim = new Swim(game.swim);
    this.lift = new Lift(game.lift);
  }

  /** Está sentado, tumbado, en la ducha o en el agua: manda esto y no el paso normal. */
  get busy(): boolean {
    return this.repose.busy || this.swim.busy || this.lift.busy;
  }

  /** Va en la cabina con las puertas cerradas. */
  get sealed(): boolean {
    return this.lift.sealed;
  }

  get riding(): boolean {
    return this.lift.busy;
  }

  /** El cuerpo ya no está donde estaba de pie. */
  get settled(): boolean {
    return this.repose.settled || this.swim.busy;
  }

  get swimming(): boolean {
    return this.swim.busy;
  }

  /** Sin ropa o a medio vestir: hay que pixelarlo. */
  get bare(): boolean {
    return this.repose.bare;
  }

  /** Está en la piscina y ya se ha mojado. */
  get drenched(): boolean {
    return this.swim.drenched;
  }

  /** La cadera, para que la siga la cámara. */
  get focus(): { x: number; z: number } {
    return this.swim.busy ? this.swim.focus : this.repose.focus;
  }

  /** Metros por segundo a los que nada. */
  get pace(): number {
    return this.swim.pace;
  }

  get dark(): number {
    return Math.max(this.repose.dark, this.lift.dark);
  }

  update(dt: number): void {
    if (this.swim.busy) this.swim.update(dt);
    else if (this.lift.busy) this.lift.update(dt);
    else this.repose.update(dt);
  }

  /** A pie: mira si ha caído al agua, y acaba de aclarar la imagen. */
  idle(dt: number, aloft: boolean): void {
    if (this.repose.dark > 0) this.repose.update(dt);
    this.lift.idle(dt);
    this.swim.watch(aloft);
  }

  /** La tecla de usar, ya en ello. */
  use(): void {
    if (this.swim.busy) this.swim.use();
    else if (!this.lift.busy) this.repose.use();
  }

  other(): void {
    this.repose.other();
  }

  /** Lo corta en seco. */
  drop(): void {
    this.repose.drop();
    this.swim.drop();
    this.lift.drop();
  }

  /** Lo que se puede hacer mientras tanto. */
  doing(): { use?: string; grab?: string; move?: string } {
    if (this.lift.busy) return {};
    if (!this.swim.busy) return this.repose.prompts();
    return this.swim.out ? { use: this.swim.out } : {};
  }

  /** Usa con el cuerpo un mueble de un piso. */
  rest(kind: RestKind, spot: Spot, screen: Spot | null): void {
    this.repose.begin(kind, spot, screen);
  }

  /** El mueble que tiene a mano, si está en una casa suya. */
  private near({ x, z, floor }: Body): { spot: Spot & { kind: Used }; site: string } | null {
    const villa = this.game.world.villaAt(x, z);
    if (!villa || !this.game.world.mine(villa.def.id)) return null;
    let best: (Spot & { kind: Used }) | null = null;
    let least = REACH_M;
    for (const spot of villa.spots) {
      const away = Math.hypot(spot.stand.x - x, spot.stand.z - z);
      if (spot.floor !== floor || away > least || !used(spot.kind) || (spot.kind === 'bar' && this.game.holding())) continue;
      least = away;
      best = spot as Spot & { kind: Used };
    }
    const site = this.game.siteOf(villa.def.id);
    return best && site ? { spot: best, site } : null;
  }

  prompt(at: Body): string | null {
    const trip = this.game.lifts.trip(at);
    if (trip) return trip === 'locked' ? 'Llamar al ascensor' : trip.to.floor > 0 ? 'Subir al ático' : 'Bajar al portal';
    const here = this.near(at);
    return here ? PROMPTS[here.spot.kind] : at.floor === 0 ? this.swim.prompt(at.x, at.z) : null;
  }

  /** Atiende la tecla de usar; devuelve si aquí había algo que hacer. */
  interact(at: Body): boolean {
    const trip = this.game.lifts.trip(at);
    if (trip) {
      if (trip === 'locked') this.game.note('Pide una llave que no tienes.');
      else this.lift.begin(trip);
      return true;
    }
    const here = this.near(at);
    if (!here) return at.floor === 0 && this.swim.enter();
    const { kind } = here.spot;
    if (rests(kind)) {
      const villa = this.game.world.villaAt(at.x, at.z)!;
      this.repose.begin(kind, here.spot, kind === 'sofa' ? villa.spots.find((s) => s.kind === 'tv' && s.floor === at.floor) ?? null : null);
      return true;
    }
    if (kind === 'bar') {
      const { game } = this;
      game.show({ name: 'Mueble bar', line: 'Hoy invitas tú.', tabs: game.cellar(), money: game.money, onClose: game.closed });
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
