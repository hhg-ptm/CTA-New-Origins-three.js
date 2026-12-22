import type { Vec2 } from '../core/geom';
import { Walker, type PathGrid } from '../core/path';
import type { NpcAgent, NpcManager } from './npc';

/** Lo que la policía sabe del jugador en cada fotograma. */
export interface Suspect {
  x: number;
  z: number;
  floor: number;
  speed: number;
  /** Lleva un arma en la mano. */
  armed: boolean;
  inCar: boolean;
  alive: boolean;
}

export interface PoliceHooks {
  /** ¿Hay línea de visión limpia entre dos puntos de la misma planta? */
  sees(from: NpcAgent, to: Suspect): boolean;
  /** Dispara; el que llama resuelve la bala. `false` si al final no ha apretado el gatillo. */
  shoot(officer: NpcAgent): boolean | void;
  /** Da el alto, una vez por persecución. */
  warn(officer: NpcAgent): void;
  /** Ladrón al que persigue la calle, si lo hay. */
  quarry?(): NpcAgent | null;
  /** Un agente lo alcanza. */
  collar?(officer: NpcAgent): void;
  /** Agentes que van en coche: también ven. */
  aboard?(): readonly NpcAgent[];
  /** Puerta del coche patrulla de un agente, si puede volver a él. */
  ride?(officer: NpcAgent): Vec2 | null;
  /** Se sube a su coche. */
  embark?(officer: NpcAgent): void;
  /** Los refuerzos llegan en coche: no hacen falta los de a pie. */
  motorised?(): boolean;
}

interface Duty {
  aimed: number;
  wait: number;
  rounds: number;
  walker: Walker;
  cuff: number;
}

const SIGHT = 24;
const RANGE = 13;
const CHASE_SPEED = 4.5;
/** Tiempo que da para soltar el arma antes de abrir fuego. */
export const WARNING_S = 1.6;
const MAGAZINE = 10;
const RELOAD_S = 2.2;
/** Agentes a la vez según el nivel de búsqueda. */
export const FORCE_BY_LEVEL = [1, 1, 1, 2, 3, 4] as const;
const REINFORCE_S = 6;

/**
 * Patrulla, persecución y tiroteo. Con nivel 2 vienen a detener; desde el 3, si
 * el jugador lleva un arma en la mano o huye en coche, dan el alto y disparan.
 * Guardar el arma y quedarse quieto permite que lo detengan sin tiros.
 */
export class PoliceForce {
  /** Último sitio donde lo vieron; hacia ahí van si lo pierden. */
  lastSeen: Vec2 | null = null;
  private unseen = 0;
  private warned = false;
  private warning = 0;
  private callIn = REINFORCE_S;
  private nextId = 9000;
  private readonly duties = new Map<number, Duty>();

  constructor(
    private readonly npcs: NpcManager,
    private readonly grid: PathGrid,
    private readonly entries: readonly Vec2[],
    private readonly hooks: PoliceHooks,
  ) {}

  get officers(): NpcAgent[] {
    return this.npcs.agents.filter((a) => a.active && a.alive && a.role === 'police');
  }

  /** Un delito visto por alguien: ya saben dónde está. */
  tip(x: number, z: number): void {
    this.lastSeen = { x, z };
    this.unseen = 0;
  }

  /** Vuelve a la calma: se retiran los refuerzos. */
  standDown(): void {
    this.lastSeen = null;
    this.warned = false;
    this.warning = 0;
    this.unseen = 0;
    this.callIn = REINFORCE_S;
    this.duties.clear();
    for (const a of this.npcs.agents) {
      if (a.role !== 'police') continue;
      a.gun = undefined;
      a.face = undefined;
      // Si no se olvida del sitio al que iba, se queda allí plantado para siempre.
      a.goal = undefined;
      if (a.alive && a.behavior !== 'patrol') a.behavior = 'patrol';
    }
  }

  /** Avanza un fotograma. `seen` frena el olvido y `arrest` detiene al jugador. */
  update(dt: number, wanted: number, suspect: Suspect): { seen: boolean; arrest: boolean } {
    const result = { seen: false, arrest: false };
    if (wanted < 2 || !suspect.alive) {
      if (this.lastSeen || this.warned) this.standDown();
      for (const a of this.officers) {
        // El susto o un golpe no convierten a un agente en fugitivo.
        if (a.behavior !== 'patrol') a.behavior = 'patrol';
      }
      this.chaseThief(dt);
      this.retire(suspect, dt);
      return result;
    }

    const officers = this.officers;
    const sight = officers.map((a) => a.down <= 0 && a.floor === suspect.floor
      && Math.hypot(a.x - suspect.x, a.z - suspect.z) < SIGHT && this.hooks.sees(a, suspect));
    result.seen = sight.includes(true) || (this.hooks.aboard?.() ?? []).some((a) => suspect.floor === 0
      && Math.hypot(a.x - suspect.x, a.z - suspect.z) < SIGHT && this.hooks.sees(a, suspect));
    if (result.seen || !this.lastSeen) this.tip(suspect.x, suspect.z);
    else this.unseen += dt;

    const deadly = wanted >= 3 && (suspect.armed || (suspect.inCar && suspect.speed > 1.5));
    officers.forEach((a, i) => {
      if (this.act(a, sight[i]!, deadly, suspect, dt)) result.arrest = true;
    });
    this.reinforce(dt, wanted, suspect, officers.length);
    return result;
  }

  /** Sin nada más grave, el agente más cercano corre tras el ladrón. */
  private chaseThief(dt: number): void {
    const thief = this.hooks.quarry?.() ?? null;
    const near = thief ? this.officers.filter((a) => !a.temporary && a.down <= 0 && Math.hypot(a.x - thief.x, a.z - thief.z) < 22) : [];
    const runner = near.sort((a, b) => Math.hypot(a.x - thief!.x, a.z - thief!.z) - Math.hypot(b.x - thief!.x, b.z - thief!.z))[0];
    if (this.runner && this.runner !== runner) this.runner.goal = undefined;
    this.runner = runner ?? null;
    if (!runner || !thief) return;
    runner.look = { x: thief.x, z: thief.z };
    if (Math.hypot(runner.x - thief.x, runner.z - thief.z) < 1.1) {
      runner.goal = undefined;
      runner.look = undefined;
      this.hooks.collar?.(runner);
    } else this.walk(runner, this.duty(runner), thief, CHASE_SPEED + 0.2, dt);
  }

  private runner: NpcAgent | null = null;

  private duty(a: NpcAgent): Duty {
    let duty = this.duties.get(a.id);
    if (!duty) {
      duty = { aimed: 0, wait: 0, rounds: MAGAZINE, walker: new Walker(), cuff: 0 };
      this.duties.set(a.id, duty);
    }
    return duty;
  }

  /** Devuelve true cuando este agente detiene al jugador. */
  private act(a: NpcAgent, sees: boolean, deadly: boolean, suspect: Suspect, dt: number): boolean {
    a.behavior = 'chase';
    const duty = this.duty(a);
    if (a.down > 0) {
      a.goal = undefined;
      duty.aimed = 0;
      return false;
    }
    const dx = suspect.x - a.x;
    const dz = suspect.z - a.z;
    const dist = Math.hypot(dx, dz);
    const gun = (a.gun ??= { aiming: false, shots: 0, reloads: 0 });
    duty.wait = Math.max(0, duty.wait - dt);

    // Si se escapa en coche, vuelven al suyo.
    const door = suspect.inCar && suspect.speed > 2 && dist > 9 ? this.hooks.ride?.(a) : null;
    if (door) {
      gun.aiming = false;
      a.face = undefined;
      this.toCar(a, duty, door, CHASE_SPEED, dt);
      return false;
    }

    const engage = deadly && sees && dist < RANGE;
    gun.aiming = engage;
    a.face = engage ? Math.atan2(dx, dz) : undefined;
    duty.aimed = engage ? duty.aimed + dt : 0;
    if (engage) {
      if (!this.warned) {
        this.warned = true;
        this.hooks.warn(a);
      }
      this.warning += dt;
      // Planta los pies; de lejos avanza mientras apunta.
      a.goal = undefined;
      if (dist > 9) this.walk(a, duty, suspect, 1.7, dt);
      if (this.warning > WARNING_S && duty.aimed > 0.55 && duty.wait <= 0) {
        if (this.hooks.shoot(a) === false) {
          duty.wait = 0.25;
          return false;
        }
        gun.shots += 1;
        duty.rounds -= 1;
        duty.wait = 0.62 + ((a.id * 37 + gun.shots * 53) % 40) / 100;
        if (duty.rounds <= 0) {
          duty.rounds = MAGAZINE;
          duty.wait = RELOAD_S;
          gun.reloads += 1;
        }
      }
      return false;
    }

    // Detener: a pie basta con alcanzarlo; en coche, que esté parado un momento.
    const reach = suspect.inCar ? 2.3 : 0.95;
    const still = !suspect.inCar || suspect.speed < 0.6;
    if (sees && still && dist < reach) {
      a.goal = undefined;
      a.face = Math.atan2(dx, dz);
      duty.cuff += dt;
      return duty.cuff > (suspect.inCar ? 1.1 : 0.12);
    }
    duty.cuff = 0;
    const goal = sees ? suspect : this.lastSeen ?? suspect;
    if (!sees && Math.hypot(goal.x - a.x, goal.z - a.z) < 1.6) this.search(a, duty);
    this.walk(a, duty, this.lastSeen && !sees ? this.lastSeen : goal, CHASE_SPEED, dt);
    return false;
  }

  /** Perdido de vista: rebusca alrededor del último sitio. */
  private search(a: NpcAgent, duty: Duty): void {
    const angle = (a.id * 1.7 + Math.floor(this.unseen / 2) * 2.4) % (Math.PI * 2);
    const at = this.lastSeen!;
    this.lastSeen = { x: at.x + Math.cos(angle) * 6, z: at.z + Math.sin(angle) * 6 };
    duty.walker.reset();
  }

  private toCar(a: NpcAgent, duty: Duty, door: Vec2, speed: number, dt: number): void {
    if (Math.hypot(a.x - door.x, a.z - door.z) < 0.7) this.hooks.embark?.(a);
    else this.walk(a, duty, door, speed, dt);
  }

  private walk(a: NpcAgent, duty: Duty, to: Vec2, speed: number, dt: number): void {
    const next = duty.walker.next(this.grid, a, to, dt, 0.7 + (a.id % 5) * 0.07);
    a.goal = next ? { x: next.x, z: next.z, speed } : undefined;
  }

  /** Con nivel 3 o más llegan agentes por las bocacalles, lejos de la vista. */
  private reinforce(dt: number, wanted: number, suspect: Suspect, count: number): void {
    if (count >= FORCE_BY_LEVEL[wanted]! || this.hooks.motorised?.()) return;
    this.callIn -= dt;
    if (this.callIn > 0) return;
    this.callIn = REINFORCE_S;
    const entry = [...this.entries].sort((a, b) =>
      Math.hypot(a.x - suspect.x, a.z - suspect.z) - Math.hypot(b.x - suspect.x, b.z - suspect.z))
      .find((e) => Math.hypot(e.x - suspect.x, e.z - suspect.z) > 17);
    if (!entry) return;
    const agent = this.npcs.spawn(this.nextId, [{ ...entry }], 0, 1.8, 'police');
    this.nextId += 1;
    agent.temporary = true;
  }

  /** Los refuerzos vuelven a su coche, o a su bocacalle, y desaparecen. */
  private retire(suspect: Suspect, dt: number): void {
    for (const a of [...this.npcs.agents]) {
      if (!a.temporary) continue;
      const home = a.waypoints[0]!;
      const away = Math.hypot(a.x - suspect.x, a.z - suspect.z);
      const door = a.alive && a.down <= 0 ? this.hooks.ride?.(a) : null;
      if (door) {
        if (away > 30) this.hooks.embark?.(a);
        else this.toCar(a, this.duty(a), door, 1.9, dt);
        continue;
      }
      if (away > 22 || (a.alive && Math.hypot(a.x - home.x, a.z - home.z) < 0.6)) {
        a.active = false;
        this.npcs.remove(a);
      } else if (a.alive && !this.grid.straight(a, home)) {
        // Si la vuelta no es recta, va por el camino.
        const duty = this.duty(a);
        this.walk(a, duty, home, a.speed, dt);
      } else a.goal = undefined;
    }
  }
}
