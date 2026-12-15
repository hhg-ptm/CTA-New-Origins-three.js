import type { CollisionWorld } from '../player/player';

export type NpcBehavior = 'patrol' | 'alert' | 'flee' | 'chase';

export interface Waypoint {
  x: number;
  z: number;
}

export interface NpcAgent {
  id: number;
  active: boolean;
  alive: boolean;
  health: number;
  role: 'civilian' | 'police';
  x: number;
  z: number;
  floor: number;
  speed: number;
  behavior: NpcBehavior;
  waypoints: Waypoint[];
  waypointIndex: number;
}

export class NpcManager {
  readonly agents: NpcAgent[] = [];
  private readonly byId = new Map<number, NpcAgent>();

  spawn(
    id: number,
    waypoints: Waypoint[],
    floor = 0,
    speed = 1.6,
    role: 'civilian' | 'police' = 'civilian',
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
    role: 'civilian' | 'police';
    speed: number;
    waypoints: Waypoint[];
  }[]): void {
    for (const agent of this.agents) agent.active = false;
    for (const spawn of spawns) {
      let agent = this.byId.get(spawn.id);
      if (!agent) agent = this.spawn(spawn.id, spawn.waypoints, 0, spawn.speed, spawn.role);
      agent.active = true;
    }
  }

  alertNear(x: number, z: number, radius: number, behavior: 'alert' | 'flee' = 'flee'): number {
    let count = 0;
    const r2 = radius * radius;
    for (const a of this.agents) {
      if (!a.active || !a.alive) continue;
      const dx = a.x - x;
      const dz = a.z - z;
      if (dx * dx + dz * dz <= r2) {
        a.behavior = behavior;
        count += 1;
      }
    }
    return count;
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
    if (target) {
      target.health = Math.max(0, target.health - damage);
      if (target.health === 0) target.alive = false;
      else target.behavior = 'flee';
    }
    return target;
  }

  update(dt: number, world: CollisionWorld, threatX?: number, threatZ?: number): void {
    if (dt <= 0) return;
    for (const a of this.agents) {
      if (!a.active) continue;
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
    if (!world.collide(a.x + dx, a.z, r, a.floor)) a.x += dx;
    if (!world.collide(a.x, a.z + dz, r, a.floor)) a.z += dz;
  }
}
