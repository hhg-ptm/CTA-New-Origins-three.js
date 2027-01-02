import type { Vec2 } from '../core/geom';
import { bonesOf, inFrame, inMap, Passage, standing, type Stance } from '../core/repose';
import { climbOut, plunge, rungs, strokeRate, swimming } from '../core/swim';
import { fromBasin, inBasin, toWater, WATER_M, type Basin } from '../world/estates/basin';
import type { Placed } from './repose';

export interface Pool {
  basin: Basin;
  y: number;
  house?: number | undefined;
}

export interface SwimGame {
  body: {
    readonly position: { x: number; y: number; z: number };
    readonly facingX: number;
    readonly facingZ: number;
    blend(seconds: number): void;
    settle(at: Placed, dt: number): void;
    rise(): void;
  };
  /** La piscina que hay a menos de `near` metros, y el suelo de su orilla. */
  poolAt(x: number, z: number, near: number): Pool | null;
  mine(pool: Pool): boolean;
  /** Guarda lo que lleve en la mano: en el agua no se dispara. */
  stow(): void;
  /** Hacia dónde empuja el jugador, en el mapa; largo 0 a 1. */
  wish(): Vec2 & { run: boolean };
  /** Herido o detenido; detenido, los agentes lo sacan. */
  down(): boolean;
  caught(): boolean;
  /** Salpicadura y anillo en el agua; `power` 1 es tirarse. */
  splash(x: number, y: number, z: number, power: number): void;
  ring(x: number, z: number, power: number): void;
}

const REACH_M = 1.15;
/** Más cerca que esto de la escalerilla se baja por ella; si no, se tira. */
const LADDER_M = 1.5;
const PACE = { swim: 1, fast: 1.75 } as const;
/** El cuerpo no llega a tocar la pared. */
const MARGIN_M = 0.42;
const EDGE_M = 0.42;

type Stage = 'plunge' | 'down' | 'swim' | 'leave' | 'up';

/** Bañarse: tirarse o bajar por la escalerilla, nadar y salir. */
export class Swim {
  private stage: Stage | null = null;
  private basin: Basin | null = null;
  private y = 0;
  private way: Passage | null = null;
  private frame: { at: Vec2; face: number } = { at: { x: 0, z: 0 }, face: 0 };
  private t = 0;
  private stroke = 0;
  private go = 0;
  private fast = 0;
  private yaw = 0;
  private wet = false;
  private readonly at: Vec2 = { x: 0, z: 0 };
  private readonly speed: Vec2 = { x: 0, z: 0 };
  readonly focus = { x: 0, z: 0 };

  constructor(private readonly game: SwimGame) {}

  get busy(): boolean {
    return this.stage !== null;
  }

  /** Ya ha tocado el agua. */
  get drenched(): boolean {
    return this.stage !== null && this.wet;
  }

  get pace(): number {
    return Math.hypot(this.speed.x, this.speed.z);
  }

  prompt(x: number, z: number): string | null {
    const near = this.game.poolAt(x, z, REACH_M);
    if (!near || !this.game.mine(near)) return null;
    return Math.hypot(near.basin.ladder.x - x, near.basin.ladder.z - z) < LADDER_M ? 'Bajar al agua' : 'Tirarte al agua';
  }

  /** Lo que se puede hacer en el agua. */
  get out(): string | null {
    return this.stage === 'swim' ? 'Salir por la escalerilla' : this.stage === 'leave' ? 'Seguir nadando' : null;
  }

  /** La tecla de usar, dentro del agua. */
  use(): void {
    if (this.stage === 'swim') this.stage = 'leave';
    else if (this.stage === 'leave') this.stage = 'swim';
  }

  /** Entra desde la orilla. */
  enter(): boolean {
    const { body } = this.game;
    const { x, z } = body.position;
    const near = this.game.poolAt(x, z, REACH_M);
    if (!near || this.stage || !this.game.mine(near)) return false;
    this.start(near);
    const { basin } = near;
    if (Math.hypot(basin.ladder.x - x, basin.ladder.z - z) < LADDER_M) {
      this.frame = { at: basin.ladder, face: Math.atan2(-basin.n.x, -basin.n.z) };
      const way = climbOut(WATER_M);
      way.push({ ...this.standing(), time: 0.5 });
      this.way = new Passage(way);
      this.way.at = way.length - 1;
      this.stage = 'down';
    } else {
      const p = inBasin(basin, x, z);
      const edge = { long: Math.min(basin.half.long - MARGIN_M, Math.max(-basin.half.long + MARGIN_M, p.long)), n: Math.min(basin.half.n - MARGIN_M, Math.max(-basin.half.n + MARGIN_M, p.n)) };
      // Hacia dentro por el lado en el que está, no en diagonal.
      if (Math.abs(p.long) - basin.half.long > Math.abs(p.n) - basin.half.n) edge.long = Math.sign(p.long) * basin.half.long;
      else edge.n = Math.sign(p.n) * basin.half.n;
      const at = fromBasin(basin, edge.long, edge.n);
      const inward = Math.abs(edge.long) === basin.half.long ? { x: -Math.sign(p.long) * basin.long.x, z: -Math.sign(p.long) * basin.long.z } : { x: -Math.sign(p.n) * basin.n.x, z: -Math.sign(p.n) * basin.n.z };
      this.frame = { at, face: Math.atan2(inward.x, inward.z) };
      this.way = new Passage([this.standing(), ...plunge(WATER_M)]);
      this.stage = 'plunge';
    }
    body.blend(0.2);
    return true;
  }

  /** Ha caído al agua por su cuenta, de un salto. */
  private fellIn(near: { basin: Basin; y: number }): void {
    const { body } = this.game;
    this.start(near);
    this.frame = { at: { x: body.position.x, z: body.position.z }, face: Math.atan2(body.facingX, body.facingZ) };
    // Sin salir del agua aunque caiga junto a la pared.
    const keys = plunge(WATER_M).slice(3).map((k): Stance => ({ ...k, f: 0 }));
    this.way = new Passage(keys);
    this.stage = 'plunge';
    body.blend(0.18);
  }

  private start({ basin, y }: { basin: Basin; y: number }): void {
    this.game.stow();
    this.basin = basin;
    this.y = y;
    this.wet = false;
    this.go = this.fast = this.speed.x = this.speed.z = 0;
  }

  /** De pie donde está y mirando a donde mira, en los ejes del borde. */
  private standing(): Stance {
    const { position, facingX, facingZ } = this.game.body;
    const p = inFrame(this.frame.at, this.frame.face, position.x, position.z);
    const ahead = inFrame({ x: 0, z: 0 }, this.frame.face, facingX, facingZ);
    return standing(p.f, p.s, Math.atan2(-ahead.s, ahead.f));
  }

  drop(): void {
    if (!this.stage) return;
    const { body } = this.game;
    this.stage = null;
    if (this.game.caught() && this.basin) this.ashore(this.basin);
    body.rise();
  }

  /** En la orilla más cercana. */
  private ashore(b: Basin): void {
    const p = inBasin(b, this.game.body.position.x, this.game.body.position.z);
    const out = EDGE_M + 0.45;
    if (b.half.long - Math.abs(p.long) < b.half.n - Math.abs(p.n)) p.long = (Math.sign(p.long) || 1) * (b.half.long + out);
    else p.n = (Math.sign(p.n) || 1) * (b.half.n + out);
    Object.assign(this.game.body.position, fromBasin(b, p.long, p.n));
  }

  /** Mira si ha caído dentro; va en cada paso con el jugador a pie. `aloft`, aún en el aire. */
  watch(aloft: boolean): void {
    if (this.stage || aloft || this.game.down()) return;
    const { x, z } = this.game.body.position;
    const near = this.game.poolAt(x, z, 0);
    if (near && toWater(near.basin, x, z) < -0.05) this.fellIn(near);
  }

  update(dt: number): void {
    const { game } = this;
    if (!this.stage || !this.basin) return;
    if (game.down()) {
      this.drop();
      return;
    }
    this.t += dt;
    if (this.stage === 'swim' || this.stage === 'leave') this.paddle(this.basin, dt);
    else this.pass(this.way!, dt);
  }

  private pass(way: Passage, dt: number): void {
    const { game, y } = this;
    const done = way.move(dt, this.stage === 'down' ? -1 : 1);
    const now = way.now;
    const p = inMap(this.frame.at, this.frame.face, now.f, now.s);
    Object.assign(this.focus, p);
    Object.assign(game.body.position, p);
    const yaw = this.frame.face + Math.PI + now.turn;
    const bones = bonesOf(now, this.t);
    game.body.settle({ x: p.x, y: y + now.y, z: p.z, yaw, lean: now.lean, bones: this.stage === 'plunge' ? bones : rungs(bones, way.at) }, dt);
    if (this.stage !== 'up' && !this.wet && now.y < WATER_M + 0.3) {
      this.wet = true;
      game.splash(p.x, y + WATER_M, p.z, this.stage === 'plunge' ? 1.6 : 0.4);
    }
    if (!done) return;
    if (this.stage === 'up') {
      this.stage = null;
      game.body.rise();
      return;
    }
    Object.assign(this.at, p);
    this.yaw = yaw;
    this.stage = 'swim';
    game.body.blend(0.35);
  }

  private paddle(b: Basin, dt: number): void {
    const { game, at, speed, y } = this;
    const wish = game.wish();
    const pushing = Math.hypot(wish.x, wish.z) > 0.1;
    let [wx, wz, pace]: [number, number, number] = [wish.x, wish.z, wish.run ? PACE.fast : PACE.swim];
    if (this.stage === 'leave') {
      if (pushing) this.stage = 'swim';
      else {
        // Nada solo hasta la escalerilla y se agarra.
        const goal = { x: b.ladder.x + b.n.x * 0.55, z: b.ladder.z + b.n.z * 0.55 };
        const [dx, dz] = [goal.x - at.x, goal.z - at.z];
        const far = Math.hypot(dx, dz);
        if (far < 0.12) {
          this.grab(b);
          return;
        }
        [wx, wz, pace] = [dx / far, dz / far, Math.min(PACE.swim, 0.25 + far * 0.9)];
      }
    }
    const k = 1 - Math.exp(-2.6 * dt);
    const len = Math.max(1, Math.hypot(wx, wz));
    speed.x += ((wx / len) * pace - speed.x) * k;
    speed.z += ((wz / len) * pace - speed.z) * k;
    const p = inBasin(b, at.x + speed.x * dt, at.z + speed.z * dt);
    p.long = Math.min(b.half.long - MARGIN_M, Math.max(-b.half.long + MARGIN_M, p.long));
    p.n = Math.min(b.half.n - MARGIN_M, Math.max(-b.half.n + MARGIN_M, p.n));
    const next = fromBasin(b, p.long, p.n);
    if (dt > 0) Object.assign(speed, { x: (next.x - at.x) / dt, z: (next.z - at.z) / dt });
    Object.assign(at, next);
    const going = Math.hypot(speed.x, speed.z);
    this.go += (Math.min(1, going / 0.7) - this.go) * (1 - Math.exp(-3.2 * dt));
    this.fast += ((going > 1.3 ? 1 : 0) - this.fast) * (1 - Math.exp(-3 * dt));
    if (going > 0.15) {
      const turn = Math.atan2(-speed.x, -speed.z) - this.yaw;
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-4 * dt));
    }
    const before = this.stroke;
    this.stroke = (this.stroke + dt * strokeRate(going, this.fast)) % 1;
    if (this.stroke < before || (before < 0.5 && this.stroke >= 0.5)) {
      game.ring(at.x, at.z, 0.3 + going * 0.4);
      if (going > 0.5) game.splash(at.x - Math.sin(this.yaw) * 0.5, y + WATER_M, at.z - Math.cos(this.yaw) * 0.5, 0.15 + this.fast * 0.3);
    }
    const pose = swimming(this.t, this.stroke, this.go, this.fast);
    Object.assign(this.focus, at);
    Object.assign(game.body.position, at);
    game.body.settle({ x: at.x, y: y + WATER_M + pose.hip, z: at.z, yaw: this.yaw, lean: pose.lean, bones: pose.bones }, dt);
  }

  private grab(b: Basin): void {
    this.frame = { at: b.ladder, face: Math.atan2(-b.n.x, -b.n.z) };
    const from = inFrame(b.ladder, this.frame.face, this.at.x, this.at.z);
    const turn = this.yaw - this.frame.face - Math.PI;
    const [first, ...rest] = climbOut(WATER_M);
    this.way = new Passage([{ ...first!, f: from.f, s: from.s, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) }, { ...first!, time: 0.5 }, ...rest]);
    this.stage = 'up';
    this.game.body.blend(0.35);
  }
}
