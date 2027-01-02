import type { Vec2 } from '../core/geom';
import { Walker, type PathGrid } from '../core/path';
import { barrioAt } from '../empire/barrios';
import { placeName } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import { GANG_IDS, GANGS, type GangId } from '../empire/gangs';
import type { Active } from '../empire/missions';
import type { Foes } from '../empire/missions/types';
import { fullName } from '../empire/people';
import { HOLD_S, type Attack } from '../empire/war';
import { gap, Gunfight, MAGAZINE, RANGE, type GunDuty } from '../game/gunfight';
import { corners, Landing } from '../game/landing';
import type { Presence } from '../game/mind';
import type { NpcAgent, NpcManager } from '../game/npc';
import type { Place } from './meetings';

export interface CrewGame {
  empire: Empire;
  npcs: NpcManager;
  grid: PathGrid;
  /** ¿Puede aparecer alguien ahí sin que se vea? */
  hidden(x: number, z: number): boolean;
  sees(a: NpcAgent, at: Vec2, you: boolean): boolean;
  open(from: Vec2, to: Vec2): boolean;
  /** Dispara al jugador o a otro; `false` si hay algo en medio. */
  shoot(a: NpcAgent, at: NpcAgent | null): boolean;
  door(site: string): Vec2 | null;
  place(name: string, aside?: boolean): Place | null;
  /** Dónde para un distribuidor. */
  beat(who: number): Vec2 | null;
  /** Paradas donde se juntan los de una banda. */
  stops: readonly Vec2[];
  tell(from: string, text: string): void;
  note(text: string): void;
  sound(what: 'door'): void;
  /** Ha cambiado algo de un local. */
  dress(): void;
}

type Side = 'gang' | 'guard';
type Kind = 'attack' | 'foes' | 'corner' | 'guard';
interface Squad {
  key: string;
  kind: Kind;
  side: Side;
  gang: GangId | null;
  at: Vec2;
  /** Los que faltan por aparecer, y los que había al principio. */
  due: number[];
  size: number;
  men: Man[];
  comes: boolean;
  /** Van a por el jugador en cuanto lo ven. */
  hostile: boolean;
  /** Se marchan. */
  done: boolean;
  foes: { active: Active; scene: Foes } | null;
}
interface Man extends GunDuty {
  a: NpcAgent;
  squad: Squad;
  post: Vec2;
  target: NpcAgent | 'you' | null;
  saw: boolean;
  glance: number;
  /** Segundos sin ver a nadie contra quien pelear. */
  lull: number;
  counted: boolean;
  exit: Vec2 | null;
}

/** Más lejos que esto el ataque se decide con números. */
const SEEN_M = 140;
const DROP_M = 165;
/** Los que se ven a la vez, como mucho. */
const RIVALS_MOST = 8;
const GUARDS_MOST = 4;
const GUARD_M = 75;
/** A cuánto se encaran y a cuánto disparan a un extraño. */
const WARN_M = 20;
const SHOOT_M = 15;
/** A quien no lleva un arma a la vista solo le tiran si se les pone delante en el sitio al que van. */
const HARMLESS_M = 7;
const MEDDLES_M = 12;
const SIGHT_M = 30;
const EARLY_S = 25;
const THINK_S = 0.4;
/** Una esquina de la que se han ido tarda en volver a tener gente. */
const QUIET_S = 420;
const FIRST_ID = 8_000_000;
const HEALTH = 70;

/**
 * Las bandas y los vigilantes que se ven: los que atacan un local, los que esperan en un encargo, los que paran en una
 * esquina de su zona y los que guardan la puerta. Las cuentas son de `War`; aquí solo está lo que pasa delante del jugador.
 */
export class Crews {
  private readonly squads = new Map<string, Squad>();
  private readonly men = new Map<number, Man>();
  private readonly fights: Record<Side, Gunfight<Man>>;
  private readonly landing: Landing;
  /** Los que ya han caído de un encargo: al volver no están otra vez. */
  private readonly beaten = new WeakMap<Active, number>();
  private readonly quiet = new Map<string, number>();
  private me: Presence = { x: 0, z: 0, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  private think = 0;
  private clock = 0;
  private nextId = FIRST_ID;
  private side = 0;

  constructor(private readonly game: CrewGame) {
    const { war } = game.empire;
    war.near = (attack) => this.near(attack);
    war.onNews = (news) => this.hear(news);
    this.landing = new Landing(game.grid, corners((x, z) => game.hidden(x, z) && !game.grid.blocked({ x, z }), () => this.side));
    const fight = (): Gunfight<Man> => new Gunfight<Man>(game.grid, this.men, {
      covers: () => true, open: (from, to) => game.open(from, to), shoot: (a) => this.fire(a), alive: (id) => this.men.get(id)?.a.alive ?? false, cleared: () => true, cover: () => {},
      level: (a, man, at, dt) => { a.gun!.aiming = true; a.face = Math.atan2(at.x - a.x, at.z - a.z); man.aimed += dt; }, walk: (a, man, to, speed, dt) => this.walk(a, man, to, speed, dt),
    });
    this.fights = { gang: fight(), guard: fight() };
  }

  /** Gente que hay en la calle por esto: se descuenta de los vecinos. */
  get size(): number {
    return this.men.size;
  }

  /** Lo que se lee en pantalla mientras atacan un local. */
  get label(): string | null {
    const { attack } = this.game.empire.war;
    const squad = this.squads.get('attack');
    if (!attack || !squad) return null;
    const left = squad.men.filter((m) => m.a.alive).length + squad.due.length;
    return `Defiende ${attack.kind === 'emboscada' ? fullName(attack.who!) : this.siteName(attack.site)} de ${GANGS[attack.gang].name} · quedan ${left}`;
  }

  /** ¿Es de una banda o un vigilante? */
  has(a: NpcAgent): boolean {
    return this.men.has(a.id);
  }

  /** El jugador le ha dado a alguien. Devuelve si era de aquí: no es un vecino y nadie lo denuncia como tal. */
  struck(a: NpcAgent): boolean {
    const man = this.men.get(a.id);
    if (!man) return false;
    const { squad } = man;
    if (squad.gang) {
      // En un ataque ya se cuentan las bajas; en la calle, además, lo toman como algo personal.
      if (!man.counted) this.game.empire.war.hurt(squad.gang, !a.alive && squad.kind !== 'attack');
      if (!a.alive) this.fell(man, false);
      squad.hostile = true;
      for (const m of squad.men) m.target ??= 'you';
    } else if (a.alive) {
      const e = this.game.empire.trade.employee(a.who!);
      if (e) e.morale = Math.max(1, e.morale - 30);
    }
    return true;
  }

  private siteName(site: string): string {
    const b = this.game.empire.of(site);
    return b ? placeName(b.site) : 'el local';
  }

  private spotOf(attack: Attack): Vec2 | null {
    return attack.kind === 'emboscada' ? this.game.beat(attack.who!) : this.game.door(attack.site);
  }

  private near(attack: Attack): boolean {
    const at = this.spotOf(attack);
    if (!at || !this.me.alive || gap(at, this.me) > SEEN_M) return false;
    // Si no encuentran por dónde venir, no se les espera.
    return attack.stage === 'coming' || attack.left > HOLD_S - 45 || (this.squads.get('attack')?.men.length ?? 0) > 0;
  }

  update(dt: number, p: Presence): void {
    this.me = p;
    this.clock += dt;
    this.think -= dt;
    if (this.think <= 0) {
      this.think = THINK_S;
      this.plan();
    }
    if (this.men.size === 0) return;
    for (const side of ['gang', 'guard'] as const) this.fights[side].tick(dt);
    for (const man of this.men.values()) this.act(man, dt);
  }

  // ------------------------------------------------------------ quién hace falta

  private plan(): void {
    const { empire } = this.game;
    const wanted = new Set<string>();
    const want = (key: string, make: () => Omit<Squad, 'key' | 'size' | 'men' | 'done'>): void => {
      wanted.add(key);
      if (this.squads.has(key)) return;
      const made = make();
      this.squads.set(key, { ...made, key, size: made.due.length, men: [], done: false });
    };
    const blank = (n: number): number[] => Array<number>(Math.max(0, n)).fill(-1);
    const { attack } = empire.war;
    const spot = attack && this.near(attack) && (attack.stage === 'here' || attack.left < EARLY_S) ? this.spotOf(attack) : null;
    if (attack && spot) want('attack', () => ({ kind: 'attack', side: 'gang', gang: attack.gang, at: spot, due: blank(Math.min(RIVALS_MOST, attack.count)), comes: true, hostile: true, foes: null }));
    for (const active of empire.missions.active) for (const scene of empire.missions.scenes(active)) {
      if (scene.kind !== 'foes') continue;
      const at = this.game.place(scene.place, true);
      const key = `${active.id}-${scene.id}`;
      const far = at ? gap(at, this.me) : Infinity;
      if (at && (far < SEEN_M - 30 || (this.squads.has(key) && far < DROP_M))) want(key, () => ({ kind: 'foes', side: 'gang', gang: scene.gang, at, due: blank(scene.count - (this.beaten.get(active) ?? 0)), comes: scene.comes === true, hostile: true, foes: { active, scene } }));
    }
    this.corner(wanted, want, blank);
    for (const b of empire.businesses) {
      const at = b.sealed > 0 ? null : this.game.door(b.site.id);
      const crew = at && gap(at, this.me) < (this.squads.has(`guard-${b.site.id}`) ? DROP_M - 60 : GUARD_M) ? empire.war.guards(b.site.id) : [];
      if (!at || crew.length === 0) continue;
      const key = `guard-${b.site.id}`;
      want(key, () => ({ kind: 'guard', side: 'guard', gang: null, at, due: [], comes: false, hostile: false, foes: null }));
      const squad = this.squads.get(key)!;
      for (const e of crew) if (squad.due.length + squad.men.length < GUARDS_MOST && !squad.due.includes(e.who) && !squad.men.some((m) => m.a.who === e.who)) squad.due.push(e.who);
      for (const m of squad.men) if (!m.exit && m.a.alive && !crew.some((e) => e.who === m.a.who)) m.exit = { x: m.a.x, z: m.a.z };
    }
    for (const [key, squad] of this.squads) {
      if (!wanted.has(key)) squad.done = true;
      if (squad.done && squad.men.length === 0) this.squads.delete(key);
      if (!squad.done) {
        this.spawn(squad);
        this.judge(squad);
      }
    }
  }

  /** En su zona paran en una esquina. Cuanto más mandan, más son. */
  private corner(wanted: Set<string>, want: (key: string, make: () => Omit<Squad, 'key' | 'size' | 'men' | 'done'>) => void, blank: (n: number) => number[]): void {
    const { war } = this.game.empire;
    const old = [...this.squads.values()].find((s) => s.kind === 'corner' && !s.done);
    if (old) {
      if (gap(old.at, this.me) < DROP_M - 30 && !wanted.size) wanted.add(old.key);
      return;
    }
    const zone = barrioAt(this.me.x, this.me.z);
    if (zone === null || wanted.size > 0 || (this.quiet.get(zone) ?? 0) > this.clock || this.me.floor > 0) return;
    const gang = [...GANG_IDS].sort((a, b) => war.turf.share(zone, b) - war.turf.share(zone, a))[0]!;
    const count = war.members(zone, gang);
    if (count === 0) return;
    const i = this.game.stops.findIndex((s) => { const far = gap(s, this.me); return far > 45 && far < 110 && barrioAt(s.x, s.z) === zone && this.game.hidden(s.x, s.z); });
    const at = i < 0 ? null : this.game.place(`p${i}`, true);
    if (at) want(`corner-${i}`, () => ({ kind: 'corner', side: 'gang', gang, at, due: blank(count), comes: false, hostile: false, foes: null }));
  }

  private alive(side: Side): number {
    let n = 0;
    for (const m of this.men.values()) if (m.squad.side === side && m.a.alive) n += 1;
    return n;
  }

  /** De uno en uno: sin que se vea si puede ser, y si no, llegando a pie. */
  private spawn(squad: Squad): void {
    if (squad.due.length === 0 || this.alive(squad.side) >= (squad.side === 'gang' ? RIVALS_MOST : GUARDS_MOST)) return;
    const n = squad.men.length;
    const post = this.postOf(squad, n);
    let from: Vec2 | null = null;
    if (!squad.comes && (this.game.hidden(post.x, post.z) || gap(post, this.me) > 60)) from = post;
    else {
      from = this.landing.to(squad.at);
      if (!from) {
        // Por ese lado no hay nada: por otro.
        if (this.landing.settled) { this.side += 1.3; this.landing.forget(); }
        return;
      }
      // El sitio se vio hace un momento: se vuelve a mirar.
      if (!this.game.hidden(from.x, from.z)) { this.landing.forget(); return; }
      // Cada dos, por otra calle.
      if (n % 2) { this.side += 2.4; this.landing.forget(); }
    }
    const who = squad.due.shift()!;
    const a = this.game.npcs.spawn(this.nextId, [{ x: from.x, z: from.z }], 0, 1.8, 'civilian');
    this.nextId += 1;
    // De la edad de andar a tiros, y siempre distintos.
    Object.assign(a, { temporary: true, health: HEALTH, behavior: 'chase', who: who >= 0 ? who : 3_000_000 + (a.id % 5000) * 7, crew: squad.gang ? GANGS[squad.gang].tint : 0x2a2d33 });
    const man: Man = {
      a, squad, post, target: null, saw: false, glance: (n % 4) * 0.1, lull: 0, counted: false, exit: null,
      aimed: 0, wait: 0.4, barred: false, rounds: MAGAZINE, walker: new Walker(), nook: null, rethink: 0, out: false, phase: 0, hurt: false, covered: 0,
    };
    man.walker.far = true;
    squad.men.push(man);
    this.men.set(a.id, man);
  }

  /** Sitio de cada uno alrededor del punto: los vigilantes, a los lados de la puerta. */
  private postOf(squad: Squad, n: number): Vec2 {
    const { grid } = this.game;
    for (let i = 0; i < 16; i += 1) {
      const turn = (n * 2.4 + i * 0.7) % (Math.PI * 2);
      const r = squad.kind === 'corner' ? 1.1 : 1.7 + (i % 4) * 0.5;
      const at = { x: squad.at.x + Math.sin(turn) * r, z: squad.at.z + Math.cos(turn) * r };
      if (!grid.blocked(at) && grid.straight(squad.at, at)) return at;
    }
    return squad.at;
  }

  // --------------------------------------------------------------- cómo acaba

  private fell(man: Man, alone: boolean): void {
    if (man.counted) return;
    man.counted = true;
    const { squad, a } = man;
    const { war, trade } = this.game.empire;
    if (squad.kind === 'attack') war.fell();
    else if (squad.gang && alone) war.bands[squad.gang].people = Math.max(0, war.bands[squad.gang].people - 1);
    if (squad.foes) this.beaten.set(squad.foes.active, (this.beaten.get(squad.foes.active) ?? 0) + 1);
    if (squad.side !== 'guard') return;
    const e = trade.employee(a.who!);
    if (!e) return;
    trade.dismiss(e);
    this.game.tell('Gestoría Encina', `${fullName(e.who)}, que vigilaba ${this.siteName(e.site)}, ha caído. Ese puesto queda libre.`);
  }

  /** Cuando queda un tercio, los demás se van: nadie muere por una esquina. */
  private judge(squad: Squad): void {
    if (squad.side !== 'gang' || squad.size === 0) return;
    const up = squad.men.filter((m) => m.a.alive && !m.exit).length + squad.due.length;
    if (up > Math.floor(squad.size / 3)) {
      const { attack } = this.game.empire.war;
      // Mientras haya pelea no entran.
      if (squad.kind === 'attack' && attack?.stage === 'here' && squad.men.some((m) => m.a.alive && m.target)) attack.left = Math.max(attack.left, 30);
      return;
    }
    squad.due = [];
    squad.done = true;
    const last = squad.men.find((m) => m.a.alive);
    if (last) last.a.say = { text: '¡Vámonos, vámonos!', left: 2.5, loud: true };
    const { war, missions } = this.game.empire;
    if (squad.kind === 'attack') war.repel();
    else if (squad.foes) {
      const turn = squad.foes.scene.won();
      this.game.note(turn.say);
      missions.settle(squad.foes.active, turn);
    } else {
      const zone = barrioAt(squad.at.x, squad.at.z);
      if (zone !== null && squad.gang) {
        this.quiet.set(zone, this.clock + QUIET_S);
        war.turf.yield(zone, squad.gang, 4);
      }
    }
  }

  // ------------------------------------------------------------------ cuerpo

  private walk(a: NpcAgent, man: Man, to: Vec2, speed: number, dt: number): void {
    const next = man.walker.next(this.game.grid, a, to, dt, 0.7 + (a.id % 5) * 0.07);
    a.goal = next ? { x: next.x, z: next.z, speed } : undefined;
  }

  private drop(man: Man): void {
    this.men.delete(man.a.id);
    man.squad.men = man.squad.men.filter((m) => m !== man);
    man.a.active = false;
    this.game.npcs.remove(man.a);
  }

  private act(man: Man, dt: number): void {
    const { a, squad } = man;
    const far = gap(a, this.me);
    if (!a.active) {
      this.drop(man);
      return;
    }
    if (!a.alive) {
      this.fell(man, true);
      if (!a.tended && ((a.dead > 50 && far > 45 && this.game.hidden(a.x, a.z)) || far > DROP_M)) this.drop(man);
      return;
    }
    a.behavior = 'chase';
    a.gesture = undefined;
    if (a.down > 0) {
      a.goal = undefined;
      man.aimed = 0;
      man.nook = null;
      return;
    }
    if (squad.done || man.exit) {
      this.leave(man, far, dt);
      return;
    }
    man.wait = Math.max(0, man.wait - dt);
    man.rethink -= dt;
    man.glance -= dt;
    if (a.health < HEALTH / 2) man.hurt = true;
    if (man.glance <= 0) {
      man.glance = 0.3 + (a.id % 4) * 0.03;
      this.watch(man);
    }
    const at = man.target === 'you' ? this.me : man.target;
    if (at) this.battle(man, at, dt);
    else this.stand(man, far, dt);
  }

  /** Mira a quién tiene delante. */
  private watch(man: Man): void {
    const { a, squad } = man;
    const { me } = this;
    let best: Man['target'] = null;
    let least = SIGHT_M;
    if (squad.side === 'gang' && squad.hostile && me.alive && me.floor === 0) {
      const far = gap(a, me);
      const sore = man.target === 'you' || squad.men.some((m) => m.target === 'you');
      if (far < (sore || me.aiming ? SIGHT_M : me.weapon !== 'none' ? SHOOT_M : gap(me, squad.at) < MEDDLES_M ? HARMLESS_M : 0) && this.game.sees(a, me, true)) [best, least] = ['you', far];
      else if (!sore && far < WARN_M && !a.say && squad.men[0] === man) a.say = { text: squad.kind === 'attack' ? '¡Tú no te metas!' : '¡Largo de aquí!', left: 2.5, loud: true };
    }
    for (const o of this.men.values()) {
      if (o.squad.side === squad.side || !o.a.alive || o.squad.done || o.exit || (squad.side === 'guard' ? !o.squad.hostile : !squad.hostile)) continue;
      const far = gap(a, o.a);
      if (far < least && this.game.sees(a, o.a, false)) [best, least] = [o.a, far];
    }
    man.saw = best !== null;
    if (best) {
      if (best !== man.target) man.nook = null;
      man.target = best;
      man.lull = 0;
      a.gun ??= { aiming: false, shots: 0, reloads: 0 };
    } else if (man.target && ((man.lull += 0.35) > 9 || (man.target !== 'you' && !man.target.alive) || (man.target === 'you' && !me.alive))) {
      man.target = null;
      man.nook = null;
      man.walker.reset();
    }
  }

  private battle(man: Man, at: Vec2, dt: number): void {
    const { a, squad } = man;
    const fight = this.fights[squad.side];
    const gun = (a.gun ??= { aiming: false, shots: 0, reloads: 0 });
    const dist = gap(a, at);
    a.look = man.saw ? { x: at.x, z: at.z } : undefined;
    man.covered = man.target === 'you' && this.aimedAt(a, dist) ? man.covered + dt : Math.max(0, man.covered - dt * 0.5);
    if (man.lull < 4 && dist < RANGE + 4 && !(man.target === 'you' && this.me.inCar)) {
      fight.settle(a, man, at);
      if (man.nook) {
        fight.fromCover(a, man, man.saw, at, dt);
        return;
      }
    } else man.nook = null;
    if (man.saw && dist < RANGE) {
      gun.aiming = true;
      a.face = Math.atan2(at.x - a.x, at.z - a.z);
      man.aimed += dt;
      a.goal = undefined;
      if (dist > 9 && man.covered < 0.2) this.walk(a, man, at, 1.7, dt);
      else if (man.covered > 0.2) fight.sidestep(a, at, 3);
      if (fight.ready(man)) fight.fire(a, man);
      if (man.barred && !a.goal) fight.sidestep(a, at);
      return;
    }
    man.aimed = 0;
    gun.aiming = false;
    a.face = undefined;
    // Los que guardan un sitio no se alejan persiguiendo a nadie.
    if (squad.kind !== 'attack' && gap(at, squad.at) > 35) this.walk(a, man, man.post, 2.6, dt);
    else this.walk(a, man, at, 3.6, dt);
  }

  private aimedAt(a: NpcAgent, dist: number): boolean {
    const { me } = this;
    if (!me.aiming || me.weapon === 'none' || dist > SIGHT_M) return false;
    const ahead = ((a.x - me.x) * me.dirX + (a.z - me.z) * me.dirZ) / (Math.hypot(me.dirX, me.dirZ) || 1);
    return ahead > 0 && Math.sqrt(Math.max(0, dist * dist - ahead * ahead)) < 1.1;
  }

  /** En su sitio, o de camino. */
  private stand(man: Man, far: number, dt: number): void {
    const { a, squad, post } = man;
    if (a.gun) {
      a.gun.aiming = false;
      if (squad.kind !== 'attack' && squad.kind !== 'foes') a.gun = undefined;
    } else if (squad.kind === 'attack') a.gun = { aiming: false, shots: 0, reloads: 0 };
    man.aimed = 0;
    a.look = far < 9 ? { x: this.me.x, z: this.me.z } : undefined;
    if (gap(a, post) > 0.6) {
      a.face = undefined;
      this.walk(a, man, post, squad.kind === 'attack' ? 3.4 : squad.comes ? 2.4 : 1.5, dt);
      return;
    }
    a.goal = undefined;
    const out = Math.atan2(a.x - squad.at.x, a.z - squad.at.z);
    a.face = squad.kind === 'corner' ? out + Math.PI : far < 8 ? Math.atan2(this.me.x - a.x, this.me.z - a.z) : out;
    a.gesture = ([undefined, 'pockets', undefined, squad.side === 'guard' ? 'watch' : 'phone'] as const)[(Math.floor(this.clock / 7) + a.id) % 4];
    if (squad.kind === 'corner' && far < 7 && !a.say && squad.men[0] === man && Math.floor(this.clock) % 11 === 0) a.say = { text: GANGS[squad.gang!].lines[Math.floor(this.clock / 11) % 3]!, left: 3, loud: false };
  }

  /** Se van por donde no se los vea desaparecer. */
  private leave(man: Man, far: number, dt: number): void {
    const { a } = man;
    a.look = undefined;
    a.face = undefined;
    if (a.gun) a.gun.aiming = false;
    if ((far > 30 && this.game.hidden(a.x, a.z)) || far > DROP_M) {
      this.drop(man);
      return;
    }
    if (!man.exit || gap(a, man.exit) < 2 || man.walker.lost) {
      const away = Math.atan2(a.x - this.me.x, a.z - this.me.z) + (a.id % 5 - 2) * 0.35 + (man.walker.lost ? 1.2 : 0);
      man.exit = { x: a.x + Math.sin(away) * 30, z: a.z + Math.cos(away) * 30 };
      if (this.game.grid.blocked(man.exit)) man.exit = a.waypoints[0] && gap(a, a.waypoints[0]) > 3 ? { ...a.waypoints[0] } : man.exit;
      man.walker.reset();
    }
    this.walk(a, man, man.exit, man.squad.side === 'gang' ? 4 : 1.5, dt);
  }

  private fire(a: NpcAgent): boolean {
    const man = this.men.get(a.id);
    return man?.target ? this.game.shoot(a, man.target === 'you' ? null : man.target) : false;
  }

  // --------------------------------------------------------------- mensajes

  private hear(news: Parameters<NonNullable<Empire['war']['onNews']>>[0]): void {
    const { tell, note, sound, dress, empire } = this.game;
    const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
    const name = (id: string | null): string => (id === 'you' ? 'tú' : id ? GANGS[id as GangId].name : 'nadie');
    if (news.what === 'rub') tell(GANGS[news.gang].voice, GANGS[news.gang].rub);
    else if (news.what === 'threat') {
      const { gang, zone, price } = news.threat;
      tell(GANGS[gang].voice, `${GANGS[gang].threat} Son ${euros(price)}, o sal de ${zone}. Tienes hasta mañana. (Lo tienes en «Zonas».)`);
    } else if (news.what === 'coming') {
      const { attack } = news;
      const what = { robo: `a vaciar ${this.siteName(attack.site)}`, destrozo: `a reventar ${this.siteName(attack.site)}`, secuestro: `a ${this.siteName(attack.site)} a por ${attack.who === null ? 'alguien' : fullName(attack.who)}`, emboscada: `a por ${attack.who === null ? 'tu gente' : fullName(attack.who)}, en ${empire.trade.employee(attack.who ?? -1)?.to ?? 'la calle'}` }[attack.kind];
      tell('Número oculto', `${GANGS[attack.gang].name} van ${what}. Son ${attack.count} y llegan en ${Math.round(attack.left / 60)} min. Si no estás, que haya quien guarde la puerta.`);
    } else if (news.what === 'here') note(`${GANGS[news.attack.gang].name} ya están aquí.`);
    else if (news.what === 'won') {
      if (news.near) note(`Los has echado. ${GANGS[news.attack.gang].name} pierden sitio en la zona.`);
      else tell('Gestoría Encina', `${GANGS[news.attack.gang].name} han ido a por ${news.attack.kind === 'emboscada' ? 'tu distribuidor' : this.siteName(news.attack.site)} y se han tenido que volver.`);
    } else if (news.what === 'lost') {
      const { loss, attack } = news;
      const bits = [loss.cash > 0 ? `${euros(loss.cash)} de la caja` : '', loss.units > 0 ? `${loss.units} unidades` : '', loss.held ? `a ${fullName(loss.held.who)}` : ''].filter(Boolean).join(', ');
      tell('Gestoría Encina', `${GANGS[attack.gang].name} han atacado ${attack.kind === 'emboscada' ? `a ${fullName(attack.who!)}` : this.siteName(attack.site)}. ${bits ? `Se han llevado ${bits}.` : 'No había nada que llevarse.'}${loss.broken ? ' Han reventado la puerta: mientras no se arregle, allí no se trabaja.' : ''}`);
      if (news.near) sound('door');
      dress();
    } else if (news.what === 'truce') {
      const said = { paid: 'Cobrado. No nos verás en un tiempo.', talked: 'De acuerdo. Cada uno a lo suyo.', left: 'Bien hecho. Esa calle ya tenía dueño.', won: 'Esta vez, para ti. Ya hablaremos.', lost: 'Con esto quedamos en paz. De momento.' }[news.why];
      tell(GANGS[news.gang].voice, said);
    } else if (news.what === 'ruler' && (news.to === 'you' || news.from === 'you')) note(news.to === 'you' ? `Ahora mandas en ${news.zone}.` : `Ya no mandas en ${news.zone}${news.to ? `: ahora mandan ${name(news.to)}` : ''}.`);
  }
}
