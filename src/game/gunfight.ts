import type { Vec2 } from '../core/geom';
import type { PathGrid, Walker } from '../core/path';
import type { NpcAgent } from './npc';

/** Sitio en el que cubrirse y, a un paso, desde dónde asomarse a disparar. */
interface Nook {
  hide: Vec2;
  peek: Vec2;
  /** El otro lado, si también se puede asomar por ahí. */
  other: Vec2 | null;
}

/** Lo que lleva cada uno en un tiroteo. */
export interface GunDuty {
  aimed: number;
  wait: number;
  /** Algo se cruza en su línea de tiro. */
  barred: boolean;
  rounds: number;
  walker: Walker;
  nook: Nook | null;
  /** Segundos hasta que vuelve a buscar dónde cubrirse. */
  rethink: number;
  /** Asomado, y lo que le queda de estar asomado o a cubierto. */
  out: boolean;
  phase: number;
  hurt: boolean;
  /** Segundos que lleva encañonado. */
  covered: number;
}

export interface GunHooks<D> {
  /** ¿Saben buscar dónde cubrirse? */
  covers(): boolean;
  /** ¿Hay línea de tiro limpia entre dos puntos de la calle? */
  open(from: Vec2, to: Vec2): boolean;
  /** Dispara; `false` si al final no ha apretado el gatillo. */
  shoot(a: NpcAgent): boolean | void;
  alive(id: number): boolean;
  /** Ya pueden abrir fuego. */
  cleared(): boolean;
  /** Ha encontrado dónde cubrirse. */
  cover(a: NpcAgent): void;
  /** Levanta el arma hacia un punto. */
  level(a: NpcAgent, duty: D, at: Vec2, dt: number): void;
  walk(a: NpcAgent, duty: D, to: Vec2, speed: number, dt: number): void;
}

export const RANGE = 13;
export const MAGAZINE = 10;
/** Entre todos no disparan más seguido que esto. */
const VOLLEY_S = 0.34;
const RELOAD_S = 2.2;
/** Anillos en los que busca dónde cubrirse, sitios que prueba en total y miradas por fotograma. */
const NOOK_RINGS = [1.6, 3.2, 5, 7];
const NOOK_SPOTS = 1 + NOOK_RINGS.length * 12;
const NOOK_LOOKS = 6;
const CHASE_SPEED = 4.5;

export const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Disparar y cubrirse en grupo: lo comparten la policía y las bandas. Quién es el blanco y cuándo se tira lo decide cada uno. */
export class Gunfight<D extends GunDuty> {
  private volley = 0;
  private scout = 0;
  /** Búsqueda de refugio a medias. */
  private hunt: { id: number; x: number; z: number; next: number; best: Nook | null; oneSided: boolean; score: number } | null = null;

  constructor(private readonly grid: PathGrid, private readonly duties: Map<number, D>, private readonly hooks: GunHooks<D>) {}

  tick(dt: number): void {
    this.volley -= dt;
    this.scout -= dt;
  }

  ready(duty: D): boolean {
    return this.hooks.cleared() && duty.aimed > 0.55 && duty.wait <= 0 && this.volley <= 0;
  }

  fire(a: NpcAgent, duty: D): boolean {
    const gun = a.gun!;
    duty.barred = this.hooks.shoot(a) === false;
    if (duty.barred) {
      duty.wait = 0.25;
      return false;
    }
    this.volley = VOLLEY_S;
    gun.shots += 1;
    duty.rounds -= 1;
    duty.wait = 0.62 + ((a.id * 37 + gun.shots * 53) % 40) / 100;
    if (duty.rounds <= 0) {
      duty.rounds = MAGAZINE;
      duty.wait = RELOAD_S;
      gun.reloads += 1;
    }
    return true;
  }

  sidestep(a: NpcAgent, suspect: Vec2, speed = 1.8): void {
    const dist = gap(a, suspect) || 1;
    const way = a.id % 2 ? 1 : -1;
    // Si por su lado hay algo, por el otro.
    for (const side of [way, -way]) {
      const to = { x: a.x + ((suspect.z - a.z) / dist) * side * 1.6, z: a.z - ((suspect.x - a.x) / dist) * side * 1.6 };
      if (!this.grid.straight(a, to)) continue;
      a.goal = { ...to, speed };
      return;
    }
  }

  /** Comprueba que el sitio en el que se cubre sigue sirviendo y, si no, busca otro. */
  settle(a: NpcAgent, duty: D, suspect: Vec2): void {
    if (!this.hooks.covers()) return;
    if (duty.nook) {
      const far = gap(duty.nook.hide, suspect);
      if (far > 4 && far < RANGE + 2 && !(duty.rethink <= 0 && this.hooks.open(duty.nook.hide, suspect))) {
        if (duty.rethink <= 0) duty.rethink = 0.7;
        return;
      }
      duty.nook = null;
      duty.rethink = 0;
    }
    // Buscar cuesta: uno cada vez, y el que empieza termina.
    if (duty.rethink > 0 || (this.scout > 0 && this.hunt?.id !== a.id)) return;
    this.scout = 0.12;
    const nook = this.nook(a, suspect, duty.hurt ? 9 : 5.5);
    if (nook === undefined) return;
    duty.nook = nook;
    duty.rethink = duty.nook ? 0.7 : 2.5;
    duty.out = false;
    duty.phase = 0.4;
    if (duty.nook) this.hooks.cover(a);
  }

  /**
   * Punto cercano que el sospechoso no ve, con otro al lado desde el que sí se le ve. Son muchas
   * miradas: se hacen unas pocas por fotograma, y hasta terminar devuelve `undefined`.
   */
  private nook(a: NpcAgent, suspect: Vec2, least: number): Nook | null | undefined {
    const { grid } = this;
    if (this.hunt?.id !== a.id || gap(a, this.hunt) > 2.5) this.hunt = { id: a.id, x: a.x, z: a.z, next: 0, best: null, oneSided: true, score: Infinity };
    const hunt = this.hunt;
    let looks = 0;
    const clear = (from: Vec2): boolean => {
      looks += 1;
      return this.hooks.open(from, suspect);
    };
    const taken = [...this.duties].filter(([id]) => id !== a.id).flatMap(([, d]) => (d.nook ? [d.nook.hide] : []));
    const lean = (hide: Vec2, sides: readonly number[]): Vec2 | null => {
      const far = gap(hide, suspect);
      const [ux, uz] = [(suspect.x - hide.x) / far, (suspect.z - hide.z) / far];
      for (const side of sides) {
        const peek = { x: hide.x + uz * side, z: hide.z - ux * side };
        if (!grid.blocked(peek) && clear(peek) && grid.straight(hide, peek)) return peek;
      }
      return null;
    };
    for (; hunt.next < NOOK_SPOTS; hunt.next += 1) {
      if (looks >= NOOK_LOOKS) return undefined;
      // El primero, donde está; los demás, en anillos de doce cada vez más lejos.
      const r = hunt.next ? NOOK_RINGS[Math.floor((hunt.next - 1) / 12)]! : 0;
      if (r > hunt.score) break;
      const angle = (((hunt.next + 11) % 12) / 12) * Math.PI * 2 + r;
      const hide = { x: hunt.x + Math.sin(angle) * r, z: hunt.z + Math.cos(angle) * r };
      const far = gap(hide, suspect);
      // Mejor desde otro ángulo que los compañeros: así no se cubre de todos a la vez.
      const bearing = Math.atan2(hide.x - suspect.x, hide.z - suspect.z);
      const crowded = taken.filter((t) => Math.cos(Math.atan2(t.x - suspect.x, t.z - suspect.z) - bearing) > 0.88).length;
      const cost = r + Math.abs(far - 9) * 0.35 + crowded * 1.6;
      if (cost >= hunt.score || far < least || far > RANGE || grid.blocked(hide) || taken.some((t) => gap(t, hide) < 1.2) || clear(hide)) continue;
      const right = lean(hide, [0.9, 1.5]);
      const peek = right ?? lean(hide, [-0.9, -1.5]);
      if (!peek) continue;
      hunt.best = { hide, peek, other: null };
      hunt.oneSided = !right;
      hunt.score = cost;
    }
    this.hunt = null;
    // El otro lado solo se mira en el sitio elegido.
    if (hunt.best && !hunt.oneSided) hunt.best.other = lean(hunt.best.hide, [-0.9, -1.5]);
    return hunt.best;
  }

  /** Se cubre, se asoma, dispara un par de veces y se vuelve a meter. */
  fromCover(a: NpcAgent, duty: D, sees: boolean, suspect: Vec2, dt: number): void {
    const { hide, peek } = duty.nook!;
    const gun = a.gun!;
    duty.phase -= dt;
    const to = duty.out ? peek : hide;
    const off = gap(a, to);
    a.goal = undefined;
    if (off > 2.2) this.hooks.walk(a, duty, to, CHASE_SPEED, dt);
    else if (off > 0.12) a.goal = { x: to.x, z: to.z, speed: duty.out ? 1.8 : 2.8 };
    if (duty.out) {
      if (sees) this.hooks.level(a, duty, suspect, dt);
      if (sees && this.ready(duty) && this.fire(a, duty) && gun.shots % (2 + (a.id % 2)) === 0) duty.phase = 0;
      // Le apuntan justo a él: se mete ya, no espera a recibir.
      const pinned = duty.covered > 0.45;
      if (!pinned && (duty.phase > 0 || (sees && duty.aimed < 0.7))) return;
      duty.out = false;
      duty.phase = (duty.hurt ? 2.6 : 1) + ((a.id * 31 + gun.shots * 17) % 10) / 10 + duty.wait * 0.6;
      return;
    }
    duty.aimed = 0;
    gun.aiming = false;
    a.face = off < 0.6 ? Math.atan2(suspect.x - a.x, suspect.z - a.z) : undefined;
    if (off < 0.3) a.gesture = 'squat';
    if (duty.phase <= 0 && off < 0.6) {
      // Se turnan: mientras la mitad se cubre, la otra mitad lo tiene a tiro.
      const mates = [...this.duties].filter(([id, d]) => id !== a.id && d.nook && this.hooks.alive(id)).map(([, d]) => d);
      if (mates.filter((d) => d.out).length > mates.length / 2) {
        duty.phase = 0.3;
        return;
      }
      // Y no siempre por el mismo lado.
      const nook = duty.nook!;
      if (nook.other && (duty.covered > 0 || (gun.shots + a.id) % 2)) [nook.peek, nook.other] = [nook.other, nook.peek];
      duty.covered = 0;
      duty.out = true;
      duty.phase = 2.6;
    }
  }
}
