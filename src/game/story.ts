import type { Vec2 } from '../core/geom';
import type { Card, CornerDef, Reply, Stage, Talk } from './corners';

/**
 * La misión: un encargo de Casimiro con dos finales. Aquí se decide qué toca, qué se dice y cuándo
 * se da por hecho; el coche, el mapa, el móvil y el dinero los pone el juego por `StoryHooks`.
 */

/** Sin nada, citado, a por el coche, al volante, entregándolo a su dueña. */
export type Step = 'idle' | 'called' | 'take' | 'drive' | 'hand';
export type Ending = 'casimiro' | 'rosario';

export interface StoryHooks {
  /** Mensaje al móvil. */
  text(from: string, text: string): void;
  ring(): void;
  /** Marca la ruta hasta un sitio. */
  guide(at: Vec2, name: string): void;
  unguide(): void;
  /** Aparca en su sitio el coche del encargo. */
  park(): void;
  /** El coche deja de importar: se queda donde está hasta que no se vea. */
  release(): void;
  /** La dueña ha llamado a la policía. */
  alarm(): void;
  pay(cash: number, concept: string): void;
  heal(): void;
  banner(title: string, text: string, good: boolean): void;
  note(text: string): void;
  /** Quién tiene que estar esperando en la calle. */
  cast(ids: readonly string[]): void;
  save(ending: Ending): void;
}

/** Cómo está el juego en este momento. */
export interface StoryNow {
  me: Vec2;
  alive: boolean;
  wanted: number;
  car: (Vec2 & { speed: number; health: number; wrecked: boolean }) | null;
  /** Va al volante del coche del encargo. */
  driving: boolean;
}

export const MEET: Vec2 & { angle: number } = { x: 408.5, z: -609.5, angle: 0.8 };
/** Plazas de la avenida de San Blas en las que puede estar el coche, por orden. */
export const CAR_BAYS: readonly (Vec2 & { heading: number })[] = [
  { x: 739.71, z: -1098.1, heading: 2.4642 }, { x: 735.74, z: -1093.08, heading: 2.4642 }, { x: 731.73, z: -1088.09, heading: 2.4642 },
];
export const CAR_PAINT = 0x7fb8a4;
/** Delante del portón de Talleres Rosillo. */
export const WORKSHOP: Vec2 = { x: 17.5, z: -373.3 };
/** Aparcamiento junto a la ermita de San Marquino, donde espera la dueña. */
export const CHAPEL: Vec2 = { x: 1003, z: -270 };
const CHAPEL_R = 11;

const FIRST_CALL_S = 70;
/** Lo que tarda la dueña en llamar, y como mucho si la policía no lo suelta. */
const RING_S = 14;
const RING_MOST_S = 45;
const PICK_UP_S = 18;
const ALARM_S = 5;
/** Lo que paga Casimiro: una parte fija y otra según cómo llegue el coche. */
const FEE = 900;
const CARE_FEE = 600;
export const THANKS = 400;
/** Parte de su valor que da Casimiro por lo robado, según cómo acabara la cosa. */
export const CUT = { none: 0.6, casimiro: 0.7, rosario: 0.45 } as const;

const FENCE = 'Casimiro, compra de todo';
const OWNER = 'Rosario Cordero';

interface Later { left: number; run: () => void }

export class Story {
  step: Step = 'idle';
  private first = FIRST_CALL_S;
  private rung = false;
  private since = 0;
  private dueAlarm = -1;
  /** Segundos que le quedan a la llamada, o −1 si no hay. */
  private call = -1;
  private wanted = 0;
  private health = 100;
  private car: Vec2 | null = null;
  private warned = false;
  private tries = 0;
  private laters: Later[] = [];

  constructor(private readonly hooks: StoryHooks, public ending: Ending | null = null) {}

  /** Para la partida guardada. `first`, lo que falta para que llame Casimiro; `null` si ya no va a llamar. */
  save(): { ending: Ending | null; tries: number; busy: boolean; first: number | null } {
    return { ending: this.ending, tries: this.tries, busy: this.step !== 'idle', first: Number.isFinite(this.first) ? this.first : null };
  }

  /** Un encargo a medias no se retoma por donde iba: Casimiro vuelve a citarlo, sin contarlo como fallo. */
  load({ ending, tries, busy, first }: ReturnType<Story['save']>): void {
    Object.assign(this, { ending, tries, first: first ?? Infinity });
    if (busy && this.open) this.summon();
  }

  /** ¿Queda trabajo que pedirle por teléfono? */
  get open(): boolean {
    return this.ending === null && this.step === 'idle';
  }

  get cut(): number {
    return CUT[this.ending ?? 'none'];
  }

  /** Solo está citado: cualquier otro encargo que se haya aceptado se lee antes. */
  get waiting(): boolean {
    return this.step === 'called';
  }

  /** Lo que hay que hacer ahora, para la pantalla. */
  get label(): string | null {
    switch (this.step) {
      case 'idle': return null;
      case 'called': return 'Habla con Casimiro en la plaza de la Concepción';
      case 'take': return 'Llévate el clásico verde menta de la avenida de San Blas';
      case 'drive':
        if (this.wanted > 0) return 'Pierde de vista a la policía';
        return this.rung ? 'Entrega el coche: Talleres Rosillo o San Marquino' : 'Lleva el coche a Talleres Rosillo';
      case 'hand': return 'Bájate y habla con Rosario';
    }
  }

  /** Marcas en los mapas. */
  get spots(): readonly (Vec2 & { name: string })[] {
    const shop = { ...WORKSHOP, name: 'Talleres Rosillo' };
    const chapel = { ...CHAPEL, name: 'Rosario, en San Marquino' };
    switch (this.step) {
      case 'idle': return [];
      case 'called': return [{ x: MEET.x, z: MEET.z, name: 'Casimiro' }];
      case 'take': return this.car ? [{ x: this.car.x, z: this.car.z, name: 'El clásico verde menta' }] : [];
      case 'drive': return this.rung ? [shop, chapel] : [shop];
      case 'hand': return [chapel];
    }
  }

  /** Casimiro cita al jugador. */
  summon(): string {
    if (!this.open) return '«Ahora mismo no tengo nada. Ya te llamaré.»';
    this.step = 'called';
    this.hooks.cast(['casimiro']);
    this.hooks.guide(MEET, 'Casimiro');
    return this.tries > 0 ? '«Te doy otra oportunidad. Donde siempre, en la Concepción.»' : '«Por teléfono no. En la plaza de la Concepción, junto al banco.»';
  }

  accept(): void {
    if (this.step !== 'called') return;
    this.step = 'take';
    this.hooks.park();
    this.hooks.cast([]);
    this.hooks.guide(CAR_BAYS[0]!, 'El clásico verde menta');
  }

  /** Lo deja para otro día. */
  decline(): void {
    if (this.step !== 'called') return;
    this.step = 'idle';
    this.first = Infinity;
    this.hooks.unguide();
    this.hooks.cast([]);
  }

  /** Mete el coche en el taller. Devuelve lo que dicen allí. */
  workshop(): string {
    if (this.wanted > 0) return '«¿Con la policía en la puerta? Ni hablar. Piérdelos y vuelve.»';
    if (this.step !== 'drive' && this.step !== 'hand') return '«Este coche me suena. Mejor no pregunto.»';
    const cash = Math.round((FEE + CARE_FEE * Math.max(0, this.health) / 100) / 10) * 10;
    this.finish('casimiro');
    this.hooks.pay(cash, 'Casimiro');
    this.hooks.banner('Encargo cumplido', `El coche ya es de Casimiro. ${cash.toLocaleString('es-ES')} € para ti.`, true);
    this.later(8, () => this.hooks.text(FENCE, this.health > 85 ? 'Ni un arañazo. Da gusto trabajar contigo. Lo que me traigas a partir de hoy, te lo pago mejor.' : 'Tiene más bollos que una pastelería, pero anda. Lo que me traigas a partir de hoy, te lo pago mejor.'));
    if (this.rung) this.later(75, () => this.hooks.text(OWNER, 'Fueron a la boda en autobús, con el vestido remangado. Los novios llegaron de pie y tarde. Que te aproveche.'));
    return '«Déjalo ahí y olvídate de la matrícula.»';
  }

  /** Se lo devuelve a su dueña. */
  giveBack(): void {
    if (this.step !== 'hand') return;
    this.finish('rosario');
    this.hooks.pay(THANKS, OWNER);
    this.hooks.heal();
    // Cuando ella ya se ha despedido.
    this.later(3.5, () => this.hooks.banner('Habrá boda', `El coche ha vuelto con su dueña. ${THANKS} € y un táper.`, true));
    this.later(9, () => this.hooks.text(FENCE, 'Me cuentan que el coche está en la puerta de una iglesia con un lazo. Muy bonito. Lo que me traigas a partir de hoy, te lo pago peor.'));
    this.later(80, () => this.hooks.text(OWNER, '¡Se han casado! La niña iba guapísima y el coche, más. Te hemos guardado tarta.'));
  }

  private finish(ending: Ending): void {
    this.ending = ending;
    this.stop();
    this.hooks.save(ending);
  }

  private stop(): void {
    Object.assign(this, { step: 'idle', call: -1, dueAlarm: -1, rung: false, since: 0, warned: false, car: null, first: Infinity });
    this.hooks.cast([]);
    this.hooks.unguide();
    this.hooks.release();
  }

  /** Se ha torcido: el coche reventado, detenido o en el hospital. */
  fail(why: 'car' | 'arrest' | 'down'): void {
    if (this.step === 'idle' || this.step === 'called') return;
    this.stop();
    this.tries += 1;
    this.hooks.banner('Encargo perdido', { car: 'El coche ha quedado para el desguace.', arrest: 'Te han detenido.', down: 'Has acabado en el hospital.' }[why], false);
    this.later(6, () => this.hooks.text(FENCE, why === 'car' ? 'Te pedí un coche, no una chatarra. Si quieres probar otra vez, llámame. Conozco otro igual.' : 'Ya me he enterado. Si quieres probar otra vez, llámame.'));
  }

  private later(left: number, run: () => void): void {
    this.laters.push({ left, run });
  }

  update(dt: number, now: StoryNow): void {
    this.wanted = now.wanted;
    this.laters = this.laters.filter((l) => {
      l.left -= dt;
      if (l.left <= 0) l.run();
      return l.left > 0;
    });
    if (this.step === 'idle') {
      if (this.ending || !now.alive || now.wanted > 0) return;
      this.first -= dt;
      if (this.first > 0) return;
      this.summon();
      this.hooks.text(FENCE, 'Tengo un trabajo fácil y bien pagado. Estoy en la plaza de la Concepción, junto al banco. Te lo he marcado en el mapa.');
      return;
    }
    if (this.step === 'called') return;
    if (now.car) {
      this.car = { x: now.car.x, z: now.car.z };
      this.health = now.car.health;
    }
    if (!now.car || now.car.wrecked) {
      this.fail('car');
      return;
    }
    if (this.step === 'take') {
      if (!now.driving) return;
      this.step = 'drive';
      this.dueAlarm = ALARM_S;
      this.hooks.guide(WORKSHOP, 'Talleres Rosillo');
    }
    if (this.dueAlarm >= 0 && (this.dueAlarm -= dt) < 0) {
      this.hooks.note('La dueña lo ha visto irse y ha llamado a la policía.');
      this.hooks.alarm();
    }
    if (this.call >= 0 && (this.call -= dt) < 0) {
      this.hooks.text(OWNER, 'Soy la dueña del coche que llevas. Mi nieta se casa hoy y ese coche es el de la novia. Estoy en la ermita de San Marquino. Casimiro lo perdió a las cartas y no lo asume.');
    }
    if (this.step === 'drive') this.onRoad(dt, now, now.car);
    else if (Math.hypot(now.car.x - CHAPEL.x, now.car.z - CHAPEL.z) > CHAPEL_R + 8) this.step = 'drive';
  }

  private onRoad(dt: number, now: StoryNow, car: NonNullable<StoryNow['car']>): void {
    if (now.driving) this.since += dt;
    if (!this.rung) {
      if (!now.driving || this.dueAlarm >= 0 || this.since < (now.wanted > 0 ? RING_MOST_S : RING_S)) return;
      this.rung = true;
      this.call = PICK_UP_S;
      this.hooks.ring();
      this.hooks.cast(['rosario']);
      return;
    }
    if (Math.hypot(car.x - CHAPEL.x, car.z - CHAPEL.z) > CHAPEL_R) {
      this.warned = false;
      return;
    }
    if (Math.abs(car.speed) > 0.4) return;
    if (now.wanted === 0) this.step = 'hand';
    else if (!this.warned) {
      this.warned = true;
      this.hooks.note('Con la policía detrás no puedes dejarle el coche.');
    }
  }

  // ------------------------------------------------------------- la llamada

  /** Rosario al teléfono: se contesta con las mismas teclas que en la calle. */
  get card(): Card | null {
    if (this.call < 0) return null;
    return {
      name: OWNER, title: 'al teléfono', bond: null, leave: 'Colgar',
      text: '«Oiga, que ese coche es mío. Casimiro se lo jugó a las cartas con mi marido y perdió. Hoy se casa mi nieta y tiene que llegar en él. Estoy en la ermita de San Marquino.»',
      replies: [{ say: 'Voy para allá.', cost: 0, ok: true }, { say: 'Lo siento. Es trabajo.', cost: 0, ok: true }],
    };
  }

  answer(n: number): void {
    if (this.call < 0 || n > 1) return;
    this.call = -1;
    if (n === 0) this.hooks.guide(CHAPEL, 'Rosario, en San Marquino');
    this.hooks.note(n === 0 ? '«Dios se lo pague. Y si no, se lo pago yo.»' : '«Pues que le aproveche. A la niña se lo cuenta usted.»');
  }

  hangUp(): void {
    this.call = -1;
  }

  // ---------------------------------------------------------------- reparto

  /** Los dos que esperan en la calle, y solo cuando hacen falta. */
  readonly people: readonly CornerDef[] = [
    {
      id: 'casimiro', cue: true, name: 'Casimiro', hint: '', x: MEET.x, z: MEET.z, angle: MEET.angle, hours: [],
      cast: [{
        name: 'Casimiro', title: 'compra de todo', look: { hair: 0x8f8a84, hairStyle: 'short', beardStyle: 'full', shirt: 0x5a3a2e, vest: 0x35322e, pants: 0x3a3a3e, glasses: 'sun' },
        at: [0, 0], turn: 0, does: ['watch', 'phone', 'scratch', 'pockets'], lines: ['Yo aquí no estoy.', 'Bonita plaza. Muchas salidas.', 'No me mires tanto, que llamas la atención.'],
      }],
      chats: [], incidents: [], talk: () => this.pitch(),
    },
    {
      id: 'rosario', cue: true, name: 'Rosario', hint: '', x: CHAPEL.x, z: CHAPEL.z, angle: 0.8, hours: [],
      cast: [{
        name: 'Rosario', title: 'la abuela de la novia', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x5d5474, skirt: 0x5d5474 },
        at: [0, 5.9], turn: 0, does: ['watch', 'hips', 'wave'], lines: ['A las bodas se llega tarde, pero no andando.', 'Mi Eusebio le sacaba brillo todos los domingos.'],
      }],
      chats: [], incidents: [], talk: () => this.thanks(),
    },
  ];

  private pitch(): Talk {
    if (this.step !== 'called') return { text: 'Tú y yo ya hemos hablado.', replies: [{ say: 'Claro.', then: () => null }] };
    const yes: Reply = { say: 'Hecho.', then: () => { this.accept(); return 'Con cuidado, que es más viejo que tú y vale más.'; } };
    const no: Reply = { say: 'Búscate a otro.', then: () => { this.decline(); return 'Como quieras. Ya sabes mi número.'; } };
    if (this.tries > 0) return { text: 'Otro clásico igual, en la misma avenida. A ver si este llega entero.', replies: [yes, no] };
    const terms = (): Talk => ({ text: 'Un clásico verde menta, en la avenida de San Blas. Lo metes en Talleres Rosillo y cobras: mil quinientos si llega sin un roce.', replies: [yes, no] });
    return {
      text: 'Llegas tarde. Mejor, así no parecemos puntuales. ¿Sabes conducir coches con historia?',
      replies: [
        { say: '¿Cuál es el trabajo?', then: terms },
        { say: '¿De quién es el coche?', then: (c: Stage) => { c.act(0, 'scratch', 3); return { text: 'Mío. Bueno, era mío. Una cosa de cartas, con uno que ya no está para reclamar. ¿Te interesa o no?', replies: [{ say: 'Sigue.', then: terms }, no] }; } },
        no,
      ],
    };
  }

  private thanks(): Talk {
    if (this.ending) return { text: 'Está usted invitado. Pero vaya cambiándose, que así no entra.', replies: [{ say: 'Allí nos vemos.', then: () => null }] };
    if (this.step !== 'hand') return { text: '¿Y el coche? Tráigalo aquí mismo, hasta la puerta.', replies: [{ say: 'Ahora vuelvo.', then: () => null }] };
    return {
      text: 'Ay, qué susto me ha dado usted. Mi Eusebio lo ganó en buena ley, con dos sotas. ¿Qué le debo?',
      replies: [
        { say: 'Aquí tiene las llaves.', then: (c) => { c.act(0, 'hug', 3); this.giveBack(); return 'Tome, y no me diga que no. Y llévese este táper, que está usted en los huesos.'; } },
        { say: 'Que sean muy felices.', then: (c) => { c.act(0, 'clap', 4); this.giveBack(); return '¡Y usted que lo vea! Tome, para que brinde.'; } },
      ],
    };
  }
}
