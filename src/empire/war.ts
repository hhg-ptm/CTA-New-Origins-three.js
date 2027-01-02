import { BARRIOS } from './barrios';
import type { Business } from './business';
import { GOODS, PREMISES } from './catalog';
import { SHIFT_S, TICK_S } from './clock';
import { GANG_IDS, GANGS, type AttackKind, type GangId } from './gangs';
import { Turf } from './sectors';
import type { Employee } from './staff';
import type { Trade } from './trade';

/** Cómo están las cosas con una banda. */
export type Mood = 'calma' | 'roce' | 'amenaza' | 'ataque' | 'tregua';
export const MOODS: Readonly<Record<Mood, string>> = { calma: 'En calma', roce: 'Se han fijado en ti', amenaza: 'Te han amenazado', ataque: 'Van a por ti', tregua: 'En tregua' };

/** A partir de aquí se fijan; por encima de `THREAT` amenazan. */
export const RUB = 35;
export const THREAT = 65;
/** Lo que se olvida por jornada. */
const COOLS = 3;
/** Jornadas entre un ataque y otro, venga de quien venga, y margen antes del primero. */
export const ATTACK_GAP = 3;
/** Segundos para contestar a una amenaza, los que tardan en venir y los que aguantan dentro si nadie los echa. */
export const ANSWER_S = SHIFT_S;
export const COMING_S = 240;
export const HOLD_S = 110;
/** Con cámaras se los ve llegar antes. */
const CAMERAS_S = 120;
/** Lo que se gana de influencia por unidad vendida, en persona y a través de otros. */
const SOLD = { you: 0.5, crew: 0.25 } as const;
/** Lo que da por jornada tener un local en la zona, hasta un máximo. */
const PRESENCE = { gain: 1.2, most: 35 } as const;
/** Lo que se llevan de una caja y de un almacén, con un tope: un ataque duele, pero no cuesta más que defenderse. */
const LOOT = { cash: 0.25, most: 250, stock: 0.2, units: 8 } as const;
/** Jornada que tarda en arreglarse sola una puerta rota. */
export const BROKEN_SHIFTS = 1;
const TRUCE = { paid: 6, talked: 4, left: 5, won: 3, lost: 3 } as const;

export interface Band {
  money: number;
  people: number;
  /** De 0 a 100, lo enfadados que están con el jugador. */
  tension: number;
  /** Segundos de tregua. */
  truce: number;
  /** Ya no atacan nunca: hay trato. */
  pact: boolean;
}
export interface Threat {
  gang: GangId;
  zone: string;
  price: number;
  left: number;
}
/** Solo hay uno a la vez. */
export interface Attack {
  gang: GangId;
  kind: AttackKind;
  site: string;
  /** A quién buscan, si no van a por el local. */
  who: number | null;
  stage: 'coming' | 'here';
  left: number;
  count: number;
}
export interface Loss {
  cash: number;
  units: number;
  held: Employee | null;
  broken: boolean;
}
export type WarNews =
  | { what: 'rub'; gang: GangId }
  | { what: 'threat'; threat: Threat }
  | { what: 'coming'; attack: Attack }
  | { what: 'here'; attack: Attack }
  | { what: 'won'; attack: Attack; near: boolean }
  | { what: 'lost'; attack: Attack; near: boolean; loss: Loss }
  | { what: 'truce'; gang: GangId; why: keyof typeof TRUCE }
  | { what: 'ruler'; zone: string; from: string | null; to: string | null }
  | { what: 'clash'; zone: string; winner: GangId; loser: GangId };

export interface SavedWar {
  turf: Record<string, number[]>;
  bands: Record<string, Band>;
  /** Cómo se llevan entre ellas, de −1 a 1, por parejas. */
  ties: Record<string, number>;
  threat: Threat | null;
  attack: Attack | null;
  rest: number;
}

const tie = (a: GangId, b: GangId): string => [a, b].sort().join('+');
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/**
 * Zonas, bandas y guerra, todo con números. Lo que pase delante del jugador lo lleva `src/street/crews.ts`, que avisa
 * aquí de cada baja y de cómo acaba.
 */
export class War {
  readonly turf = new Turf();
  bands = {} as Record<GangId, Band>;
  private ties: Record<string, number> = {};
  threat: Threat | null = null;
  attack: Attack | null = null;
  /** Segundos que faltan para que pueda haber otro ataque. */
  rest = ATTACK_GAP * SHIFT_S;
  onNews: ((news: WarNews) => void) | null = null;
  /** Zona de un local y de un sitio donde se queda. */
  zoneOf: (id: string) => string | null = () => null;
  /** ¿Está el jugador donde pasa? Entonces se resuelve con gente de verdad. */
  near: (attack: Attack) => boolean = () => false;
  /** Ataque que ya estaba en la puerta al guardar. */
  private overdue: Attack | null = null;
  private readonly rulers = new Map<string, string | null>();

  constructor(private readonly businesses: readonly Business[], private readonly trade: Trade, private readonly rnd: () => number = Math.random) {
    this.load(undefined);
  }

  mood(id: GangId): Mood {
    const band = this.bands[id];
    return this.attack?.gang === id ? 'ataque' : this.threat?.gang === id ? 'amenaza' : band.truce > 0 || band.pact ? 'tregua' : band.tension >= RUB ? 'roce' : 'calma';
  }

  tieOf(a: GangId, b: GangId): number {
    return this.ties[tie(a, b)] ?? 0;
  }

  /** Gente que se ve de una banda en una zona: sale de lo que mandan y de la que les queda. */
  members(zone: string, id: GangId): number {
    const share = this.turf.share(zone, id);
    return share < 20 ? 0 : Math.min(3, Math.ceil(share / 25), this.bands[id].people);
  }

  /** La banda que más pesa en una zona, si pesa algo. */
  strongest(zone: string): GangId | null {
    const best = [...GANG_IDS].sort((a, b) => this.turf.share(zone, b) - this.turf.share(zone, a))[0]!;
    return this.turf.share(zone, best) >= 15 ? best : null;
  }

  /** Enfada a una banda. Con tregua casi todo se perdona. */
  anger(id: GangId, by: number): void {
    const band = this.bands[id];
    if (band.pact) return;
    const before = band.tension;
    band.tension = clamp(before + by * (by > 0 ? GANGS[id].temper * (band.truce > 0 ? 0.25 : 1) : 1), 0, 100);
    if (before < RUB && band.tension >= RUB) this.onNews?.({ what: 'rub', gang: id });
  }

  /** Alguien ha vendido en una zona, el jugador o los suyos. */
  sold(zone: string | null, qty: number, by: keyof typeof SOLD): void {
    if (zone === null || qty <= 0) return;
    for (const id of GANG_IDS) this.anger(id, (qty * 0.1 * this.turf.share(zone, id)) / 50);
    this.gain(zone, qty * SOLD[by]);
  }

  /** El jugador gana sitio, y a quien lo pierde no le gusta. */
  gain(zone: string, points: number): void {
    const lost = this.turf.push(zone, 'you', points);
    for (const id of GANG_IDS) if (lost[id]) this.anger(id, lost[id]!);
    this.announce();
  }

  /** El jugador ha hecho daño a alguien de una banda. */
  hurt(id: GangId, dead: boolean): void {
    if (dead) this.bands[id].people = Math.max(0, this.bands[id].people - 1);
    this.anger(id, dead ? 14 : 6);
  }

  // --------------------------------------------------------------- amenazas

  /** Lo que piden: según lo que valga todo, pero que se pueda pagar. */
  private tribute(): number {
    const worth = this.businesses.reduce((sum, b) => sum + PREMISES[b.kind].price, 0);
    return Math.round((100 + worth * 0.0015) / 10) * 10;
  }

  private settle(id: GangId, why: keyof typeof TRUCE): void {
    const band = this.bands[id];
    if (this.threat?.gang === id) this.threat = null;
    band.tension = Math.min(band.tension, why === 'lost' ? 30 : 12);
    band.truce = TRUCE[why] * SHIFT_S;
    this.onNews?.({ what: 'truce', gang: id, why });
  }

  /** El que llama ya ha cobrado. */
  paid(): boolean {
    const { threat } = this;
    if (!threat) return false;
    this.bands[threat.gang].money += threat.price;
    this.settle(threat.gang, 'paid');
    return true;
  }

  /** Se ha llegado a un acuerdo hablando. */
  agree(id: GangId): void {
    this.settle(id, 'talked');
  }

  /** Deja la zona: la influencia pasa a ellos y los distribuidores se van a otro sitio. */
  withdraw(): boolean {
    const { threat } = this;
    if (!threat) return false;
    const { zone, gang } = threat;
    this.turf.yield(zone, 'you', 100, gang);
    const quiet = [...BARRIOS].filter((b) => b.name !== zone).sort((a, b) => this.pressure(a.name) - this.pressure(b.name))[0]!;
    for (const e of this.trade.staff) if (e.role === 'distribuidor' && e.to === zone) e.to = quiet.name;
    this.settle(gang, 'left');
    this.announce();
    return true;
  }

  private pressure(zone: string): number {
    return Math.max(...GANG_IDS.map((id) => this.turf.share(zone, id))) + this.trade.staff.filter((e) => e.to === zone).length * 20;
  }

  /** Se planta: no hace falta esperar al plazo. */
  defy(): boolean {
    const { threat } = this;
    if (!threat) return false;
    this.threat = null;
    this.launch(threat.gang, threat.zone);
    return true;
  }

  private threaten(id: GangId): void {
    const zones = BARRIOS.map((b) => b.name);
    const weight = (zone: string): number => this.turf.share(zone, id) * (1 + this.turf.share(zone, 'you') / 20 + this.trade.staff.filter((e) => e.to === zone).length + this.businesses.filter((b) => this.zoneOf(b.site.id) === zone).length * 2);
    const zone = zones.sort((a, b) => weight(b) - weight(a))[0]!;
    this.threat = { gang: id, zone, price: this.tribute(), left: ANSWER_S };
    this.onNews?.({ what: 'threat', threat: this.threat });
  }

  // ---------------------------------------------------------------- ataques

  private launch(id: GangId, zone: string): void {
    const band = this.bands[id];
    const value = (b: Business): number => (b.cash + b.stored * 20 + 200) * (this.zoneOf(b.site.id) === zone ? 3 : 1) * (b.sealed > 0 || b.broken > 0 ? 0.05 : 1);
    const target = [...this.businesses].sort((a, b) => value(b) - value(a))[0];
    // Sin local al que ir, o sin gente, todo queda en palabras.
    if (!target || band.people === 0) {
      band.tension = RUB;
      return;
    }
    const dealers = this.trade.staff.filter((e) => e.role === 'distribuidor' && e.to !== null);
    const dealer = dealers.find((e) => e.to === zone) ?? dealers[0];
    const crew = this.trade.at(target.site.id).filter((e) => e.role === 'trabajador' || e.role === 'conductor');
    const ways = GANGS[id].ways.filter((w) => (w === 'emboscada' ? dealer : w === 'secuestro' ? crew.length > 0 : true));
    const kind = ways[this.rnd() < 0.6 ? 0 : Math.floor(this.rnd() * ways.length)] ?? 'robo';
    const who = kind === 'emboscada' ? dealer!.who : kind === 'secuestro' ? crew[Math.floor(this.rnd() * crew.length)]!.who : null;
    const count = Math.min(band.people, kind === 'emboscada' ? 3 : clamp(2 + Math.floor(band.people / 4) + (this.businesses.length > 2 ? 1 : 0), 2, 8));
    this.attack = { gang: id, kind, site: kind === 'emboscada' ? dealer!.site : target.site.id, who, stage: 'coming', left: COMING_S + (this.businesses.some((b) => b.site.id === target.site.id && b.levels.camaras) ? CAMERAS_S : 0), count };
    this.onNews?.({ what: 'coming', attack: this.attack });
  }

  /** Lo que aguanta un local: sus vigilantes y lo que cueste abrir la puerta. */
  defence(site: string): number {
    const b = this.businesses.find((o) => o.site.id === site);
    return this.guards(site).reduce((sum, e) => sum + 1.5 * e.effort, 0) + (b?.levels.seguridad ?? 0) * 0.5;
  }

  guards(site: string): Employee[] {
    return this.trade.at(site).filter((e) => e.role === 'seguridad');
  }

  /** De 0 a 1, lo probable que es aguantar sin el jugador. */
  odds(attack: Pick<Attack, 'site' | 'count' | 'kind'>): number {
    const own = attack.kind === 'emboscada' ? 0.4 + this.defence(attack.site) * 0.3 : this.defence(attack.site);
    return own / (own + attack.count * 0.55 + 0.2);
  }

  /** Ha caído uno de los que atacan. */
  fell(): void {
    const { attack } = this;
    if (!attack) return;
    attack.count = Math.max(0, attack.count - 1);
    this.bands[attack.gang].people = Math.max(0, this.bands[attack.gang].people - 1);
  }

  /** Los han echado. */
  repel(near = true): void {
    const { attack } = this;
    if (!attack) return;
    this.close();
    const zone = this.zoneOf(attack.site);
    if (zone !== null) {
      const lost = this.turf.yield(zone, attack.gang, 10, 'you');
      if (lost < 6) this.turf.push(zone, 'you', 6 - lost);
    }
    for (const e of this.guards(attack.site)) e.morale = Math.min(100, e.morale + 10);
    this.onNews?.({ what: 'won', attack, near });
    this.settle(attack.gang, 'won');
    this.announce();
  }

  /** Se han salido con la suya. Duele, pero nunca deja a deber ni se lo lleva todo. */
  sack(near = true): Loss {
    const { attack } = this;
    const loss: Loss = { cash: 0, units: 0, held: null, broken: false };
    const b = this.businesses.find((o) => o.site.id === attack?.site);
    if (!attack) return loss;
    this.close();
    const who = attack.who === null ? undefined : this.trade.employee(attack.who);
    if (attack.kind === 'emboscada') {
      if (who) {
        for (const { id } of GOODS) {
          const gone = Math.min(LOOT.units - loss.units, who.bag[id] ?? 0);
          who.bag[id] = (who.bag[id] ?? 0) - gone;
          loss.units += gone;
        }
        who.morale = Math.max(10, who.morale - 25);
      }
    } else if (b) {
      loss.cash = Math.floor(Math.min(LOOT.most, b.cash * LOOT.cash));
      b.cash -= loss.cash;
      if (attack.kind === 'robo') for (const { id } of GOODS) loss.units += b.take(id, Math.min(LOOT.units - loss.units, Math.ceil(b.stock[id] * LOOT.stock)));
      if (attack.kind === 'destrozo') {
        b.broken = BROKEN_SHIFTS * SHIFT_S;
        loss.broken = true;
      }
      if (attack.kind === 'secuestro' && who) {
        this.trade.detain(who, attack.gang);
        loss.held = who;
      }
      for (const e of this.trade.at(b.site.id)) e.morale = Math.max(10, e.morale - 10);
    }
    this.bands[attack.gang].money += loss.cash + loss.units * 20;
    const zone = this.zoneOf(attack.site);
    if (zone !== null) this.turf.yield(zone, 'you', 10, attack.gang);
    this.onNews?.({ what: 'lost', attack, near, loss });
    this.settle(attack.gang, 'lost');
    this.announce();
    return loss;
  }

  private close(): void {
    this.attack = null;
    this.rest = ATTACK_GAP * SHIFT_S;
  }

  /** Sin el jugador delante: números. */
  private resolve(attack: Attack): void {
    if (this.rnd() < this.odds(attack)) {
      for (let n = Math.ceil(attack.count * 0.4); n > 0; n -= 1) this.fell();
      this.repel(false);
    } else this.sack(false);
  }

  private advance(attack: Attack): void {
    attack.left -= TICK_S;
    if (!this.businesses.some((b) => b.site.id === attack.site) || (attack.who !== null && !this.trade.employee(attack.who))) {
      // Ya no hay a quién buscar.
      this.close();
      this.settle(attack.gang, 'lost');
      return;
    }
    if (attack.stage === 'here') {
      if (attack === this.overdue || !this.near(attack)) this.resolve(attack);
      else if (attack.left <= 0) this.sack();
      return;
    }
    if (attack.left > 0) return;
    if (!this.near(attack)) {
      this.resolve(attack);
      return;
    }
    attack.stage = 'here';
    attack.left = HOLD_S;
    this.onNews?.({ what: 'here', attack });
  }

  // ----------------------------------------------------------------- tiempo

  /** Pasan `TICK_S` segundos; `shift`, si empieza jornada. */
  tick(shift: boolean): void {
    for (const b of this.businesses) if (b.broken > 0) b.broken = Math.max(0, b.broken - TICK_S);
    for (const id of GANG_IDS) {
      const band = this.bands[id];
      if (band.truce > 0) band.truce = Math.max(0, band.truce - TICK_S);
      const near = this.businesses.reduce((sum, b) => sum + this.turf.share(this.zoneOf(b.site.id), id) / 50, 0);
      // Un negocio grande tienta aunque no moleste; en la puerta de casa, más.
      const tempt = this.businesses.length > 1 && !this.threat && !this.attack ? GANGS[id].greed * Math.min(4, this.businesses.length - 1) * 1.25 : 0;
      this.anger(id, ((near * 2 + tempt) * TICK_S) / SHIFT_S);
      this.anger(id, (-COOLS * TICK_S) / SHIFT_S);
    }
    this.rest = Math.max(0, this.rest - TICK_S);
    if (this.attack) this.advance(this.attack);
    else if (this.threat) {
      if ((this.threat.left -= TICK_S) <= 0) this.defy();
    } else if (this.rest === 0 && this.businesses.length > 0) {
      const angry = GANG_IDS.filter((id) => this.bands[id].tension >= THREAT && this.bands[id].truce === 0 && this.bands[id].people > 0).sort((a, b) => this.bands[b].tension - this.bands[a].tension)[0];
      if (angry) this.threaten(angry);
    }
    if (shift) this.turn();
  }

  /** Una jornada: las bandas cobran, recuperan gente y se pelean entre ellas. */
  private turn(): void {
    for (const { name } of BARRIOS) {
      const shops = this.businesses.filter((b) => this.zoneOf(b.site.id) === name).length;
      if (shops > 0 && this.turf.share(name, 'you') < PRESENCE.most) this.turf.push(name, 'you', PRESENCE.gain * shops);
      else if (shops === 0 && !this.trade.staff.some((e) => e.to === name)) this.turf.yield(name, 'you', 1);
    }
    for (const id of GANG_IDS) {
      const band = this.bands[id];
      const total = this.turf.total(id);
      band.money = Math.min(20_000, Math.round(band.money + total * 0.6 - band.people * 4));
      // Con menos calle, menos gente.
      const most = 3 + Math.round(total / 9);
      if (band.people > most) band.people -= 1;
      else if (band.people < most && band.money > 150) {
        band.people += 1;
        band.money -= 120;
      }
      for (const [zone, home] of Object.entries(GANGS[id].home)) {
        const now = this.turf.share(zone, id);
        if (band.people > 0 && now < home) this.turf.push(zone, id, Math.min(home - now, this.turf.ruler(zone) === 'you' ? 0.4 : 1));
      }
      band.money = Math.max(0, band.money);
    }
    if (this.rnd() < 0.3) this.clash();
    this.announce();
  }

  /** Dos bandas que comparten zona se la disputan. */
  private clash(): void {
    const spots = BARRIOS.flatMap(({ name }) => GANG_IDS.flatMap((a, i) => GANG_IDS.slice(i + 1).filter((b) => this.turf.share(name, a) >= 5 && this.turf.share(name, b) >= 5).map((b) => ({ name, a, b }))))
      .filter(({ a, b }) => this.rnd() > this.tieOf(a, b));
    const at = spots[Math.floor(this.rnd() * spots.length)];
    // Las que no comparten nada se llevan algo mejor con el tiempo.
    for (const key of Object.keys(this.ties)) this.ties[key] = clamp(this.ties[key]! + 0.02, -1, 1);
    if (!at) return;
    const force = (id: GangId): number => this.bands[id].people * GANGS[id].temper * (0.5 + this.rnd());
    const [winner, loser] = force(at.a) >= force(at.b) ? [at.a, at.b] : [at.b, at.a];
    this.turf.yield(at.name, loser, 2 + this.rnd() * 4, winner);
    this.bands[loser].people = Math.max(1, this.bands[loser].people - 1);
    this.ties[tie(at.a, at.b)] = clamp(this.tieOf(at.a, at.b) - 0.12, -1, 1);
    this.onNews?.({ what: 'clash', zone: at.name, winner, loser });
  }

  private announce(): void {
    for (const { name } of BARRIOS) {
      const to = this.turf.ruler(name);
      const from = this.rulers.get(name) ?? null;
      if (to === from) continue;
      this.rulers.set(name, to);
      this.onNews?.({ what: 'ruler', zone: name, from, to });
    }
  }

  // ---------------------------------------------------------------- partida

  save(): SavedWar {
    return {
      turf: this.turf.save(), ties: Object.fromEntries(Object.entries(this.ties).map(([k, v]) => [k, Math.round(v * 100) / 100])), rest: this.rest,
      bands: Object.fromEntries(GANG_IDS.map((id) => [id, { ...this.bands[id], tension: Math.round(this.bands[id].tension * 100) / 100 }])),
      threat: this.threat && { ...this.threat }, attack: this.attack && { ...this.attack },
    };
  }

  /** Un ataque a medias no se repite ni se evita recargando: al volver se decide con números y con los que quedaban. */
  load(saved: SavedWar | undefined): void {
    this.turf.load(saved?.turf);
    this.bands = Object.fromEntries(GANG_IDS.map((id, i) => {
      const s = saved?.bands[id];
      return [id, s ? { money: Math.max(0, s.money), people: clamp(Math.floor(s.people), 0, 60), tension: clamp(s.tension, 0, 100), truce: Math.max(0, s.truce), pact: s.pact } : { money: 800 + i * 150, people: 3 + Math.round(this.turf.total(id) / 9), tension: 0, truce: 0, pact: false }];
    })) as Record<GangId, Band>;
    this.ties = { [tie('ciguenos', 'nocturna')]: -0.5, [tie('persiana', 'tunel')]: -0.3, [tie('ciguenos', 'persiana')]: 0.3, [tie('tunel', 'nocturna')]: 0, [tie('ciguenos', 'tunel')]: 0, [tie('persiana', 'nocturna')]: 0.1, ...saved?.ties };
    this.threat = saved?.threat && GANGS[saved.threat.gang] && BARRIOS.some((b) => b.name === saved.threat!.zone) ? { ...saved.threat } : null;
    this.attack = saved?.attack && GANGS[saved.attack.gang] && this.businesses.some((b) => b.site.id === saved.attack!.site) ? { ...saved.attack } : null;
    this.rest = Math.max(0, saved?.rest ?? ATTACK_GAP * SHIFT_S);
    if (this.attack?.stage === 'here') {
      // Lo primero que pasa al volver es que se decide, esté donde esté el jugador.
      this.attack.left = 0;
      this.overdue = this.attack;
    }
    this.rulers.clear();
    for (const { name } of BARRIOS) this.rulers.set(name, this.turf.ruler(name));
  }
}
