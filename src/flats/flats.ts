import { FLOORS, MOODS, PAINTS, pieceOf, floorOf, moodOf, paintOf, USED } from './catalog';
import { Shell, type Placed, type Why } from './decor';
import { listingOf, LISTINGS, type Listing, type RoomLook } from './listings';
import { roomAt } from './plan';

/** Cómo está una casa: muebles, acabados de cada habitación y luz. */
export interface Decor {
  items: Placed[];
  looks: Record<string, RoomLook>;
  mood: string;
}
/** Lo que se recupera al vender una vivienda. */
export const RESALE = 0.8;
/** Cosas que caben en el almacén. */
export const STORE_MOST = 200;

export const keyOf = ({ piece, tint }: Pick<Placed, 'piece' | 'tint'>): string => `${piece}:${tint}`;
const fromKey = (key: string): { piece: string; tint: number } => { const [piece, tint] = key.split(':'); return { piece: piece!, tint: Number(tint) }; };
const copy = (d: Decor): Decor => ({ items: d.items.map((o) => ({ ...o })), looks: Object.fromEntries(Object.entries(d.looks).map(([k, v]) => [k, { ...v }])), mood: d.mood });
const tally = (items: readonly Placed[]): Map<string, number> => {
  const n = new Map<string, number>();
  for (const o of items) n.set(keyOf(o), (n.get(keyOf(o)) ?? 0) + 1);
  return n;
};

const shells = new Map<string, Shell>();
/** La casa vacía, calculada una sola vez. */
export function shellOf(listing: Listing): Shell {
  let shell = shells.get(listing.id);
  if (!shell) shells.set(listing.id, shell = new Shell(listing.plan, listing.fixed));
  return shell;
}

/** Tal como se entrega. */
export const stockDecor = (listing: Listing): Decor => ({
  items: listing.items.map((o) => ({ ...o })), mood: listing.mood, looks: Object.fromEntries(listing.plan.rooms.map((r) => [r.id, { ...listing.look, ...listing.looks[r.id] }])),
});

/**
 * Una reforma a medias. Nada se paga ni se pierde hasta confirmar; al cancelar, la casa sigue como estaba.
 * Lo que ya era tuyo no se vuelve a pagar: se coge del almacén.
 */
export class Draft {
  decor: Decor;
  private readonly base: Decor;
  private readonly past: Decor[] = [];
  readonly shell: Shell;

  constructor(readonly listing: Listing, base: Decor, private readonly store: ReadonlyMap<string, number>) {
    this.base = copy(base);
    this.decor = copy(base);
    this.shell = shellOf(listing);
  }

  get items(): readonly Placed[] {
    return this.decor.items;
  }

  get dirty(): boolean {
    return JSON.stringify(this.decor) !== JSON.stringify(this.base);
  }

  get undoable(): boolean {
    return this.past.length > 0;
  }

  /** Apunta cómo está antes de un cambio. */
  private mark(): void {
    this.past.push(copy(this.decor));
    if (this.past.length > 40) this.past.shift();
  }

  undo(): boolean {
    const before = this.past.pop();
    if (!before) return false;
    this.decor = before;
    return true;
  }

  /** Lo que lleva un mueble encima. */
  riders(item: Placed): Placed[] {
    return this.decor.items.filter((o) => o !== item && this.shell.baseOf(o, this.decor.items) === item);
  }

  refusal(item: Placed, moving: readonly Placed[] = []): Why | null {
    return this.shell.refusal(item, this.decor.items.filter((o) => o !== item && !moving.includes(o)));
  }

  /** Cuántas hay para poner sin pagar. */
  spareOf(kind: Pick<Placed, 'piece' | 'tint'>): number {
    const key = keyOf(kind);
    return (this.store.get(key) ?? 0) + (tally(this.base.items).get(key) ?? 0) - (tally(this.decor.items).get(key) ?? 0);
  }

  /** Lo guardado más lo retirado en esta reforma. */
  stored(): { piece: string; tint: number; count: number }[] {
    const keys = new Set([...this.store.keys(), ...tally(this.base.items).keys()]);
    return [...keys].map((key) => ({ ...fromKey(key), count: this.spareOf(fromKey(key)) })).filter((o) => o.count > 0 && pieceOf(o.piece));
  }

  /** Pone uno nuevo, o cuenta por qué no se puede. */
  add(item: Placed): Why | null {
    const why = this.decor.items.length >= 60 ? 'muchos' : this.refusal(item) ?? (this.shell.walkable([...this.decor.items, item]) ? null : 'paso');
    if (why) return why;
    this.mark();
    this.decor.items.push(item);
    return null;
  }

  /** Mueve uno y lo que lleve encima. */
  move(item: Placed, to: Pick<Placed, 'x' | 'z' | 'turn'>): Why | null {
    const at = this.decor.items.indexOf(item);
    if (at < 0) return null;
    const riders = this.riders(item);
    const next = { ...item, ...to };
    const why = this.refusal(next, [item, ...riders]);
    if (why) return why;
    const spin = ((to.turn - item.turn) * Math.PI) / 180;
    const [c, s] = [Math.cos(spin), Math.sin(spin)];
    const moved = new Map<Placed, Placed>([[item, next]]);
    for (const r of riders) {
      const [dx, dz] = [r.x - item.x, r.z - item.z];
      const round = (v: number): number => Math.round(v * 1000) / 1000;
      moved.set(r, { ...r, x: round(to.x + dx * c + dz * s), z: round(to.z - dx * s + dz * c), turn: (r.turn + to.turn - item.turn + 360) % 360 });
    }
    const items = this.decor.items.map((o) => moved.get(o) ?? o);
    // Ni lo que va encima ni lo demás puede quedar en un sitio imposible.
    for (const o of moved.values()) if (this.shell.refusal(o, items.filter((p) => p !== o))) return 'mueble';
    if (!this.shell.walkable(items)) return 'paso';
    this.mark();
    this.decor.items = items;
    return null;
  }

  /** Lo retira con lo que lleve encima: lo tuyo va al almacén y lo que no has pagado, a la tienda. */
  remove(item: Placed): void {
    const gone = [item, ...this.riders(item)];
    this.mark();
    this.decor.items = this.decor.items.filter((o) => !gone.includes(o));
  }

  /** Cambia uno por otro en el mismo sitio. */
  swap(item: Placed, kind: Pick<Placed, 'piece' | 'tint'>): Why | null {
    const at = this.decor.items.indexOf(item);
    if (at < 0) return null;
    const next = this.shell.settle({ ...item, ...kind });
    const others = this.decor.items.filter((o) => o !== item);
    const why = this.shell.refusal(next, others) ?? (this.shell.walkable([...others, next]) ? null : 'paso');
    if (why) return why;
    const items = [...this.decor.items];
    items[at] = next;
    if (items.some((o) => o !== next && this.shell.refusal(o, items.filter((p) => p !== o)))) return 'mueble';
    this.mark();
    this.decor.items = items;
    return null;
  }

  /** Pinta una habitación o todas, o cambia el suelo. */
  finish(room: string | null, look: Partial<RoomLook>): void {
    this.mark();
    for (const r of this.listing.plan.rooms) {
      if (room !== null && r.id !== room) continue;
      // En la terraza no hay paredes que pintar.
      const { paint, floor } = look;
      const was = this.decor.looks[r.id]!;
      this.decor.looks[r.id] = { paint: paint && r.kind !== 'terraza' ? paint : was.paint, floor: floor ?? was.floor };
    }
  }

  light(mood: string): void {
    this.mark();
    this.decor.mood = mood;
  }

  /** Lo que cuesta un acabado en una habitación. */
  costOf(room: string, look: Partial<RoomLook>): number {
    const r = this.listing.plan.rooms.find((o) => o.id === room)!;
    const was = this.base.looks[room]!;
    const [w, d] = [r.x1 - r.x0, r.z1 - r.z0];
    const walls = look.paint && look.paint !== was.paint && r.kind !== 'terraza' ? paintOf(look.paint).price * (w + d) * 2 * 2.7 * 0.5 : 0;
    const ground = look.floor && look.floor !== was.floor ? floorOf(look.floor).price * w * d : 0;
    return Math.round(walls + ground);
  }

  /** La cuenta, con cada cosa por separado. */
  bill(): { name: string; count: number; price: number }[] {
    const have = tally(this.base.items);
    const lines: { name: string; count: number; price: number }[] = [];
    for (const [key, n] of tally(this.decor.items)) {
      const buy = n - (have.get(key) ?? 0) - (this.store.get(key) ?? 0);
      const piece = pieceOf(fromKey(key).piece)!;
      if (buy > 0) lines.push({ name: piece.name, count: buy, price: buy * piece.price });
    }
    const works = this.listing.plan.rooms.reduce((sum, r) => sum + this.costOf(r.id, this.decor.looks[r.id]!), 0);
    if (works > 0) lines.push({ name: 'Pintura y suelos', count: 1, price: works });
    if (this.decor.mood !== this.base.mood && moodOf(this.decor.mood).price > 0) lines.push({ name: `Luz ${moodOf(this.decor.mood).name.toLowerCase()}`, count: 1, price: moodOf(this.decor.mood).price });
    return lines;
  }

  get cost(): number {
    return this.bill().reduce((sum, l) => sum + l.price, 0);
  }

  roomAt(x: number, z: number): string | null {
    return roomAt(this.listing.plan, x, z)?.id ?? null;
  }
}

/** Las viviendas del jugador, su almacén de muebles y su ropa guardada en conjuntos. */
export class Flats<Dress = unknown> {
  private readonly homes = new Map<string, Decor>();
  private readonly attic = new Map<string, number>();
  /** Domicilio: a él llegan las cosas y en él se puede aparecer al cargar. */
  main: string | null = null;
  /** Si ya vive en una casa: entonces el primer piso no pasa a ser el domicilio. */
  housed: () => boolean = () => false;
  /** Vivienda en la que se está. */
  inside: string | null = null;
  /** Segundos jugados hasta que pueda venir alguien a verlo. */
  lull = 0;
  readonly outfits: { name: string; outfit: Dress }[] = [];
  /** Sube con cada compra, venta o reforma: avisa de que hay algo que guardar. */
  turns = 0;

  get owned(): Listing[] {
    return LISTINGS.filter((l) => this.homes.has(l.id));
  }

  get store(): ReadonlyMap<string, number> {
    return this.attic;
  }

  has(id: string): boolean {
    return this.homes.has(id);
  }

  /** Cómo está una casa; sin comprar, como se entrega. */
  decorOf(listing: Listing): Decor {
    return this.homes.get(listing.id) ?? stockDecor(listing);
  }

  buy(listing: Listing, pay: (amount: number) => boolean): boolean {
    if (this.homes.has(listing.id) || !pay(listing.price)) return false;
    this.homes.set(listing.id, stockDecor(listing));
    this.turns += 1;
    if (!this.housed()) this.main ??= listing.id;
    return true;
  }

  static resale(listing: Listing): number {
    return Math.round((listing.price * RESALE) / 100) * 100;
  }

  /** La vende. Los muebles van al almacén mientras quepan; el resto se queda con la casa. Devuelve lo cobrado. */
  sell(listing: Listing): number {
    const home = this.homes.get(listing.id);
    if (!home) return 0;
    for (const o of home.items) this.keep(keyOf(o));
    this.homes.delete(listing.id);
    this.turns += 1;
    if (this.main === listing.id) this.main = this.owned[0]?.id ?? null;
    return Flats.resale(listing);
  }

  get stored(): number {
    return [...this.attic.values()].reduce((a, b) => a + b, 0);
  }

  private keep(key: string): boolean {
    if (this.stored >= STORE_MOST) return false;
    this.attic.set(key, (this.attic.get(key) ?? 0) + 1);
    return true;
  }

  /** Guarda un regalo; devuelve si cabía. */
  receive(piece: string, tint: number): boolean {
    if (!usable(piece, tint) || !this.keep(keyOf({ piece, tint }))) return false;
    this.turns += 1;
    return true;
  }

  /** Vende una cosa guardada. Devuelve lo que dan. */
  sellPiece(kind: Pick<Placed, 'piece' | 'tint'>): number {
    const key = keyOf(kind);
    const n = this.attic.get(key) ?? 0;
    if (n < 1) return 0;
    if (n === 1) this.attic.delete(key);
    else this.attic.set(key, n - 1);
    return Math.round(pieceOf(kind.piece)!.price * USED);
  }

  draft(listing: Listing): Draft | null {
    const home = this.homes.get(listing.id);
    return home ? new Draft(listing, home, this.attic) : null;
  }

  /** Cobra la reforma de una vez y la deja hecha. Si no llega el dinero, no cambia nada. */
  commit(draft: Draft, pay: (amount: number) => boolean): boolean {
    const { listing } = draft;
    const home = this.homes.get(listing.id);
    if (!home || draft.shell.faults(draft.items) !== null) return false;
    const { cost } = draft;
    if (cost > 0 && !pay(cost)) return false;
    const left = new Map<string, number>();
    for (const o of draft.stored()) left.set(keyOf(o), o.count);
    this.attic.clear();
    for (const [key, n] of left) for (let i = 0; i < n; i += 1) this.keep(key);
    this.homes.set(listing.id, copy(draft.decor));
    this.turns += 1;
    return true;
  }

  // -------------------------------------------------------------- guardado

  save(): SavedFlats & { lull: number } {
    return {
      main: this.main, inside: this.inside,
      homes: [...this.homes].map(([id, d]) => ({ id, mood: d.mood, looks: d.looks, items: d.items.map((o) => [o.piece, o.x, o.z, o.turn, o.tint].join('|')) })).map((h) => ({ ...h, looks: Object.fromEntries(Object.entries(h.looks).map(([k, v]) => [k, `${v.paint}|${v.floor}`])) })),
      store: Object.fromEntries(this.attic), outfits: this.outfits.map((o) => ({ name: o.name, outfit: JSON.stringify(o.outfit) })), lull: Math.round(this.lull),
    };
  }

  /** Lo que no se entienda o ya no quepa no rompe la partida: se guarda en el almacén o se deja como venía. */
  load(saved: SavedFlats | undefined): void {
    this.homes.clear();
    this.attic.clear();
    this.outfits.length = 0;
    this.main = null;
    this.inside = null;
    this.lull = Math.max(0, saved?.lull ?? 0);
    if (!saved) return;
    for (const [key, n] of Object.entries(saved.store)) {
      const { piece, tint } = fromKey(key);
      if (usable(piece, tint)) this.attic.set(key, Math.min(STORE_MOST, Math.floor(n)));
    }
    for (const h of saved.homes) {
      const listing = listingOf(h.id);
      if (!listing || this.homes.has(h.id)) continue;
      const decor = stockDecor(listing);
      decor.items = [];
      if (MOODS.some((m) => m.id === h.mood)) decor.mood = h.mood;
      for (const r of listing.plan.rooms) {
        const [paint, floor] = (h.looks[r.id] ?? '').split('|');
        if (PAINTS.some((p) => p.id === paint)) decor.looks[r.id]!.paint = paint!;
        if (FLOORS.some((p) => p.id === floor)) decor.looks[r.id]!.floor = floor!;
      }
      const shell = shellOf(listing);
      const read = h.items.slice(0, 60).flatMap((text): Placed[] => {
        const [piece, ...rest] = text.split('|');
        const [x, z, turn, tint] = rest.map(Number);
        return usable(piece!, tint!) && [x, z, turn].every(Number.isFinite) ? [{ piece: piece!, x: x!, z: z!, turn: turn!, tint: tint! }] : [];
      });
      // Lo que se apoya en otra cosa se mira con ella ya puesta.
      for (const o of read) if (shell.refusal(o, read.filter((p) => p !== o)) === null) decor.items.push(o);
      else this.keep(keyOf(o));
      this.homes.set(h.id, decor);
    }
    // Sin domicilio es que vive en una casa; con uno que ya no es suyo, pasa al primero que tenga.
    this.main = saved.main === null || this.homes.has(saved.main) ? saved.main : this.owned[0]?.id ?? null;
    this.inside = saved.inside !== null && this.homes.has(saved.inside) ? saved.inside : null;
    for (const o of saved.outfits.slice(0, MOST_OUTFITS)) try {
      const outfit = JSON.parse(o.outfit) as Dress;
      if (outfit && typeof outfit === 'object') this.outfits.push({ name: o.name, outfit });
    } catch { /* Un conjunto ilegible no vale una partida. */ }
  }
}

export const MOST_OUTFITS = 8;
const usable = (piece: string, tint: number): boolean => { const p = pieceOf(piece); return p !== undefined && p.group !== 'fijo' && Number.isInteger(tint) && tint >= 0 && tint < p.tints.length; };

export interface SavedFlats {
  main: string | null;
  inside: string | null;
  homes: { id: string; mood: string; looks: Record<string, string>; items: string[] }[];
  store: Record<string, number>;
  outfits: { name: string; outfit: string }[];
  /** Falta en las partidas de antes de las visitas. */
  lull?: number | undefined;
}
