import type { Gesture } from '../core/gesture';
import { mulberry32 } from '../core/rng';
import type { Life, Nature } from './life';
import type { Person } from './persona';
import type { SpotKind } from './places';
import type { Phase, Pull } from './npc-mind/schedule';

/** Lo que va echando en falta: sube con el tiempo y baja al hacer algo por ello. */
export const NEEDS = ['food', 'rest', 'company', 'fun', 'chores'] as const;
export type Need = (typeof NEEDS)[number];
export type Needs = Record<Need, number>;
/** Segundos en pasar de no hacer falta a hacer mucha. */
const FILL_S: Needs = { food: 420, rest: 300, company: 260, fun: 240, chores: 360 };

type Lines = readonly string[];
/** Un paso del plan. Los `maybe` se saltan sin más si no se pueden dar. */
export type Step = { maybe?: true } & (
  | { do: 'shop'; kinds: Lines }
  | { do: 'spot'; kind: SpotKind }
  | { do: 'pause'; gesture: Gesture; seconds: number }
  /** Al portal en el que trabaja. */
  | { do: 'job' }
  | { do: 'find' } | { do: 'wander' } | { do: 'party' } | { do: 'home' });

export interface PlanDef {
  /** Lo que se le ve hacer, y lo que contesta si le preguntan. */
  goal: string;
  tell: string;
  need: Need;
  /** Rato del día al que pertenece: entonces tira más, y a otras horas menos. */
  phase?: Phase;
  /** Es obligación: no depende de las ganas, solo de que le toque. */
  duty?: true;
  weight: number;
  steps: readonly Step[];
  hours?: readonly [number, number];
  fits?(p: Person, life: Life, dog: boolean): boolean;
  /** Multiplica el paso: más de 1, con prisa. */
  haste?: number;
  /** Al encontrar a quien busca siguen juntos, o le da lo que ha comprado. */
  together?: true;
  gift?: true;
  why: Lines;
  done: Lines;
}

const FRESH = ['super', 'store', 'greengrocer', 'butcher', 'fish', 'deli'];
const MEALS = ['restaurant', 'tavern', 'burger', 'pizza', 'kebab', 'sandwich'];
const PRESENTS = ['florist', 'gift', 'jewelry', 'perfume', 'books', 'pastry', 'wine'];
const PAPERWORK = ['bank', 'post', 'office', 'travel'];
const FASHION = ['clothes', 'shoes', 'jewelry', 'optician', 'perfume', 'phone', 'music', 'gift'];

/** Los planes que puede tener un vecino. Uno nuevo es una entrada más. */
export const PLANS = {
  trabajo: {
    goal: 'yendo al trabajo', tell: 'A trabajar. Y ya voy con el tiempo justo.', need: 'chores', phase: 'work', duty: true, weight: 1, haste: 1.25,
    steps: [{ do: 'pause', gesture: 'watch', seconds: 1.2 }, { do: 'job' }], fits: (p) => p.job !== 'turista' && p.job !== 'jubilado',
    why: ['Al tajo.', 'Que no llego.', 'Otro día más. Venga.'], done: [''],
  },
  mesa: {
    goal: 'yendo a comer a casa', tell: 'A casa, que tengo la mesa puesta.', need: 'food', phase: 'meal', weight: 1.2, hours: [12.5, 23],
    steps: [{ do: 'home' }], fits: (p) => p.job !== 'turista',
    why: ['Hoy hay cocido. Yo me voy.', 'Se me enfría el plato.'], done: [''],
  },
  compra: {
    goal: 'haciendo la compra', tell: 'Voy a hacer la compra y derecho a casa, que pesa.', need: 'chores', phase: 'errands', weight: 1.2, hours: [9, 21.5],
    steps: [{ do: 'shop', kinds: FRESH }, { do: 'shop', kinds: ['bakery', 'pastry', 'pharmacy'], maybe: true }, { do: 'home' }],
    fits: (p) => p.job !== 'turista',
    why: ['Primero la compra, luego el pan y a casa.', 'Llevo la lista en la cabeza. Mal asunto.'], done: ['Compra hecha.'],
  },
  pan: {
    goal: 'a por el pan', tell: 'A por el pan. Y si queda bollo, bollo.', need: 'chores', phase: 'errands', weight: 1.1, hours: [7, 14.5],
    steps: [{ do: 'shop', kinds: ['bakery', 'pastry'] }, { do: 'home' }], fits: (p) => p.job !== 'turista',
    why: ['Si no voy ya, me quedo sin pan.'], done: ['Pan comprado.'],
  },
  mostrador: {
    goal: 'de compras', tell: 'A ver si me atienden pronto.', need: 'chores', phase: 'errands', weight: 1, hours: [9, 21],
    steps: [{ do: 'spot', kind: 'counter' }, { do: 'home', maybe: true }], why: ['Entro un momento a por una cosa.'], done: ['Hecho.'],
  },
  papeleo: {
    goal: 'de papeleo', tell: 'Tengo papeleo, y cierran enseguida.', need: 'chores', phase: 'errands', weight: 1, haste: 1.25, hours: [8.5, 15],
    steps: [{ do: 'pause', gesture: 'watch', seconds: 1.8 }, { do: 'shop', kinds: PAPERWORK }, { do: 'shop', kinds: ['tobacco', 'stationery', 'pharmacy', 'cafe'], maybe: true }],
    fits: (p, life) => p.job !== 'turista' && life.age > 22,
    why: ['Que me cierran la ventanilla.', 'Papeles, copia de los papeles… vale, lo llevo todo.'], done: ['Una cosa menos.', 'Ea, tachado de la lista.'],
  },
  comer: {
    goal: 'buscando dónde comer', tell: 'Voy a comer algo, que me ruge la tripa.', need: 'food', phase: 'meal', weight: 1.35,
    steps: [{ do: 'shop', kinds: MEALS }, { do: 'spot', kind: 'bench', maybe: true }],
    why: ['Me comería una caldereta entera.', 'O como ya o muerdo a alguien.'], done: ['Ahora sí que sí.', 'Con la tripa llena se piensa mejor.'],
  },
  merienda: {
    goal: 'a por un café', tell: 'A tomarme un café y ver pasar gente.', need: 'food', phase: 'leisure', weight: 1.05,
    steps: [{ do: 'shop', kinds: ['cafe', 'icecream', 'tea', 'pastry'] }, { do: 'wander' }],
    why: ['Un café y vuelvo a ser persona.', 'Algo dulce. Me lo pide el cuerpo.'], done: ['Listo para otra ronda de paseo.'],
  },
  quedada: {
    goal: 'yendo a ver a alguien', tell: 'He quedado, y como siempre llego por los pelos.', need: 'company', phase: 'social', weight: 1.5, haste: 1.12, together: true,
    steps: [{ do: 'pause', gesture: 'phone', seconds: 2.4 }, { do: 'find' }, { do: 'wander' }, { do: 'spot', kind: 'bench', maybe: true }],
    why: ['¿Dónde me dijo que estaba?', 'Voy a buscarle, que luego dice que no aparezco.'], done: ['Qué bien me ha venido la charla.', 'Esto hay que repetirlo.'],
  },
  regalo: {
    goal: 'con un regalo entre manos', tell: 'Busco un detalle para alguien. No diga nada.', need: 'company', phase: 'social', weight: 1.35, hours: [9.5, 21], gift: true,
    steps: [{ do: 'shop', kinds: PRESENTS }, { do: 'find' }],
    why: ['Le voy a dar una sorpresa.', 'Que no se me olvide: algo bonito y sin pasarse.'], done: ['¡La cara que ha puesto!'],
  },
  gente: {
    goal: 'yendo donde hay ambiente', tell: 'Voy a ver qué se cuece por ahí.', need: 'company', phase: 'social', weight: 1.1,
    steps: [{ do: 'party' }], why: ['Allí hay ambiente. Me acerco.'], done: ['Qué rato más bueno.'],
  },
  descanso: {
    goal: 'buscando un banco', tell: 'Necesito sentarme un rato. Estas cuestas…', need: 'rest', weight: 1.3,
    steps: [{ do: 'spot', kind: 'bench' }], why: ['Un banco. Mi reino por un banco.'], done: ['Venga, en marcha otra vez.'],
  },
  sombra: {
    goal: 'buscando una pared a la sombra', tell: 'Nada, hombre. A ver pasar la tarde.', need: 'rest', weight: 1.2,
    steps: [{ do: 'spot', kind: 'lean' }], fits: (p) => !p.elder && p.job !== 'turista', why: ['Ahí se está fresco.', 'Cinco minutos y sigo.'], done: ['Bueno. A lo que iba.'],
  },
  puerta: {
    goal: 'a barrer la puerta', tell: 'A darle un barrido a la puerta, que da pena verla.', need: 'chores', phase: 'errands', weight: 1, hours: [7, 21],
    steps: [{ do: 'spot', kind: 'sweep' }, { do: 'home', maybe: true }], fits: (p) => p.elder || p.job === 'vecino', why: ['Cómo está esa puerta, por favor.'], done: ['Como los chorros del oro.'],
  },
  vistas: {
    goal: 'yendo a ver las vistas', tell: 'A asomarme un rato. De aquí no me canso.', need: 'fun', phase: 'leisure', weight: 0.95,
    steps: [{ do: 'spot', kind: 'view' }], fits: (p) => p.job !== 'turista' && p.job !== 'artista', why: ['Me asomo un momento.'], done: ['Siempre igual y siempre distinto.'],
  },
  casa: {
    goal: 'de vuelta a casa', tell: 'Ya me voy para casa.', need: 'rest', phase: 'home', weight: 0.95,
    steps: [{ do: 'home' }], fits: (p) => p.job !== 'turista', why: ['Por hoy ya está bien. A casa.'], done: [''],
  },
  turismo: {
    goal: 'viendo la ciudad', tell: 'Quiero verlo todo hoy. ¿Me va a dar tiempo?', need: 'fun', phase: 'leisure', weight: 2.2,
    steps: [{ do: 'spot', kind: 'view' }, { do: 'wander' }, { do: 'pause', gesture: 'photo', seconds: 4 }, { do: 'spot', kind: 'view', maybe: true }, { do: 'shop', kinds: ['gift', 'icecream', 'tavern'], maybe: true }],
    fits: (p) => p.job === 'turista', why: ['Según el mapa, es por aquí.', 'Primero la foto y luego lo miro.'], done: ['Visto. ¿Qué más hay?'],
  },
  escaparates: {
    goal: 'de tiendas', tell: 'De tiendas. Solo mirar, ya sabe usted.', need: 'fun', phase: 'leisure', weight: 1.1, hours: [9.5, 21],
    steps: [{ do: 'spot', kind: 'window' }, { do: 'spot', kind: 'window', maybe: true }, { do: 'shop', kinds: FASHION, maybe: true }],
    why: ['Una vuelta por las tiendas y ya.', 'Vi algo el otro día por aquí…'], done: ['Me lo pienso y vuelvo.'],
  },
  lectura: {
    goal: 'con ganas de leer', tell: 'Libro nuevo y un banco al sol. No pido más.', need: 'fun', phase: 'leisure', weight: 1, hours: [9.5, 20.5],
    steps: [{ do: 'shop', kinds: ['books', 'stationery'] }, { do: 'spot', kind: 'bench' }],
    why: ['Me falta algo que leer.'], done: ['Un capítulo más y me iba.'],
  },
  perro: {
    goal: 'paseando al perro', tell: 'Sacándolo un rato. Es él quien me pasea a mí.', need: 'fun', weight: 3,
    steps: [{ do: 'wander' }, { do: 'pause', gesture: 'phone', seconds: 5 }, { do: 'wander' }, { do: 'spot', kind: 'bench', maybe: true }, { do: 'home' }],
    fits: (_, __, dog) => dog, why: ['Venga, la vuelta larga.'], done: [''],
  },
  luz: {
    goal: 'buscando la luz', tell: 'Busco un rincón que pintar. La luz no espera.', need: 'fun', phase: 'leisure', weight: 1.8,
    steps: [{ do: 'spot', kind: 'view' }, { do: 'pause', gesture: 'photo', seconds: 3 }, { do: 'wander' }, { do: 'spot', kind: 'lean', maybe: true }],
    fits: (p) => p.job === 'artista', why: ['Esa esquina, con esta luz…'], done: ['Lo tengo. Ahora a ver si me sale.'],
  },
  tarde: {
    goal: 'llegando tarde', tell: '¡Perdone, que llego tarde!', need: 'chores', weight: 1, haste: 1.7, hours: [8.5, 20],
    steps: [{ do: 'pause', gesture: 'watch', seconds: 1.4 }, { do: 'shop', kinds: ['office', 'bank', 'clinic', 'dentist', 'hotel', 'hairdresser'] }],
    fits: (p) => !p.elder && p.job !== 'turista', why: ['¡Las horas que son!', 'No llego. No llego. No llego.'], done: ['Por los pelos.'],
  },
  copas: {
    goal: 'saliendo de copas', tell: 'Una y a casa. Eso digo siempre.', need: 'fun', phase: 'social', weight: 1.7, hours: [20, 24],
    steps: [{ do: 'shop', kinds: ['pub', 'tavern', 'wine'] }, { do: 'wander' }],
    fits: (p, life) => p.owl || life.age < 35, why: ['La noche es joven. Yo, un poco menos.'], done: ['Otra y me voy. O no.'],
  },
  autobus: {
    goal: 'a coger el autobús', tell: 'Voy a la parada. A ver si hoy pasa a su hora.', need: 'chores', weight: 1.15,
    steps: [{ do: 'spot', kind: 'stop' }], why: ['En autobús llego antes. En teoría.'], done: ['Pues me voy andando.'],
  },
} as const satisfies Record<string, PlanDef>;

export type PlanId = keyof typeof PLANS;
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];
export const planOf = (id: PlanId): PlanDef => PLANS[id];

/** Plan en marcha: por dónde va y si el paso en curso ya está dado. */
export interface Plan {
  id: PlanId;
  def: PlanDef;
  steps: Step[];
  at: number;
  tries: number;
  did: boolean;
  /** Se va a dar cuenta por el camino de que se ha dejado algo en casa. */
  slip: boolean;
}

export const newPlan = (id: PlanId, slip = false): Plan => ({ id, def: PLANS[id], steps: [...planOf(id).steps], at: 0, tries: 0, did: false, slip });

export const newNeeds = (rnd: () => number): Needs => ({ food: rnd() * 0.8, rest: rnd() * 0.6, company: rnd() * 0.8, fun: rnd(), chores: rnd() });

export function grow(needs: Needs, dt: number): void {
  for (const n of NEEDS) needs[n] = Math.min(1, needs[n] + dt / FILL_S[n]);
}

/** Lo que cada carácter siente con más fuerza. */
const PULL: Partial<Record<Nature, Partial<Needs>>> = {
  alegre: { company: 1.3 }, grunon: { company: 0.6, rest: 1.3 }, timido: { company: 0.5, fun: 1.2 }, cotilla: { company: 1.5 }, sonador: { fun: 1.4 },
  nervioso: { chores: 1.4 }, generoso: { company: 1.2 }, presumido: { fun: 1.3 }, tranquilo: { rest: 1.2 }, melancolico: { rest: 1.2, company: 0.8 },
};

/** Costumbre: a cada cual le tiran siempre los mismos planes. De 0,75 a 1,45. */
export const habit = (who: number, id: PlanId): number => 0.75 + mulberry32(who * 389 + PLAN_IDS.indexOf(id) * 7907)() * 0.7;

/** Cuánto le apetece un plan ahora: lo que le falta, sus costumbres y el rato del día (`day`). El azar solo deshace empates. */
export function appeal(id: PlanId, who: number, nature: Nature, needs: Needs, luck: number, day?: Pull): number {
  const { need, weight, phase, duty } = planOf(id);
  if (duty) return (day?.[phase!] ?? 0) * 2.2;
  const now = phase && day ? day[phase] : 0;
  const pull = phase && day ? 0.6 + now * 0.9 : 1;
  return Math.min(1.2, needs[need] + now * 0.35) * pull * weight * habit(who, id) * (PULL[nature]?.[need] ?? 1) + luck * 0.1;
}

/** ¿Es un plan para esta persona y esta hora? */
export function suits(id: PlanId, p: Person, life: Life, dog: boolean, hour: number): boolean {
  const { hours, fits } = planOf(id);
  return (!hours || (hour >= hours[0] && hour < hours[1])) && (fits?.(p, life, dog) ?? true);
}

/** Lo que dice según cómo se tome las cosas del jugador. */
export const NOTICED = {
  followedKind: ['¿Vienes conmigo? Venga, te hago sitio.', '¡Anda, si eres tú! Vente, vente.'],
  followedBold: ['¿Me está siguiendo?', 'Oiga, ¿quiere algo o es que vamos al mismo sitio?', 'A ver, pase usted delante.'],
  followedShy: ['Ay, que me siguen…', 'Mejor cruzo.', 'No mires atrás. No mires atrás.'],
  staredKind: ['¿Todo bien? ¿Necesitas algo?', 'Tengo monos en la cara, ¿o qué?'],
  staredBold: ['¿Se le ha perdido algo?', '¿Le hago una foto o ya se queda con mi cara?'],
  staredShy: ['Eh… ¿sí?', 'Bueno… yo… me iba.'],
  blocked: ['Perdone, ¿me deja pasar?', 'Con permiso.', '¿Pasa usted o paso yo?'],
  forgot: ['¡La cartera! Me la he dejado en casa.', 'Las llaves. ¿Y las llaves? Vuelvo.', 'El móvil. No puede ser. Media vuelta.'],
  lost: ['¿Dónde se habrá metido?', 'No lo veo. Le escribo y ya.', 'Pues nada, plantón.'],
  closed: ['Vaya, no hay manera. Otro día.', 'Pues cambio de planes.'],
  gift: ['Toma, esto es para ti.', 'Un detalle. No es nada.'],
  hail: ['¡{n}, espera!', '¡Eh, {n}!', '¡{n}! ¡Aquí!'],
} as const satisfies Record<string, Lines>;
