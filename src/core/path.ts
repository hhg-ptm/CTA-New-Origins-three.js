import type { Vec2 } from './geom';

export interface WalkWorld {
  collide(x: number, z: number, radius: number, floor: number): boolean;
  groundAt(x: number, z: number): number;
}

/** Algo que cambia de sitio y hay que rodear, como el coche parado. */
export interface Obstacle {
  x: number;
  z: number;
  collides(x: number, z: number, radius: number): boolean;
  /** Metros a los que puede tocar a alguien, si no es un turismo. */
  reach?: number;
  /** Hacia dónde mira, si girarlo cambia lo que tapa. */
  heading?: number;
}

/** Más allá de esta distancia a su centro, un obstáculo no toca a nadie. */
const OBSTACLE_REACH = 2.6;
const CELL = 0.5;
const RADIUS = 0.27;
const MAX_CLIMB = 0.42;
const MAX_VISITS = 12000;
/** Para dar con el paso de peatones: con menos se rinde y cruza por donde está. */
const CIVIC_VISITS = 40000;
/** Para quien no se rinde, como la policía: rodeos de varias manzanas. */
const FAR_VISITS = 60000;
/** Un camino así de largo cuesta de buscar: se repite con más calma. */
const LONG_STEPS = 40;
/** Cuánto tira la meta: por encima de 1 se miran muchas menos celdas a cambio de algún rodeo pequeño. */
const PULL = 1.3;
/** Lo que cuesta cada metro de calzada frente a uno de acera. */
const TOLL = 7;
/** Celdas de calzada que se perdonan: el roce con un bordillo no es cruzar por medio. */
const GRACE = 3;
/** Celdas alrededor de la meta que se miran para saber si está encerrada. */
const POCKET = 700;

/** Celdas que se recorren como mucho para dar con el sitio más a mano: casi cuatro hectáreas. */
const MAX_SPREAD = 150000;

/** Un camino pedido que se calcula poco a poco. */
export interface RouteJob {
  path: Vec2[] | null;
  done: boolean;
  /** Ya no interesa. */
  dropped: boolean;
  steps: Generator<void, Vec2[] | null, void>;
}

/** Huecos de la libreta: bastante más de lo que llega a tocar una búsqueda. */
const SLOTS = 1 << 17;

/**
 * Lo que apunta una búsqueda de cada celda que toca. Es una tabla pequeña y no
 * una casilla por cada medio metro de ciudad, que serían decenas de megas.
 */
class Notes {
  readonly cost = new Float32Array(SLOTS);
  readonly from = new Int32Array(SLOTS);
  private readonly cell = new Int32Array(SLOTS);
  private readonly stamp = new Int32Array(SLOTS);
  private run = 0;

  clear(): void {
    this.run += 1;
  }

  private seat(cell: number): number {
    let i = (Math.imul(cell, 0x9e3779b1) >>> 0) & (SLOTS - 1);
    while (this.stamp[i] === this.run && this.cell[i] !== cell) i = (i + 1) & (SLOTS - 1);
    return i;
  }

  has(cell: number): boolean {
    return this.stamp[this.seat(cell)] === this.run;
  }

  /** Hueco de la celda; si no tenía, se le da. */
  slot(cell: number): number {
    const i = this.seat(cell);
    this.stamp[i] = this.run;
    this.cell[i] = cell;
    return i;
  }
}

/** Celdas seguidas de cada página: medio kilómetro de una fila. */
const PAGE_BITS = 10;
const PAGE = 1 << PAGE_BITS;
/** Páginas que se guardan: unos 60 MB. De ahí en adelante se olvida lo recorrido y se empieza otra vez. */
const MAX_PAGES = 6000;

/** Lo que se sabe de un trozo de fila. Solo existe donde alguien ha buscado camino. */
class Page {
  /** 0 sin mirar, 1 libre, 2 ocupada. */
  readonly state = new Uint8Array(PAGE);
  readonly height = new Float32Array(PAGE);
  /** 0 sin mirar, 1 sin recargo, 2 con él. */
  readonly charge = new Uint8Array(PAGE);
  /** Celdas tapadas por los estorbos: valen las que llevan el sello del último reparto. */
  readonly busy = new Int32Array(PAGE);
}

/**
 * Caminos a pie por la planta baja en una cuadrícula de medio metro (A*). Las
 * celdas se miran la primera vez que hacen falta y se recuerdan.
 */
export class PathGrid {
  private readonly cols: number;
  private readonly rows: number;
  private readonly pages = new Map<number, Page>();
  /** La última página usada: casi siempre se vuelve a preguntar por la misma. */
  private last = -1;
  private recent: Page | null = null;
  private readonly notes = new Notes();
  private readonly lazyNotes = new Notes();
  private readonly jobs: RouteJob[] = [];
  /** Con esto, quien anda pide el camino y sigue a lo suyo hasta que `work` lo tenga. */
  lazy = false;
  private current: readonly Obstacle[] = [];
  private layout = 1;
  /** Celdas que tapa cada estorbo donde está: un coche aparcado se mira una vez, no en cada fotograma. */
  private readonly prints = new WeakMap<Obstacle, { x: number; z: number; heading: number | undefined; cells: number[] }>();
  private drawn = false;
  /** Sitio por el que se prefiere no andar: calzada fuera de un paso. */
  toll: ((x: number, z: number) => boolean) | null = null;

  constructor(
    private readonly world: WalkWorld,
    private readonly bounds: { x0: number; z0: number; x1: number; z1: number },
  ) {
    this.cols = Math.ceil((bounds.x1 - bounds.x0) / CELL);
    this.rows = Math.ceil((bounds.z1 - bounds.z0) / CELL);
  }

  private page(cell: number): Page {
    const at = Math.floor(cell / PAGE);
    if (at === this.last) return this.recent!;
    let page = this.pages.get(at);
    if (!page) this.pages.set(at, page = new Page());
    this.last = at;
    this.recent = page;
    return page;
  }

  private heightOf(cell: number): number {
    return this.page(cell).height[cell % PAGE]!;
  }

  /** Estorbos del momento; no se guardan en las celdas. */
  set obstacles(list: readonly Obstacle[]) {
    this.current = list;
    this.drawn = false;
  }

  /** Sella las celdas que tapan los estorbos, solo cuando alguien va a buscar camino. */
  private drawObstacles(): void {
    if (this.pages.size > MAX_PAGES) this.clear();
    this.drawn = true;
    this.layout += 1;
    for (const o of this.current) {
      let print = this.prints.get(o);
      if (!print || print.x !== o.x || print.z !== o.z || print.heading !== o.heading) {
        print = { x: o.x, z: o.z, heading: o.heading, cells: this.covered(o) };
        this.prints.set(o, print);
      }
      for (const cell of print.cells) this.page(cell).busy[cell % PAGE] = this.layout;
    }
  }

  private covered(o: Obstacle): number[] {
    const cells: number[] = [];
    const cx = Math.floor((o.x - this.bounds.x0) / CELL);
    const cz = Math.floor((o.z - this.bounds.z0) / CELL);
    const reach = Math.ceil((o.reach ?? OBSTACLE_REACH) / CELL);
    for (let z = Math.max(0, cz - reach); z <= Math.min(this.rows - 1, cz + reach); z += 1) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(this.cols - 1, cx + reach); x += 1) {
        const cell = z * this.cols + x;
        if (o.collides(this.x(cell), this.z(cell), RADIUS)) cells.push(cell);
      }
    }
    return cells;
  }

  /** Olvida lo aprendido (cambian los trozos de mundo cargados). */
  clear(): void {
    this.pages.clear();
    this.last = -1;
    this.recent = null;
    this.drawn = false;
  }

  /** Olvida solo un rectángulo del mundo: lo que acaba de cargarse. */
  forget(x0: number, z0: number, x1: number, z1: number): void {
    const col = (x: number): number => Math.min(this.cols, Math.max(0, Math.floor((x - this.bounds.x0) / CELL)));
    const row = (z: number): number => Math.min(this.rows, Math.max(0, Math.floor((z - this.bounds.z0) / CELL)));
    for (let j = row(z0); j < row(z1); j += 1) {
      const [from, to] = [j * this.cols + col(x0), j * this.cols + col(x1)];
      for (let at = Math.floor(from / PAGE); at * PAGE < to; at += 1) this.pages.get(at)?.state.fill(0, Math.max(0, from - at * PAGE), Math.min(PAGE, to - at * PAGE));
    }
  }

  private x(cell: number): number {
    return this.bounds.x0 + ((cell % this.cols) + 0.5) * CELL;
  }

  private z(cell: number): number {
    return this.bounds.z0 + (Math.floor(cell / this.cols) + 0.5) * CELL;
  }

  private hampered(x: number, z: number): boolean {
    return this.current.some((o) => Math.abs(x - o.x) < (o.reach ?? OBSTACLE_REACH) && Math.abs(z - o.z) < (o.reach ?? OBSTACLE_REACH) && o.collides(x, z, RADIUS));
  }

  private free(cell: number): boolean {
    if (!this.drawn) this.drawObstacles();
    return this.open(cell) && this.page(cell).busy[cell % PAGE] !== this.layout;
  }

  /** Libre en el mapa fijo, haya o no algo aparcado encima. */
  private open(cell: number): boolean {
    const { state, height } = this.page(cell);
    const i = cell % PAGE;
    if (state[i] === 0) {
      const x = this.x(cell);
      const z = this.z(cell);
      state[i] = this.world.collide(x, z, RADIUS, 0) ? 2 : 1;
      height[i] = this.world.groundAt(x, z);
    }
    return state[i] === 1;
  }

  /** ¿Toca un círculo algo fijo o alguno de los estorbos del momento? */
  hit(x: number, z: number, radius: number): boolean {
    return this.world.collide(x, z, radius, 0) || this.current.some((o) => {
      const far = (o.reach ?? OBSTACLE_REACH) + radius;
      return Math.abs(x - o.x) < far && Math.abs(z - o.z) < far && o.collides(x, z, radius);
    });
  }

  /** La misma calle para quien ocupa `by` metros más a cada lado. */
  wider(by: number): PathGrid {
    return new PathGrid({ collide: (x, z, r, floor) => this.world.collide(x, z, r + by, floor), groundAt: (x, z) => this.world.groundAt(x, z) }, this.bounds);
  }

  private readonly swollen = new WeakMap<Obstacle, Obstacle>();
  private source: readonly Obstacle[] | null = null;

  /** Copia los estorbos de otra, ensanchados. */
  shadow(other: PathGrid, by: number): void {
    if (this.source === other.current) return;
    this.source = other.current;
    this.obstacles = other.current.map((o) => {
      let big = this.swollen.get(o);
      if (!big) {
        big = {
          get x() { return o.x; }, get z() { return o.z; }, get heading() { return o.heading; },
          reach: (o.reach ?? OBSTACLE_REACH) + by, collides: (x, z, r) => o.collides(x, z, r + by),
        };
        this.swollen.set(o, big);
      }
      return big;
    });
  }

  /** Celda libre más cercana al punto, o −1. */
  private near(p: Vec2): number {
    const cx = Math.floor((p.x - this.bounds.x0) / CELL);
    const cz = Math.floor((p.z - this.bounds.z0) / CELL);
    let best = -1;
    let bestDist = Infinity;
    for (let dz = -3; dz <= 3; dz += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const x = cx + dx;
        const z = cz + dz;
        if (x < 0 || z < 0 || x >= this.cols || z >= this.rows) continue;
        const cell = z * this.cols + x;
        if (!this.free(cell)) continue;
        const dist = Math.hypot(this.x(cell) - p.x, this.z(cell) - p.z);
        if (dist < bestDist) {
          bestDist = dist;
          best = cell;
        }
      }
    }
    return best;
  }

  /** Zona a la que se llega a pie desde un punto. Cede el paso cada pocas celdas. */
  *reach(from: Vec2, radius: number): Generator<void, (p: Vec2) => boolean, void> {
    const seen = new Set<number>();
    const start = this.near(from);
    const queue = start < 0 ? [] : [start];
    if (start >= 0) seen.add(start);
    for (let head = 0; head < queue.length; head += 1) {
      const cell = queue[head]!;
      const cx = cell % this.cols;
      const cz = Math.floor(cell / this.cols);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = cx + dx;
        const z = cz + dz;
        if (x < 0 || z < 0 || x >= this.cols || z >= this.rows) continue;
        const next = z * this.cols + x;
        if (seen.has(next) || !this.open(next) || Math.abs(this.heightOf(next) - this.heightOf(cell)) > MAX_CLIMB) continue;
        if (Math.hypot(this.x(next) - from.x, this.z(next) - from.z) > radius) continue;
        seen.add(next);
        queue.push(next);
      }
      if (head % 32 === 31) yield;
    }
    return (p) => {
      const cell = this.near(p);
      return cell >= 0 && seen.has(cell) && Math.hypot(this.x(cell) - p.x, this.z(cell) - p.z) < 0.7;
    };
  }

  /** De unos cuantos sitios, el que queda más cerca andando. Cede el paso cada pocas celdas. */
  *closest(from: Vec2, spots: readonly Vec2[]): Generator<void, Vec2 | null, void> {
    const { cols, rows } = this;
    const wanted = new Map<number, Vec2>();
    for (const p of spots) {
      const [x, z] = [Math.floor((p.x - this.bounds.x0) / CELL), Math.floor((p.z - this.bounds.z0) / CELL)];
      if (x >= 0 && z >= 0 && x < cols && z < rows) wanted.set(z * cols + x, p);
    }
    const start = this.near(from);
    if (start < 0 || wanted.size === 0) return null;
    const seen = new Set([start]);
    const queue = [start];
    for (let head = 0; head < queue.length && head < MAX_SPREAD; head += 1) {
      const cell = queue[head]!;
      const spot = wanted.get(cell);
      if (spot) return spot;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = (cell % cols) + dx;
        const z = Math.floor(cell / cols) + dz;
        const next = z * cols + x;
        if (x < 0 || z < 0 || x >= cols || z >= rows || seen.has(next) || !this.open(next) || Math.abs(this.heightOf(next) - this.heightOf(cell)) > MAX_CLIMB) continue;
        seen.add(next);
        queue.push(next);
      }
      if (head % 32 === 31) yield;
    }
    return null;
  }

  /**
   * Barrios a pie: trozos de acera unidos entre sí por pasos de peatones. Da el
   * número del de cada punto; 0, si está en la calzada o fuera del radio.
   */
  *wards(center: Vec2, radius: number): Generator<void, (p: Vec2) => number, void> {
    const col = (x: number): number => Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.bounds.x0) / CELL)));
    const row = (z: number): number => Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.bounds.z0) / CELL)));
    const [x0, x1, z0, z1] = [col(center.x - radius), col(center.x + radius), row(center.z - radius), row(center.z + radius)];
    const wide = x1 - x0 + 1;
    const ward = new Uint16Array(wide * (z1 - z0 + 1));
    const spot = (cell: number): number => (Math.floor(cell / this.cols) - z0) * wide + (cell % this.cols) - x0;
    let count = 0;
    let work = 0;
    // Basta con mirar uno de cada tantos puntos para dar con todos los barrios que cuentan.
    for (let sz = z0; sz <= z1; sz += 4) {
      for (let sx = x0; sx <= x1; sx += 4) {
        const seed = sz * this.cols + sx;
        if (ward[spot(seed)] || !this.open(seed) || this.tolled(seed)) continue;
        count += 1;
        ward[spot(seed)] = count;
        const queue = [seed];
        for (let head = 0; head < queue.length; head += 1) {
          const cell = queue[head]!;
          const cx = cell % this.cols;
          const cz = Math.floor(cell / this.cols);
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const x = cx + dx;
            const z = cz + dz;
            if (x < x0 || z < z0 || x > x1 || z > z1) continue;
            const next = z * this.cols + x;
            if (ward[spot(next)] || !this.open(next) || this.tolled(next) || Math.abs(this.heightOf(next) - this.heightOf(cell)) > MAX_CLIMB) continue;
            ward[spot(next)] = count;
            queue.push(next);
          }
          if ((work += 1) % 32 === 0) yield;
        }
      }
    }
    return (p) => {
      const cell = this.near(p);
      const [cx, cz] = [cell % this.cols, Math.floor(cell / this.cols)];
      return cell < 0 || cx < x0 || cx > x1 || cz < z0 || cz > z1 ? 0 : ward[spot(cell)]!;
    };
  }

  /** ¿Hay algo fijo en ese punto? */
  blocked(p: Vec2): boolean {
    return this.world.collide(p.x, p.z, RADIUS, 0);
  }

  /** Centro de la celda libre más cercana: por ahí se sale de un enganche. */
  refuge(p: Vec2): Vec2 | null {
    const cell = this.near(p);
    return cell < 0 ? null : { x: this.x(cell), z: this.z(cell) };
  }

  /** ¿Se puede ir en línea recta sin tropezar? */
  straight(a: Vec2, b: Vec2): boolean {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(dist / 0.3);
    let y = this.world.groundAt(a.x, a.z);
    for (let i = 1; i <= steps; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const z = a.z + ((b.z - a.z) * i) / steps;
      const next = this.world.groundAt(x, z);
      if (Math.abs(next - y) > MAX_CLIMB || this.world.collide(x, z, RADIUS, 0) || this.hampered(x, z)) return false;
      y = next;
    }
    return true;
  }

  private tolled(cell: number): boolean {
    const { charge } = this.page(cell);
    const i = cell % PAGE;
    if (charge[i] === 0) charge[i] = this.toll?.(this.x(cell), this.z(cell)) ? 2 : 1;
    return charge[i] === 2;
  }

  /** ¿Se va en línea recta sin cruzar la calzada por donde no toca? Si ya está en ella, vale con que salga enseguida. */
  proper(a: Vec2, b: Vec2): boolean {
    if (!this.toll) return true;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
    let leaving = true;
    for (let i = 0; i <= steps; i += 1) {
      const cx = Math.floor((a.x + ((b.x - a.x) * i) / Math.max(1, steps) - this.bounds.x0) / CELL);
      const cz = Math.floor((a.z + ((b.z - a.z) * i) / Math.max(1, steps) - this.bounds.z0) / CELL);
      if (cx < 0 || cz < 0 || cx >= this.cols || cz >= this.rows) continue;
      if (!this.tolled(cz * this.cols + cx)) leaving = false;
      else if (!leaving || i > GRACE) return false;
    }
    return true;
  }

  /** Celdas de calzada fuera de un paso que pisa un camino, sin contar las de salida si ya estaba en ella. */
  trespass(path: readonly Vec2[]): number {
    if (!this.toll) return 0;
    let count = 0;
    let out = false;
    path.forEach((p, i) => {
      const cell = this.near(p);
      if (cell < 0 || !this.tolled(cell)) out = true;
      else if (out || i > GRACE * 3) count += 1;
    });
    return count;
  }

  /** ¿Hay aire entre dos personas, sin pilar ni muro que cruce sus manos? */
  between(a: Vec2, b: Vec2): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let i = 1; i < steps; i += 1) {
      if (this.world.collide(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps, 0.12, 0)) return false;
    }
    return true;
  }

  /** La meta está en un hueco cerrado (un patio, detrás de unas mesas) que no incluye la salida. */
  private pocketed(goal: number, start: number, notes: Notes): boolean {
    notes.clear();
    const queue = [goal];
    notes.slot(goal);
    for (let head = 0; head < queue.length; head += 1) {
      const cell = queue[head]!;
      if (cell === start || queue.length > POCKET) return false;
      const cx = cell % this.cols;
      for (const step of [cx + 1 < this.cols ? 1 : 0, cx > 0 ? -1 : 0, this.cols, -this.cols]) {
        const next = cell + step;
        if (step === 0 || next < 0 || next >= this.cols * this.rows || notes.has(next)) continue;
        if (!this.free(next) || Math.abs(this.heightOf(next) - this.heightOf(cell)) > MAX_CLIMB) continue;
        notes.slot(next);
        queue.push(next);
      }
    }
    return true;
  }

  /** Puntos de paso hasta `to` (sin el de partida), o `null` si no hay camino. `civic` cruza por los pasos si no quedan muy lejos. */
  find(from: Vec2, to: Vec2, civic = false, far = false): Vec2[] | null {
    const work = this.route(from, to, civic, this.notes, far);
    for (;;) {
      const step = work.next();
      if (step.done) return step.value;
    }
  }

  /** Lo mismo, sin prisa: `work` lo va haciendo entre fotogramas. */
  ask(from: Vec2, to: Vec2, civic = false, far = false): RouteJob {
    const job: RouteJob = { path: null, done: false, dropped: false, steps: this.route({ x: from.x, z: from.z }, { x: to.x, z: to.z }, civic, this.lazyNotes, far) };
    this.jobs.push(job);
    return job;
  }

  /** Avanza los caminos pedidos sin pasar de `budget` ms. */
  work(budget: number): void {
    const until = performance.now() + budget;
    while (this.jobs.length > 0) {
      const job = this.jobs[0]!;
      const step = job.dropped ? null : job.steps.next();
      if (!step || step.done) {
        job.path = step?.value ?? null;
        job.done = true;
        this.jobs.shift();
      }
      if (performance.now() >= until) return;
    }
  }

  private *route(from: Vec2, to: Vec2, civic: boolean, notes: Notes, far: boolean): Generator<void, Vec2[] | null, void> {
    const start = this.near(from);
    const goal = this.near(to);
    if (start < 0 || goal < 0 || this.pocketed(goal, start, notes)) return null;
    yield;
    if (far) {
      // De atrás hacia delante: el escondite suele estar en el lado estrecho y desde la calle abierta se miraría media ciudad.
      const back = yield* this.search(goal, start, false, notes, FAR_VISITS);
      return back && [...back.reverse().slice(1), { x: this.x(goal), z: this.z(goal) }];
    }
    // Si el rodeo es demasiado largo, cruza por donde está.
    return (civic && this.toll ? yield* this.search(start, goal, true, notes, CIVIC_VISITS) : null) ?? (yield* this.search(start, goal, false, notes, MAX_VISITS));
  }

  private *search(start: number, goal: number, civic: boolean, notes: Notes, most: number): Generator<void, Vec2[] | null, void> {
    notes.clear();
    const { cols, rows } = this;
    const { cost, from } = notes;
    const guess = (c: number): number => {
      const dx = Math.abs((c % cols) - (goal % cols));
      const dz = Math.abs(Math.floor(c / cols) - Math.floor(goal / cols));
      return PULL * (Math.max(dx, dz) + 0.414 * Math.min(dx, dz));
    };
    const heap: { cell: number; rank: number }[] = [];
    const push = (cell: number, rank: number): void => {
      let i = heap.push({ cell, rank }) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (heap[up]!.rank <= heap[i]!.rank) break;
        [heap[up], heap[i]] = [heap[i]!, heap[up]!];
        i = up;
      }
    };
    const pop = (): number => {
      const top = heap[0]!.cell;
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        for (let i = 0; ;) {
          let small = i;
          for (const child of [i * 2 + 1, i * 2 + 2]) if (child < heap.length && heap[child]!.rank < heap[small]!.rank) small = child;
          if (small === i) break;
          [heap[small], heap[i]] = [heap[i]!, heap[small]!];
          i = small;
        }
      }
      return top;
    };
    const first = notes.slot(start);
    cost[first] = 0;
    from[first] = -1;
    push(start, guess(start));
    for (let visits = 0; heap.length > 0 && visits < most;) {
      const { rank } = heap[0]!;
      const cell = pop();
      // Quedó anticuada: ya se encontró un camino más corto hasta ella.
      if (rank > cost[notes.slot(cell)]! + guess(cell) + 1e-3) continue;
      visits += 1;
      if (visits % 48 === 0) yield;
      if (cell === goal) {
        const points: Vec2[] = [];
        for (let c = cell; c !== start && c >= 0; c = from[notes.slot(c)]!) points.push({ x: this.x(c), z: this.z(c) });
        return points.reverse();
      }
      const spent = cost[notes.slot(cell)]!;
      const cx = cell % cols;
      const cz = Math.floor(cell / cols);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if ((dx === 0 && dz === 0) || cx + dx < 0 || cz + dz < 0 || cx + dx >= cols || cz + dz >= rows) continue;
          const next = cell + dz * cols + dx;
          if (!this.free(next) || Math.abs(this.heightOf(next) - this.heightOf(cell)) > MAX_CLIMB) continue;
          // En diagonal no se recortan esquinas.
          if (dx !== 0 && dz !== 0 && (!this.free(cell + dx) || !this.free(cell + dz * cols))) continue;
          const total = spent + (dx !== 0 && dz !== 0 ? 1.414 : 1) * (civic && this.tolled(next) ? TOLL : 1);
          const known = notes.has(next);
          const at = notes.slot(next);
          // Se guarda con menos cifras de las que se calcula: sin margen, por redondeo todo parece una mejora y se repite.
          if (known && total >= cost[at]! - 1e-3) continue;
          cost[at] = total;
          from[at] = cell;
          push(next, total + guess(next));
        }
      }
    }
    return null;
  }
}

/** Sin avanzar `STALL_M` en `STALL_S` segundos, está enganchado; a la tercera, desiste. */
const STALL_M = 0.25;
const STALL_S = 0.8;
const STALLS = 3;
/** Cada cuánto busca un atajo quien camina. */
const GLANCE_S = 0.06;

/** Lleva a una persona hasta un destino, replanificando de vez en cuando. */
export class Walker {
  private path: Vec2[] = [];
  private wait = 0;
  private goalX = NaN;
  private goalZ = NaN;
  private markX = NaN;
  private markZ = NaN;
  private idle = 0;
  private stalls = 0;
  /** Lo que falta para volver a buscar un atajo. */
  private glance = 0;
  /** Punto despejado al que ir antes de seguir. */
  private detour: Vec2 | null = null;
  private job: RouteJob | null = null;
  private jobTo: Vec2 = { x: 0, z: 0 };
  /** No hay forma de llegar. */
  lost = false;
  /** Sin prisa: cruza por los pasos de peatones. */
  civic = false;
  /** Antes que cruzar por mitad de la calzada, renuncia a ir. */
  wary = false;
  /** Acaba de renunciar por eso. */
  barred = false;
  /** Busca aunque el rodeo sea de varias manzanas. */
  far = false;

  /** Está esperando porque quiere: no es un enganche. */
  hold(): void {
    this.markX = this.markZ = NaN;
    this.idle = this.stalls = 0;
  }

  reset(): void {
    this.path = [];
    this.drop();
    this.wait = 0;
    this.goalX = this.goalZ = this.markX = this.markZ = NaN;
    this.idle = this.stalls = 0;
    this.detour = null;
    this.lost = false;
  }

  private drop(): void {
    if (this.job) this.job.dropped = true;
    this.job = null;
  }

  /** El camino, o ninguno si no le parece bien. */
  private fit(grid: PathGrid, path: Vec2[] | null): Vec2[] {
    if (!path) return [];
    this.barred = this.civic && this.wary && grid.trespass(path) > GRACE;
    return this.barred ? [] : path;
  }

  /** Recoge el camino pedido, si ya está. Mientras se hacía ha seguido andando: se salta lo que queda atrás. */
  private collect(grid: PathGrid, from: Vec2): void {
    const { job } = this;
    if (!job?.done) return;
    this.job = null;
    const path = this.fit(grid, job.path);
    this.lost = path.length === 0;
    let nearest = 0;
    const off = (p: Vec2): number => Math.hypot(p.x - from.x, p.z - from.z);
    for (let i = 1; i < Math.min(path.length, 24); i += 1) if (off(path[i]!) < off(path[nearest]!)) nearest = i;
    this.path = path.slice(nearest);
  }

  /** Lleva la cuenta de lo que avanza; true si acaba de engancharse. */
  private stalled(from: Vec2, dt: number): boolean {
    const gone = Math.hypot(from.x - this.markX, from.z - this.markZ);
    if (!(gone <= STALL_M)) {
      this.markX = from.x;
      this.markZ = from.z;
      // El rodeo no cuenta como avance: si vuelve al mismo sitio, acabará por desistir.
      if (!this.detour && this.idle < STALL_S) this.stalls = Math.max(0, this.stalls - 0.1);
      this.idle = 0;
      return false;
    }
    this.idle += dt;
    if (this.idle < STALL_S) return false;
    this.idle = 0;
    this.stalls += 1;
    return true;
  }

  /** Siguiente punto hacia el que caminar. `search` deja (o no) buscar camino ahora. */
  next(grid: PathGrid, from: Vec2, to: Vec2, dt: number, every = 0.8, search: () => boolean = () => true): Vec2 | null {
    this.wait -= dt;
    this.collect(grid, from);
    if (this.job && Math.hypot(to.x - this.jobTo.x, to.z - this.jobTo.z) > 3) this.drop();
    // Esperar a que esté el camino no es engancharse.
    if (this.job && this.path.length === 0) this.hold();
    else if (this.stalled(from, dt)) {
      this.wait = 0;
      this.detour = grid.refuge(from);
      if (this.stalls >= STALLS) {
        this.stalls = 0;
        this.lost = true;
        this.drop();
        this.path = [];
        this.wait = every;
        this.goalX = to.x;
        this.goalZ = to.z;
        return null;
      }
    }
    if (this.detour) {
      if (Math.hypot(this.detour.x - from.x, this.detour.z - from.z) > 0.12) return this.detour;
      this.detour = null;
    }
    const moved = Math.hypot(to.x - this.goalX, to.z - this.goalZ);
    if (!this.job && (this.wait <= 0 || !(moved <= 3))) {
      if (grid.straight(from, to) && (!this.civic || grid.proper(from, to))) {
        this.path = [{ x: to.x, z: to.z }];
        this.lost = false;
      } else if (search()) {
        if (grid.lazy) {
          this.job = grid.ask(from, to, this.civic, this.far);
          this.jobTo = { x: to.x, z: to.z };
          // A otro sitio: el camino viejo ya no vale.
          if (!(moved <= 3)) this.path = [];
        } else {
          this.path = this.fit(grid, grid.find(from, to, this.civic, this.far));
          this.lost = this.path.length === 0;
        }
      } else return this.path[0] ?? null;
      this.wait = this.path.length > LONG_STEPS ? every * 5 : every;
      this.goalX = to.x;
      this.goalZ = to.z;
    }
    const { path } = this;
    // En el último tramo sigue al destino si se mueve, sin esperar al próximo cálculo.
    if (path.length === 1 && moved < 2) path[0] = { x: to.x, z: to.z };
    // Pasa al siguiente punto sin recortar la esquina que lo separa.
    while (path.length > 1) {
      const off = Math.hypot(path[0]!.x - from.x, path[0]!.z - from.z);
      if (off > 0.45 || (off > 0.12 && !grid.straight(from, path[1]!))) break;
      path.shift();
    }
    // Ataja al punto más lejano al que se llega en línea recta; mirarlo en cada fotograma no lo hace andar mejor.
    this.glance -= dt;
    if (this.glance > 0) return path[0] ?? null;
    this.glance = GLANCE_S;
    for (const ahead of [8, 4, 2]) {
      if (path.length > ahead && grid.straight(from, path[ahead]!) && (!this.civic || grid.proper(from, path[ahead]!))) {
        path.splice(0, ahead);
        break;
      }
    }
    return path[0] ?? null;
  }
}
