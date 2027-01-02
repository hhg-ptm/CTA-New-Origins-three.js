import { GOODS, PREMISES, type GoodId, type PremisesKind, type Site } from './catalog';
import { SHIFT_S } from './clock';
import { feedRate, paceRate, roomRate, soundLevels, upkeepRate, type Levels } from './upgrades';

/** Por qué no avanza el lote; `working`, avanza; `idle`, este local no produce. */
export type Work = 'working' | 'paused' | 'full' | 'feed' | 'input' | 'debt' | 'sealed' | 'broken' | 'idle';

/** Segundos que tarda en llegar un pedido de material. */
export const DELIVERY_S = 60;
/** Jornadas sin pagar que se llegan a deber: a partir de ahí la deuda no crece. */
export const DEBT_MOST = 5;

export interface SavedBusiness {
  site: string;
  stock: Record<string, number>;
  feed: number;
  /** Material pedido que aún no ha llegado y lo que le falta. */
  ordered: number;
  due: number;
  /** Segundos que lleva el lote, o −1 si no hay ninguno empezado. */
  batch: number;
  cash: number;
  debt: number;
  /** Segundos de la jornada en curso. */
  shift: number;
  paused: boolean;
  made: number;
  spent: number;
  /** Mejoras, lo que se sospecha y segundos de precinto. Faltan en las partidas de antes de que los hubiera. */
  levels?: Record<string, number> | undefined;
  suspicion?: number | undefined;
  watched?: boolean | undefined;
  sealed?: number | undefined;
  /** Segundos que tarda en arreglarse la puerta rota. Falta en las partidas de antes de las bandas. */
  broken?: number | undefined;
}

/** Un local en marcha: lo que guarda, lo que fabrica, su caja y lo que debe. */
export class Business {
  readonly kind: PremisesKind;
  readonly stock: Record<GoodId, number> = { hierba: 0, selecta: 0, ambar: 0 };
  feed = 0;
  ordered = 0;
  due = 0;
  batch = -1;
  cash = 0;
  debt = 0;
  shift = 0;
  paused = false;
  /** Apartado para quien viene a recoger: ocupa sitio, pero no se puede tocar. */
  reserved = 0;
  /** Unidades fabricadas y euros gastados desde que es suyo. */
  made = 0;
  spent = 0;
  levels: Levels = {};
  /** De 0 a 100, lo que la policía sabe de aquí; si lo tienen vigilado, y segundos que le quedan cerrado. */
  suspicion = 0;
  watched = false;
  sealed = 0;
  /** Segundos hasta que se arregle sola la puerta que rompieron. */
  broken = 0;

  constructor(readonly site: Site) {
    this.kind = site.kind;
  }

  get type() {
    return PREMISES[this.kind];
  }

  /** Unidades que caben, de mercancía y de material, y lo que se paga por jornada. */
  get room(): number {
    return Math.round(this.type.room * roomRate(this.levels));
  }

  get feedRoom(): number {
    return Math.round(this.type.feedRoom * feedRate(this.levels));
  }

  get upkeep(): number {
    return Math.round(this.type.upkeep * upkeepRate(this.levels));
  }

  get stored(): number {
    return GOODS.reduce((sum, g) => sum + this.stock[g.id], this.reserved);
  }

  /** Unidades de mercancía que aún caben. Lo que se está transformando guarda el hueco que dejó: si otro lo llenase, no habría dónde ponerlo. */
  get space(): number {
    const { recipe } = this.type;
    return Math.max(0, this.room - this.stored - (recipe?.from && this.batch >= 0 ? recipe.batch : 0));
  }

  /** Material que aún se puede pedir. */
  get feedSpace(): number {
    return Math.max(0, this.feedRoom - this.feed - this.ordered);
  }

  /** De 0 a 1, cómo va el lote. */
  get progress(): number {
    const { recipe } = this.type;
    return recipe && this.batch >= 0 ? Math.min(1, this.batch / recipe.seconds) : 0;
  }

  get work(): Work {
    const { recipe } = this.type;
    if (!recipe) return this.sealed > 0 ? 'sealed' : 'idle';
    if (this.sealed > 0) return 'sealed';
    if (this.broken > 0) return 'broken';
    if (this.debt > 0) return 'debt';
    if (this.paused) return 'paused';
    // Lo que se transforma deja el mismo hueco que ocupaba.
    if (this.batch >= 0) return this.batch >= recipe.seconds && !recipe.from && this.space < recipe.batch ? 'full' : 'working';
    if (recipe.from && this.stock[recipe.from] < recipe.batch) return 'input';
    if (this.feed < recipe.batch) return 'feed';
    return !recipe.from && this.space < recipe.batch ? 'full' : 'working';
  }

  put(id: GoodId, qty: number): number {
    const moved = Math.max(0, Math.min(Math.floor(qty), this.space));
    this.stock[id] += moved;
    return moved;
  }

  take(id: GoodId, qty: number): number {
    const moved = Math.max(0, Math.min(Math.floor(qty), this.stock[id]));
    this.stock[id] -= moved;
    return moved;
  }

  reserve(id: GoodId, qty: number): number {
    const held = this.take(id, qty);
    this.reserved += held;
    return held;
  }

  /** Lo apartado que al final no se lleva nadie vuelve a su estante. */
  release(id: GoodId, qty: number): void {
    this.reserved -= qty;
    this.stock[id] += qty;
  }

  /** Lo apartado sale por la puerta. */
  hand(qty: number): void {
    this.reserved = Math.max(0, this.reserved - qty);
  }

  /** Encarga material ya pagado. */
  order(qty: number): number {
    const coming = Math.max(0, Math.min(Math.floor(qty), this.feedSpace));
    if (coming === 0) return 0;
    this.ordered += coming;
    this.due = DELIVERY_S;
    this.spent += coming * (this.type.feed?.price ?? 0);
    return coming;
  }

  deposit(euros: number): void {
    this.cash += Math.max(0, Math.round(euros));
    this.settle();
  }

  withdraw(): number {
    const { cash } = this;
    this.cash = 0;
    return cash;
  }

  /** Se llevan todo, y de la caja, hasta lo que diga la multa. */
  seize(fine: number): number {
    for (const { id } of GOODS) this.stock[id] = 0;
    this.reserved = 0;
    this.batch = -1;
    const paid = Math.min(fine, this.cash);
    this.cash -= paid;
    this.spent += paid;
    return paid;
  }

  /** Paga lo que debe con lo que haya en la caja. */
  private settle(): void {
    const paid = Math.min(this.cash, this.debt);
    this.cash -= paid;
    this.debt -= paid;
    this.spent += paid;
  }

  /** Pasan unos segundos jugados. `pace`: cuánto corre el trabajo con la gente que haya. */
  tick(seconds: number, pace = 1): { arrived: number; made: number } {
    let arrived = 0;
    if (this.ordered > 0 && (this.due -= seconds) <= 0) {
      arrived = this.ordered;
      this.feed += arrived;
      this.ordered = 0;
      this.due = 0;
    }
    this.shift += seconds;
    while (this.shift >= SHIFT_S) {
      this.shift -= SHIFT_S;
      this.debt = Math.min(this.debt + this.upkeep, this.type.upkeep * DEBT_MOST);
      this.settle();
    }
    return { arrived, made: this.produce(seconds * pace * paceRate(this.levels)) };
  }

  private produce(seconds: number): number {
    const { recipe } = this.type;
    if (!recipe || this.work !== 'working') return 0;
    if (this.batch < 0) {
      this.feed -= recipe.batch;
      if (recipe.from) this.stock[recipe.from] -= recipe.batch;
      this.batch = 0;
    }
    this.batch = Math.min(recipe.seconds, this.batch + seconds);
    // Terminado pero sin sitio: espera en las máquinas.
    if (this.batch < recipe.seconds || (!recipe.from && this.space < recipe.batch)) return 0;
    this.batch = -1;
    this.stock[recipe.out] += recipe.batch;
    this.made += recipe.batch;
    return recipe.batch;
  }

  save(): SavedBusiness & Required<Pick<SavedBusiness, 'levels' | 'suspicion' | 'watched' | 'sealed' | 'broken'>> {
    const { site, feed, ordered, due, batch, cash, debt, shift, paused, made, spent, levels, suspicion, watched, sealed, broken } = this;
    return { site: site.id, stock: { ...this.stock }, feed, ordered, due: Math.round(due), batch: Math.round(batch), cash, debt, shift: Math.round(shift), paused, made, spent, levels: { ...levels }, suspicion: Math.round(suspicion * 10) / 10, watched, sealed, broken };
  }

  /** Lo que no cuadre con el local se recorta a lo que cabe. */
  load(saved: SavedBusiness): void {
    const { type } = this;
    this.levels = soundLevels(saved.levels, this.kind);
    const whole = (n: number, most: number): number => Math.max(0, Math.min(most, Math.floor(n)));
    this.reserved = 0;
    for (const { id } of GOODS) this.stock[id] = 0;
    for (const { id } of GOODS) this.stock[id] = whole(saved.stock[id] ?? 0, this.space + this.stock[id]);
    this.feed = whole(saved.feed, this.feedRoom);
    this.ordered = whole(saved.ordered, this.feedRoom - this.feed);
    this.due = this.ordered > 0 ? whole(saved.due, DELIVERY_S) : 0;
    this.batch = type.recipe && saved.batch >= 0 ? whole(saved.batch, type.recipe.seconds) : -1;
    this.cash = whole(saved.cash, 1e9);
    this.debt = whole(saved.debt, type.upkeep * DEBT_MOST);
    this.shift = whole(saved.shift, SHIFT_S - 1);
    this.paused = saved.paused;
    this.made = whole(saved.made, 1e9);
    this.spent = whole(saved.spent, 1e12);
    this.suspicion = Math.max(0, Math.min(100, saved.suspicion ?? 0));
    this.watched = saved.watched ?? false;
    this.sealed = Math.max(0, saved.sealed ?? 0);
    this.broken = Math.max(0, saved.broken ?? 0);
  }
}
