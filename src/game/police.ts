import type { Vec2 } from '../core/geom';
import type { PathGrid } from '../core/path';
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
  /** Dispara; el que llama resuelve la bala. */
  shoot(officer: NpcAgent): void;
  /** Da el alto, una vez por persecución. */
  warn(officer: NpcAgent): void;
}

interface Duty {
  aimed: number;
  wait: number;
  rounds: number;
  path: Vec2[];
  replan: number;
  goalX: number;
  goalZ: number;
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
      this.retire(suspect);
      return result;
    }

    const officers = this.officers;
    const sight = officers.map((a) => a.down <= 0 && a.floor === suspect.floor
      && Math.hypot(a.x - suspect.x, a.z - suspect.z) < SIGHT && this.hooks.sees(a, suspect));
    result.seen = sight.includes(true);
    if (result.seen || !this.lastSeen) this.tip(suspect.x, suspect.z);
    else this.unseen += dt;

    const deadly = wanted >= 3 && (suspect.armed || (suspect.inCar && suspect.speed > 1.5));
    officers.forEach((a, i) => {
      if (this.act(a, sight[i]!, deadly, suspect, dt)) result.arrest = true;
    });
    this.reinforce(dt, wanted, suspect, officers.length);
    return result;
  }

  private duty(a: NpcAgent): Duty {
    let duty = this.duties.get(a.id);
    if (!duty) {
      duty = { aimed: 0, wait: 0, rounds: MAGAZINE, path: [], replan: 0, goalX: 0, goalZ: 0, cuff: 0 };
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
        this.hooks.shoot(a);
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
    duty.replan = 0;
  }

  private walk(a: NpcAgent, duty: Duty, to: Vec2, speed: number, dt: number): void {
    duty.replan -= dt;
    const moved = Math.hypot(to.x - duty.goalX, to.z - duty.goalZ);
    if (duty.replan <= 0 || moved > 3) {
      duty.replan = 0.7 + (a.id % 5) * 0.07;
      duty.goalX = to.x;
      duty.goalZ = to.z;
      duty.path = this.grid.straight(a, to) ? [{ x: to.x, z: to.z }] : this.grid.find(a, to) ?? [];
    }
    while (duty.path.length > 1 && Math.hypot(duty.path[0]!.x - a.x, duty.path[0]!.z - a.z) < 0.45) duty.path.shift();
    // Ataja al punto más lejano al que se llega en línea recta.
    for (const ahead of [8, 4, 2]) {
      if (duty.path.length > ahead && this.grid.straight(a, duty.path[ahead]!)) {
        duty.path.splice(0, ahead);
        break;
      }
    }
    a.goal = duty.path[0] ? { x: duty.path[0].x, z: duty.path[0].z, speed } : undefined;
  }

  /** Con nivel 3 o más llegan agentes por las bocacalles, lejos de la vista. */
  private reinforce(dt: number, wanted: number, suspect: Suspect, count: number): void {
    if (count >= FORCE_BY_LEVEL[wanted]!) return;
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

  /** Los refuerzos vuelven a su bocacalle y desaparecen. */
  private retire(suspect: Suspect): void {
    for (const a of [...this.npcs.agents]) {
      if (!a.temporary) continue;
      const home = a.waypoints[0]!;
      const away = Math.hypot(a.x - suspect.x, a.z - suspect.z);
      if (away > 22 || (a.alive && Math.hypot(a.x - home.x, a.z - home.z) < 0.6)) this.npcs.remove(a);
      else if (a.alive && !this.grid.straight(a, home)) {
        // Si la vuelta no es recta, va por el camino.
        const duty = this.duty(a);
        this.walk(a, duty, home, a.speed, 1 / 60);
      } else a.goal = undefined;
    }
  }
}
