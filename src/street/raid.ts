import type { Vec2 } from '../core/geom';
import type { Business } from '../empire/business';
import { placeName } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import type { LawNews } from '../empire/law';
import { fullName } from '../empire/people';
import type { NpcAgent } from '../game/npc';
import type { Patrols } from '../game/patrol';
import { inHall, toHall } from '../world/halls';
import { dutiesOf } from '../world/premises/layout';
import { pathInside } from '../world/premises/stands';
import type { HallDef } from '../world/zone';

export interface RaidGame {
  empire: Empire;
  patrols: Pick<Patrols, 'errand' | 'waiting'>;
  hall(site: string): HallDef | undefined;
  door(site: string): Vec2 | null;
  world(hall: HallDef, x: number, z: number): Vec2;
  /** Cuerpos a los que se les abre la puerta. */
  walkers: (Vec2 & { car: false; leaving: false })[];
  tell(from: string, text: string): void;
  note(text: string): void;
  /** Lo encuentran dentro con la mercancía. */
  caught(at: Vec2): void;
  sound(what: 'door'): void;
}

/** Más lejos que esto no se ve: el registro va por números. */
const SEEN_M = 150;
/** Segundos antes de la hora a los que sale el coche, y lo que están dentro. */
const LEAD_S = 50;
const INSIDE_S = 34;
const LEAVE_S = 12;
/** Si el coche no consigue llegar, no se les espera para siempre. */
const LATE_S = 60;
/** El coche que vigila para un rato y da una vuelta. */
const STAY_S = 28;
const AWAY_S = 75;
const THINK_S = 0.5;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Lleva a la calle lo que decide `Law`, con los coches y los agentes de siempre: quien vigila y quien registra. */
export class Raids {
  private search: { site: string; left: number } | null = null;
  private team: { id: number; legs: Vec2[] | null; next: number; out: boolean }[] = [];
  private think = 0;
  private stay = STAY_S;
  private me: Vec2 = { x: 0, z: 0 };
  private calm = true;
  /** Un tiroteo del que han avisado. */
  private shots: { at: Vec2; left: number } | null = null;

  constructor(private readonly game: RaidGame) {
    const { law } = game.empire;
    law.onNews = (news) => this.hear(news);
    law.arrived = () => {
      const { raid } = law;
      const at = raid && game.door(raid.site);
      return !raid || !at || !this.calm || gap(at, this.me) > SEEN_M || raid.left < -LATE_S || this.team.some((t) => t.out);
    };
  }

  /** ¿Siguen dentro? Hasta que salgan no se pone el precinto. */
  inside(site: string): boolean {
    return this.search?.site === site;
  }

  /** `calm`: nadie persigue al jugador; si lo persiguen, los coches están a eso. */
  update(dt: number, me: Vec2, calm: boolean): void {
    this.me = me;
    this.calm = calm;
    if (this.search && (this.search.left -= dt) <= 0) this.search = null;
    if (this.shots && (this.shots.left -= dt) <= 0) this.shots = null;
    this.think -= dt;
    if (this.think > 0) return;
    this.think = THINK_S;
    const { patrols, empire, door } = this.game;
    const { raid } = empire.law;
    const site = this.search?.site ?? (raid && (raid.stage === 'door' || raid.left < LEAD_S) ? raid.site : null);
    const at = site === null ? null : door(site);
    if (at && gap(at, me) < SEEN_M) {
      patrols.errand = { at, units: 2, stop: true };
      return;
    }
    this.team = [];
    patrols.errand = this.shots && gap(this.shots.at, me) < SEEN_M ? { at: this.shots.at, units: 1, stop: false } : this.watch();
  }

  /** Ante un local vigilado para un coche de vez en cuando. */
  private watch(): Patrols['errand'] {
    const { patrols, empire, door } = this.game;
    this.stay -= THINK_S;
    if (this.stay < -AWAY_S) this.stay = STAY_S;
    if (this.stay <= 0) return null;
    let best: Vec2 | null = null;
    for (const b of empire.businesses) {
      const at = b.watched ? door(b.site.id) : null;
      if (at && gap(at, this.me) < SEEN_M && (!best || gap(at, this.me) < gap(best, this.me))) best = at;
    }
    // El rato cuenta desde que llega.
    if (best && !patrols.waiting(best)) this.stay = Math.max(this.stay, STAY_S - 0.1);
    return best && { at: best, units: 1, stop: false };
  }

  /** Adónde va un agente que ha bajado para el registro; `null`, si ya no pinta nada aquí. */
  task(a: NpcAgent): (Vec2 & { direct: boolean }) | null {
    const { game, search } = this;
    const { raid } = game.empire.law;
    const site = search?.site ?? raid?.site;
    const hall = site === undefined ? undefined : game.hall(site);
    if (!hall || !site || !game.patrols.errand?.stop) return null;
    let one = this.team.find((t) => t.id === a.id);
    if (!one) {
      if (gap(a, hall) > 140) return null;
      this.team.push((one = { id: a.id, legs: null, next: 0, out: false }));
    }
    const n = this.team.indexOf(one);
    const u = hall.door ?? 0;
    const post = game.world(hall, u + (n % 2 ? 0.8 : -0.8), 1.3 + Math.floor(n / 2) * 1.1);
    if (!search) {
      if (gap(a, post) < 1.2) {
        if (!one.out && n === 0) a.say = { text: '¡Policía! ¡Abran la puerta!', left: 3.5, loud: true };
        one.out = true;
        const in1 = game.world(hall, u, -2);
        a.face = Math.atan2(in1.x - a.x, in1.z - a.z);
      }
      return { ...post, direct: gap(a, post) < 3 };
    }
    const within = inHall(hall, a.x, a.z);
    const leaving = search.left < LEAVE_S;
    if (leaving && !within) return one.legs ? null : { ...post, direct: true };
    // Se quedan dos fuera, guardando la puerta.
    if (!leaving && n > 1) return { ...post, direct: true };
    if (!one.legs || (leaving && one.out)) {
      const door = { x: u, z: -0.9 };
      const spots = dutiesOf(hall.site!.kind, hall);
      const goal = spots[(n * 2) % spots.length]!;
      const [from, to] = leaving ? [toHall(hall, a.x, a.z), door] : [door, goal];
      const way = pathInside(hall.site!.kind, hall, from, to).map((s) => game.world(hall, s.x, s.z));
      one.legs = leaving ? [...way, game.world(hall, u, 1.6)] : [game.world(hall, u, 1.1), game.world(hall, u, -0.9), ...way];
      one.next = 0;
      one.out = !leaving;
    }
    while (one.next < one.legs.length - 1 && gap(a, one.legs[one.next]!) < 0.35) one.next += 1;
    a.face = undefined;
    game.walkers.push({ x: a.x, z: a.z, car: false, leaving: false });
    return { ...one.legs[one.next]!, direct: true };
  }

  /** Han oído tiros entre otros: un coche se acerca a mirar. */
  heard({ x, z }: Vec2): void {
    this.shots = { at: { x, z }, left: 70 };
  }

  /** Algo que se ha visto u oído en la calle y que apunta al local más cercano. */
  sign(what: 'deal' | 'shots', at: Vec2): void {
    const { empire, door } = this.game;
    const most = what === 'deal' ? 300 : 60;
    let best: Business | null = null;
    let least = most;
    for (const b of empire.businesses) {
      const d = door(b.site.id);
      if (d && gap(d, at) < least) [best, least] = [b, gap(d, at)];
    }
    if (best) empire.law.sign(best, what);
  }

  private hear(news: LawNews): void {
    const { tell, note, door, hall, caught, sound } = this.game;
    const b = news.business;
    const place = placeName(b.site);
    if (news.what === 'watched') tell('Número oculto', `Hay un coche de la policía dando vueltas por ${place}. Ten cuidado con lo que entra y lo que sale.`);
    else if (news.what === 'dropped') tell('Número oculto', `Ya no se fijan en ${place}.`);
    else if (news.what === 'warrant') tell('Número oculto', `Han firmado la orden. Van a registrar ${place} en ${news.left >= 60 ? `${Math.round(news.left / 60)} min` : `${news.left} s`}. Si no hay nada dentro, no hay nada que encontrar.`);
    else if (news.what === 'entering') {
      const at = door(b.site.id);
      if (at && gap(at, this.me) < SEEN_M) note(`La policía está en la puerta de ${place}.`);
    } else if (news.what === 'searched') {
      this.search = { site: b.site.id, left: INSIDE_S };
      sound('door');
      const h = hall(b.site.id);
      if (news.found > 0 && h && inHall(h, this.me.x, this.me.z)) caught(this.me);
      tell('Gestoría Encina', news.found === 0 ? `Han registrado ${place} y se han ido con las manos vacías.`
        : `Registro en ${place}. Se han llevado ${news.found} unidades${news.fine > 0 ? ` y ${news.fine.toLocaleString('es-ES')} € de la caja` : ''}. Queda precintado dos jornadas.${news.held ? ` Han detenido a ${fullName(news.held.who)}.` : ''}`);
    } else if (news.what === 'advised') tell('Abogada', `Me han llamado de ${place}. He hablado con quien tenía que hablar: ${news.fee.toLocaleString('es-ES')} €, de la caja.`);
    else tell('Gestoría Encina', `Han levantado el precinto de ${place}. Ya se puede entrar.`);
  }
}
