import type { Vec2 } from '../core/geom';
import { priceOf, typeOf, type EstateSite } from '../estate/catalog';
import { Estate } from '../estate/estate';
import { freeBay, type Bay } from '../estate/stalls';
import type { Wallet } from '../game/economy';
import type { Vehicle } from '../game/vehicle';
import type { OwnCar } from '../ui/counters';
import { estateSale, keyScreen } from '../ui/estateScreen';
import type { ShopSign, ShopSpec } from '../ui/shop';
import { localToWorld, type BuildingDef } from '../world/building';
import { toGate } from '../world/gates';
import { inHall, toHall } from '../world/halls';
import { aisleOf, baysOf, cabinetAt, stallsIn, vadoOf } from '../world/lockups';
import { DOOR_WIDTH, doorOf } from '../world/shops';
import type { World } from '../world/world';
import type { GateDef } from '../world/gates';
import type { HallDef, ZoneDef } from '../world/zone';

/** Lo que el llavero pide al juego. */
export interface KeysGame {
  world: Pick<World, 'unlock'> & { zone: Pick<ZoneDef, 'halls' | 'buildings' | 'villas' | 'gates'> };
  wallet: Wallet;
  cars(): readonly OwnCar[];
  /** Por qué no se puede guardar ese coche ahora mismo, o nada. */
  barred(car: Vehicle): string | null;
  /** ¿Hay sitio para un coche ahí? */
  room(at: Vec2): boolean;
  /** Deja el coche aparcado ahí. */
  park(car: Vehicle, bay: Bay): void;
  /** Baja al jugador del que lleva; si no hay sitio para abrir, aparece en `aisle`. */
  alight(aisle: Vec2): void;
  image(own: OwnCar): string;
  show(spec: ShopSpec): void;
  closed(): void;
  note(text: string): void;
  tell(from: string, text: string): void;
  sound(what: 'cash' | 'keys'): void;
  /** Ha cambiado de quién es una puerta. */
  changed(): void;
}

/** `live`: es donde vive. */
export type EstateMark = Vec2 & { id: string; name: string; note: string; kind: 'home' | 'lockup'; live: boolean };

const LOOK_S = 0.5;
/** A cuánto de la puerta se lee el cartel, y a cuánto se llega al cajetín. */
const SIGN_M = 2.6;
const REACH_M = 1.05;
const STOPPED = 0.35;
const AGENCY = 'Gestoría Encina';

const signOf = ({ look }: HallDef): ShopSign => ({ board: look.board, trim: look.trim, ink: look.ink, font: look.font });

/**
 * Las llaves del jugador: único punto de contacto entre sus garajes y casas y el juego. Dice qué puertas se le abren,
 * guarda y saca coches y atiende los carteles de «se vende».
 */
export class Keys {
  readonly estate: Estate;
  /** Garajes: los sueltos y los que van con una casa, que se llaman como ella. */
  private readonly halls = new Map<string, HallDef>();
  private lookIn = 0;

  constructor(sites: readonly EstateSite[], private readonly houses: ReadonlyMap<string, number>, private readonly game: KeysGame, private readonly upstairs: ReadonlyMap<string, number> = new Map()) {
    const { zone } = game.world;
    for (const hall of zone.halls ?? []) if (stallsIn(hall)) this.halls.set(stallsIn(hall)!.id, hall);
    this.estate = new Estate(sites.filter((s) => (s.class === 'lockup' ? this.halls.has(s.id) : this.house(s.id) !== undefined)));
  }

  /** La casa en la que se vive: el ático, si `house` es solo su portal. */
  private lived(id: string): BuildingDef | undefined {
    const up = this.upstairs.get(id);
    return up === undefined ? this.house(id) : this.game.world.zone.villas?.find((b) => b.id === up);
  }

  /** Abre al jugador lo que es suyo. Al comprar y al cargar una partida. */
  dress(): void {
    this.game.world.unlock(new Set(this.estate.deeds.map(({ site }) => (site.class === 'lockup' ? [site.id] : [site.id, this.houses.get(site.id)!, ...(this.upstairs.has(site.id) ? [this.upstairs.get(site.id)!] : [])])).flat()));
    this.game.changed();
    this.chart();
  }

  /** Se rehace solo al comprar o mudarse: el minimapa la pide en cada fotograma. */
  private shown: EstateMark[] = [];
  private chart(): void {
    const { estate } = this;
    this.shown = estate.deeds.map(({ site }) => ({ ...this.door(site.id)!, id: site.id, name: estate.domicile === site ? 'Tu casa' : site.name, note: estate.domicile === site ? site.name : typeOf(site).name, kind: site.class, live: estate.domicile === site }));
  }

  bays(lockup: string): Bay[] {
    const hall = this.halls.get(lockup);
    return hall ? baysOf(hall) : [];
  }

  /** Punto de la acera ante la puerta. */
  door(id: string): Vec2 | null {
    // En una finca se llama a la cancela: la puerta de la casa queda dentro.
    const gate = this.gates(id).find((g) => g.kind === 'foot');
    if (gate) return { x: gate.x + Math.sin(gate.angle) * 1.2, z: gate.z + Math.cos(gate.angle) * 1.2 };
    const hall = this.halls.get(id);
    if (hall) return { x: hall.x + Math.sin(hall.angle) * 1.5, z: hall.z + Math.cos(hall.angle) * 1.5 };
    const def = this.house(id);
    if (!def) return null;
    const out = def.doorSide === 'zmax' ? 1 : -1;
    return localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, (out > 0 ? def.z0 + def.d : def.z0) + out * 0.9);
  }

  private house(id: string): BuildingDef | undefined {
    const { buildings, villas = [] } = this.game.world.zone;
    return [...buildings, ...villas].find((b) => b.id === this.houses.get(id));
  }

  private gates(id: string): readonly GateDef[] {
    return (this.game.world.zone.gates ?? []).filter((g) => g.site === id);
  }

  /** Donde se aparece en una casa suya: nada más entrar, o ante la puerta. */
  hall(id: string): (Vec2 & { floor: number }) | null {
    const def = this.lived(id);
    if (!def || !this.estate.owns(id)) return null;
    const lift = def.villa?.spots.find((s) => s.kind === 'lift');
    if (lift) return { ...localToWorld(def, def.x0 + lift.x, def.z0 + lift.z), floor: lift.floor };
    const out = def.doorSide === 'zmax' ? 1 : -1;
    return { ...localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, (out > 0 ? def.z0 + def.d : def.z0) - out * 1.6), floor: 0 };
  }

  /** Propiedad que es esa casa. */
  siteOf(house: number): string | undefined {
    return this.estate.sites.find((s) => this.houses.get(s.id) === house || this.upstairs.get(s.id) === house)?.id;
  }

  /** Lo que sale en los mapas: su domicilio y sus garajes. */
  marks(): readonly EstateMark[] {
    return this.shown;
  }

  stored(lockup: string): OwnCar[] {
    return this.game.cars().filter((o) => o.lockup === lockup);
  }

  /** Cada medio segundo: un coche que ya no está en su plaza, porque se ha salido con él o se lo ha llevado la grúa, deja de contar como guardado. */
  update(dt: number): void {
    this.lookIn -= dt;
    if (this.lookIn > 0) return;
    this.lookIn = LOOK_S;
    for (const own of this.game.cars()) {
      if (own.lockup === undefined) continue;
      const hall = this.halls.get(own.lockup);
      if (!hall || own.car.occupied || own.car.wrecked || !inHall(hall, own.car.x, own.car.z)) delete own.lockup;
    }
  }

  // ------------------------------------------------------------------ coches

  private lockupAt({ x, z }: Vec2): { site: EstateSite; hall: HallDef } | null {
    for (const { site } of this.estate.deeds) {
      const hall = this.halls.get(site.id);
      if (hall && inHall(hall, x, z)) return { site, hall };
    }
    return null;
  }

  /** Por qué no se guarda, o la plaza que le toca. */
  private bayFor(car: Vehicle, { site, hall }: { site: EstateSite; hall: HallDef }): Bay | string {
    if (!this.game.cars().some((o) => o.car === car)) return 'No está a tu nombre: aquí no se queda.';
    const why = this.game.barred(car);
    if (why) return why;
    return freeBay(baysOf(hall), this.game.cars().filter((o) => o.car !== car && o.lockup === site.id).map((o) => o.car), car) ?? 'No queda ninguna plaza libre.';
  }

  /** Lo que dice la tecla de bajar cuando se está al volante dentro de un garaje propio. */
  seated(car: Vehicle): string | null {
    const here = this.lockupAt(car);
    return here && typeof this.bayFor(car, here) !== 'string' ? 'Guardar y bajar' : null;
  }

  /** Aparca en una plaza el coche que lleva y lo baja. Si no se puede, dice por qué y lo deja como estaba. */
  stow(car: Vehicle): boolean {
    const here = this.lockupAt(car);
    if (!here || Math.abs(car.speed) > STOPPED) return false;
    const bay = this.bayFor(car, here);
    if (typeof bay === 'string') {
      this.game.note(bay);
      return false;
    }
    this.game.park(car, bay);
    this.game.alight(aisleOf(here.hall));
    this.game.cars().find((o) => o.car === car)!.lockup = here.site.id;
    this.game.sound('keys');
    this.game.note(`Guardado en ${here.site.name}.`);
    return true;
  }

  private cabinet({ site, hall }: { site: EstateSite; hall: HallDef }): void {
    const { game } = this;
    const vado = vadoOf(hall);
    game.show(keyScreen(site, {
      money: () => game.wallet.balance, close: game.closed, cars: () => this.stored(site.id), image: game.image,
      barred: () => (game.room(vado) ? null : 'Hay algo en el vado'),
      take: (own) => {
        if (own.lockup !== site.id || !game.room(vado)) return 'Ahora no puede ser.';
        delete own.lockup;
        game.park(own.car, vado);
        game.sound('keys');
        return 'Te espera en la puerta.';
      },
    }, signOf(hall)));
  }

  // ------------------------------------------------------------------ a pie

  /** Casa en venta detrás de esa puerta cerrada. */
  private onSale(house: number | undefined): EstateSite | null {
    return house === undefined ? null : this.estate.sites.find((s) => this.houses.get(s.id) === house && !this.estate.owns(s.id)) ?? null;
  }

  private here(at: Vec2): { what: 'sale'; site: EstateSite; hall?: HallDef } | { what: 'keys'; site: EstateSite; hall: HallDef } | { what: 'move'; site: EstateSite } | null {
    for (const gate of this.game.world.zone.gates ?? []) {
      if (Math.abs(gate.x - at.x) > 9 || Math.abs(gate.z - at.z) > 9 || this.estate.owns(gate.site)) continue;
      const p = toGate(gate, at);
      if (p.z > 0 && p.z < SIGN_M && Math.abs(p.x) < gate.w / 2 + 0.8) return { what: 'sale', site: this.estate.sites.find((s) => s.id === gate.site)! };
    }
    for (const [id, hall] of this.halls) {
      if (Math.abs(hall.x - at.x) > 24 || Math.abs(hall.z - at.z) > 24) continue;
      const site = this.estate.sites.find((s) => s.id === id)!;
      const p = toHall(hall, at.x, at.z);
      if (this.estate.owns(id)) {
        const box = cabinetAt(hall);
        if (inHall(hall, at.x, at.z) && Math.hypot(box.x - p.x, box.z - p.z) < REACH_M) return { what: 'keys', site, hall };
      } else if (site.class === 'lockup' && p.z > 0 && p.z < SIGN_M && Math.abs(p.x - (hall.door ?? 0)) < (hall.gate ?? 4) / 2 + 0.6) return { what: 'sale', site, hall };
    }
    // En la puerta de una casa suya que no es en la que vive.
    for (const door of this.shown) {
      if (door.kind === 'home' && !door.live && Math.hypot(door.x - at.x, door.z - at.z) < 1.5) return { what: 'move', site: this.estate.of(door.id)!.site };
    }
    return null;
  }

  /** `locked` es la casa cerrada que tiene delante, si la hay. */
  prompt(at: Vec2, locked?: number): string | null {
    const home = this.onSale(locked);
    if (home) return `${home.name} · se vende por ${priceOf(home).toLocaleString('es-ES')} €`;
    const here = this.here(at);
    if (!here) return null;
    return here.what === 'sale' ? `${here.site.class === 'lockup' ? 'Garaje' : here.site.name} en venta · ${priceOf(here.site).toLocaleString('es-ES')} €` : here.what === 'move' ? 'Mudarte a esta casa' : 'Ver las llaves de los coches';
  }

  /** Atiende la tecla de usar; devuelve si aquí había algo que hacer. `force` fuerza la cerradura que tiene delante. */
  interact(at: Vec2, locked?: number, force?: () => void): boolean {
    const home = this.onSale(locked);
    if (home) {
      this.offer(home, undefined, force);
      return true;
    }
    const here = this.here(at);
    if (!here) return false;
    if (here.what === 'sale') this.offer(here.site, here.hall);
    else if (here.what === 'keys') this.cabinet(here);
    else this.settle(here.site.id);
    return true;
  }

  /** Cambia de domicilio. */
  settle(id: string): boolean {
    if (!this.estate.settle(id)) return false;
    this.game.changed();
    this.chart();
    this.game.note(`Desde hoy vives en ${this.estate.domicile!.name}.`);
    return true;
  }

  private offer(site: EstateSite, hall?: HallDef, force?: () => void): void {
    const { game, estate } = this;
    game.show(estateSale(site, estate.refusal(site, game.wallet), {
      money: () => game.wallet.balance, close: game.closed,
      buy: () => {
        game.wallet.concept = `Compra · ${site.name}`;
        const deed = estate.buy(site, game.wallet);
        game.wallet.concept = '';
        if (!deed) return 'No ha podido ser.';
        game.sound('cash');
        this.dress();
        // El cartel ya no dice lo mismo: se vuelve a la calle, con la puerta abierta.
        game.closed();
        game.tell(AGENCY, site.class === 'lockup' ? `${site.name}: ya es tuyo. Entra con un coche a tu nombre y guárdalo.` : `${site.name}: escriturada a tu nombre.${estate.domicile === site ? ' Te hemos puesto ahí el domicilio.' : ''}`);
        return 'Es tuya.';
      },
      ...(force ? { force: () => { game.closed(); force(); } } : {}),
    }, hall && signOf(hall)));
  }
}
