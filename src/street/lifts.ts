import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import type { NpcAgent } from '../game/npc';
import type { Upstairs } from '../game/upstairs';
import type { Materials } from '../render/materials';
import type { Building } from '../world/building';
import { LiftCar } from '../world/estates/cabin';
import type { World } from '../world/world';
import type { LiftEnd, LiftTrip } from './lift';
import { LiftSquad } from './liftSquad';

export interface LiftsGame {
  world: Pick<World, 'house' | 'mine'>;
  mats: Materials;
  scene: THREE.Scene;
  /** De cada portal, su ático y la planta que marca la pantalla. */
  links: ReadonlyMap<number, { loft: number; storey: number }>;
  upstairs: Upstairs;
  /** Alguien llega en la cabina. */
  arrived(end: LiftEnd): void;
}

const LOOK_S = 0.25;
const REACH_M = 1;
const NEAR_M = 60;

interface Pair {
  low: Building;
  high: Building;
  ends: readonly [LiftEnd, LiftEnd];
  storey: number;
}

/** Los ascensores que llevan a un ático: las dos cabinas, puestas en el que se tiene cerca, y quién puede usarlas. */
export class Lifts {
  readonly cars: readonly [LiftCar, LiftCar];
  /** La cámara de dentro, mientras se viaja con las puertas cerradas. */
  readonly lens = new THREE.PerspectiveCamera(74, 1, 0.05, 60);
  filming = false;
  private readonly squad: LiftSquad;
  private pair: Pair | null = null;
  private lookIn = 0;
  /** Puertas que abre y cierra un agente. */
  private opened = [0, 0];

  constructor(private readonly game: LiftsGame) {
    this.cars = [new LiftCar(game.mats), new LiftCar(game.mats)];
    game.scene.add(...this.cars.map((c) => c.root));
    this.squad = new LiftSquad(game.upstairs, (end) => {
      game.arrived(end);
      this.opened[end.floor > 0 ? 1 : 0] = 2.6;
    });
  }

  /** `busy`, lo lleva el jugador: sus puertas no se tocan. `siege`, la casa en la que saben que se ha encerrado. */
  update(dt: number, at: Vec2, busy: boolean, officers: readonly NpcAgent[], siege: number | undefined): void {
    this.lookIn -= dt;
    if (this.lookIn <= 0) {
      this.lookIn = LOOK_S;
      this.look(at);
    }
    const { pair, cars, opened } = this;
    cars.forEach((car, i) => { car.root.visible = pair !== null && (i ? pair.high.showing(pair.ends[1].floor) : pair.low.showing(0)); });
    if (!pair) return;
    const chase = siege === pair.high.def.id;
    if (chase || this.squad.busy) this.squad.update(dt, officers, pair.ends, chase);
    if (busy) return;
    for (const i of [0, 1]) if (opened[i]! > 0) {
      opened[i] = Math.max(0, opened[i]! - dt);
      cars[i]!.slide(Math.min(1, opened[i]! / 0.9, (2.6 - opened[i]!) / 0.3));
    }
  }

  private look({ x, z }: Vec2): void {
    const { world, links } = this.game;
    let found: Pair | null = null;
    for (const [portal, { loft, storey }] of links) {
      const low = world.house(portal);
      if (!low || Math.hypot(low.door.x - x, low.door.z - z) > NEAR_M) continue;
      const high = world.house(loft);
      if (high?.lift && low.lift) found = this.pair?.low === low && this.pair.high === high ? this.pair : { low, high, ends: [low.lift, high.lift], storey };
      if (found) break;
    }
    if (found && found !== this.pair) found.ends.forEach((end, i) => {
      this.cars[i]!.place(end.at, end.face);
      this.cars[i]!.show(String(i ? found.storey : 0));
      this.cars[i]!.slide(0);
    });
    this.pair = found;
  }

  /** El viaje que sale de donde está; `locked`, si ese ático no es suyo. */
  trip({ x, z, floor }: Vec2 & { floor: number }): LiftTrip | 'locked' | null {
    const { pair, cars } = this;
    if (!pair) return null;
    const i = pair.ends.findIndex((end) => end.floor === floor && Math.hypot(end.stand.x - x, end.stand.z - z) < REACH_M);
    if (i < 0) return null;
    if (i === 0 && !this.game.world.mine(pair.high.def.id)) return 'locked';
    const k = i as 0 | 1;
    const levels = [0, pair.storey] as const;
    return {
      from: pair.ends[k], to: pair.ends[1 - k]!, cabs: k ? [cars[1], cars[0]] : cars, storeys: [levels[k], levels[1 - k]!],
      ready: () => {
        const to = k ? pair.low : pair.high;
        // El portal es pequeño y se monta de una vez; el ático, a trozos.
        if (k && !to.loaded) to.load();
        return to.loaded;
      },
    };
  }

  /** Coloca la cámara en un rincón del techo de la cabina, mirando a quien va dentro. */
  film(end: LiftEnd | null): void {
    this.filming = end !== null;
    if (!end) return;
    const [s, c] = [Math.sin(end.face), Math.cos(end.face)];
    const put = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(end.at.x + x * c + z * s, end.at.y + y, end.at.z - x * s + z * c);
    this.lens.position.copy(put(-0.66, 2.06, 0.5));
    this.lens.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.lens.updateProjectionMatrix();
    this.lens.lookAt(put(0.12, 1.2, -0.2));
    this.lens.updateMatrixWorld();
  }
}
