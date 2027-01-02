/** Las cuatro bandas de la ciudad. Son inventadas: se distinguen por el color, por cómo hablan y por cómo hacen las cosas. */
export type GangId = 'ciguenos' | 'persiana' | 'tunel' | 'nocturna';
export type AttackKind = 'robo' | 'destrozo' | 'secuestro' | 'emboscada';

export interface Gang {
  name: string;
  /** Color de la ropa de su gente y de sus zonas en el mapa. */
  tint: number;
  css: string;
  /** Quien habla por ellos. */
  voice: string;
  text: string;
  /** Lo que tienen al empezar, zona a zona. */
  home: Readonly<Record<string, number>>;
  /** Lo que les molesta que les pisen, lo que les tienta el negocio ajeno y lo que se dejan convencer, alrededor de 1. */
  temper: number;
  greed: number;
  talks: number;
  /** Cómo atacan, de lo que más a lo que menos. */
  ways: readonly AttackKind[];
  rub: string;
  threat: string;
  lines: readonly string[];
}

export const GANGS: Readonly<Record<GangId, Gang>> = {
  ciguenos: {
    name: 'Los Cigüeños', tint: 0xc23b3b, css: '#d8574f', voice: 'Campanario', text: 'Llevan toda la vida en lo alto y lo ven todo. No tienen prisa: prefieren cobrar a pelear.',
    home: { Centro: 55, 'San Francisco': 45, Moctezuma: 12 }, temper: 0.9, greed: 1.1, talks: 1.3, ways: ['destrozo', 'robo'],
    rub: 'Desde arriba se ve todo, también lo tuyo. De momento solo miramos.', threat: 'Aquí se paga por estar. O pagas, o te vas, o bajamos.',
    lines: ['Desde arriba se ve todo.', 'El nido es nuestro.', 'Tú circula, que hace aire.'],
  },
  persiana: {
    name: 'La Persiana', tint: 0x2f9a8f, css: '#3fb5a8', voice: 'Cierres', text: 'Se hacen pasar por comerciantes y casi lo son. Con ellos se puede hablar; robar, también roban.',
    home: { 'Nuevo Cáceres': 45, 'El Perú': 50, 'El Junquillo': 20 }, temper: 0.8, greed: 1.3, talks: 1.5, ways: ['robo', 'emboscada'],
    rub: 'Nos salen clientes que dicen que ya compran. Curioso, ¿no?', threat: 'Nos estás costando dinero. Vamos a arreglarlo por las buenas o a bajarte la persiana.',
    lines: ['Hoy cerramos pronto.', 'Si vienes a comprar, pregunta.', 'Todo tiene un precio.'],
  },
  tunel: {
    name: 'Los del Túnel', tint: 0xd08a1e, css: '#e5a03a', voice: 'Bocamina', text: 'Entran de golpe, rompen y se van. Lo de hablar se les da mal.',
    home: { Capellanías: 55, Cabezarrubia: 45, 'Charca Musia': 25 }, temper: 1.4, greed: 0.9, talks: 0.6, ways: ['destrozo', 'secuestro', 'robo'],
    rub: 'Te hemos visto por lo nuestro. Una vez, vale.', threat: 'Se acabó. Esto es nuestro, y vamos a por ti.',
    lines: ['¿Te has perdido?', 'Por aquí no se pasa.', 'Ni se te ocurra mirar.'],
  },
  nocturna: {
    name: 'Nocturna', tint: 0x7a4fb0, css: '#9a72d0', voice: 'Búho', text: 'Solo se los ve cuando quieren. Siguen a la gente, esperan y se llevan lo que lleve encima.',
    home: { Mejostilla: 50, Campus: 50, 'Las Delicias': 35, Centro: 10 }, temper: 1.1, greed: 1, talks: 0.9, ways: ['emboscada', 'secuestro', 'robo'],
    rub: 'Sabemos a qué hora sales. Y por dónde vuelves.', threat: 'Has entrado donde no debías. Mira bien a tu espalda.',
    lines: ['La noche es larga.', 'Te hemos oído llegar.', 'Shhh.'],
  },
};
export const GANG_IDS = Object.keys(GANGS) as GangId[];
