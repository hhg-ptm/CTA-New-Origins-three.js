import { mulberry32 } from '../core/rng';
import type { Mood } from '../core/expression';
import type { Gesture } from '../core/gesture';
import { personOf, type Person } from './persona';
import type { SpotKind } from './places';

/**
 * La vida de cada vecino: temperamento, familia, aficiones, lo que le ronda la
 * cabeza y a quién conoce. Todo sale de su número, así que el mismo número es
 * siempre la misma persona, y la ciudad es un censo cerrado: a quien se ve hoy en
 * una calle se le vuelve a ver otro día por allí.
 */
export type Nature = 'alegre' | 'grunon' | 'timido' | 'cotilla' | 'sonador' | 'nervioso' | 'generoso' | 'presumido' | 'tranquilo' | 'melancolico';

type Lines = readonly string[];
interface NatureDef {
  title: readonly [string, string];
  /** Humor con el que se levanta, de −1 a 1. */
  humor: number;
  /** Cara que pone cuando está a lo suyo, si el humor acompaña. */
  mood?: Mood;
  /** Manías que prefiere a las comunes. */
  habits: readonly Gesture[];
  /** Multiplica lo que apetece cada cosa. */
  likes: Partial<Record<SpotKind | 'stroll' | 'phone' | 'talk' | 'party', number>>;
  pace: number;
  /** Se presenta, reacciona a lo que le cuentan, se despide y piensa en alto. */
  meets: Lines;
  reacts: Lines;
  bye: Lines;
  mutters: Lines;
}

export const NATURES: Record<Nature, NatureDef> = {
  alegre: {
    title: ['alegre', 'alegre'], humor: 0.6, mood: 'amused', habits: ['stretch', 'comb', 'watch'], likes: { talk: 1.4, party: 1.4, bench: 0.8 }, pace: 1.04,
    meets: ['¡Un placer, de verdad!', '¡Ya era hora de ponernos nombre!'],
    reacts: ['¡Eso hay que celebrarlo!', '¡Qué bueno!', 'Verás como sale bien.', '¡Así me gusta!'],
    bye: ['¡Venga, un abrazo!', '¡A pasarlo bien!'],
    mutters: ['♪ La, la, laaa… ♪', 'Hoy va a ser un buen día.', 'Qué gusto de calle, oye.', 'Con este cielo, ¿quién se queda en casa?'],
  },
  grunon: {
    title: ['gruñón', 'gruñona'], humor: -0.45, mood: 'annoyed', habits: ['hips', 'neck', 'watch'], likes: { talk: 0.6, bench: 1.2, party: 0.7, phone: 0.6 }, pace: 1,
    meets: ['Ya que insiste.', 'Y no me haga repetirlo.'],
    reacts: ['Eso te pasa por hacer caso.', 'Ya te lo dije yo.', 'Pues vaya.', 'Todo va a peor, hazme caso.'],
    bye: ['Hala, a otra cosa.', 'Bueno, que se me enfría la comida.'],
    mutters: ['Otra baldosa suelta. Y nadie la arregla.', 'Cada día hay más ruido.', 'En mis tiempos esto no pasaba.', 'Ni un banco a la sombra, oye.'],
  },
  timido: {
    title: ['de pocas palabras', 'de pocas palabras'], humor: 0, habits: ['scratch', 'chin', 'phone'], likes: { talk: 0.4, party: 0.5, phone: 1.5, view: 1.4, lean: 1.3 }, pace: 1,
    meets: ['Eh… hola.', 'Perdone, hablo poco.'],
    reacts: ['Ah… vaya.', 'Claro, claro.', 'Pues… me alegro.', 'No sé qué decirte.'],
    bye: ['Bueno… adiós.', 'Yo… me voy ya.'],
    mutters: ['¿Me habrá oído? Qué vergüenza.', 'Tenía que haberle dicho algo.', 'Mejor voy por la otra acera.', 'Otro día la saludo. Otro día.'],
  },
  cotilla: {
    title: ['de los que se enteran de todo', 'de las que se enteran de todo'], humor: 0.25, mood: 'amused', habits: ['watch', 'listen'], likes: { talk: 2, window: 1.5, bench: 1.3, lean: 1.3 }, pace: 0.94,
    meets: ['Yo a usted ya lo tenía visto, ¿eh?', 'Aquí me conocen todos.'],
    reacts: ['¡No me digas! ¿Y luego?', 'Eso ya me lo habían contado.', '¡Cuenta, cuenta!', 'De esto, ni una palabra a nadie.'],
    bye: ['Luego me lo cuentas todo.', 'Yo no he dicho nada, ¿eh?'],
    mutters: ['¿Y ese? ¿De quién será?', 'Uy, la persiana del segundo otra vez bajada.', 'Ahí pasa algo, te lo digo yo.', 'Esos dos no venían juntos ayer.'],
  },
  sonador: {
    title: ['en las nubes', 'en las nubes'], humor: 0.3, habits: ['listen', 'chin', 'yawn'], likes: { view: 2.4, stroll: 1.3, bench: 1.2, counter: 0.6 }, pace: 0.9,
    meets: ['¿Eh? Ah, sí, perdone.', 'Estaba pensando en otra cosa.'],
    reacts: ['Es como de novela.', 'Yo lo pintaría en azul.', 'Qué bonito, si lo piensas.', '¿Te imaginas?'],
    bye: ['Me voy, que se me va la luz.', 'Nos vemos… ¿hoy qué día es?'],
    mutters: ['Esa nube parece una cigüeña.', '¿Quién viviría aquí hace mil años?', 'Un día me voy en tren sin mirar adónde.', '¿A qué venía yo por aquí?'],
  },
  nervioso: {
    title: ['un manojo de nervios', 'un manojo de nervios'], humor: -0.1, mood: 'worried', habits: ['phone', 'cuff', 'scratch'], likes: { stroll: 1.4, bench: 0.6, phone: 1.6, lean: 0.7 }, pace: 1.14,
    meets: ['Hola, sí, dígame, ¿pasa algo?', 'Rápido, que voy tarde.'],
    reacts: ['¿Y no será grave?', '¡Ay, no me asustes!', 'Yo no habría dormido.', '¿Lo has mirado bien? ¿Seguro?'],
    bye: ['¡Que no llego, que no llego!', 'Me voy, que he dejado algo al fuego.'],
    mutters: ['¿He cerrado la puerta? He cerrado la puerta.', 'Las llaves, el móvil, la cartera… vale.', 'Voy tarde. Voy tardísimo.', '¿Eso ha sido una sirena?'],
  },
  generoso: {
    title: ['de buen corazón', 'de buen corazón'], humor: 0.4, mood: 'amused', habits: ['watch', 'listen'], likes: { talk: 1.3, party: 1.2, shop: 1.3 }, pace: 0.98,
    meets: ['Para lo que necesite, ya sabe.', 'Aquí tiene un vecino.'],
    reacts: ['Si necesitas algo, me llamas.', 'Eso lo arreglamos entre todos.', 'Te llevo yo, no se hable más.', 'Cuánto me alegro por ti.'],
    bye: ['Cuídate mucho.', 'Dale recuerdos a los tuyos.'],
    mutters: ['Le llevo unas naranjas a la del bajo, que está sola.', 'A ver si hoy come caliente ese hombre.', 'Mañana ayudo con la mudanza.', 'Hoy por ti, mañana por mí.'],
  },
  presumido: {
    title: ['de los que van de punta en blanco', 'de las que van de punta en blanco'], humor: 0.35, habits: ['comb', 'cuff', 'tug', 'phone'], likes: { window: 2.4, party: 1.2, phone: 1.4, sweep: 0.2 }, pace: 1.02,
    meets: ['Seguro que ya ha oído hablar de mí.', 'Un placer. Para usted, digo.'],
    reacts: ['A mí eso me salió a la primera.', 'Yo conozco al dueño, si quieres.', 'Bueno, no todos podemos.', 'Pues a mí me dieron un premio.'],
    bye: ['Te dejo, que me esperan.', 'Me voy, tengo una agenda…'],
    mutters: ['Este escaparate me hace buena figura.', 'Zapatos nuevos. Y se nota.', 'Hoy me han mirado tres. Cuatro.', 'Ese corte de pelo no se lo pone cualquiera.'],
  },
  tranquilo: {
    title: ['muy tranquilo', 'muy tranquila'], humor: 0.2, habits: ['stretch', 'yawn', 'listen'], likes: { bench: 1.7, lean: 1.4, view: 1.3, stroll: 0.8 }, pace: 0.86,
    meets: ['Sin prisa, que hay tiempo.', 'Mucho gusto, hombre.'],
    reacts: ['Pues tampoco es para tanto.', 'Ya se arreglará.', 'Poco a poco.', 'Eso, con una siesta, se pasa.'],
    bye: ['Hale, con calma.', 'Ya nos veremos por ahí.'],
    mutters: ['Aquí se está bien.', 'Lo que no se haga hoy, mañana.', 'Qué airecito más bueno corre.', 'Una siestecita y como nuevo.'],
  },
  melancolico: {
    title: ['de los que echan de menos', 'de las que echan de menos'], humor: -0.35, mood: 'sad', habits: ['listen', 'watch'], likes: { view: 1.8, bench: 1.6, talk: 0.7, party: 0.5 }, pace: 0.88,
    meets: ['Gracias por pararse a hablar.', 'Hacía tiempo que no me preguntaban el nombre.'],
    reacts: ['Aprovéchalo, que se pasa volando.', 'Eso me recuerda a mi padre.', 'Ojalá, de verdad.', 'Antes nos veíamos más, ¿eh?'],
    bye: ['No te olvides de llamar.', 'Bueno… a ver si nos vemos más.'],
    mutters: ['Aquí había una librería. Qué pena.', 'En ese banco nos conocimos.', 'Hoy hace años ya…', 'Qué callada está la calle.'],
  },
};

/** Algo que le está pasando: se lo cuenta por entregas al jugador y sus amigos le preguntan por ello. */
interface Story {
  fits(p: Person, age: number): boolean;
  /** Cómo le preguntan los suyos y lo que contesta. */
  ask: string;
  answer: string;
  told: Lines;
}

const adult = (_: Person, age: number): boolean => age >= 26 && age < 66;
const STORIES: readonly Story[] = [
  { fits: (p) => p.elder, ask: '¿Y tu nieta, la de Alemania?', answer: 'Viene en agosto. Cuento los días.', told: ['Mi nieta vive en Alemania. Enfermera, ¿eh?', 'Hablamos los domingos por la pantallita esa.', 'Ha dicho que viene en agosto. Ya le tengo la cama hecha.', 'Me ha mandado una foto con la nieve hasta aquí. Mírela.'] },
  { fits: (p) => p.elder, ask: '¿Cómo va esa rodilla?', answer: 'Dando guerra, pero ando.', told: ['La rodilla, que ya tiene sus años. Los mismos que yo.', 'El médico dice que ande. Pues ando.', 'Antes subía a la Montaña sin parar. Ahora paro cuatro veces.', 'Ayer solo paré tres. Se lo voy a decir al médico.'] },
  { fits: (p) => p.elder, ask: '¿Quién ganó ayer al dominó?', answer: 'Yo, pero dicen que hice trampas.', told: ['Por las tardes, dominó. Es sagrado.', 'El Fermín hace señas, y no lo reconoce.', 'Le gané tres seguidas y no me habla.', 'Ya me habla. Quiere la revancha.'] },
  { fits: (p) => p.elder, ask: '¿Sigues con el huerto?', answer: 'Los tomates, este año, de concurso.', told: ['Tengo un huertecillo junto a la Ribera.', 'Los pájaros se comen la mitad. Yo, la otra.', 'Este año los tomates vienen gordos como puños.', 'La próxima vez le traigo uno, de verdad.'] },
  { fits: adult, ask: '¿Cómo está tu madre?', answer: 'Mejor, ya sale a la calle.', told: ['Vengo de ver a mi madre. La operaron el lunes.', 'Está mejor, pero no hay quien la tenga quieta.', 'Ayer la pillé subida a una silla, limpiando.', 'Ya la han dado de alta. Menos mal, de verdad.'] },
  { fits: adult, ask: '¿Te han dicho algo del trabajo?', answer: 'El jueves tengo otra entrevista.', told: ['Estoy buscando otra cosa. Lo mío se acaba en junio.', 'He echado cuarenta currículos. Han contestado dos.', 'El jueves tengo entrevista. No se lo diga a nadie.', '¡Me han cogido! Empiezo el lunes. No me lo creo.'] },
  { fits: adult, ask: '¿Acabasteis la obra de casa?', answer: 'Llevamos tres meses sin cocina.', told: ['Estamos de obra. Dijeron dos semanas.', 'Van tres meses. Cocino en el baño, no le digo más.', 'Han encontrado un muro antiguo. Ahora, a esperar permiso.', 'Ya tenemos cocina. Torcida, pero cocina.'] },
  { fits: adult, ask: '¿Y los niños?', answer: 'Creciendo. Y comiendo.', told: ['Tengo dos fieras en casa. Hoy es mi rato de silencio.', 'El pequeño ha pintado la pared. De verde.', 'Al final la hemos dejado verde. Queda bien.', 'Dice que de mayor quiere ser cigüeña. A ver quién se lo explica.'] },
  { fits: (p, age) => adult(p, age) || p.job === 'artista', ask: '¿Has vuelto a tocar?', answer: 'El sábado, con los de siempre.', told: ['De joven tuve un grupo. Tocábamos fatal.', 'He desempolvado el bajo. Los vecinos, encantados. No.', 'Nos hemos juntado otra vez los cuatro. Con canas.', 'El sábado tocamos en un bar. Vendrán doce. Doce.'] },
  { fits: (_, age) => age >= 24 && age < 60, ask: '¿La has llamado ya?', answer: 'Mañana. Mañana sin falta.', told: ['He conocido a alguien. En la cola del súper, fíjese.', 'Tengo su número desde el martes. Y no llamo.', 'La he llamado. He colgado. Me ha llamado ella.', 'Cenamos el viernes. ¿Esta camisa va bien?'] },
  { fits: (p, age) => p.job === 'estudiante' || age < 27, ask: '¿Qué tal el examen?', answer: 'Mejor no hablemos de eso.', told: ['Me quedan tres asignaturas. Bueno, cuatro.', 'He hecho un plan de estudio precioso. No lo he seguido.', 'He aprobado una. ¡Con un cinco pelado!', 'Dos fuera. A este paso acabo antes que las obras.'] },
  { fits: (p, age) => p.job === 'estudiante' || age < 27, ask: '¿Ya tienes piso?', answer: 'Una habitación sin ventana, pero barata.', told: ['Busco habitación. Una pedía aval, nómina y fe.', 'He visto una con la ducha en la cocina.', 'Somos cinco para un baño. Hay turnos por escrito.', 'Hemos adoptado un gato. Ahora son seis para el baño.'] },
  { fits: (p) => p.job === 'turista', ask: '¿Qué toca ver hoy?', answer: 'La muralla otra vez. Con otra luz.', told: ['Vinimos para un día y llevamos cuatro.', 'Ayer cené torta del Casar. He llorado un poco.', 'He subido a la torre de Bujaco. Tres veces.', 'Estoy mirando pisos aquí. Mi pareja aún no lo sabe.'] },
  { fits: (p) => p.job === 'artista' || p.job === 'turista', ask: '¿Y ese cuadro?', answer: 'Me falta el cielo. Siempre el cielo.', told: ['Pinto la Plaza Mayor desde hace seis años. La misma.', 'Siempre me falla el cielo.', 'Alguien me ha ofrecido dinero por él. Sin acabar.', 'Le dije que no. ¿Qué haría yo con las tardes?'] },
  { fits: (p) => p.jogger || p.job === 'cartero', ask: '¿Te apuntas a la carrera?', answer: 'Ya tengo dorsal: el 214.', told: ['Entreno para la media maratón.', 'Ayer, veinte kilómetros. Hoy, veinte agujetas.', 'Me he apuntado. Dorsal 214. Ya no hay vuelta atrás.', 'Mi objetivo es acabar. Y que no me adelante el del carrito.'] },
  { fits: (p, age) => p.job === 'camarero' || p.job === 'obrero' || age > 40, ask: '¿Montas el bar o no?', answer: 'Estoy con los papeles. Despacito.', told: ['Quiero montar algo mío. Un bar pequeño, con cuatro mesas.', 'He visto un local. Tiene goteras, pero tiene alma.', 'El banco dice que me lo piense. Llevo diez años pensándolo.', 'He firmado. Que sea lo que Dios quiera. ¡Está usted invitado!'] },
  { fits: () => true, ask: '¿Apareció el gato?', answer: 'Volvió solo, a los tres días.', told: ['¿No habrá visto un gato gris? Se me ha escapado.', 'He puesto carteles por toda la calle.', '¡Ha vuelto! Solo, y más gordo. Alguien le daba de comer.', 'Ahora sale y entra cuando quiere. Manda él.'] },
  { fits: () => true, ask: '¿Te tocó algo en la lotería?', answer: 'Lo jugado. O sea, nada.', told: ['Juego siempre el mismo número. Desde hace quince años.', 'Si me toca, me compro una casa con patio. En la parte antigua.', 'Un día no lo jugué. Salió terminado en siete. El mío es en ocho.', 'Me han tocado cinco euros. Los he invertido en otro décimo.'] },
];

/** Aficiones, tal como se piensan en alto. */
const HOBBIES: readonly (readonly [string, Lines])[] = [
  ['las cigüeñas', ['Hay un nido nuevo en la torre. Van once.', 'Mira cómo planea esa.']],
  ['la cocina', ['Hoy hago migas. Con su torrezno.', 'Me falta pimentón. Del bueno, de la Vera.']],
  ['el ajedrez', ['Alfil a cinco… no, ahí me come la dama.', 'Tenía que haber movido el caballo.']],
  ['las novelas de misterio', ['Ha sido el jardinero. Seguro. O el médico.', 'Un capítulo más y me acuesto, dije.']],
  ['el flamenco', ['♪ Ay, que me voy… ♪', 'Ese compás lo llevo yo en el pie.']],
  ['las plantas', ['A esos geranios les falta agua.', 'Tengo once macetas y quiero otra.']],
  ['la fotografía', ['Con esta luz, un retrato. Qué pena la cámara.', 'Ese balcón merece una foto.']],
  ['la historia', ['Ese sillar es romano, y nadie lo mira.', 'Por esta calle entraban los carros.']],
  ['los coches viejos', ['Ese motor suena a correa. Te lo digo yo.', 'Como los de antes, ninguno.']],
  ['el fútbol', ['El domingo ganamos. Tenemos que ganar.', 'Eso fue penalti aquí y en Badajoz.']],
  ['el punto', ['Me falta una manga y es del nieto.', 'Dos del derecho, uno del revés…']],
  ['el senderismo', ['El sábado, a los Barruecos.', 'Con estas botas llego hasta Portugal.']],
];

const BARRIOS = ['San Blas', 'Peña del Cura', 'La Madrila', 'San Francisco', 'Moctezuma', 'Llopis Ivorra', 'el centro', 'intramuros', 'Aldea Moret', 'Nuevo Cáceres'] as const;
const SURNAMES = ['Borrega', 'Holgado', 'Pulido', 'Cordero', 'Rebollo', 'Barriga', 'Durán', 'Solano', 'Carrasco', 'Moreno', 'Galán', 'Rey', 'Polo', 'Bravo', 'Cancho', 'Mogollón', 'Tovar', 'Rosado', 'Leal', 'Paredes', 'Caballero', 'Encinas', 'Palomino', 'Jaraíz'] as const;
const DOGS = ['Trufa', 'Bolo', 'Canela', 'Lope', 'Migas', 'Nuca', 'Rufo', 'Perdiz'] as const;

export interface Life {
  surname: string;
  age: number;
  barrio: string;
  nature: Nature;
  /** Con quién vive. */
  home: string;
  hobby: string;
  hobbyLines: Lines;
  story: Story;
  /** Nombre del perro, si tiene. */
  dog: string | null;
  /** Ratos del día en que anda por la calle. */
  out: readonly (readonly [number, number])[];
}

/** Rasgos que tiran de cada temperamento. */
function natureOf(p: Person, rnd: () => number): Nature {
  const pull: Record<Nature, number> = {
    alegre: p.chatty * 0.8 + (1 - p.temper) * 0.5, grunon: p.temper * 1.1 + (p.elder ? 0.25 : 0), timido: (1 - p.chatty) * 0.8 + (1 - p.brave) * 0.4, cotilla: p.curious * 0.7 + p.chatty * 0.6,
    sonador: p.curious * 0.6 + (1 - p.brave) * 0.4 + (p.job === 'artista' ? 0.5 : 0), nervioso: (1 - p.brave) * 0.7 + p.temper * 0.4, generoso: p.brave * 0.6 + (1 - p.temper) * 0.6, presumido: p.brave * 0.6 + p.temper * 0.4 + 0.1,
    tranquilo: (1 - p.temper) * 0.7 + (1 - p.curious) * 0.5, melancolico: (1 - p.chatty) * 0.6 + (p.elder ? 0.5 : 0.2),
  };
  let best: Nature = 'tranquilo';
  let most = -1;
  for (const n of Object.keys(pull) as Nature[]) {
    const score = pull[n] + rnd() * 0.7;
    if (score > most) [best, most] = [n, score];
  }
  return best;
}

const lives = new Map<number, Life>();

export function lifeOf(who: number): Life {
  let life = lives.get(who);
  if (life) return life;
  const p = personOf(who);
  const rnd = mulberry32(who * 5381 + 97);
  rnd();
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const age = p.elder ? 66 + Math.floor(rnd() * 21) : p.job === 'estudiante' ? 18 + Math.floor(rnd() * 8) : 25 + Math.floor(rnd() * 39);
  const mate = p.female ? 'su marido' : 'su mujer';
  const home = p.elder ? pick([`con ${mate}`, 'sin compañía desde hace años', 'con su hija', `con ${mate} y un canario`])
    : p.job === 'estudiante' ? pick(['en un piso compartido', 'con sus padres', 'en una residencia']) : p.job === 'turista' ? 'en un hotel, de paso' : pick([`con ${mate} y dos hijos`, 'con su pareja', 'en un piso pequeño', 'con su madre', 'con su gato']);
  const [hobby, hobbyLines] = pick(HOBBIES);
  const out: [number, number][] = p.elder ? [[9, 13.8], [17.5, 21.5]] : p.job === 'estudiante' ? [[10, 15], [17.5, 26]] : p.job === 'turista' ? [[9.5, 23.5]] : p.jogger ? [[7, 10.5], [18.5, 22]] : [[7.5, 10], [13, 16.5], [18, 22.5]];
  if (p.owl) out.push([21, 27]);
  life = {
    surname: pick(SURNAMES), age, barrio: BARRIOS[Math.floor(blockOf(who) * 7) % BARRIOS.length]!, nature: natureOf(p, rnd), home, hobby, hobbyLines,
    story: pick(STORIES.filter((s) => s.fits(p, age))), dog: p.job !== 'turista' && !p.service && rnd() < 0.17 ? pick(DOGS) : null, out,
  };
  lives.set(who, life);
  return life;
}

export const isOut = (who: number, hour: number): boolean => lifeOf(who).out.some(([from, to]) => (hour >= from && hour < to) || hour + 24 < to);

// -------------------------------------------------------------------- vecindad

/** Vecinos censados: los números de `FIRST` en adelante. */
export const TOWN = { first: 1001, size: 640 } as const;
export const inTown = (who: number): boolean => who >= TOWN.first && who < TOWN.first + TOWN.size;
/** Los del mismo portal van de ocho en ocho. */
const BLOCK = 8;
const blockOf = (who: number): number => Math.floor((who - TOWN.first) / BLOCK);
const dice = (a: number, b: number): number => mulberry32(Math.min(a, b) * 9176 + Math.max(a, b) * 131)();

/** Punto de la ciudad, de 0 a 1 en cada eje, alrededor del que hace su vida. */
export function hauntOf(who: number): readonly [number, number] {
  const rnd = mulberry32(blockOf(who) * 7717 + 5);
  rnd();
  return [rnd(), rnd()];
}

export type Bond = 'pareja' | 'familia' | 'amigos' | 'vecinos' | 'renidos';

/** Lo que une a dos vecinos, si se conocen. Vale lo mismo en los dos sentidos. */
export function bondOf(a: number, b: number): Bond | null {
  if (a === b || !inTown(a) || !inTown(b)) return null;
  const roll = dice(a, b);
  if (blockOf(a) !== blockOf(b)) return roll < 0.05 ? 'amigos' : roll > 0.985 ? 'renidos' : null;
  const [x, y] = [lifeOf(a), lifeOf(b)];
  if (Math.abs(a - b) === 1 && (Math.min(a, b) - TOWN.first) % 2 === 0 && roll < 0.75) {
    const years = Math.abs(x.age - y.age);
    if (years < 14 && Math.min(x.age, y.age) > 20) return 'pareja';
    if (years > 18) return 'familia';
  }
  return roll < 0.5 ? 'amigos' : roll > 0.92 ? 'renidos' : 'vecinos';
}

/** Lo que recuerda del jugador entre una vez y otra. */
export interface Memory {
  rapport: number;
  met: boolean;
  grudge: number;
  /** Entregas de su historia que ya ha contado. */
  told: number;
  /** Le hizo daño o le robó. */
  wronged: boolean;
  /** Miedo que le tenía al perderlo de vista, en segundos, y cuándo fue. */
  fear: number;
  at: number;
}

/** Quién es, para quien ya se ha presentado; cada vez se sabe un poco más. */
export function portrait(who: number, told: number): string {
  const { name, job, female, service } = personOf(who);
  const { surname, age, barrio, nature, home, hobby } = lifeOf(who);
  const parts = [`${name} ${surname}, ${age} años, ${NATURES[nature].title[female ? 1 : 0]}.`];
  if (!service && job !== 'turista') parts.push(`${told > 0 ? `Vive en ${barrio} ${home}` : `Vive en ${barrio}`}.`);
  else if (job === 'turista') parts.push('Está de visita.');
  if (told > 1) parts.push(`Le gusta${/^l[ao]s /.test(hobby) ? 'n' : ''} mucho ${hobby}.`);
  return parts.join(' ');
}

// ---------------------------------------------------------------- recados

export interface Errand {
  why: Lines;
  after: Lines;
  /** Sale con bolsa. */
  bag?: boolean;
  seconds: readonly [number, number];
}
const EATS: Errand = { why: ['Me tomo algo y sigo.', 'Tengo un hambre…', 'Un ratito sentado, que me lo he ganado.'], after: ['Qué a gusto me he quedado.', 'He comido de más. Otra vez.', 'Aquí siempre ponen buen aperitivo.'], seconds: [24, 50] };
const TRIFLE: Errand = { why: ['Voy a mirar una cosa. Solo mirar.', 'A ver si tienen lo que busco.', 'Necesito un regalo y no se me ocurre nada.'], after: ['Iba a mirar… y he comprado.', 'Le va a encantar. O eso espero.', 'Qué caro está todo.'], bag: true, seconds: [12, 24] };
const PAPERS: Errand = { why: ['Papeleo. Qué pereza.', 'A ver si hoy hay menos cola.', 'Me falta un papel. Siempre falta un papel.'], after: ['«Vuelva usted mañana», me dicen.', 'Resuelto. Milagro.', 'Tres ventanillas para una firma.'], seconds: [14, 28] };
/** Recado de cada clase de negocio; lo que no está es un capricho. */
const ERRANDS: Record<string, Errand> = {
  bakery: { why: ['A por el pan, antes de que se acabe.', 'Una barra bien tostada.'], after: ['Calentito todavía. Este no llega entero.', 'Me he comido el pico. Como siempre.'], bag: true, seconds: [9, 16] },
  pastry: { why: ['Hoy es santo: unos pasteles.', 'Un capricho, que es viernes. O casi.'], after: ['Media docena. Bueno, una entera.', 'Que nadie mire cuántos llevo.'], bag: true, seconds: [9, 18] },
  super: { why: ['Leche, huevos, detergente… y algo más había.', 'La nevera está dando eco.', 'Entro a por una cosa. Una.'], after: ['Se me ha olvidado la leche. ¡La leche!', 'Entré a por una cosa y salgo con doce.', 'Cómo pesa esto, madre mía.'], bag: true, seconds: [16, 32] },
  pharmacy: { why: ['A por las pastillas de mi madre.', 'Esta tos no me gusta.', 'A la farmacia, que me he quedado sin tiritas.'], after: ['Una cada ocho horas. ¿O eran seis?', 'Me han tomado la tensión. Catorce. Bah.'], bag: true, seconds: [10, 20] },
  hairdresser: { why: ['Hoy toca pelo. Solo las puntas.', 'Me caso el sábado y mira qué greñas. Bueno, se casa mi primo.'], after: ['Le dije las puntas. ¡Las puntas!', 'Me siento otra persona.'], seconds: [30, 55] },
  books: { why: ['Me han encargado un libro.', 'Entro, huelo los libros y salgo.'], after: ['Otro para el montón de pendientes.', 'Esta noche empiezo. Seguro.'], bag: true, seconds: [16, 34] },
  florist: { why: ['Unas flores. Hoy hace años.', 'La he liado en casa. Necesito flores.'], after: ['A ver si con esto me perdona.', 'Qué bien huelen, oye.'], bag: true, seconds: [10, 18] },
  dentist: { why: ['Al dentista. Reza por mí.', 'Es solo una revisión. Solo una revisión.'], after: ['No me siento la cara.', 'Dos empastes. Y la cartera, vacía.'], seconds: [26, 45] },
  clinic: { why: ['A por los resultados. Tranquilidad.', 'Tengo cita a y diez.'], after: ['Todo bien. Uf. Todo bien.', 'Que ande más, dice. ¡Si vengo andando!'], seconds: [22, 40] },
  butcher: { why: ['Medio kilo de filetes. Finitos.', 'A ver si le queda lomo del bueno.'], after: ['Este domingo, caldereta.'], bag: true, seconds: [10, 20] },
  greengrocer: { why: ['A por tomates que sepan a tomate.', 'Cerezas del Jerte, si quedan.'], after: ['He probado una cereza. Vale, seis.', 'Fruta para toda la semana.'], bag: true, seconds: [10, 20] },
  cinema: { why: ['Ponen una de las que hacen llorar.', 'Llego justo a los tráilers.'], after: ['No he entendido el final.', 'He llorado. Es que soy así.'], seconds: [50, 80] },
  bank: PAPERS, post: PAPERS, office: PAPERS, travel: { ...PAPERS, why: ['Quince días en la playa. O cinco.'], after: ['Con ese precio, me quedo en casa.'] },
};
for (const kind of ['burger', 'pizza', 'kebab', 'sandwich', 'restaurant', 'tavern', 'pub', 'cafe', 'icecream', 'wine']) ERRANDS[kind] = EATS;
export const errandOf = (kind: string): Errand => ERRANDS[kind] ?? TRIFLE;

// --------------------------------------------------------------- conversaciones

type Rnd = () => number;
const any = <T>(list: readonly T[], rnd: Rnd): T => list[Math.floor(rnd() * list.length)]!;

const COUPLE: readonly Lines[] = [
  ['¿Has cogido las llaves?', '¿Yo? Las cogiste tú.', '…', 'Pues vamos a llamar al cerrajero.'],
  ['¿Qué cenamos?', 'Lo que quieras.', '¿Tortilla?', 'Tortilla no.'],
  ['¿Te acuerdas de cuando nos conocimos aquí?', 'Llovía. Y no tenías paraguas.', 'Tenía. Lo escondí.', '¡Serás…!'],
  ['Me ha llamado tu madre.', '¿Y qué quería?', 'Que vayamos el domingo.', 'El domingo estamos malos.'],
];
const KIN: readonly Lines[] = [
  ['¿Has comido?', 'Que sí, que he comido.', '¿Pero algo caliente?', 'Que sí, pesadilla.'],
  ['Abrígate, que refresca.', '¡Si estamos a treinta grados!', 'Luego no me vengas con la tos.', 'Vale, vale, me la pongo.'],
  ['A ver cuándo vienes por casa.', 'Si fui el martes.', 'El martes de la otra semana.', 'El domingo, prometido.'],
];
const FEUD: readonly Lines[] = [
  ['Mira quién está aquí.', 'La calle es de todos.', 'Aún espero que me devuelvas la escalera.', '¡Te la devolví hace un año!'],
  ['¿Todavía aparcas en la esquina?', '¿Todavía cuentas los coches?', 'Alguien tiene que hacerlo.', 'Pues cuenta este.'],
];
const HELLO: Lines = ['¡{n}! ', '¡Hombre, {n}! ', '{n}, ¡cuánto tiempo! ', '¡Anda, {n}! '];

/** Lo que se dicen dos que se conocen: preguntan por lo del otro y contesta cada uno a su manera. */
export function smallTalk(a: number, b: number, bond: Bond, news: string | null, rnd: Rnd): Lines {
  if (bond === 'renidos') return any(FEUD, rnd);
  if (bond === 'pareja' && rnd() < 0.7) return any(COUPLE, rnd);
  if (bond === 'familia' && rnd() < 0.7) return any(KIN, rnd);
  const [x, y] = [lifeOf(a), lifeOf(b)];
  const hello = any(HELLO, rnd).replace('{n}', personOf(b).name);
  const [mine, other] = [NATURES[x.nature], NATURES[y.nature]];
  if (news && rnd() < 0.55) return [`${hello}¿Te has enterado?`, 'No, ¿de qué?', news, any(other.reacts, rnd), any(mine.bye, rnd)];
  if (y.dog && rnd() < 0.35) return [`${hello}¡Y ${y.dog}, qué grande está!`, 'Come más que yo.', any(mine.reacts, rnd), any(other.bye, rnd)];
  return [`${hello}${y.story.ask}`, y.story.answer, any(mine.reacts, rnd), rnd() < 0.5 ? `¿Y tú? ${x.story.ask}` : any(other.bye, rnd), ...(rnd() < 0.4 ? [any(mine.bye, rnd)] : [])];
}

/** Cómo se saludan al cruzarse. */
export function passing(a: number, b: number, bond: Bond, rnd: Rnd): string {
  const { name } = personOf(b);
  if (bond === 'renidos') return any(['Hmpf.', 'Ni lo miro.', 'Mira para otro lado, sí.'], rnd);
  return any(lifeOf(a).nature === 'timido' ? [`Hola, ${name}…`] : [`¡Adiós, ${name}!`, `¡Hasta luego, ${name}!`, `¡${name}, recuerdos en casa!`, `¡Ey, ${name}!`], rnd);
}

/** Una frase para sí: lo que le ronda, su carácter, su afición o la hora que es. */
export function thought(who: number, hour: number, humor: number, rnd: Rnd): string {
  const { nature, hobbyLines, story, dog } = lifeOf(who);
  const roll = rnd();
  if (roll < 0.34) return any(NATURES[nature].mutters, rnd);
  if (roll < 0.55) return any(hobbyLines, rnd);
  if (roll < 0.7) return story.answer;
  if (dog && roll < 0.78) return any([`¡${dog}, suelta eso!`, `${dog}, no tires.`, `¿Quién es el más guapo? ${dog}.`], rnd);
  if (humor < -0.5) return any(['Vaya día llevo.', 'Hoy no me habléis.', 'Me tenía que haber quedado en la cama.'], rnd);
  return any(hour < 9 ? ['Sin café no soy persona.', 'Quién me mandaría madrugar.'] : hour < 13 ? ['Ya huele a comida en ese portal.', 'La mañana se va sola.'] : hour < 17 ? ['A estas horas, siesta. Es ley.', 'Qué silencio a la hora de comer.'] : hour < 21 ? ['Qué bonita se pone la piedra a esta hora.', 'Un paseo y a casa.'] : ['Se está bien al fresco.', 'Mañana me voy a acordar de esta hora.'], rnd);
}
