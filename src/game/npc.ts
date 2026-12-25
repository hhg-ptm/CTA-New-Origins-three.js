import { FLOOR_M } from '../config';
import type { Mood } from '../core/expression';
import type { Gesture } from '../core/gesture';
import { apart, from } from '../core/level';
import type { BodyPart } from '../core/ragdoll';
import type { Trade } from '../world/zone';
import type { Vehicle } from './vehicle';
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
  hit?: { dx: number; dz: number; force: number; count: number; part?: BodyPart };
  /** Segundos que le quedan en el suelo tras un golpe. */
  down: number;
  /** Vuelo tras un atropello: velocidad y altura sobre el suelo. */
  fling?: { vx: number; vy: number; vz: number; lift: number } | undefined;
  /** Segundos de susto que le quedan. */
  panic: number;
  /** Destino inmediato que fija la policía; manda sobre la ruta. */
  goal?: { x: number; z: number; speed: number } | undefined;
  /** Rumbo al que mira aunque esté quieto. */
  face?: number | undefined;
  /** Arma en la mano, con contadores que la vista convierte en gestos. */
  gun?: { aiming: boolean; shots: number; reloads: number } | undefined;
  /** Lo dirige `Crowd`: sin destino se queda quieto en vez de seguir su ruta. */
  led?: boolean;
  gesture?: Gesture | undefined;
  /** Lo que se le nota en la cara. */
  mood?: Mood | undefined;
  /** Punto al que vuelve la cabeza. */
  look?: { x: number; z: number } | undefined;
  /** Frase en curso y segundos que le quedan. */
  say?: { text: string; left: number; loud: boolean } | undefined;
  /** Puñetazos lanzados: la vista anima cada uno. */
  strikes?: number;
  /** Coche que conduce: va sentado al volante. */
  seat?: Vehicle | undefined;
  /** Oficio de quien atiende un negocio. */
  trade?: Trade;
  uniform?: number;
  /** Viaja en autobús: dónde va, en ejes de `seat`. */
  aboard?: { x: number; y: number; z: number; yaw: number; sit: boolean; pace: number } | undefined;
  /** Va en el asiento de al lado. */
  mate?: boolean | undefined;
  /** Coche propio, lo lleve puesto o no. */
  car?: Vehicle | undefined;
  /** Segundos que le faltan para acabar de bajarse; mientras, no anda. */
  leaving?: number | undefined;
  /** Coche del que se baja y asiento, y aviso de que acaba de subirse: los usa la vista. */
  from?: { car: Vehicle; mate: boolean } | undefined;
  boards?: boolean | undefined;
  /** Lo sacan a la fuerza: acaba en el suelo, empujado hacia ahí. */
  hauled?: { dx: number; dz: number } | undefined;
  /** Reloj común de un grupo: quienes hacen el mismo gesto van a la vez. */
  beat?: number | undefined;
  /** Lo ha golpeado un coche que no lleva el jugador. */
  accident?: boolean;
  /** Sitio exacto, sin choques (sentado en un banco). */
  pin?: { x: number; z: number; /** Cota, si no pisa la calle. */ y?: number } | undefined;
  /** Pasea un perro: el número decide cuál. */
  dog?: number | undefined;
  /** Dónde está el perro si no va a su lado: atado a una puerta o a la fuga. */
  dogAt?: { x: number; z: number; loose: boolean } | undefined;
  /** Empujón pendiente de un tropiezo. */
  nudge?: { x: number; z: number } | undefined;
  /** Se ha ido a casa: no está en la calle. */
  away?: boolean;
  /** Acaba de esquivar un coche. */
  dodged?: boolean;
  /** Vecino generado: no tiene puesto fijo en la zona. */
  resident?: boolean;
  /** Quién es: decide su aspecto y su carácter. Cambia si otra persona ocupa su lugar. */
  who?: number;
  /** Postura de fondo (sentado, apoyado); `gesture` va encima. */
  base?: Gesture | undefined;
  /** Tumbado boca arriba, dormido. */
  sleeps?: boolean;
  /** Manera de llevar los brazos mientras no hace otra cosa. */
  carriage?: Gesture | undefined;
  /** Se quita la mochila, si lleva, y la deja en el suelo. */
  unload?: boolean | undefined;
  /** Lleva una bolsa de la compra. */
  bag?: boolean;
  /** Agente de la Policía Nacional; si no, es municipal. */
  national?: boolean;
  /** Refuerzo que no pertenece a la zona. */
  temporary?: boolean;
  /** Luz del local en el que está, si se le ve tras un escaparate. */
  lit?: number;
  /** Segundos que le quedan cojeando, por un tiro en la pierna. */
  lame?: number;
  /** Segundos desde que cayó. */
  dead: number;
}

/** Distancia mínima entre el jugador y otra persona, de centro a centro. */
const BODY_GAP = 0.5;

/** Coche en marcha del que hay que apartarse. */
export interface Traffic {
  x: number;
  z: number;
  heading: number;
  speed: number;
  /** Lo lleva el jugador: a él se le reprocha. */
  occupied?: boolean;
}

/** Lo que dura el susto y el tiempo en volver a poblar tras una muerte. */
const PANIC_S = 9;
const LAME_S = 45;
const LAME_PACE = 0.42;
const REPLACE_S = 45;
const FLEE_SPEED = 3.8;
const DODGE_SPEED = 2.7;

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
      down: 0,
      panic: 0,
      dead: 0,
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
    trade?: Trade;
    uniform?: number;
  }[]): void {
    for (const agent of this.agents) agent.active = agent.temporary === true || (agent.resident === true && agent.away !== true);
    for (const spawn of spawns) {
      let agent = this.byId.get(spawn.id);
      if (!agent) agent = this.spawn(spawn.id, spawn.waypoints, spawn.floor ?? 0, spawn.speed, spawn.role);
      if (spawn.trade) agent.trade = spawn.trade;
      if (spawn.uniform !== undefined) agent.uniform = spawn.uniform;
      // La policía sube y baja escaleras: su planta es cosa suya.
      if (agent.role !== 'police') agent.floor = spawn.floor ?? 0;
      agent.active = agent.away !== true;
    }
  }

  /** Alguien que ya existía (un conductor) pasa a andar por la calle. */
  adopt(agent: NpcAgent): void {
    agent.active = true;
    this.agents.push(agent);
    this.byId.set(agent.id, agent);
  }

  remove(agent: NpcAgent): void {
    const i = this.agents.indexOf(agent);
    if (i >= 0) this.agents.splice(i, 1);
    this.byId.delete(agent.id);
  }

  /** Devuelve a su ruta a un caído, como si llegara otra persona. */
  private replace(a: NpcAgent): void {
    const start = a.waypoints[0] ?? { x: a.x, z: a.z };
    Object.assign(a, { x: start.x, z: start.z, alive: true, health: 100, behavior: 'patrol', down: 0, dead: 0, panic: 0 });
    a.waypointIndex = a.waypoints.length > 1 ? 1 : 0;
    a.hit = undefined;
    a.gun = undefined;
    a.lame = 0;
    a.fling = undefined;
    a.pin = undefined;
    a.goal = undefined;
    a.accident = false;
    a.away = false;
    if (a.role === 'police') a.floor = 0;
  }

  /** Repone a todos los caídos (tras una detención o el hospital). */
  replaceFallen(): void {
    for (const a of [...this.agents]) {
      if (a.temporary) {
        a.active = false;
        this.remove(a);
      }
      else if (!a.alive) this.replace(a);
    }
  }

  /** Atropello: sale despedido y, si vive, tarda en levantarse. */
  runOver(a: NpcAgent, damage: number, vx: number, vz: number): void {
    const speed = Math.hypot(vx, vz) || 1;
    a.leaving = a.hauled = undefined;
    if (!this.damageAgent(a, damage, vx / speed, vz / speed)) return;
    a.fling = { vx, vz, vy: Math.min(4.2, 0.9 + speed * 0.32), lift: 0.05 };
    a.down = 2.2 + damage / 40;
  }

  /** Empujón que no hace daño. */
  shove(a: NpcAgent, dx: number, dz: number, world: CollisionWorld): void {
    this.moveAgent(a, dx, dz, world);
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
        a.panic = PANIC_S;
        count += 1;
      }
    }
    return count;
  }

  /** Aplica daño a un NPC concreto; devuelve true si el golpe lo ha alcanzado. */
  damageAgent(agent: NpcAgent, damage: number, dx = 0, dz = 0, part?: BodyPart): boolean {
    if (!agent.active || !agent.alive || damage <= 0) return false;
    agent.health = Math.max(0, agent.health - damage);
    agent.hit = { dx, dz, force: Math.min(1, damage / 45), count: (agent.hit?.count ?? 0) + 1, ...(part ? { part } : {}) };
    if (agent.health === 0) agent.alive = false;
    else {
      agent.behavior = 'flee';
      agent.panic = PANIC_S;
      if (part === 'legs') {
        // Se va al suelo y luego se aleja como puede.
        agent.down = Math.max(agent.down, 3.6);
        agent.lame = LAME_S;
      }
    }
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

  update(dt: number, world: CollisionWorld, threatX?: number, threatZ?: number, traffic: readonly Traffic[] = []): void {
    if (dt <= 0) return;
    for (const a of this.agents) if (a.active) from(a.y, () => this.live(a, dt, world, threatX, threatZ, traffic));
  }

  private live(a: NpcAgent, dt: number, world: CollisionWorld, threatX: number | undefined, threatZ: number | undefined, traffic: readonly Traffic[]): void {
    this.fly(a, dt, world);
    a.y = a.pin?.y ?? world.groundAt(a.x, a.z) + a.floor * FLOOR_M + (a.fling?.lift ?? 0);
    if (!a.alive) {
      a.dead += dt;
      const far = threatX === undefined || threatZ === undefined || Math.hypot(a.x - threatX, a.z - threatZ) > 18;
      const start = a.waypoints[0];
      const hidden = !start || threatX === undefined || threatZ === undefined || Math.hypot(start.x - threatX, start.z - threatZ) > 14;
      if (a.dead > REPLACE_S && far && hidden && !a.temporary) this.replace(a);
      return;
    }
    if (a.lame) a.lame = Math.max(0, a.lame - dt);
    if (a.fling) return;
    if (a.down > 0) {
      a.down = Math.max(0, a.down - dt);
      return;
    }
    if (a.leaving) {
      a.goal = undefined;
      a.nudge = undefined;
      a.leaving = Math.max(0, a.leaving - dt);
      if (a.leaving === 0 && a.hauled) {
        a.hit = { ...a.hauled, force: 0.3, count: (a.hit?.count ?? 0) + 1 };
        a.hauled = undefined;
        a.down = 2.4;
      }
      return;
    }
    if (a.nudge) {
      this.moveAgent(a, a.nudge.x, a.nudge.z, world);
      a.nudge = undefined;
    }
    if (a.pin) {
      a.x = a.pin.x;
      a.z = a.pin.z;
      return;
    }
    if (a.role !== 'clerk' && traffic.some((car) => this.dodge(a, car, dt, world))) return;
    if (a.role !== 'clerk') this.keepApart(a, dt, world);
    if (a.led && !a.goal) return;
    if (a.goal) {
      this.head(a, a.goal.x, a.goal.z, a.goal.speed * dt, world);
      return;
    }
    if (a.behavior === 'chase') return;

    if (a.behavior === 'flee' && threatX !== undefined && threatZ !== undefined) {
      a.panic -= dt;
      if (a.panic <= 0) a.behavior = 'patrol';
      const dx = a.x - threatX;
      const dz = a.z - threatZ;
      const len = Math.hypot(dx, dz) || 1;
      // Lejos del peligro deja de correr; el armero no abandona el mostrador.
      if (a.speed > 0 && len < 26) this.head(a, a.x + (dx / len) * 4, a.z + (dz / len) * 4, FLEE_SPEED * dt, world);
      return;
    }

    if (a.waypoints.length === 0) return;
    const target = a.waypoints[a.waypointIndex]!;
    if (Math.hypot(target.x - a.x, target.z - a.z) < 0.15) {
      a.waypointIndex = (a.waypointIndex + 1) % a.waypoints.length;
      return;
    }
    this.head(a, target.x, target.z, a.speed * dt, world);
  }

  /** Arco tras un atropello, con roce al tocar el suelo. */
  private fly(a: NpcAgent, dt: number, world: CollisionWorld): void {
    const f = a.fling;
    if (!f) return;
    const before = world.groundAt(a.x, a.z);
    this.moveAgent(a, f.vx * dt, f.vz * dt, world, Infinity);
    f.lift += f.vy * dt + before - world.groundAt(a.x, a.z);
    f.vy -= 9.8 * dt;
    if (f.lift > 0) return;
    f.lift = 0;
    f.vy = 0;
    const drag = Math.exp(-5 * dt);
    f.vx *= drag;
    f.vz *= drag;
    if (Math.hypot(f.vx, f.vz) < 0.25) a.fling = undefined;
  }

  /** Se aparta de un coche que viene de frente, si le da tiempo. */
  private dodge(a: NpcAgent, car: Traffic, dt: number, world: CollisionWorld): boolean {
    if (Math.abs(car.speed) < 1.5) return false;
    const way = Math.sign(car.speed);
    const fx = Math.sin(car.heading) * way;
    const fz = Math.cos(car.heading) * way;
    const dx = a.x - car.x;
    const dz = a.z - car.z;
    const ahead = dx * fx + dz * fz - 2;
    const side = dx * fz - dz * fx;
    // Unos están más atentos que otros; a un coche lento lo esquivan casi todos.
    const notice = 0.05 + ((a.id * 7 + Math.floor(a.x) * 3 + Math.floor(a.z)) & 3) * 0.12 + 1.4 / Math.abs(car.speed);
    if (ahead < -1 || ahead > Math.abs(car.speed) * notice || Math.abs(side) > 1.7) return false;
    const s = side >= 0 ? 1 : -1;
    const from = { x: a.x, z: a.z };
    this.moveAgent(a, fz * s * DODGE_SPEED * dt, -fx * s * DODGE_SPEED * dt, world);
    if (a.led) {
      // Al jugador solo se le reprocha lo que conduce él.
      if (car.occupied !== false) a.dodged = true;
    } else if (a.role === 'civilian') {
      a.behavior = 'flee';
      a.panic = Math.max(a.panic, 2.5);
    }
    return from.x !== a.x || from.z !== a.z;
  }

  /** Nadie se queda encima de otro: los que están muy juntos se separan. */
  private keepApart(a: NpcAgent, dt: number, world: CollisionWorld): void {
    for (const o of this.agents) {
      if (o === a || !o.active || !o.alive || o.floor !== a.floor || o.down > 0) continue;
      const dx = a.x - o.x;
      const dz = a.z - o.z;
      if (apart(o.y)) continue;
      if (dx > 0.6 || dx < -0.6 || dz > 0.6 || dz < -0.6) continue;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.6 || dist < 1e-4) continue;
      const push = Math.min(0.6 - dist, 1.2 * dt);
      this.moveAgent(a, (dx / dist) * push, (dz / dist) * push, world);
    }
  }

  /**
   * Nadie atraviesa al jugador: quien lo toca cede el sitio y, si no puede (está
   * sentado, atiende o tiene una pared detrás), es el jugador quien se para.
   */
  partFrom(body: Waypoint & { floor: number }, dt: number, world: CollisionWorld, bodyWorld: CollisionWorld = world): void {
    for (const a of this.agents) {
      if (!a.active || !a.alive || a.floor !== body.floor || a.down > 0 || a.fling || a.leaving) continue;
      const dx = a.x - body.x;
      const dz = a.z - body.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= BODY_GAP) continue;
      // De frente justo, cada cual por su derecha.
      const angle = (dist < 1e-4 ? a.id : Math.atan2(dx, dz)) + 0.12;
      const ux = Math.sin(angle);
      const uz = Math.cos(angle);
      if (!a.pin && a.role !== 'clerk') {
        const push = Math.min(BODY_GAP - dist, 6 * dt);
        this.moveAgent(a, ux * push, uz * push, world);
      }
      const left = Math.min(BODY_GAP - Math.hypot(a.x - body.x, a.z - body.z), 6 * dt);
      if (left < 1e-3) continue;
      const free = (x: number, z: number): boolean => !bodyWorld.collide(x, z, 0.24, body.floor)
        && Math.abs(bodyWorld.groundAt(x, z) - bodyWorld.groundAt(body.x, body.z)) <= MAX_STEP;
      if (free(body.x - ux * left, body.z)) body.x -= ux * left;
      if (free(body.x, body.z - uz * left)) body.z -= uz * left;
    }
  }

  /** Cuánto se abre hacia su derecha para no chocar con quien viene. */
  private giveWay(a: NpcAgent, angle: number): number {
    const fx = Math.sin(angle);
    const fz = Math.cos(angle);
    for (const o of this.agents) {
      if (o === a || !o.active || !o.alive || o.floor !== a.floor) continue;
      const dx = o.x - a.x;
      const dz = o.z - a.z;
      const ahead = dx * fx + dz * fz;
      if (ahead > 0.15 && ahead < 1.7 && Math.abs(dx * fz - dz * fx) < 0.55) return -0.55 * (1 - ahead / 2.4);
    }
    return 0;
  }

  /** Un paso hacia el punto; si algo estorba, prueba a rodearlo. */
  private head(a: NpcAgent, x: number, z: number, length: number, world: CollisionWorld): void {
    const dx = x - a.x;
    const dz = z - a.z;
    const dist = Math.hypot(dx, dz);
    const step = Math.min(dist, a.lame ? length * LAME_PACE : length);
    if (step < 1e-6) return;
    let angle = Math.atan2(dx, dz);
    if (a.led && dist > 1.4) angle += this.giveWay(a, angle);
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
      const way = angle + (a.id % 2 ? turn : -turn);
      const fromX = a.x;
      const fromZ = a.z;
      this.moveAgent(a, Math.sin(way) * step, Math.cos(way) * step, world);
      if (Math.hypot(a.x - fromX, a.z - fromZ) > step * 0.5) return;
    }
  }

  private moveAgent(a: NpcAgent, dx: number, dz: number, world: CollisionWorld, climb: number = MAX_STEP): void {
    const r = 0.22;
    // Si ya está metido en algo (un coche recién aparcado) se le deja salir.
    const stuck = world.collide(a.x, a.z, r, a.floor) && !world.contains(a.x, a.z);
    const free = (x: number, z: number): boolean =>
      (stuck || !world.collide(x, z, r, a.floor)) && Math.abs(world.groundAt(x, z) - world.groundAt(a.x, a.z)) <= climb;
    if (free(a.x + dx, a.z)) a.x += dx;
    if (free(a.x, a.z + dz)) a.z += dz;
  }
}
