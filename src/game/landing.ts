import type { Vec2 } from '../core/geom';
import type { PathGrid } from '../core/path';
import { laneEnds, linksNear, type RoadNet } from '../core/roads';

/** Hasta dónde se busca calzada alrededor del sitio. */
const ROOM_M = 260;
/** Metros entre los puntos de cada calle que valen para parar. */
const EVERY_M = 3;
/** Si el sitio se mueve más que esto, se busca otra vez. */
const MOVED_M = 5;
/** Y hasta aquí vale lo que ya se había encontrado. */
const KEEP_M = 60;
/** Lo que avanza el reparto en cada fotograma, de 32 en 32 celdas. */
const STEPS = 30;

/** Puntos de la calzada en los que se puede parar un coche; con `buses`, también en las calles reservadas al autobús. */
export const kerbs = (net: RoadNet, buses = false) => (goal: Vec2): Vec2[] => {
  const spots: Vec2[] = [];
  for (const link of linksNear(net, goal, ROOM_M)) {
    if (net.links[link]!.bus && !buses) continue;
    const [a, b] = laneEnds(net, link);
    const parts = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / EVERY_M));
    for (let i = 0; i <= parts; i += 1) spots.push({ x: a.x + ((b.x - a.x) * i) / parts, z: a.z + ((b.z - a.z) * i) / parts });
  }
  return spots;
};

/**
 * Puntos de los alrededores que no se ven: por ahí aparecen los que llegan a pie. Con un rumbo, solo
 * los de ese lado, para que cada uno llegue por una calle distinta.
 */
export const corners = (hidden: (x: number, z: number) => boolean, bearing?: () => number | null) => (goal: Vec2): Vec2[] => {
  const spots: Vec2[] = [];
  const side = bearing?.() ?? null;
  for (let r = 24; r <= 72; r += 3) {
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2 + r;
      if (side !== null && Math.cos(angle - side) < 0.6) continue;
      const p = { x: goal.x + Math.sin(angle) * r, z: goal.z + Math.cos(angle) * r };
      if (hidden(p.x, p.z)) spots.push(p);
    }
  }
  return spots;
};

/**
 * Desde dónde llegar andando a un sitio. La calzada más cercana en línea recta
 * puede ser la de la calle de atrás, con toda una manzana por medio: se reparte
 * desde el sitio, a pie, y vale el primer punto de los posibles que se toca. Se
 * calcula entre varios fotogramas.
 */
export class Landing {
  private goal: Vec2 | null = null;
  private found: Vec2 | null = null;
  private search: Generator<void, Vec2 | null, void> | null = null;

  constructor(private readonly grid: PathGrid, private readonly spots: (goal: Vec2) => Vec2[]) {}

  /** Punto para ir a `goal`; `null` mientras no se sabe o si no hay ninguno. */
  to(goal: Vec2): Vec2 | null {
    if (!this.goal || (this.search === null && Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) > MOVED_M) || Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) > KEEP_M) {
      // Mientras busca otra vez sirve el sitio de antes, si no se ha ido lejos: a quien corre no se le pierde.
      if (!this.goal || Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) > KEEP_M) this.found = null;
      this.goal = { x: goal.x, z: goal.z };
      this.search = this.grid.closest(goal, this.spots(goal));
    }
    for (let i = 0; this.search && i < STEPS; i += 1) {
      const step = this.search.next();
      if (!step.done) continue;
      this.found = step.value;
      this.search = null;
    }
    return this.found;
  }

  /** ¿Ha terminado de buscar? Con esto, un `null` es que no hay ninguno. */
  get settled(): boolean {
    return this.goal !== null && this.search === null;
  }

  /** Lo que había encontrado ya no vale: la próxima vez busca de nuevo. */
  forget(): void {
    this.goal = null;
    this.found = null;
  }
}
