import type { NpcAgent } from '../game/npc';
import type { Upstairs } from '../game/upstairs';
import type { LiftEnd } from './lift';

interface Ride {
  who: NpcAgent;
  to: LiftEnd;
  /** Segundos de cabina que le quedan; después sale andando. */
  left: number;
}

const gap = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const TRAVEL_S = 6;
const STEP_S = 1;
const REACH_M = 1.3;
const MOST = 2;

/** Los agentes también cogen el ascensor: de dos en dos, para subir a por quien se ha encerrado arriba y para irse. */
export class LiftSquad {
  private readonly rides: Ride[] = [];
  /** Los que han subido. */
  private readonly up = new Set<NpcAgent>();

  constructor(private readonly upstairs: Pick<Upstairs, 'walk' | 'drop'>, private readonly arrived: (end: LiftEnd) => void) {}

  /** Alguno está arriba o de camino. */
  get busy(): boolean {
    return this.rides.length > 0 || this.up.size > 0;
  }

  /** `chase`: el sospechoso está arriba y saben que ha entrado. */
  update(dt: number, officers: readonly NpcAgent[], [low, high]: readonly [LiftEnd, LiftEnd], chase: boolean): void {
    for (const a of this.up) if (!a.active || !a.alive || !officers.includes(a)) this.up.delete(a);
    for (const a of officers) {
      if (!a.active || !a.alive || a.down > 0 || this.rides.some((r) => r.who === a)) continue;
      const above = this.up.has(a);
      if (above === chase) continue;
      const end = above ? high : low;
      if (above) this.upstairs.walk(a, high.stand, 1.8, dt);
      else if (a.floor !== 0) continue;
      if (gap(a, end.stand) > REACH_M || this.rides.length >= MOST) continue;
      this.upstairs.drop(a);
      a.goal = undefined;
      // El segundo sale un poco después.
      this.rides.push({ who: a, to: above ? low : high, left: TRAVEL_S + this.rides.length * STEP_S });
      a.pin = { x: end.at.x, y: end.at.y, z: end.at.z };
    }
    for (const ride of [...this.rides]) this.carry(ride, dt);
  }

  private carry(ride: Ride, dt: number): void {
    const { who, to } = ride;
    const gone = !who.active || !who.alive || who.down > 0;
    const before = ride.left;
    ride.left -= dt;
    who.goal = undefined;
    if (before > 0 && ride.left <= 0) this.arrived(to);
    if (ride.left > 0 && !gone) return;
    const t = gone ? 1 : Math.min(1, -ride.left / STEP_S);
    who.floor = to.floor;
    who.face = to.face;
    who.pin = { x: to.at.x + (to.stand.x - to.at.x) * t, y: to.at.y, z: to.at.z + (to.stand.z - to.at.z) * t };
    if (t < 1) return;
    Object.assign(who, { x: to.stand.x, z: to.stand.z, y: to.at.y, pin: undefined, face: undefined });
    this.rides.splice(this.rides.indexOf(ride), 1);
    if (to.floor > 0) this.up.add(who);
    else this.up.delete(who);
  }
}
