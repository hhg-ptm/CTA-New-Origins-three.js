import type { Vec2 } from '../core/geom';
import type { Gesture } from '../core/gesture';
import { PLANS, slotsOf, type GatheringPlan, type Slot } from '../world/gatherings';
import { COURT } from '../world/structures';
import type { GatheringDef } from '../world/zone';
import type { NpcAgent } from './npc';

/** Lo que un grupo necesita saber de cada participante. */
export interface Guest {
  self: NpcAgent;
  /** Ya está en su puesto. */
  landed: boolean;
  /** Está en una conversación, que manda sobre los gestos del grupo. */
  talk: unknown;
}

/** Bola o balón: posición respecto al suelo del grupo, en el mundo. */
export interface Ball {
  x: number;
  y: number;
  z: number;
  size: number;
  color: number;
}

const DRILL: readonly Gesture[] = ['reach', 'twist', 'squat', 'reach', 'stretch', 'squat'];
const DRILL_S = 9;
const STEEL = 0x9aa0a4;
const JACK = 0xd9a441;
const SONG_S = 24;
const CLAP_S = 4.5;
const STOP_S = 26;

export const PARTY_LINES = {
  terraza: ['¡Otra ronda!', '¿Pedimos unas migas?', 'Aquí se está de lujo.', 'Esta la pago yo.', '¡Camarero, cuando pueda!', 'Con esta sombra no me muevo.'],
  partida: ['¡Paso!', '¡Cierro!', 'Esa ya la conté.', '¡El seis doble!', 'Juega, que es gerundio.', 'Contigo no gano una.', '¡Capicúa!'],
  musico: ['¡Bravo!', '¡Otra, otra!', 'Qué bien toca.', '¡Esa me la sé!'],
  clase: ['¡Arriba esos brazos!', '¡Y respiramos!', '¡Dos más y descansamos!', '¡Esa espalda recta!'],
  petanca: ['¡Esa es mía!', '¡Casi la beso!', 'Mide, mide.', 'Se ha ido larga.', '¡Buena bola!'],
  pachanga: ['¡Pásala!', '¡Aquí, aquí!', '¡Al primer toque!', '¡Uy!', '¡Mía!'],
  // Lo que se habla en estos dos lo pone `topic`.
  corrillo: [],
  mirones: [],
  visita: ['Síganme, por favor.', 'Esta fachada tiene quinientos años.', 'Fíjense en los sillares.', 'Aquí mismo hubo un mercado.', 'Cuentan que hay un pasadizo.', 'No se me despisten.'],
} as const satisfies Record<GatheringDef['kind'], readonly string[]>;

/**
 * Un grupo haciendo algo juntos. Lleva el reloj común, reparte gestos y turnos
 * y mueve la bola; quién viene y quién se va lo decide `Crowd`.
 */
export class Party {
  readonly plan: GatheringPlan;
  slots: Slot[];
  readonly members: (Guest | null)[];
  balls: Ball[] = [];
  clock = 0;
  /** Segundos desde que se juntaron: con el tiempo deja de atraer gente nueva. */
  age = 0;
  /** Segundos sin nadie: cuanto más hace, más apetece volver a montarlo. */
  vacant = 0;
  /** Segundos con menos gente de la necesaria. */
  lonely = 0;
  /** Conversación en marcha; al acabarla se pide otra a `next`, y sin más que decir se deshace. */
  topic: readonly string[] = [];
  next: (() => readonly string[] | null) | null = null;
  /** Se ha formado solo: desaparece cuando se va el último. */
  spontaneous = false;
  /** Ya no hay motivo para seguir: cada uno se va por su lado. */
  over = false;
  private said = 0;
  private turn = 0;
  private wait = 1;
  private flip = false;
  private stop = 0;
  private from = 0;
  private flight = -1;
  /** De dónde sale la bola y adónde va. */
  private start: Vec2 = { x: 0, z: 0 };
  private aim: Vec2 = { x: 0, z: 0 };

  /** `stops` son los sitios por los que pasa una visita; `fit` busca hueco libre junto a un punto. */
  constructor(
    readonly def: GatheringDef,
    private readonly stops: readonly (Vec2 & { angle: number })[],
    private readonly fit: (p: Vec2) => Vec2,
    private readonly rnd: () => number,
  ) {
    this.plan = PLANS[def.kind];
    this.members = this.plan.slots.map(() => null);
    this.stop = Math.floor(rnd() * Math.max(1, stops.length));
    this.slots = this.place();
  }

  get size(): number {
    return this.members.filter((m) => m !== null).length;
  }

  private get present(): Guest[] {
    return this.members.filter((m): m is Guest => m !== null && m.landed);
  }

  /** Con lluvia no queda nadie al raso; las visitas siguen, con su paraguas. */
  open(hour: number, raining = false): boolean {
    return !this.over && !(raining && this.def.kind !== 'visita') && hour >= this.plan.hours[0] && hour < this.plan.hours[1];
  }

  /** Primer puesto libre; el 0 es quien dirige y va antes que nadie. */
  vacancy(): number {
    return this.members.indexOf(null);
  }

  private place(): Slot[] {
    const stop = this.stops[this.stop];
    const at = this.def.kind === 'visita' && stop ? { ...this.fit(stop), kind: this.def.kind, angle: stop.angle + Math.PI } : this.def;
    const slots = slotsOf(at, this.flip);
    return this.plan.seated ? slots : slots.map((s) => ({ ...s, ...this.fit(s) }));
  }

  /** Cambian de sitio todos a la vez. */
  private move(): void {
    this.slots = this.place();
    for (const m of this.members) if (m) m.landed = false;
  }

  private say(who: Guest | undefined, chance = 1): void {
    if (!who || who.self.say || this.rnd() > chance) return;
    const lines = PARTY_LINES[this.def.kind];
    who.self.say = { text: lines[Math.floor(this.rnd() * lines.length)]!, left: 2.4, loud: false };
  }

  private any(list: readonly Guest[]): Guest | undefined {
    return list[Math.floor(this.rnd() * list.length)];
  }

  update(dt: number): void {
    this.lonely = this.size > 0 && this.size < this.plan.least ? this.lonely + dt : 0;
    if (this.spontaneous && this.lonely > 8) this.over = true;
    this.age = this.size > 0 ? this.age + dt : 0;
    this.vacant = this.size > 0 ? 0 : this.vacant + dt;
    const here = this.present;
    if (here.length < this.plan.least) {
      this.balls = [];
      this.flight = -1;
      for (const m of here) {
        m.self.beat = undefined;
        if (!m.talk) m.self.gesture = this.def.kind === 'musico' ? 'guitar' : this.plan.seated ? undefined : 'watch';
      }
      return;
    }
    this.clock += dt;
    this.wait -= dt;
    this[this.def.kind](here);
    if (this.flight >= 0) this.flight += dt;
  }

  // ---------------------------------------------------------- cada actividad

  private terraza(here: readonly Guest[]): void {
    if (this.wait > 0) return;
    this.wait = 2.2 + this.rnd() * 2.5;
    const who = this.any(here);
    if (who && !who.talk) who.self.gesture = ([undefined, 'drink', 'drink', 'talk', 'phone', undefined] as const)[Math.floor(this.rnd() * 6)];
    this.say(who, 0.12);
  }

  private partida(here: readonly Guest[]): void {
    if (this.wait > 0) return;
    this.wait = 2.6 + this.rnd() * 2.4;
    this.turn = (this.turn + 1) % here.length;
    here.forEach((m, i) => {
      if (m.talk) return;
      m.self.gesture = i === this.turn ? 'tile' : this.rnd() < 0.25 ? 'scratch' : undefined;
      if (i === this.turn) m.self.strikes = (m.self.strikes ?? 0) + 1;
    });
    this.say(here[this.turn], 0.3);
  }

  private musico(here: readonly Guest[]): void {
    const at = this.clock % (SONG_S + CLAP_S);
    const over = at > SONG_S;
    const player = this.members[0];
    for (const m of here) {
      if (m === player) m.self.gesture = over ? 'wave' : 'guitar';
      else if (!m.talk) m.self.gesture = over ? 'clap' : m.self.id % 4 === 0 ? 'film' : m.self.id % 4 === 1 ? 'listen' : m.self.id % 4 === 2 ? 'sway' : undefined;
    }
    if (over && this.wait <= 0) {
      this.wait = SONG_S;
      this.say(this.any(here.filter((m) => m !== player)));
    }
  }

  private clase(here: readonly Guest[]): void {
    const round = Math.floor(this.clock / DRILL_S);
    for (const m of here) {
      m.self.gesture = DRILL[round % DRILL.length];
      // Nadie va clavado al compás.
      m.self.beat = this.clock - (m === this.members[0] ? 0 : 0.08 + (m.self.id % 5) * 0.05);
    }
    if (this.wait > 0) return;
    this.wait = 7 + this.rnd() * 6;
    const lead = this.members[0];
    if (lead?.landed) this.say(lead);
  }

  private visita(here: readonly Guest[]): void {
    const guide = this.members[0];
    if (this.clock > STOP_S && this.stops.length > 1) {
      this.clock = 0;
      this.wait = 3;
      this.stop = (this.stop + 1 + Math.floor(this.rnd() * (this.stops.length - 1))) % this.stops.length;
      this.move();
      if (guide) guide.self.say = { text: PARTY_LINES.visita[0], left: 2.6, loud: false };
      return;
    }
    if (this.wait > 0) return;
    this.wait = 3 + this.rnd() * 3;
    if (guide?.landed) {
      guide.self.gesture = this.rnd() < 0.5 ? 'point' : 'talk';
      const lines = PARTY_LINES.visita;
      guide.self.say = { text: lines[1 + Math.floor(this.rnd() * (lines.length - 1))]!, left: 2.8, loud: false };
    }
    for (const m of here) if (m !== guide && !m.talk) m.self.gesture = (['photo', 'listen', undefined, 'film', 'photo'] as const)[Math.floor(this.rnd() * 5)];
  }

  /** Hablan por turnos: abre siempre el mismo y contestan los demás. Todos miran a quien habla. */
  private corrillo(here: readonly Guest[]): void {
    const speaker = here[this.turn % here.length]!;
    for (const m of here) m.self.look = { x: speaker.self.x, z: speaker.self.z };
    if (this.wait > 0) return;
    this.wait = 2.5;
    if (this.said >= this.topic.length) {
      const more = this.next?.() ?? null;
      this.said = 0;
      this.topic = more ?? [];
      if (!more) {
        this.over = true;
        for (const m of here) m.self.gesture = undefined;
      }
      this.wait = 1.6 + this.rnd() * 2;
      return;
    }
    // Las frases pares son de quien ha abierto el tema.
    this.turn = this.said % 2 === 0 || here.length < 2 ? 0 : 1 + (Math.floor(this.said / 2) % (here.length - 1));
    const who = here[this.turn]!;
    who.self.say = { text: this.topic[this.said]!, left: 2.4, loud: false };
    this.said += 1;
    for (const m of here) m.self.gesture = m === who ? 'talk' : (['listen', 'hips', undefined, 'chin', 'pockets', undefined] as const)[Math.floor(this.rnd() * 6)];
  }

  /** Miran, señalan, hacen fotos y comentan. */
  private mirones(here: readonly Guest[]): void {
    for (const m of here) m.self.look = { x: this.def.x, z: this.def.z };
    if (this.wait > 0) return;
    this.wait = 2.6;
    const who = here[this.said % here.length]!;
    if (this.said < this.topic.length) who.self.say = { text: this.topic[this.said]!, left: 2.4, loud: false };
    else if (this.said > this.topic.length + 4) this.over = true;
    this.said += 1;
    for (const m of here) if (m === who || this.rnd() < 0.4) m.self.gesture = m === who ? 'point' : (['film', 'hips', 'photo', undefined, 'listen'] as const)[Math.floor(this.rnd() * 5)];
  }

  /** Un balón que va de pie en pie. */
  private pachanga(here: readonly Guest[]): void {
    const rest = (m: Guest): Vec2 => {
      const s = this.slots[this.members.indexOf(m)]!;
      return { x: s.x + Math.sin(s.face) * 0.42, z: s.z + Math.cos(s.face) * 0.42 };
    };
    const holder = here[this.from % here.length]!;
    const start = rest(holder);
    if (this.balls.length === 0) this.balls = [{ ...start, y: 0.11, size: 0.11, color: 0xf0ead8 }];
    const ball = this.balls[0]!;
    if (this.flight < 0) {
      Object.assign(ball, start, { y: 0.11 });
      if (this.wait > 0) return;
      this.turn = (this.from + 1 + Math.floor(this.rnd() * (here.length - 1))) % here.length;
      holder.self.gesture = 'kick';
      holder.self.strikes = (holder.self.strikes ?? 0) + 1;
      this.say(this.any(here), 0.25);
      this.aim = rest(here[this.turn]!);
      this.flight = 0;
      return;
    }
    const t = Math.min(1, Math.max(0, (this.flight - 0.16) / 0.95));
    ball.x = start.x + (this.aim.x - start.x) * t;
    ball.z = start.z + (this.aim.z - start.z) * t;
    ball.y = 0.11 + Math.sin(t * Math.PI) * (0.35 + (this.turn % 3) * 0.3);
    for (const m of here) m.self.look = { x: ball.x, z: ball.z };
    if (t < 1) return;
    holder.self.gesture = undefined;
    this.from = this.turn;
    this.flight = -1;
    this.wait = 0.35 + this.rnd() * 0.9;
  }

  /** Dos bolas por cabeza; al acabar cruzan el campo y tiran desde el otro lado. */
  private petanca(here: readonly Guest[]): void {
    const sin = Math.sin(this.def.angle + (this.flip ? Math.PI : 0));
    const cos = Math.cos(this.def.angle + (this.flip ? Math.PI : 0));
    const spot = (x: number, z: number): Vec2 => ({ x: this.def.x + x * cos + z * sin, z: this.def.z - x * sin + z * cos });
    if (this.balls.length === 0) {
      this.balls = [{ ...spot((this.rnd() - 0.5) * 1.6, -COURT.l + 1.4 + this.rnd()), y: 0.02, size: 0.022, color: JACK }];
      this.turn = 0;
      this.wait = 1.5;
      this.flight = -1;
    }
    const jack = this.balls[0]!;
    for (const m of here) m.self.look = { x: jack.x, z: jack.z };
    if (this.flight >= 0) {
      const ball = this.balls[this.balls.length - 1]!;
      const t = Math.min(1, Math.max(0, (this.flight - 0.3) / 0.9));
      const roll = Math.min(1, Math.max(0, (this.flight - 1.2) / 0.9));
      const run = 0.86 * t + 0.14 * (1 - (1 - roll) ** 2);
      ball.x = this.start.x + (this.aim.x - this.start.x) * run;
      ball.z = this.start.z + (this.aim.z - this.start.z) * run;
      ball.y = t < 1 ? 0.8 * (1 - t) + 0.04 + Math.sin(t * Math.PI) * 1.1 : 0.038;
      if (this.flight < 2.3) return;
      this.flight = -1;
      this.wait = 0.8 + this.rnd() * 1.4;
      for (const m of here) if (!m.talk) m.self.gesture = undefined;
      this.say(this.any(here), 0.35);
      return;
    }
    if (this.wait > 0) return;
    if (this.balls.length > here.length * 2) {
      // Recuento junto al boliche y cambio de campo.
      this.balls = [];
      this.flip = !this.flip;
      this.move();
      return;
    }
    const who = here[this.turn % here.length]!;
    this.turn += 1;
    who.self.gesture = 'throw';
    who.self.strikes = (who.self.strikes ?? 0) + 1;
    this.start = { x: who.self.x, z: who.self.z };
    this.aim = { x: jack.x + (this.rnd() - 0.5) * 1.3, z: jack.z + (this.rnd() - 0.5) * 1.3 };
    this.balls.push({ ...this.start, y: 0.8, size: 0.04, color: this.turn % 2 === 0 ? STEEL : 0x6f5a48 });
    this.flight = 0;
  }

}
