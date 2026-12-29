import type { Outfit } from '../../render/outfit';
import { isBike, isPolice, type CarKind } from '../carModels';
import type { Nature } from '../life';
import type { Guise } from './perception';

/**
 * Pilar 4: interacción social. Qué le parece a la gente cómo va el jugador, de
 * qué se habla en un corrillo y cuándo se junta uno. El grupo en sí es un
 * `Party` como los demás: aquí se decide el motivo y la conversación.
 */
export type Style = 'elegante' | 'cuero' | 'camuflaje' | 'deporte' | 'chillon' | 'tapado' | 'normal';
export type RideClass = 'lujo' | 'deportivo' | 'clasico' | 'moto' | 'policia' | 'autobus' | 'destrozado' | 'normal';

/** Cómo va el jugador: lo que se ve de él y lo que se le reconocería. */
export interface PlayerLook extends Guise {
  style: Style;
  rideClass: RideClass | null;
}

const LUXURY: ReadonlySet<CarKind> = new Set(['limousine', 'hypercar', 'grandtour', 'turbo', 'novanta', 'vendaval', 'bastion', 'pimienta']);
const SPORT: ReadonlySet<CarKind> = new Set(['coupe', 'muscle', 'british']);
const OLD: ReadonlySet<CarKind> = new Set(['classic', 'bubble', 'sixties', 'retro', 'cafe']);

/** Lo llamativo que es un color: gris, 0; rojo de semáforo, 1. */
const vivid = (hex: number): number => {
  const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
};

export function styleOf(o: Outfit): Style {
  if ((o.cap ?? o.beanie ?? o.hat) !== undefined && o.glasses === 'sun') return 'tapado';
  if (o.pattern?.kind === 'camo') return 'camuflaje';
  if (o.vest !== undefined || o.jacket === 0xd8ccb0) return 'elegante';
  if (o.jacket !== undefined && vivid(o.jacket) < 0.08 && o.jacket < 0x404040) return 'cuero';
  if (o.shorts && o.shortSleeves) return 'deporte';
  return vivid(o.jacket ?? o.shirt ?? 0) > 0.42 || o.pattern?.kind === 'dots' ? 'chillon' : 'normal';
}

export function rideClassOf(kind: CarKind, health = 100): RideClass {
  if (health < 45) return 'destrozado';
  if (isPolice(kind)) return 'policia';
  if (kind === 'bus') return 'autobus';
  if (LUXURY.has(kind)) return 'lujo';
  if (OLD.has(kind)) return 'clasico';
  if (SPORT.has(kind)) return 'deportivo';
  return isBike(kind) ? 'moto' : 'normal';
}

export interface Judge {
  nature: Nature;
  curiosity: number;
  courage: number;
  elder: boolean;
  young: boolean;
}

export interface Impression {
  /** Admira, se burla o desconfía. */
  view: 'admire' | 'mock' | 'wary';
  lines: readonly string[];
  /** Le saca una foto. */
  photo: boolean;
}

type Views = Partial<Record<Impression['view'], readonly string[]>>;
const CLOTHES: Record<Style, Views> = {
  elegante: { admire: ['Qué percha, oiga.', 'Así da gusto, bien vestido.', 'Ese viene de boda.'], mock: ['¿Y ese? Ni que fuera domingo.'] },
  cuero: { admire: ['Bonita cazadora.', 'Esa cazadora la quiero yo.'], wary: ['Con esa pinta, yo cruzo.'], mock: ['Le falta la moto.'] },
  camuflaje: { mock: ['¿Se va de montería?', 'Pues se le ve perfectamente.'], wary: ['¿Y ese, de camuflaje por la calle?'] },
  deporte: { admire: ['Así me gusta, haciendo piernas.'], mock: ['Va fresquito, ¿eh?', 'A este no le da frío nada.'] },
  chillon: { admire: ['¡Vaya color! Me gusta.', 'Eso es alegría.'], mock: ['A ese se le ve desde Trujillo.', 'Baja el brillo, hombre.'] },
  tapado: { wary: ['Gorra y gafas… ese no quiere que lo vean.', 'No me fío de quien se tapa la cara.'], mock: ['Se cree famoso.'] },
  normal: {},
};
const RIDES: Record<RideClass, Views> = {
  lujo: { admire: ['¡Madre mía, qué máquina!', 'Eso vale más que mi piso.', '¿Me dejas darle una vuelta?'], mock: ['Mucho coche y poco sitio para aparcar.', 'Con lo que cuesta ese, yo me jubilo.'] },
  deportivo: { admire: ['Cómo suena eso.', 'Bonito bicho.'], mock: ['Aquí, con estas calles. Para qué.'] },
  clasico: { admire: ['¡Mi padre tenía uno igual!', 'Ese sí es un coche.', 'De esos ya no se ven.'] },
  moto: { admire: ['Qué moto más guapa.'], wary: ['A ver si vas a correr con eso por aquí.'] },
  policia: { wary: ['¿Ese no es un coche de la policía?', 'Ese no lleva uniforme, ¿eh?'] },
  autobus: { wary: ['¿Y el conductor de siempre?'], mock: ['¿Este para en la Cruz?'] },
  destrozado: { mock: ['A ese coche le faltan cachos.', '¿Eso pasa la ITV?'], wary: ['Ese viene de darse un buen golpe.'] },
  normal: {},
};

/** Hacia dónde tira cada temperamento cuando juzga a otro. */
const BIAS: Partial<Record<Nature, Impression['view']>> = { alegre: 'admire', generoso: 'admire', sonador: 'admire', presumido: 'admire', grunon: 'mock', cotilla: 'mock', nervioso: 'wary', timido: 'wary' };

/** Lo que piensa alguien de cómo va el jugador, o `null` si no le llama la atención. */
export function impressionOf(look: PlayerLook, by: Judge, luck: number): Impression | null {
  const views = look.rideClass ? RIDES[look.rideClass] : CLOTHES[look.style];
  const open = Object.keys(views) as Impression['view'][];
  if (open.length === 0) return null;
  let bias = BIAS[by.nature];
  // A la gente mayor le gusta lo clásico; a la joven, lo que corre.
  if ((by.elder && look.rideClass === 'clasico') || (by.young && (look.rideClass === 'lujo' || look.rideClass === 'deportivo'))) bias = 'admire';
  const view = bias && open.includes(bias) ? bias : open[Math.floor(luck * open.length) % open.length]!;
  return { view, lines: views[view]!, photo: view === 'admire' && by.curiosity > 0.6 && (look.rideClass === 'lujo' || look.rideClass === 'clasico') };
}

// -------------------------------------------------------------------- corrillos

/** Las frases pares las dice quien abre el tema; las impares, los demás por turno. */
export const AFTERMATH: readonly (readonly string[])[] = [
  ['¿Estáis todos bien?', 'Sí, pero vaya susto.', 'Yo lo he visto desde aquí mismo.', '¿Y ha venido la policía?', 'Estarán de camino.', 'Pues yo de aquí no me muevo sin compañía.'],
  ['¿Qué ha pasado?', 'No sé, ha sido un momento.', 'Yo estaba de espaldas.', 'Lo he oído desde la otra acera.', 'Esto no puede ser.', 'Menos mal que no había niños.'],
  ['Me tiembla todo.', 'Siéntate un poco.', 'Ya se me pasa.', 'Respira, respira hondo.'],
];
export const CIRCLE: readonly (readonly string[])[] = [
  ['¡Hombre, si estáis todos!', 'Falta gente, falta.', '¿Y qué hacemos?', 'De momento, criticar.', 'Eso se nos da bien.', 'Pues empiezo yo.'],
  ['¿Quién se apunta a unas migas el domingo?', 'Yo llevo el vino.', '¿Y tú?', 'Yo llevo hambre.', 'Como siempre.', 'Alguien tiene que comérselas.'],
  ['¿Habéis visto las obras de la avenida?', '¿Otra vez?', 'Otra vez.', 'Ya les pusieron nombre a los conos.', 'Pues duran más que el asfalto.'],
  ['El sábado hay música en la plaza.', '¿De la que se oye o de la que se sufre?', 'De la que se baila.', 'Entonces voy a mirar.', 'Tú, a mirar. Ya.'],
  ['Me han dicho que cierran el quiosco.', '¡No me digas!', 'Se jubila.', '¿Y ahora quién me guarda el periódico?', 'Te tocará leer los carteles.'],
];
export const RIDE_TALK: readonly (readonly string[])[] = [
  ['¡Mirad qué coche!', '¿Eso es de aquí?', 'De aquí no es, seguro.', '¿Cuánto correrá?', 'Más que tú seguro.', 'Hazme una foto con él.'],
  ['Uno así quería yo.', 'Y yo dos.', '¿Y dónde lo aparcas?', 'En el salón, si hace falta.'],
];

/** Un corrillo que ya sabe quién fue: lo cuenta con pelos y señales. */
export const accusation = (guise: Guise, deed: string): readonly string[] => [`El que buscan ${deed}.`, '¿Y cómo era?', `Iba con ${guise.text}.`, 'Pues ojo avizor.', 'Si lo veis, a llamar.', 'Descuida.'];
