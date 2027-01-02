import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { moodOf, pieceOf } from '../flats/catalog';
import { outlineOf, type Placed } from '../flats/decor';
import { shellOf, type Decor, type Draft, type Flats, type SavedFlats } from '../flats/flats';
import { listingOf, LISTINGS, TIERS, type Listing } from '../flats/listings';
import { areaOf, threshold } from '../flats/plan';
import { restNear, restsOf, type Rest } from '../flats/rests';
import { circleHitsPolygon } from '../core/geom';
import type { Wallet } from '../game/economy';
import type { Outfit } from '../render/outfit';
import type { Offer, ShopSpec } from '../ui/shop';
import type { Spot } from '../world/estates/villa';
import { Interior } from '../world/loft/interior';
import { Loft } from '../world/loft/loft';
import { Block } from '../world/structures';
import type { World } from '../world/world';
import { RESTS } from './homeLife';
import type { RestKind } from './repose';

/** Lo que una vivienda pide al juego. */
export interface HomeGame {
  world: World;
  scene: { add(o: THREE.Object3D): void; remove(o: THREE.Object3D): void };
  wallet: Wallet;
  at(): Vec2;
  /** Pone a quien juega de pie ahí, mirando hacia ese rumbo. */
  place(x: number, z: number, heading: number): void;
  /** Prepara en la gráfica algo que va a salir a escena. */
  compile(o: THREE.Object3D): Promise<unknown>;
  /** Por qué no puede entrar ahora. */
  barred(): string | null;
  show(spec: ShopSpec): void;
  /** Cierra el cartel abierto. */
  done(): void;
  note(text: string): void;
  relit(): void;
  /** Se sienta, se tumba o se ducha ahí. */
  rest(kind: RestKind, spot: Spot, screen: Spot | null): void;
  /** Ha comprado uno: puede ser su primer domicilio. */
  bought(): void;
  /** Abre el armario ante un espejo. */
  wardrobe(): void;
  /** Lo que sale en el ordenador del escritorio. */
  study(): ShopSpec;
  sound(what: 'open' | 'shut' | 'cash'): void;
}

/** A cuánto del portal se puede entrar. */
const DOOR_M = 1.7;
const USE_M = 0.75;
const FADE_S = 0.35;
/** Cada cuánto se mira que el bloque de verdad siga apartado: al moverse la ciudad puede volver a montarse. */
const CHECK_S = 0.5;
/** Cota de quien está en casa para la gente de la calle: muy por encima. */
export const ALOFT = 9;

type Trip = { to: Listing | null; stage: 'out' | 'wait' | 'in'; t: number; done: boolean };
type Thing = { item: Placed; use: 'wardrobe' | 'desk' };

/** Enlace entre las viviendas del jugador y la ciudad: entrar, salir y usar lo que hay dentro. */
export class HomeDesk {
  /** Lo que se tapa la pantalla, de 0 a 1. */
  dark = 0;
  interior: Interior | null = null;
  private stub: Block | null = null;
  private trip: Trip | null = null;
  private checkIn = 0;
  private items: readonly Placed[] = [];
  /** Sitios donde sentarse, tumbarse o ducharse; se miran la primera vez que hacen falta con estos muebles. */
  private rests: readonly Rest[] | null = null;

  constructor(readonly flats: Flats<Outfit>, private readonly game: HomeGame) {}

  /** Vivienda en la que se está, propia o de visita. */
  get here(): Listing | null {
    return this.interior?.loft.listing ?? null;
  }

  get busy(): boolean {
    return this.trip !== null;
  }

  /** Color, fuerza y alcance de la luz de la casa. */
  get glow(): { color: number; power: number; reach: number } | null {
    if (!this.interior) return null;
    const mood = moodOf(this.mood);
    const lamps = this.items.reduce((sum, o) => sum + (pieceOf(o.piece)!.light ?? 0), 0);
    return { color: mood.color, power: mood.power * (1 + Math.min(0.5, lamps * 0.08)), reach: 17 };
  }

  private mood = 'calida';

  /** Bajo techo; en la terraza se está al raso. */
  roofed(x: number, z: number): boolean {
    return this.interior?.loft.roofed(x, z) ?? false;
  }

  private doorNear({ x, z }: Vec2): Listing | null {
    return LISTINGS.find((l) => Math.hypot(l.door.x - x, l.door.z - z) < DOOR_M) ?? null;
  }

  // ------------------------------------------------------------------ calle

  prompt(at: Vec2): string | null {
    const l = this.doorNear(at);
    if (!l) return null;
    return this.flats.has(l.id) ? `Entrar en casa: ${l.name}` : `Ver el piso en venta: ${l.name}`;
  }

  /** Usa el portal que se tiene delante. */
  interact(at: Vec2): boolean {
    const l = this.doorNear(at);
    if (!l) return false;
    if (this.flats.has(l.id)) this.go(l);
    else this.game.show(this.sign(l));
    return true;
  }

  /** De visita: el cartel, para quedárselo. */
  offer(): void {
    if (this.here && !this.mine) this.game.show(this.sign(this.here));
  }

  /** El cartel del portal: verlo por dentro o comprarlo. */
  private sign(l: Listing): ShopSpec {
    const inside = this.here === l;
    const offers = (): Offer[] => [
      ...(inside ? [] : [{ id: 'ver', name: 'Verlo por dentro', image: '', price: 0, verb: 'Subir a verlo', text: `${l.text} Se enseña sin compromiso, con los muebles que trae.`, run: () => this.climb(l) }]),
      this.flats.has(l.id) ? inside ? { id: 'mio', name: l.name, image: '', price: 0, tag: 'Tuyo', verb: 'Quedarte', text: 'Ya es tuyo: puedes dormir, cambiarte y decorarlo.', run: () => { this.game.done(); return ''; } } : { id: 'mio', name: 'Entrar', image: '', price: 0, tag: 'Tuyo', verb: 'Entrar en casa', text: 'Ya es tuyo.', run: () => this.climb(l) }
        : { id: 'comprar', name: 'Comprarlo', image: '', price: l.price, verb: 'Comprar', text: `${TIERS[l.tier]}, ${Math.round(areaOf(l.plan))} m² en la planta ${l.floor}.${l.garage ? ' Con garaje: te dejan el coche en la puerta.' : ''}`, ...(this.game.wallet.canAfford(l.price) ? {} : { blocked: 'No te llega' }), run: () => this.buy(l) ?? 'No te llega.' },
    ];
    return { name: 'Se vende', line: `${l.name}, ${l.street}.`, sign: { board: 0x2f5d50, trim: 0xd8b45a, ink: '#f5efdc', font: 'serif' }, money: () => this.game.wallet.balance, tabs: [{ title: 'El piso', empty: '', offers }] };
  }
  /** A dónde se va al cerrar el cartel. */
  private leaveShop: Listing | null = null;
  private climb(l: Listing): string {
    this.leaveShop = l;
    this.game.done();
    return '';
  }

  /** Lo compra, aquí o por el móvil. Devuelve lo que se cuenta, o nada si no llega. */
  buy(l: Listing): string | null {
    const { wallet } = this.game;
    const paid = this.flats.buy(l, (n) => {
      wallet.concept = l.name;
      return wallet.spend(n);
    });
    if (!paid) return null;
    if (this.here === l) this.flats.inside = l.id;
    this.game.bought();
    this.game.sound('cash');
    return this.here === l ? `${l.name} es tuyo.` : `${l.name} es tuyo. Ya puedes entrar por el portal.`;
  }

  /** ¿Está en casa, o en la puerta, de una vivienda propia con garaje? Ahí traen el coche sin cobrar. */
  get parks(): boolean {
    const at = this.game.at();
    const l = this.here ?? this.doorNear(at);
    return l !== null && l.garage === true && this.flats.has(l.id);
  }

  /** Viviendas propias, para el mapa. Se rehace solo cuando cambian. */
  private marked: readonly (Vec2 & { name: string; kind: 'flat'; note: string })[] = [];
  get marks(): readonly (Vec2 & { name: string; kind: 'flat'; note: string })[] {
    const { owned } = this.flats;
    if (owned.length !== this.marked.length || owned.some((l, i) => l.name !== this.marked[i]!.name)) this.marked = owned.map((l) => ({ x: l.door.x, z: l.door.z, name: l.name, kind: 'flat', note: 'Piso' }));
    return this.marked;
  }

  // ------------------------------------------------------------ entrar y salir

  /** Sube a una vivienda o, con `null`, baja a la calle. */
  go(to: Listing | null): void {
    if (this.trip) return;
    const why = to ? this.game.barred() : null;
    if (why) {
      this.game.note(why);
      return;
    }
    this.game.sound('open');
    this.trip = { to, stage: 'out', t: 0, done: false };
  }

  /** Ya en casa, sin fundido: al abrir la partida. */
  arrive(l: Listing): void {
    this.move(l);
  }

  private move(to: Listing | null): boolean {
    const from = this.here;
    this.drop();
    if (!to) {
      if (from) this.game.place(from.door.x, from.door.z, from.door.face + Math.PI);
      return true;
    }
    const own = this.game.world.blockOf(to.block);
    if (!own) return false;
    const def = own.plot;
    const loft = new Loft(to, def, shellOf(to));
    const decor = this.flats.decorOf(to);
    this.interior = new Interior(this.game.world.mats, loft, (room) => decor.looks[room]!, decor.items);
    own.gone = true;
    own.setHidden(false);
    this.stub = new Block(this.game.world.mats, { ...def, y1: loft.y - 0.1, flats: { ...def.flats!, floors: to.floor, cut: true } });
    this.game.scene.add(this.stub.root);
    this.game.scene.add(this.interior.root);
    this.game.world.loft = loft;
    this.settle(decor);
    this.flats.inside = this.flats.has(to.id) ? to.id : null;
    const at = threshold(to.plan);
    const p = loft.toWorld(at.x, at.z);
    const q = loft.toWorld(at.x + at.dx, at.z + at.dz);
    this.game.place(p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z));
    this.game.relit();
    return true;
  }

  /** Deja la vivienda sin más y devuelve el bloque a su sitio. */
  drop(): void {
    const { interior, stub } = this;
    if (!interior) return;
    const own = this.game.world.blockOf(interior.loft.listing.block);
    if (own) {
      own.gone = false;
      own.setHidden(false);
    }
    this.game.scene.remove(interior.root);
    interior.dispose();
    if (stub) {
      this.game.scene.remove(stub.root);
      stub.root.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose(); });
    }
    this.interior = null;
    this.stub = null;
    this.game.world.loft = null;
    this.flats.inside = null;
    this.items = [];
    this.rests = null;
    this.game.relit();
  }

  /** Pone en la casa los muebles y la luz de una decoración. */
  private settle(decor: Decor): void {
    this.items = decor.items;
    this.mood = decor.mood;
    this.interior!.loft.furnish(decor.items);
    this.rests = null;
  }

  /** Enseña una reforma a medias. */
  preview(draft: Draft, walls = false): void {
    const { interior } = this;
    if (!interior) return;
    if (walls) interior.paint((room) => draft.decor.looks[room]!);
    interior.loosen(draft.items);
    this.settle(draft.decor);
    this.game.relit();
  }

  /** Vuelve a como está de verdad. */
  refresh(): void {
    const { interior, here } = this;
    if (!interior || !here) return;
    const decor = this.flats.decorOf(here);
    interior.paint((room) => decor.looks[room]!);
    interior.furnish(decor.items);
    this.settle(decor);
    // Puede haberse quedado dentro de un mueble.
    const at = this.game.at();
    if (interior.loft.touches(at.x, at.z, 0.24)) {
      const t = threshold(here.plan);
      const p = interior.loft.toWorld(t.x, t.z);
      this.game.place(p.x, p.z, interior.loft.angle);
    }
    this.game.relit();
  }

  // ---------------------------------------------------------------- en casa

  /** El armario o el escritorio que se tiene a mano. */
  private thing(at: Vec2): Thing | null {
    const { interior } = this;
    if (!interior) return null;
    const p = interior.loft.toPlan(at.x, at.z);
    let best: { spot: Thing; far: number } | null = null;
    for (const item of this.items) {
      const piece = pieceOf(item.piece)!;
      if (piece.use !== 'wardrobe' && piece.use !== 'desk') continue;
      if (!circleHitsPolygon(p.x, p.z, USE_M, outlineOf(item, piece)) || interior.loft.shell.plan.rooms.some((r) => inRoom(r, p) !== inRoom(r, item))) continue;
      const far = Math.hypot(item.x - p.x, item.z - p.z);
      if (!best || far < best.far) best = { spot: { item, use: piece.use }, far };
    }
    return best?.spot ?? null;
  }

  /** A cuánto está de la puerta, o infinito si no la tiene a mano. */
  toDoor(at: Vec2): number {
    const { interior } = this;
    if (!interior) return Infinity;
    const p = interior.loft.toPlan(at.x, at.z);
    const t = threshold(interior.loft.listing.plan);
    const far = Math.hypot(p.x - t.x, p.z - t.z);
    return far < 1 ? far : Infinity;
  }

  /** El asiento, la cama o la ducha que se tiene a mano. */
  private seat(at: Vec2): Rest | null {
    const { interior } = this;
    if (!interior) return null;
    this.rests ??= restsOf(interior.loft.shell, this.items);
    const near = restNear(this.rests, interior.loft.shell, interior.loft.toPlan(at.x, at.z));
    if (near && this.taken && Math.hypot(near.rest.at.x - this.taken.x, near.rest.at.z - this.taken.z) < 0.55) return null;
    return near && near.far < this.toDoor(at) ? near.rest : null;
  }

  /** Asientos de esta casa en los que cabe una visita. */
  get chairs(): readonly Rest[] {
    if (!this.interior) return [];
    this.rests ??= restsOf(this.interior.loft.shell, this.items);
    return this.rests.filter((r) => (r.use === 'sofa' || r.use === 'seat') && r.item.piece !== 'taburete' && r.item.piece !== 'tumbona');
  }

  /** Muebles que hay puestos. */
  get furniture(): readonly Placed[] {
    return this.items;
  }

  /** Sitio ocupado por una visita. */
  taken: Vec2 | null = null;

  private settleIn(rest: Rest): void {
    if (rest.use === 'bed' && !rest.clear) {
      this.game.note('Deja sitio a un lado de la cama para poder tumbarte.');
      return;
    }
    const { loft } = this.interior!;
    const { screen, cabin, tub, at } = rest;
    const use = tub ? 'bath' : rest.use;
    const spot = (kind: Spot['kind'], p: Vec2 & { y: number }, stand: Vec2, face: number, size?: Spot['size']): Spot => ({ kind, floor: 0, at: { ...loft.toWorld(p.x, p.z), y: loft.y + p.y }, stand: loft.toWorld(stand.x, stand.z), face: loft.angle + face, ...(size ? { size } : {}) });
    this.game.rest(use, spot(use, at, rest.stand, rest.face, cabin ?? tub ?? undefined), screen && spot('tv', screen, screen, screen.face, { w: screen.w, h: screen.h, d: 0 }));
  }

  /** Qué se puede hacer con la tecla de usar. */
  promptIn(at: Vec2): string | null {
    const thing = this.mine ? this.thing(at) : null;
    if (thing) return { wardrobe: 'Abrir el armario', desk: 'Usar el ordenador' }[thing.use];
    const rest = this.mine ? this.seat(at) : null;
    if (rest) return RESTS[rest.tub ? 'bath' : rest.use];
    if (this.toDoor(at) < Infinity) return this.here?.plan.entry.lift ? 'Bajar a la calle' : 'Salir a la calle';
    return null;
  }

  get mine(): boolean {
    return this.here !== null && this.flats.has(this.here.id);
  }

  use(at: Vec2): void {
    if (this.trip) return;
    const thing = this.mine ? this.thing(at) : null;
    const rest = this.mine && !thing ? this.seat(at) : null;
    if (thing?.use === 'wardrobe') this.game.wardrobe();
    else if (thing) this.game.show(this.game.study());
    else if (rest) this.settleIn(rest);
    else if (this.toDoor(at) < Infinity) this.go(null);
  }

  /** Se llama al cerrar cualquier cartel de los que abre una casa. */
  closed(): void {
    const to = this.leaveShop;
    this.leaveShop = null;
    if (to) this.go(to);
  }

  // ------------------------------------------------------------------ bucle

  update(dt: number): void {
    this.updateTrip(dt);
    if (!this.interior) return;
    this.checkIn -= dt;
    if (this.checkIn > 0) return;
    this.checkIn = CHECK_S;
    const own = this.game.world.blockOf(this.interior.loft.listing.block);
    if (own && !own.gone) {
      own.gone = true;
      own.setHidden(false);
    }
  }

  private updateTrip(dt: number): void {
    const { trip } = this;
    if (!trip) return;
    trip.t += dt;
    if (trip.stage === 'out') {
      this.dark = Math.min(1, trip.t / FADE_S);
      if (this.dark < 1) return;
      if (!this.move(trip.to)) this.game.note('Ahora no se puede subir.');
      trip.stage = 'wait';
      trip.t = 0;
      const made = this.interior?.root;
      const ready = (): void => { trip.done = true; };
      if (made) this.game.compile(made).then(ready, ready);
      else ready();
    } else if (trip.stage === 'wait') {
      // Un par de fotogramas para que la cámara y las sombras se asienten.
      if ((!trip.done || trip.t < 0.25) && trip.t < 5) return;
      trip.stage = 'in';
      trip.t = 0;
      this.game.sound('shut');
    } else {
      this.dark = Math.max(0, 1 - trip.t / FADE_S);
      if (this.dark === 0) this.trip = null;
    }
  }

  /** Corta los muros que estorban; devuelve si hay que rehacer las sombras. */
  view(solid: boolean, camera: THREE.Vector3, focus: Vec2): boolean {
    if (!this.interior) return false;
    return solid ? this.interior.showSolid() : this.interior.cutaway(focus.x, focus.z, camera);
  }

  /** El sitio de la calle que se guarda estando en casa. */
  get doorstep(): Vec2 | null {
    return this.here ? { x: this.here.door.x, z: this.here.door.z } : null;
  }

}

/** En qué piso estaba al guardar. */
export function wakingIn(saved: Pick<SavedFlats, 'inside' | 'homes'> | undefined): Listing | null {
  const id = saved?.inside;
  return id && saved.homes.some((h) => h.id === id) ? listingOf(id) ?? null : null;
}

const inRoom = (r: { x0: number; x1: number; z0: number; z1: number }, p: Vec2): boolean => p.x >= r.x0 && p.x < r.x1 && p.z >= r.z0 && p.z < r.z1;
