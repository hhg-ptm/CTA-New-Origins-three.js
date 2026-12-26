import { mulberry32 } from '../core/rng';
import type { Gesture } from '../core/gesture';
import type { SpotKind } from './places';
import { FIRST_ROLE, roleOf } from './roles';

/** Carácter: cada rasgo va de 0 a 1 y no cambia mientras viva esa persona. */
export interface Traits {
  brave: number;
  temper: number;
  curious: number;
  chatty: number;
  /** Trasnocha. */
  owl: boolean;
  pace: number;
  elder: boolean;
  female: boolean;
  /** Ha salido a correr. */
  jogger: boolean;
}

export type Job =
  | 'jubilado' | 'deportista' | 'estudiante' | 'turista' | 'oficinista' | 'cartero' | 'barrendero' | 'camarero' | 'obrero' | 'artista' | 'vecino';

/** Lo que un oficio cambia en la rutina. Un oficio nuevo es una entrada más. */
export interface JobDef {
  /** En masculino y femenino, tal como se presenta. */
  title: readonly [string, string];
  weight: number;
  /** Multiplica lo que apetece cada sitio. */
  likes?: Partial<Record<SpotKind, number>>;
  /** Gestos propios en un sitio, en lugar de los comunes. */
  does?: Partial<Record<SpotKind, { fidgets: readonly (Gesture | undefined)[]; seconds?: readonly [number, number] }>>;
  /** Ganas de sacar el teléfono. */
  phone?: number;
  lines: readonly string[];
}

/** Servicio que se está prestando ahora mismo, con su uniforme. */
export type Service = 'barrendero' | 'cartero' | 'obrero' | 'camarero' | 'conductor' | 'propio';

/** Un turno de trabajo en la calle. Un servicio nuevo es una entrada más y su ropa en `citizenLook`. */
export interface ServiceDef {
  title: readonly [string, string];
  job: Job;
  hours: readonly (readonly [number, number])[];
  /** Cuántos hay a la vez alrededor del jugador, como mucho. */
  crew: number;
  /** Lo que hace en cada parada y cuánto se queda. */
  fidgets: readonly (Gesture | undefined)[];
  seconds: readonly [number, number];
  lines: readonly string[];
}

export const SERVICES: Record<Service, ServiceDef> = {
  barrendero: {
    title: ['barrendero', 'barrendera'], job: 'barrendero', hours: [[6, 14], [16, 21]], crew: 1, fidgets: ['sweep'], seconds: [12, 24],
    lines: ['Barro una hoja y caen dos.', 'Las papeleras no muerden, ¿eh?', 'A las seis ya estoy en la calle.'],
  },
  cartero: {
    title: ['cartero', 'cartera'], job: 'cartero', hours: [[8, 15]], crew: 1, fidgets: ['knock', 'reach'], seconds: [4, 8],
    lines: ['¡Cartero!', 'Una certificada, hay que firmar.', 'Me conozco todos los portales.'],
  },
  obrero: {
    title: ['peón de obra', 'peona de obra'], job: 'obrero', hours: [[8, 14], [15.5, 19]], crew: 2, fidgets: ['kneel', 'till', 'hips', 'till', 'point'], seconds: [9, 18],
    lines: ['Cuidado con la zanja.', 'Donde picas, sale una piedra romana.', 'Esto lo tapamos hoy, si no llueve.'],
  },
  camarero: {
    title: ['camarero', 'camarera'], job: 'camarero', hours: [[9.5, 23.5]], crew: 1, fidgets: ['talk', 'wipe', 'reach', 'wipe'], seconds: [4, 8],
    lines: ['¿Qué va a ser?', 'Hoy hay migas de menú.', 'Ahora mismo se lo traigo.'],
  },
  conductor: {
    title: ['conductor de autobús', 'conductora de autobús'], job: 'vecino', hours: [[0, 24]], crew: 0, fidgets: [undefined], seconds: [1, 1],
    lines: ['Pasen al fondo, por favor.'],
  },
  // Gente de un rincón (`corners.ts`): cada cual con su nombre, su título y sus frases.
  propio: { title: ['vecino', 'vecina'], job: 'vecino', hours: [[0, 24]], crew: 0, fidgets: [undefined], seconds: [1, 1], lines: ['Aquí estamos.'] },
};
const SERVICE_LIST: readonly Service[] = (Object.keys(SERVICES) as Service[]).filter((s) => s !== 'propio');

/** Los números a partir de este son gente trabajando: el resto está en su tiempo libre. */
const FIRST_WORKER = 1_000_000;
export const workerId = (service: Service, n: number): number => FIRST_WORKER + n * SERVICE_LIST.length + SERVICE_LIST.indexOf(service);
export const serviceOf = (who: number): Service | null => (who < FIRST_WORKER ? null : who >= FIRST_ROLE ? 'propio' : SERVICE_LIST[(who - FIRST_WORKER) % SERVICE_LIST.length]!);
export const onShift = (service: Service, hour: number): boolean => SERVICES[service].hours.some(([from, to]) => hour >= from && hour < to);

export const JOBS: Record<Job, JobDef> = {
  jubilado: {
    title: ['jubilado', 'jubilada'], weight: 0, likes: { bench: 2.2, sweep: 1.6, lean: 0.4 }, phone: 0.3,
    lines: ['Cuarenta años trabajando y ahora no paro.', 'Con esta rodilla sé cuándo va a llover.', 'Aquí jugaba yo de chico.', 'Voy a por el pan y vuelvo.'],
  },
  deportista: {
    title: ['corredor', 'corredora'], weight: 0,
    lines: ['Me preparo para la media maratón.', 'Esta cuesta es la que hace piernas.', 'Si paro, me enfrío.'],
  },
  estudiante: {
    title: ['estudiante', 'estudiante'], weight: 1.4, likes: { bench: 1.3, view: 0.6, sweep: 0, lean: 0 }, phone: 2.2,
    does: { bench: { fidgets: ['phone', 'read', 'read', undefined] } },
    lines: ['El martes tengo examen y no he abierto el libro.', 'Vivo de bocadillos.', 'Comparto piso con cuatro.', 'Estudio Historia, y aquí me sobra.'],
  },
  turista: {
    title: ['turista', 'turista'], weight: 1.2, likes: { view: 5, lean: 0, sweep: 0, home: 0.2 }, phone: 0.8,
    does: { view: { fidgets: ['photo', 'photo', 'hips', 'point'] } },
    lines: ['¡Qué piedra más bonita!', '¿Esto es romano o árabe?', 'He hecho trescientas fotos.', 'Mañana nos vamos a Trujillo.'],
  },
  oficinista: {
    title: ['administrativo', 'administrativa'], weight: 1.1, likes: { sweep: 0, bench: 0.8 }, phone: 1.8,
    lines: ['Tengo una reunión a menos cuarto.', 'El jefe me llama hasta comiendo.', 'Diez minutos de descanso y ya.', 'Esto podía ser un correo.'],
  },
  cartero: {
    title: ['cartero', 'cartera'], weight: 0.8, likes: { sweep: 0, counter: 1.3 }, phone: 0.6,
    lines: ['Hoy libro: que las cartas esperen.', 'Ya nadie escribe cartas, solo facturas.', 'Todo el día andando y salgo a pasear.'],
  },
  barrendero: {
    title: ['barrendero', 'barrendera'], weight: 0.8, likes: { sweep: 0, bench: 1.4 }, phone: 0.7,
    lines: ['Hoy que barra otro, que es mi día libre.', 'Miro el suelo por costumbre.', 'Mañana madrugo, a las seis en la calle.'],
  },
  camarero: {
    title: ['camarero', 'camarera'], weight: 0.9, likes: { lean: 1.4, sweep: 0 },
    lines: ['Entro a las ocho y ya me duelen los pies.', 'Hoy que me sirvan a mí.', 'En el bar me entero de todo.'],
  },
  obrero: {
    title: ['albañil', 'albañil'], weight: 0.9, likes: { lean: 1.4, sweep: 0 },
    does: { view: { fidgets: ['hips', 'point', 'scratch'] } },
    lines: ['Esa cornisa no aguanta el invierno.', 'Donde picas, sale una piedra romana.', 'El bocadillo de las diez es sagrado.'],
  },
  artista: {
    title: ['pintor', 'pintora'], weight: 0.8, likes: { view: 3, bench: 1.2, sweep: 0 },
    does: { view: { fidgets: ['listen', 'scratch', 'photo'] } },
    lines: ['Esta luz solo dura diez minutos.', 'Pinto la plaza y nunca me sale igual.', 'Vendo un cuadro al año, si hay suerte.'],
  },
  vecino: {
    title: ['vecino de toda la vida', 'vecina de toda la vida'], weight: 1.4, likes: { home: 1.5, counter: 1.4 },
    lines: ['Vivo ahí mismo, en el segundo.', 'Se me ha olvidado la leche.', 'Los del tercero están otra vez de obras.', 'Aquí nos conocemos todos.'],
  },
};

const MEN = ['Andrés', 'Julián', 'Ramón', 'Tomás', 'Álvaro', 'Isidro', 'Mateo', 'Damián', 'Hugo', 'Fermín', 'Rubén', 'Elías', 'Paco', 'Gonzalo', 'Nico', 'Saúl', 'Benito', 'Jaime', 'Amadou', 'Mihai', 'Lucas', 'Vicente', 'Chema', 'Iván'] as const;
const WOMEN = ['Carmen', 'Lucía', 'Guadalupe', 'Rosario', 'Inés', 'Marta', 'Pilar', 'Noelia', 'Sofía', 'Amparo', 'Elena', 'Teresa', 'Alba', 'Manuela', 'Irene', 'Yolanda', 'Fátima', 'Daniela', 'Consuelo', 'Vera', 'Jimena', 'Nuria', 'Charo', 'Olga'] as const;
/** Manías de quien espera sin hacer nada. */
const HABITS: readonly Gesture[] = ['scratch', 'watch', 'hips', 'listen', 'stretch', 'phone', 'comb', 'neck', 'yawn', 'chin', 'tug', 'cuff'];
const CARRIAGES: readonly (Gesture | undefined)[] = ['pockets', undefined, undefined, 'pockets', undefined, 'behind'];

export interface Person extends Traits {
  name: string;
  job: Job;
  /** Está de servicio, de uniforme y a lo suyo. */
  service: Service | null;
  /** Cómo lleva los brazos al andar. */
  carriage: Gesture | undefined;
  /** Dos manías propias. */
  habits: readonly [Gesture, Gesture];
}

const people = new Map<number, Person>();

/** Persona completa a partir de un número: el mismo número da siempre la misma. */
export function personOf(who: number): Person {
  let person = people.get(who);
  if (person) return person;
  const rnd = mulberry32(who * 7919 + 13);
  rnd();
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const [brave, temper, curious, chatty] = [rnd(), rnd(), rnd(), rnd()];
  const owl = rnd() < 0.25;
  const pace = 1.15 + rnd() * 0.55;
  const role = roleOf(who);
  const female = role?.female ?? rnd() < 0.5;
  const working = serviceOf(who) !== null;
  const elder = role?.elder ?? (rnd() < 0.22 && !working);
  const jogger = !elder && rnd() < 0.1 && !working;
  let job: Job = elder ? 'jubilado' : 'deportista';
  if (!elder && !jogger) {
    const jobs = Object.keys(JOBS) as Job[];
    let roll = rnd() * jobs.reduce((n, j) => n + JOBS[j].weight, 0);
    job = jobs.find((j) => (roll -= JOBS[j].weight) < 0) ?? 'vecino';
  }
  const service = serviceOf(who);
  if (service) job = SERVICES[service].job;
  const first = pick(HABITS);
  const carriage = jogger || service ? undefined : elder ? pick(['cane', 'behind', undefined, 'behind'] as const) : job === 'estudiante' || job === 'turista' ? pick(['straps', undefined, 'pockets'] as const) : pick(CARRIAGES);
  person = {
    brave, temper, curious, chatty, owl, pace: elder ? pace * 0.72 : pace, elder, female, jogger,
    name: role?.name ?? pick(female ? WOMEN : MEN), job, service, carriage: role ? role.carriage : carriage, habits: [first, pick(HABITS.filter((h) => h !== first))],
  };
  people.set(who, person);
  return person;
}

/** Cómo se presenta alguien por su trabajo y de qué habla. */
export function tradeOf(who: number, p: Person): { title: string; lines: readonly string[] } {
  const role = roleOf(who);
  if (role) return role;
  const { title, lines } = p.service ? SERVICES[p.service] : JOBS[p.job];
  return { title: title[p.female ? 1 : 0], lines };
}

/** Copia del carácter: cada vecino puede cambiar el suyo sin tocar al original. */
export function traitsOf(who: number): Traits {
  const { brave, temper, curious, chatty, owl, pace, elder, female, jogger } = personOf(who);
  return { brave, temper, curious, chatty, owl, pace, elder, female, jogger };
}
