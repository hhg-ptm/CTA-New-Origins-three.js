import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import type { Paintwork } from '../render/paintwork';
import type { Materials } from '../render/materials';
import { furnish, type LocalRoom, type RoomSpot } from '../world/localRooms';
import type { LocalDef } from '../world/zone';
import { box } from '../world/kit';
import { mergeStatic } from '../render/merge';
import { bakeMetricUv } from '../render/materials';
import { isOpen } from './hours';
import type { NpcAgent } from './npc';
import { personOf, workerId } from './persona';

/** A esta distancia del jugador se amueblan los locales, y a esta otra se sueltan. */
const NEAR_M = 40;
const FAR_M = 56;
/** Gente que se ve dentro: solo cerca, y nunca más de estos en total. */
const PEOPLE_M = 25;
const MOST_PEOPLE = 14;
const FIRST_ID = 40_000_000;

const EATERIES: ReadonlySet<string> = new Set(['burger', 'pizza', 'kebab', 'sandwich', 'restaurant', 'tavern', 'pub', 'cafe', 'icecream', 'wine', 'bakery', 'pastry']);

/** Los que van con ropa corriente y sin bultos valen para atender una tienda. */
export function shopkeeper(seed: number): number {
  for (let who = seed % 90_000; ; who += 1) if (personOf(who).job === 'vecino' && !personOf(who).jogger) return who;
}

interface Person {
  agent: NpcAgent;
  spot: RoomSpot;
  left: number;
  step: number;
  /** Hacia qué extremo de su paseo va. */
  away: boolean;
  rnd: () => number;
}

interface Fitted {
  room: LocalRoom;
  root: THREE.Group;
  people: Person[];
  open: boolean;
  /** Hoja de la puerta y cuánto está abierta. */
  leaf: THREE.Group;
  ajar: number;
}

/** Por dónde se entra en un local y hasta dónde. */
export interface Doorway {
  /** Punto junto al mostrador, cota del suelo y luz. */
  x: number;
  z: number;
  y: number;
  lit: number;
}

/** Metros que se adentra un cliente que viene de la calle. */
const INSIDE_M = 1.35;

/** Vida tras los escaparates: muebles, dependientes y clientes de los locales cercanos. */
export class ShopLife {
  /** Gente que hay que dibujar en este momento. */
  readonly people: NpcAgent[] = [];
  private readonly fitted = new Map<LocalRoom, Fitted>();
  private making: { room: LocalRoom; work: ReturnType<typeof furnish> } | null = null;
  private clock = 0;
  private wanted: LocalRoom[] = [];
  private next = FIRST_ID;
  /** Luz de dentro con el local abierto. */
  private light = 0;

  constructor(private readonly mats: Materials) {}

  /** Interior de un local, si está montado y abierto. */
  doorway(local: LocalDef): Doorway | null {
    for (const f of this.fitted.values()) {
      if (f.room.local !== local) continue;
      if (!f.open) return null;
      const { room } = f;
      const [s, c] = [Math.sin(room.turn), Math.cos(room.turn)];
      const deep = Math.min(INSIDE_M, room.deep - 0.4);
      return { x: room.at.x + room.door * c - deep * s, z: room.at.z - room.door * s - deep * c, y: room.floor + 0.02, lit: this.light };
    }
    return null;
  }

  /** Puerta de aluminio y cristal, con las bisagras en el origen. */
  private hinge(room: LocalRoom): THREE.Group {
    const leaf = new THREE.Group();
    if (room.leaf === 0) return leaf;
    const metal = this.mats.solid(0x2c2f33, 0.45, 0.35);
    const tall = room.leaf - 0.04;
    box(leaf, 0.94, 0.2, 0.05, 0.48, 0.12, 0, metal);
    box(leaf, 0.94, 0.07, 0.05, 0.48, tall - 0.02, 0, metal);
    for (const x of [0.04, 0.92]) box(leaf, 0.06, tall, 0.05, x, tall / 2 + 0.02, 0, metal);
    for (const z of [-0.05, 0.05]) box(leaf, 0.03, 0.5, 0.03, 0.84, 1.08, z, this.mats.solid(0xc9c4b8, 0.35, 0.6));
    box(leaf, 0.84, tall - 0.2, 0.012, 0.48, tall / 2 + 0.1, 0, this.mats.pane);
    bakeMetricUv(leaf);
    mergeStatic(leaf, this.mats.paintwork);
    const [s, c] = [Math.sin(room.turn), Math.cos(room.turn)];
    const x = room.door - 0.48;
    leaf.position.set(room.at.x + x * c - 0.02 * s, room.sill, room.at.z - x * s - 0.02 * c);
    leaf.rotation.y = room.turn;
    return leaf;
  }

  /** La puerta se abre hacia dentro a quien la cruza. */
  private swing(f: Fitted, visitors: readonly NpcAgent[], dt: number): void {
    const { room } = f;
    const [s, c] = [Math.sin(room.turn), Math.cos(room.turn)];
    const at = { x: room.at.x + room.door * c, z: room.at.z - room.door * s };
    const wanted = visitors.some((a) => a.active && Math.hypot(a.x - at.x, a.z - at.z) < 0.95) ? 1 : 0;
    if (Math.abs(wanted - f.ajar) < 0.002) return;
    f.ajar += (wanted - f.ajar) * (1 - Math.exp(-7 * dt));
    const turn = room.turn + f.ajar * 1.45;
    if (f.leaf.rotation.y === turn) return;
    f.leaf.rotation.y = turn;
    f.leaf.updateMatrixWorld(true);
  }

  /** `rooms`, los locales de los trozos activos; `hour`, de 0 a 24; `budget`, los milisegundos que puede gastar montando. */
  update(dt: number, rooms: () => readonly LocalRoom[], at: { x: number; z: number }, hour: number, night: number, budget: number, visitors: readonly NpcAgent[] = []): void {
    const { lit, dim } = this.mats.paintwork;
    this.light = 0.3 + night * 0.5;
    lit.value = this.light;
    dim.value = 0.05;
    const far = (room: LocalRoom): number => Math.hypot(room.at.x - at.x, room.at.z - at.z);
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0.4;
      const all = new Set(rooms());
      for (const [room, fitted] of this.fitted) if (!all.has(room) || far(room) > FAR_M) this.release(room, fitted);
      if (this.making && !all.has(this.making.room)) this.making = null;
      this.wanted = [...all].filter((room) => !this.fitted.has(room) && far(room) < NEAR_M).sort((a, b) => far(a) - far(b));
      for (const f of this.fitted.values()) this.setOpen(f, isOpen(f.room.local.kind, hour));
      this.gather(far);
    }
    this.build(hour, budget);
    for (const f of this.fitted.values()) {
      this.swing(f, visitors, dt);
      const shown = f.open && f.room.holder.visible;
      for (const p of f.people) {
        if (!this.people.includes(p.agent)) continue;
        p.agent.active = shown;
        p.agent.lit = this.light;
        if (shown) this.live(p, f.room, dt);
      }
    }
  }

  private build(hour: number, budget: number): void {
    const until = performance.now() + budget;
    do {
      if (!this.making) {
        const room = this.wanted.shift();
        if (!room) return;
        this.making = { room, work: furnish(this.mats, room) };
      }
      const step = this.making.work.next();
      if (!step.done) continue;
      const { room } = this.making;
      this.making = null;
      const { root, spots } = step.value;
      room.holder.add(root);
      root.updateMatrixWorld(true);
      root.traverse((o) => { o.matrixAutoUpdate = false; });
      const leaf = this.hinge(room);
      room.holder.add(leaf);
      leaf.updateMatrixWorld(true);
      const fitted: Fitted = { room, root, people: this.cast(room, spots), open: false, leaf, ajar: 0 };
      this.fitted.set(room, fitted);
      this.paint(fitted, isOpen(room.local.kind, hour));
    } while (performance.now() < until);
  }

  /** Reparte a quien está dentro: siempre alguien atendiendo y una parte de los sitios de los clientes. */
  private cast(room: LocalRoom, spots: readonly RoomSpot[]): Person[] {
    const seed = Math.abs(Math.round(room.at.x * 31 + room.at.z * 17));
    const rnd = mulberry32(seed);
    const [s, c] = [Math.sin(room.turn), Math.cos(room.turn)];
    const staff = spots.filter((p) => p.staff);
    const clients = spots.filter((p) => !p.staff).map((p) => ({ p, k: rnd() })).sort((a, b) => a.k - b.k).slice(0, 4).map(({ p }) => p);
    return [...staff.slice(0, 2), ...clients].map((spot, k) => {
      this.next += 1;
      const who = spot.staff ? (EATERIES.has(room.local.kind) ? workerId('camarero', (seed + k * 7) % 5000) : shopkeeper(seed + k * 997)) : (seed * 7 + Math.floor(rnd() * 90_000)) % 90_000;
      const agent: NpcAgent = {
        id: this.next, who, active: true, alive: true, health: 100, role: 'civilian', floor: 0, speed: 0.6, behavior: 'patrol', waypoints: [], waypointIndex: 0, down: 0, panic: 0, dead: 0, led: true,
        x: room.at.x + spot.x * c + spot.z * s, z: room.at.z - spot.x * s + spot.z * c, y: room.floor + 0.02, face: room.turn + Math.atan2(spot.dx, spot.dz),
        ...(spot.sit ? { base: 'sit' as const, unload: true } : {}),
      };
      return { agent, spot, left: rnd() * 4, step: Math.floor(rnd() * 9), away: false, rnd };
    });
  }

  private live(p: Person, room: LocalRoom, dt: number): void {
    const { agent, spot } = p;
    p.left -= dt;
    if (p.left <= 0) {
      p.step += 1;
      const does = spot.does[p.step % spot.does.length];
      agent.gesture = does;
      p.left = (does === 'phone' || does === 'read' || does === 'talk' ? 5 : 2.6) + p.rnd() * 4;
      if (spot.to && p.step % 2 === 0) p.away = !p.away;
    }
    if (!spot.to) return;
    // Va de un estante a otro mirando el género.
    const [gx, gz] = p.away ? spot.to : [spot.x, spot.z];
    const [s, c] = [Math.sin(room.turn), Math.cos(room.turn)];
    const goal = { x: room.at.x + gx * c + gz * s, z: room.at.z - gx * s + gz * c };
    const [dx, dz] = [goal.x - agent.x, goal.z - agent.z];
    const d = Math.hypot(dx, dz);
    if (d < 0.03) {
      agent.face = room.turn + Math.atan2(spot.dx, spot.dz);
      return;
    }
    const k = Math.min(1, (0.6 * dt) / d);
    agent.gesture = undefined;
    agent.face = Math.atan2(dx, dz);
    agent.x += dx * k;
    agent.z += dz * k;
  }

  /** Los más cercanos primero, hasta el tope. */
  private gather(far: (room: LocalRoom) => number): void {
    const near = [...this.fitted.values()].filter((f) => f.open && far(f.room) < PEOPLE_M).sort((a, b) => far(a.room) - far(b.room));
    this.people.length = 0;
    // Primero quien atiende y un cliente de cada local; luego, los demás.
    for (const [from, to] of [[0, 2], [2, 9]] as const) for (const f of near) for (const p of f.people.slice(from, to)) if (this.people.length < MOST_PEOPLE) this.people.push(p.agent);
  }

  private setOpen(f: Fitted, open: boolean): void {
    if (f.open !== open) this.paint(f, open);
  }

  /** Abierto o a oscuras: cambia el material de la malla fundida. */
  private paint(f: Fitted, open: boolean): void {
    f.open = open;
    const paintwork: Paintwork = this.mats.paintwork;
    f.root.traverse((o) => {
      if (o instanceof THREE.Mesh && paintwork.owns(o.material as THREE.Material)) o.material = open ? paintwork.bright : paintwork.dark;
    });
  }

  private release(room: LocalRoom, { root, leaf }: Fitted): void {
    for (const part of [root, leaf]) {
      part.removeFromParent();
      part.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); });
    }
    this.fitted.delete(room);
  }
}
