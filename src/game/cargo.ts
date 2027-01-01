import type { Hold } from './carModels';
import type { Inventory, InventorySlot, ItemDef } from './inventory';
import type { Valuable } from './loot';
import type { NpcAgent } from './npc';
import { spaceFor } from './trunk';
import type { Vehicle } from './vehicle';

/** Sitio de alguien dentro de un vehículo, en sus ejes. */
export interface Berth {
  x: number;
  y: number;
  z: number;
  yaw: number;
  sit: boolean;
  pace: number;
  /** Cuánto va agachado, de 0 a 1. */
  stoop: number;
}

/** Segundos que se tarda en subir o bajar. */
export const CLIMB_S = 1.5;
/** Con la furgoneta sola tanto rato, quien vaya dentro consigue abrir. */
export const ALONE_S = 75;
const ALONE_M = 40;
/** Medio pasillo: a esa distancia del eje queda el poyete. */
const BENCH_X = 0.52;
const CRATES = 5;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Asientos de la caja, alternos a cada lado; el último, junto a los portones, es el del jugador. */
export function seatsOf(hold: Hold): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let z = -1.04; z > hold.back + 0.24; z -= 0.3) out.push({ x: out.length % 2 === 0 ? BENCH_X : -BENCH_X, z });
  return out;
}

/** Cuántos caben además del jugador. */
export const roomFor = (hold: Hold): number => seatsOf(hold).length - 1;

/** Dónde va el cuerpo al subir (`p` de 0 a 1): sube el escalón, avanza agachado y se sienta mirando al pasillo. */
export function berthAt(hold: Hold, seat: number, p: number, out?: { x: number; z: number }): Berth {
  const place = seatsOf(hold)[seat]!;
  const start = out ?? { x: 0, z: hold.rear - 0.55 };
  const door = hold.rear + 0.32;
  if (p >= 0.86) return { x: place.x, y: hold.floor, z: place.z, yaw: place.x > 0 ? -Math.PI / 2 : Math.PI / 2, sit: true, pace: 0, stoop: 0 };
  const step = smooth(0, 0.36, p);
  const walk = smooth(0.36, 0.86, p);
  return {
    x: start.x * (1 - step) + place.x * 0.35 * walk,
    y: hold.floor * smooth(0.1, 0.34, p),
    z: p < 0.36 ? start.z + (door - start.z) * step : door + (place.z - door) * walk,
    yaw: 0, sit: false, pace: p < 0.8 ? 1.1 : 0, stoop: smooth(0.04, 0.3, p),
  };
}

interface Captive {
  agent: NpcAgent;
  seat: number;
  p: number;
  /** Segundos hasta la próxima súplica. */
  plea: number;
}

/** Lo que lleva detrás una furgoneta, o un coche en el maletero. */
export interface Load {
  people: Captive[];
  cash: number;
  goods: readonly Valuable[];
  slots: InventorySlot[];
  alone: number;
  /** Turno en que se metió o se sacó algo por última vez. */
  used: number;
}

const PLEAS = ['¡Socorro!', '¡Sáqueme de aquí!', '¿Adónde me lleva?', '¡No he visto nada, se lo juro!', '¡Que alguien me ayude!', 'Por favor, déjeme ir.', 'Me están esperando en casa…', '¡Aquí dentro no se respira!'];

/**
 * La parte de atrás de las furgonetas: cosas guardadas y gente que va dentro, a la
 * fuerza. Los demás coches llevan armas y munición en el maletero. Cada uno lleva lo suyo mientras exista.
 */
export class Cargo {
  private readonly loads = new Map<Vehicle, Load>();
  private turn = 0;

  constructor(private readonly rnd: () => number = Math.random) {}

  /** Lo que lleva, o nada si va vacía. */
  of(car: Vehicle): Load | null {
    return this.loads.get(car) ?? null;
  }

  private open(car: Vehicle): Load {
    let load = this.loads.get(car);
    if (!load) this.loads.set(car, load = { people: [], cash: 0, goods: [], slots: [], alone: 0, used: 0 });
    this.turn += 1;
    load.used = this.turn;
    return load;
  }

  /** Cambia cada vez que se mete o se saca algo. */
  get turns(): number {
    return this.turn;
  }

  /** Vuelve a cargarlo con lo que tenía en una partida guardada. */
  refit(car: Vehicle, { cash, goods, slots }: Pick<Load, 'cash' | 'goods' | 'slots'>): void {
    Object.assign(this.open(car), { cash, goods: [...goods], slots: [...slots] });
    this.tidy(car);
  }

  private tidy(car: Vehicle): void {
    const load = this.loads.get(car);
    if (load && load.people.length === 0 && load.cash === 0 && load.goods.length === 0 && load.slots.length === 0) this.loads.delete(car);
  }

  get people(): NpcAgent[] {
    return [...this.loads.values()].flatMap((l) => l.people.map((p) => p.agent));
  }

  peopleIn(car: Vehicle): NpcAgent[] {
    return this.of(car)?.people.map((p) => p.agent) ?? [];
  }

  /** Cajas que se ven dentro. */
  crates(car: Vehicle): number {
    const load = this.of(car);
    return load ? Math.min(CRATES, load.slots.length + load.goods.length + (load.cash > 0 ? 1 : 0)) : 0;
  }

  // ------------------------------------------------------------------- cosas

  /** Cuántas unidades más de eso caben. */
  room(car: Vehicle, item: ItemDef): number {
    return spaceFor(car.kind, this.of(car)?.slots ?? [], item);
  }

  /** Los que guardan cosas y no llevan a nadie, del que hace más que no se abre al último. */
  holding(): Vehicle[] {
    return [...this.loads].filter(([, l]) => l.people.length === 0).sort((a, b) => a[1].used - b[1].used).map(([car]) => car);
  }

  /** Pasa un artículo de encima a la caja, lo que quepa y como mucho `most`; devuelve si ha podido. */
  put(car: Vehicle, from: Inventory, id: string, most = Infinity): boolean {
    const slot = from.slot(id);
    if (!slot) return false;
    const qty = Math.min(slot.qty, most, this.room(car, slot.item));
    return qty > 0 && from.remove(id, qty) && this.stow(car, { ...slot, qty });
  }

  /** Mete algo que ya no lleva nadie encima, tal como está. */
  stow(car: Vehicle, slot: InventorySlot): boolean {
    if (slot.qty > this.room(car, slot.item)) return false;
    const load = this.open(car);
    const same = slot.item.stackable ? load.slots.find((s) => s.item.id === slot.item.id) : undefined;
    if (same) same.qty += slot.qty;
    else load.slots.push(slot);
    return true;
  }

  /** Y al revés: de la caja, el que haya en ese hueco. */
  take(car: Vehicle, to: Inventory, index: number, most = Infinity): boolean {
    const load = this.of(car);
    const slot = load?.slots[index];
    if (!load || !slot) return false;
    // De la munición, la que quepa; el resto se queda.
    const qty = Math.min(slot.qty, most, to.room(slot.item));
    if (!to.add(slot.item, qty, slot.meta)) return false;
    this.open(car);
    slot.qty -= qty;
    if (slot.qty === 0) load.slots.splice(index, 1);
    this.tidy(car);
    return true;
  }

  /** Mete dinero, o lo saca todo. */
  bank(car: Vehicle, euros: number): void {
    if (car.model.hold && euros > 0) this.open(car).cash += euros;
  }

  cashOut(car: Vehicle): number {
    const load = this.of(car);
    if (!load) return 0;
    const { cash } = load;
    load.cash = 0;
    this.tidy(car);
    return cash;
  }

  pile(car: Vehicle, goods: readonly Valuable[]): void {
    if (!car.model.hold || goods.length === 0) return;
    const load = this.open(car);
    load.goods = [...load.goods, ...goods];
  }

  unpile(car: Vehicle): readonly Valuable[] {
    const load = this.of(car);
    if (!load) return [];
    const { goods } = load;
    load.goods = [];
    this.tidy(car);
    return goods;
  }

  // ------------------------------------------------------------------- gente

  /** Primer asiento libre; −1 si no cabe nadie más. */
  freeSeat(car: Vehicle): number {
    const { hold } = car.model;
    if (!hold) return -1;
    const taken = new Set(this.of(car)?.people.map((p) => p.seat));
    for (let i = 0; i < roomFor(hold); i += 1) if (!taken.has(i)) return i;
    return -1;
  }

  /** Lo empujan dentro. Quien llama lo saca antes de la calle. */
  shut(car: Vehicle, agent: NpcAgent): boolean {
    const seat = this.freeSeat(car);
    if (seat < 0) return false;
    Object.assign(agent, { seat: car, aboard: berthAt(car.model.hold!, seat, 0), goal: undefined, face: undefined, look: undefined, gesture: undefined, base: undefined, pin: undefined, mood: 'afraid', say: undefined });
    this.open(car).people.push({ agent, seat, p: 0, plea: 2 + this.rnd() * 3 });
    return true;
  }

  /** Sale por los portones; queda de pie detrás del coche. */
  free(car: Vehicle, agent: NpcAgent, slot = 0): boolean {
    const load = this.of(car);
    const i = load?.people.findIndex((p) => p.agent === agent) ?? -1;
    if (!load || i < 0) return false;
    load.people.splice(i, 1);
    this.tidy(car);
    const at = car.behind(0.6 + slot * 0.55);
    Object.assign(agent, { x: at.x, z: at.z, y: car.y, seat: undefined, aboard: undefined, active: true, waypoints: [at] });
    return true;
  }

  /** Registro de la policía: se quedan las armas que `legal` no da por buenas, la mercancía y todo lo robado. */
  search(car: Vehicle, legal: (slot: InventorySlot) => boolean): { guns: InventorySlot[]; stash: InventorySlot[]; goods: readonly Valuable[] } {
    const load = this.of(car);
    if (!load) return { guns: [], stash: [], goods: [] };
    const guns = load.slots.filter((s) => s.item.category === 'weapon' && !legal(s));
    const stash = load.slots.filter((s) => s.item.category === 'goods');
    load.slots = load.slots.filter((s) => !guns.includes(s) && !stash.includes(s));
    return { guns, stash, goods: this.unpile(car) };
  }

  /** Se acabó el coche: se pierde lo guardado y quien iba dentro queda en la calle. */
  wreck(car: Vehicle): NpcAgent[] {
    const out = this.peopleIn(car);
    out.forEach((agent, i) => this.free(car, agent, i));
    this.loads.delete(car);
    return out;
  }

  /** Va con cada coche; devuelve las furgonetas de las que se han escapado. */
  update(dt: number, player: { x: number; z: number }): Vehicle[] {
    const open: Vehicle[] = [];
    for (const [car, load] of this.loads) {
      if (load.people.length === 0) continue;
      const near = Math.hypot(car.x - player.x, car.z - player.z) < ALONE_M;
      load.alone = near ? 0 : load.alone + dt;
      for (const one of load.people) {
        const { agent } = one;
        one.p = Math.min(1, one.p + dt / CLIMB_S);
        Object.assign(agent, { x: car.x, z: car.z, y: car.y, aboard: berthAt(car.model.hold!, one.seat, one.p) });
        if (agent.say && (agent.say.left -= dt) <= 0) agent.say = undefined;
        if (!agent.alive || !near || (one.plea -= dt) > 0) continue;
        one.plea = 7 + this.rnd() * 9;
        agent.say = { text: PLEAS[Math.floor(this.rnd() * PLEAS.length)]!, left: 2.6, loud: true };
      }
      if (load.alone > ALONE_S) open.push(car);
    }
    return open;
  }
}
