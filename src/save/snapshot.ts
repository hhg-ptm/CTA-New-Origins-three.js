import { goodById } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import type { Flats } from '../flats/flats';
import type { Estate } from '../estate/estate';
import type { Armoury } from '../game/armoury';
import type { Cargo } from '../game/cargo';
import type { CarOrders } from '../game/carOrders';
import { CAR_MODELS, type CarKind } from '../game/carModels';
import type { SavedCorners } from '../game/cornerMemory';
import type { CrimeKind, CrimeTracker } from '../game/crime';
import type { Wallet } from '../game/economy';
import type { GroundWeapons } from '../game/groundWeapons';
import type { Inventory, InventorySlot } from '../game/inventory';
import type { Slots } from '../game/loadout';
import type { Rummaged, Swag } from '../game/loot';
import type { Manhunt } from '../game/manhunt';
import type { Crowd } from '../game/mind';
import type { Inbox, Ledger } from '../game/phone';
import type { Story } from '../game/story';
import { stock, type Tuning } from '../game/tuning';
import type { Vehicle } from '../game/vehicle';
import { ammoById, weaponById, type Arsenal, type WeaponRegistry } from '../game/weapons';
import type { Weather } from '../game/weather';
import type { Outfit } from '../render/outfit';
import type { Closet, OwnCar } from '../ui/counters';
import { VERSION, type SavedCar, type SavedSlot, type SaveGame } from './format';

/** Las piezas del juego que tienen algo que guardar. */
export interface Parts {
  inventory: Inventory;
  slots: Slots;
  arsenal: Arsenal;
  registry: WeaponRegistry;
  wallet: Wallet;
  ledger: Ledger;
  inbox: Inbox;
  crime: CrimeTracker;
  hunt: Manhunt;
  story: Story;
  swag: Swag;
  rummaged: Rummaged;
  orders: CarOrders;
  weather: Weather;
  clock: { hour: number };
  closet: Closet;
  crowd: Pick<Crowd, 'corners' | 'save' | 'load'>;
  cargo: Cargo;
  /** Alijos vaciados, con el arma que tenían. */
  taken: Map<string, string>;
  ground: GroundWeapons;
  empire: Empire;
  /** Viviendas. Sin ellas, la partida no las nombra. */
  flats?: Flats<Outfit>;
  /** Garajes y casas. */
  estate: Estate;
  /** Armeros de las casas. */
  armoury?: Armoury;
  /** Segundos de juego, para lo que caduca. */
  played(): number;
}

/** Cómo está el jugador y lo que tiene a medias: eso solo lo sabe el juego entero. */
export interface Now {
  place: { x: number; z: number; state: 'up' | 'down' | 'custody' };
  health: number;
  /** El que lleva, si lleva alguno. */
  driven: Vehicle | null;
  own: readonly OwnCar[];
  /** Ajenos que se guardan: el robado que usaba y los que tienen algo dentro. */
  others: readonly Vehicle[];
  tagOf(car: Vehicle): string;
  coming: readonly string[];
  towing: readonly Vehicle[];
  doctor: boolean;
  plates: number;
  /** Lo que debería si devolviera ahora el coche de prueba. */
  owed: number;
}

const round = (n: number): number => Math.round(n * 100) / 100;
/** Lo que no es un valor suelto no se guarda: no hay nada así, pero una partida rota no se puede abrir. */
const packSlot = ({ item, qty, meta }: InventorySlot): SavedSlot => ({ id: item.id, qty, meta: meta ? Object.fromEntries(Object.entries(meta).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v))) as SavedSlot['meta'] : null });
/** Un artículo que ya no existe en el juego se pierde, y nada más. */
function openSlot({ id, qty, meta }: SavedSlot): InventorySlot | null {
  const item = weaponById(id) ?? ammoById(id) ?? goodById(id) ?? null;
  return item && { item, qty: item.stackable ? qty : 1, ...(meta ? { meta } : {}) };
}
const openSlots = (slots: readonly SavedSlot[]): InventorySlot[] => slots.flatMap((s) => openSlot(s) ?? []);

const SOLD_BACK: CarKind = 'compact-car';
export const kindOf = ({ kind }: Pick<SavedCar, 'kind'>): CarKind => (kind in CAR_MODELS ? (kind as CarKind) : SOLD_BACK);

/** La partida tal como está ahora. */
export function capture(g: Parts, now: Now, at: number): SaveGame {
  const pack = (car: Vehicle, own?: OwnCar): SavedCar => {
    const load = g.cargo.of(car);
    return {
      own: own !== undefined, kind: car.kind, name: own?.name ?? '', price: own?.price ?? 0, plate: own?.plate ?? null, tuning: car.tuning && { ...car.tuning }, paint: car.colour,
      x: round(car.x), z: round(car.z), heading: round(car.heading), home: own ? { x: own.home.x, z: own.home.z, heading: own.home.heading } : { x: round(car.x), z: round(car.z), heading: round(car.heading) },
      health: round(Math.max(0, Math.min(100, car.health))), flat: [...car.flat], wrecked: car.wrecked || car.fuse >= 0, tag: now.tagOf(car),
      load: load && (load.cash > 0 || load.goods.length > 0 || load.slots.length > 0) ? { cash: load.cash, goods: load.goods.map(({ name, value }) => ({ name, value })), slots: load.slots.map(packSlot) } : null,
      lockup: own?.lockup ?? null,
    };
  };
  const all = [...now.own.map((o) => o.car), ...now.others];
  const played = g.played();
  return {
    version: VERSION, at,
    place: { x: round(now.place.x), z: round(now.place.z), state: now.place.state, car: now.driven ? all.indexOf(now.driven) : -1 },
    health: round(now.health),
    hour: round(g.clock.hour) % 24,
    weather: { sky: g.weather.sky, cloud: round(g.weather.cloud), rain: round(g.weather.rain), wet: round(g.weather.wet) },
    money: Math.max(0, g.wallet.balance - now.owed),
    moves: g.ledger.moves.map((m) => ({ ...m })),
    look: { outfit: JSON.parse(JSON.stringify(g.closet.outfit)) as SaveGame['look']['outfit'], owned: [...g.closet.owned] },
    arms: { items: g.inventory.items().map(packSlot), rounds: g.arsenal.magazines(), short: [...g.slots.at.short], long: [...g.slots.at.long], held: g.arsenal.equippedId, licences: g.registry.save() },
    taken: [...g.taken].map((pair) => [...pair]),
    dropped: g.ground.list.slice(-40).map(({ slot, x, y, z, floor }) => ({ slot: packSlot(slot), x: round(x), y: round(y), z: round(z), floor })),
    cars: [...now.own.map((o) => pack(o.car, o)), ...now.others.map((car) => pack(car))],
    deals: {
      reserved: g.orders.list.map(({ sale, paid }) => ({ id: sale.id, paid })), coming: [...now.coming],
      towing: now.towing.map((car) => now.own.findIndex((o) => o.car === car)).filter((i) => i >= 0), doctor: now.doctor, plates: now.plates,
    },
    story: g.story.save(),
    corners: { known: g.crowd.corners.sites.filter((s) => s.known).map((s) => s.def.id), memory: JSON.parse(JSON.stringify(g.crowd.corners.save())) as SaveGame['corners']['memory'] },
    people: g.crowd.save(),
    swag: g.swag.items.map(({ name, value }) => ({ name, value })),
    searched: g.rummaged.save(played),
    police: {
      heat: round(g.crime.heat), charges: [...g.crime.charges], warrant: Math.round(g.hunt.warrant), known: g.hunt.description && { ...g.hunt.description },
      records: g.crime.records.slice(-20).map(({ atSec, ...r }) => ({ ...r, x: round(r.x), z: round(r.z), ago: Math.round(played - atSec) })),
    },
    chats: g.inbox.threads.map(({ from, unread, texts }) => ({ from, unread, texts: texts.map((t) => ({ ...t })) })),
    empire: g.empire.save(),
    estate: g.estate.save(),
    armoury: (g.armoury?.all() ?? []).map(({ site, slots }) => ({ site, slots: slots.map(packSlot) })),
    flats: g.flats?.save(),
  };
}

/** Pone lo que no depende de la calle. Se llama con las piezas recién hechas, antes de montar los coches. */
export function restore(g: Parts, save: SaveGame): void {
  const played = g.played();
  g.clock.hour = save.hour % 24;
  g.weather.load(save.weather);
  g.wallet.balance = Math.round(save.money);
  g.ledger.moves = save.moves;
  g.closet.outfit = save.look.outfit as unknown as Outfit;
  for (const id of save.look.owned) g.closet.owned.add(id);
  g.registry.load(save.arms.licences);
  // Los huecos antes que las armas: cada una vuelve al suyo.
  for (const reach of ['short', 'long'] as const) g.slots.at[reach].forEach((_, i, row) => { row[i] = save.arms[reach][i] ?? null; });
  for (const { item, qty, meta } of openSlots(save.arms.items)) g.inventory.add(item, Math.min(qty, g.inventory.room(item)), meta);
  g.arsenal.refill(save.arms.rounds);
  g.arsenal.equippedId = save.arms.held;
  g.arsenal.prune(g.inventory);
  g.slots.sync(g.inventory);
  for (const [spawn, weapon] of save.taken) if (spawn && weapon) g.taken.set(spawn, weapon);
  for (const { slot, ...at } of save.dropped) {
    const one = openSlot(slot);
    if (one) g.ground.put({ slot: one, ...at });
  }
  for (const { id, paid } of save.deals.reserved) g.orders.resume(id, paid);
  const { known, memory } = save.corners;
  const corners = Object.fromEntries(Object.entries(memory.corners).map(([id, c]) => [id, { ...c, deeds: c.deeds.map(({ seat, ...d }) => ({ ...d, ...(seat === null ? {} : { seat }) })) }]));
  g.crowd.corners.load(known, { ...memory, corners } as unknown as SavedCorners);
  g.crowd.load(save.people);
  g.story.load(save.story);
  g.swag.items = save.swag;
  g.swag.cut = g.story.cut;
  g.rummaged.load(save.searched, played);
  g.inbox.threads = save.chats;
  g.crime.heat = save.police.heat;
  g.crime.charges = save.police.charges as CrimeKind[];
  g.crime.records.push(...save.police.records.map(({ ago, kind, ...r }) => ({ ...r, kind: kind as CrimeKind, atSec: played - ago })));
  g.hunt.load(save.police.warrant, save.police.known);
  g.empire.load(save.empire);
  // De una casa que ya no es suya no se pierde nada, pero tampoco se ve.
  for (const { site, slots } of save.armoury) g.armoury?.load(site, openSlots(slots));
  g.flats?.load(save.flats);
  if (g.flats && g.flats.main !== null) g.estate.leave();
}

/** Cómo estaba preparado un coche propio; uno ajeno va de serie. */
export const tuningOf = ({ own, tuning, paint }: SavedCar): Tuning | null => (tuning ? ({ ...stock(paint), ...tuning } as Tuning) : own ? stock(paint) : null);

/** Deja el coche como se guardó: sitio, golpes, ruedas y lo que llevaba dentro. */
export function refit(car: Vehicle, saved: SavedCar, cargo: Cargo): void {
  Object.assign(car, { x: saved.x, z: saved.z, heading: saved.heading, speed: 0, health: saved.wrecked ? 0 : saved.health, wrecked: saved.wrecked });
  saved.flat.slice(0, 4).forEach((flat, i) => { car.flat[i] = flat; });
  if (saved.load && !saved.wrecked) cargo.refit(car, { ...saved.load, slots: openSlots(saved.load.slots) });
}
