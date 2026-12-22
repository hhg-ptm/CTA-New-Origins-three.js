import { mulberry32 } from '../core/rng';
import type { Gesture } from '../core/gesture';
import type { SpotKind } from './places';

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
    title: ['cartero', 'cartera'], weight: 0.8, likes: { sweep: 12, bench: 0.3, lean: 0.2, view: 0.2, counter: 0.4 }, phone: 0.3,
    does: { sweep: { fidgets: ['knock'], seconds: [4, 7] } },
    lines: ['¡Cartero!', 'Una certificada, hay que firmar.', 'Ya nadie escribe cartas, solo facturas.', 'Me conozco todos los portales.'],
  },
  barrendero: {
    title: ['barrendero', 'barrendera'], weight: 0.8, likes: { sweep: 12, bench: 0.6, view: 0.2, home: 0.2 }, phone: 0.4,
    lines: ['Barro una hoja y caen dos.', 'Las papeleras no muerden, ¿eh?', 'A las seis ya estoy en la calle.'],
  },
  camarero: {
    title: ['camarero', 'camarera'], weight: 0.9, likes: { lean: 2.2, bench: 0.8 },
    does: { lean: { fidgets: ['drink', 'listen', undefined, 'watch'] } },
    lines: ['Entro a las ocho y ya me duelen los pies.', 'Hoy hay migas de menú.', 'Salgo un momento a que me dé el aire.'],
  },
  obrero: {
    title: ['albañil', 'albañil'], weight: 0.9, likes: { lean: 1.8, view: 0.7, sweep: 0.5 },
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
const HABITS: readonly Gesture[] = ['scratch', 'watch', 'hips', 'listen', 'stretch', 'phone'];
const CARRIAGES: readonly (Gesture | undefined)[] = ['pockets', undefined, undefined, 'pockets', undefined, 'behind'];

export interface Person extends Traits {
  name: string;
  job: Job;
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
  const female = rnd() < 0.5;
  const elder = rnd() < 0.22;
  const jogger = !elder && rnd() < 0.1;
  let job: Job = elder ? 'jubilado' : 'deportista';
  if (!elder && !jogger) {
    const jobs = Object.keys(JOBS) as Job[];
    let roll = rnd() * jobs.reduce((n, j) => n + JOBS[j].weight, 0);
    job = jobs.find((j) => (roll -= JOBS[j].weight) < 0) ?? 'vecino';
  }
  const first = pick(HABITS);
  const carriage = jogger ? undefined : elder ? pick(['cane', 'behind', undefined, 'behind'] as const) : job === 'estudiante' || job === 'turista' ? pick(['straps', undefined, 'pockets'] as const) : pick(CARRIAGES);
  person = {
    brave, temper, curious, chatty, owl, pace: elder ? pace * 0.72 : pace, elder, female, jogger,
    name: pick(female ? WOMEN : MEN), job, carriage, habits: [first, pick(HABITS.filter((h) => h !== first))],
  };
  people.set(who, person);
  return person;
}

/** Copia del carácter: cada vecino puede cambiar el suyo sin tocar al original. */
export function traitsOf(who: number): Traits {
  const { brave, temper, curious, chatty, owl, pace, elder, female, jogger } = personOf(who);
  return { brave, temper, curious, chatty, owl, pace, elder, female, jogger };
}
