import { FLOOR_M } from '../config';
import { MAX_STEP, type CollisionWorld } from '../player/player';

export type NpcBehavior = 'patrol' | 'alert' | 'flee' | 'chase';

export interface Waypoint {
  x: number;
  z: number;
}

export type NpcRole = 'civilian' | 'police' | 'clerk';

export interface NpcAgent {
  id: number;
  active: boolean;
  alive: boolean;
  health: number;
  role: NpcRole;
  x: number;
  z: number;
  /** Cota de los pies; la fija `update` a partir del suelo. */
  y: number;
  floor: number;
  speed: number;
  behavior: NpcBehavior;
  waypoints: Waypoint[];
  waypointIndex: number;
  /** Último impacto recibido: dirección del golpe, fuerza y número de orden. */
  hit?: { dx: number; dz: number; force: number; count: number };
}

export class NpcManager {
  readonly agents: NpcAgent[] = [];
  private readonly byId = new Map<number, NpcAgent>();

  spawn(
    id: number,
    waypoints: Waypoint[],
    floor = 0,
    speed = 1.6,
    role: NpcRole = 'civilian',
  ): NpcAgent {
    const start = waypoints[0] ?? { x: 0, z: 0 };
    const agent: NpcAgent = {
      id,
      active: true,
      alive: true,
      health: 100,
      role,
      x: start.x,
      z: start.z,
      y: 0,
      floor,
      speed,
      behavior: 'patrol',
      waypoints,
      waypointIndex: waypoints.length > 1 ? 1 : 0,
    };
    this.agents.push(agent);
    this.byId.set(id, agent);
    return agent;
  }

  /** Mantiene vivos los estados de NPC de chunks ya visitados, pero solo activa
   * y simula los que pertenecen a los chunks que el mundo tiene cargados. */
  syncPopulation(spawns: readonly {
    id: number;
    role: NpcRole;
    speed: number;
    waypoints: Waypoint[];
    floor?: number;
  }[]): void {
    for (const agent of this.agents) agent.active = false;
    for (const spawn of spawns) {
      let agent = this.byId.get(spawn.id);
      if (!agent) agent = this.spawn(spawn.id, spawn.waypoints, spawn.floor ?? 0, spawn.speed, spawn.role);
      agent.floor = spawn.floor ?? 0;
      agent.active = true;
    }
  }

  alertNear(x: number, z: number, radius: number, behavior: 'alert' | 'flee' = 'flee'): number {
    let count = 0;
    const r2 = radius * radius;
    for (const a of this.agents) {
      if (!a.active || !a.alive) continue;
      // El armero atiende su mostrador aunque haya jaleo en la calle.
      if (a.role === 'clerk') continue;
      const dx = a.x - x;
      const dz = a.z - z;
      if (dx * dx + dz * dz <= r2) {
        a.behavior = behavior;
        count += 1;
      }
    }
    return count;
  }

  /** Aplica daño a un NPC concreto; devuelve true si el golpe lo ha alcanzado. */
  damageAgent(agent: NpcAgent, damage: number, dx = 0, dz = 0): boolean {
    if (!agent.active || !agent.alive || damage <= 0) return false;
    agent.health = Math.max(0, agent.health - damage);
    agent.hit = { dx, dz, force: Math.min(1, damage / 45), count: (agent.hit?.count ?? 0) + 1 };
    if (agent.health === 0) agent.alive = false;
    else agent.behavior = 'flee';
    return true;
  }

  damageNearest(x: number, z: number, range: number, damage: number): NpcAgent | null {
    let target: NpcAgent | null = null;
    let closest = range;
    for (const agent of this.agents) {
      if (!agent.active || !agent.alive) continue;
      const distance = Math.hypot(agent.x - x, agent.z - z);
      if (distance < closest) {
        target = agent;
        closest = distance;
      }
    }
    if (target) this.damageAgent(target, damage);
    return target;
  }

  update(dt: number, world: CollisionWorld, threatX?: number, threatZ?: number): void {
    if (dt <= 0) return;
    for (const a of this.agents) {
      if (!a.active) continue;
      a.y = world.groundAt(a.x, a.z) + a.floor * FLOOR_M;
      if (!a.alive) continue;
      if (a.behavior === 'chase' && threatX !== undefined && threatZ !== undefined) {
        const dx = threatX - a.x;
        const dz = threatZ - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.75) {
          const step = Math.min(dist, a.speed * 1.35 * dt);
          this.moveAgent(a, (dx / dist) * step, (dz / dist) * step, world);
        }
        continue;
      }

      if (a.behavior === 'flee' && threatX !== undefined && threatZ !== undefined) {
        const dx = a.x - threatX;
        const dz = a.z - threatZ;
        const len = Math.hypot(dx, dz) || 1;
        this.moveAgent(a, (dx / len) * a.speed * 1.45 * dt, (dz / len) * a.speed * 1.45 * dt, world);
        continue;
      }

      if (a.waypoints.length === 0) continue;
      const target = a.waypoints[a.waypointIndex]!;
      const dx = target.x - a.x;
      const dz = target.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.15) {
        a.waypointIndex = (a.waypointIndex + 1) % a.waypoints.length;
        continue;
      }
      const step = Math.min(dist, a.speed * dt);
      this.moveAgent(a, (dx / dist) * step, (dz / dist) * step, world);
    }
  }

  private moveAgent(a: NpcAgent, dx: number, dz: number, world: CollisionWorld): void {
    const r = 0.22;
    const free = (x: number, z: number): boolean =>
      !world.collide(x, z, r, a.floor) && Math.abs(world.groundAt(x, z) - world.groundAt(a.x, a.z)) <= MAX_STEP;
    if (free(a.x + dx, a.z)) a.x += dx;
    if (free(a.x, a.z + dz)) a.z += dz;
  }
}
