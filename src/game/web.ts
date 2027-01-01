/** Lo que cuentan las páginas del navegador del móvil, sin pantalla. Sitios, personas y ofertas son inventados. */

// ---------------------------------------------------------------- viajes

export type Scenery = 'sea' | 'city' | 'peaks' | 'field';

export interface Trip {
  id: string;
  name: string;
  scenery: Scenery;
  /** Precio del viaje de ida y vuelta, y de cada noche. */
  fare: number;
  night: number;
  pitch: string;
  /** Lo que se cuenta a la vuelta. */
  back: string;
}

export const TRIPS: readonly Trip[] = [
  { id: 'lisboa', name: 'Lisboa', scenery: 'city', fare: 38, night: 46, pitch: 'Cuestas, tranvías y pasteles de nata. Las cuestas van incluidas en el precio.', back: 'Vuelves con los gemelos de un ciclista y una caja de pasteles vacía.' },
  { id: 'chipiona', name: 'Chipiona', scenery: 'sea', fare: 44, night: 39, pitch: 'La playa de media Extremadura. Te encontrarás a tu vecino de abajo.', back: 'Has visto a tu vecino de abajo. Dos veces. En bañador.' },
  { id: 'benidorm', name: 'Benidorm', scenery: 'sea', fare: 62, night: 35, pitch: 'Apartamento a 200 metros del mar. En vertical.', back: 'Ascensor averiado en el piso 34. Mar, lo que se dice mar, lo has oído.' },
  { id: 'gredos', name: 'Sierra de Gredos', scenery: 'peaks', fare: 22, night: 41, pitch: 'Aire puro y cabras. Las cabras no respetan el espacio personal.', back: 'Una cabra se ha quedado con tu bocadillo y con tu dignidad.' },
  { id: 'paris', name: 'París', scenery: 'city', fare: 124, night: 98, pitch: 'La ciudad del amor y del café a siete euros.', back: 'Te has tomado dos cafés. Este mes ya no comes.' },
  { id: 'hurdes', name: 'Las Hurdes', scenery: 'field', fare: 18, night: 34, pitch: 'Meandros, miel y silencio. Sin cobertura, así que nadie te va a encontrar.', back: 'Tres tarros de miel y ninguna llamada perdida. Vacaciones de verdad.' },
  { id: 'finisterre', name: 'Finisterre', scenery: 'sea', fare: 71, night: 44, pitch: 'El fin del mundo, con aparcamiento.', back: 'Has llegado al fin del mundo. Había cola.' },
];

export interface Seat {
  name: string;
  note: string;
  times: number;
}

export const SEATS: readonly Seat[] = [
  { name: 'De pie', note: 'Agarrado a la barra, como en el 3.', times: 0.7 },
  { name: 'Sentado', note: 'El asiento no se reclina. El de delante, sí.', times: 1 },
  { name: 'Primera', note: 'Lo mismo, con una cortina.', times: 2.4 },
];

export const FEES = 'Incluye tasa por pagar, tasa por no pagar antes y 4 € por leer esta línea.';

/** Lo que cuesta de verdad: viaje, noches y los gastos que no se ven venir. */
export function quote(trip: Trip, nights: number, seat: Seat): number {
  return Math.round(trip.fare * seat.times + trip.night * nights + 4 + trip.fare * 0.15);
}

// ----------------------------------------------------------------- citas

export interface Single {
  id: string;
  name: string;
  age: number;
  job: string;
  bio: string;
  /** De 0 a 1: lo fácil que es que también le gustes. */
  keen: number;
  /** Saludo tras coincidir y, por orden, lo que contesta a cada respuesta. */
  hello: string;
  replies: readonly (readonly [string, string, number])[];
  /** Cómo acaba la cita. */
  date: string;
  bad: string;
}

/** Todos mayores de edad, con su trabajo y sus manías. */
export const SINGLES: readonly Single[] = [
  {
    id: 'marisol', name: 'Marisol', age: 41, job: 'Restauradora de retablos', bio: 'Paso el día con santos. Busco a alguien que no lo sea del todo.', keen: 0.7,
    hello: '¡Hola! Tienes cara de no haber limpiado un retablo en tu vida.',
    replies: [['Pero aprendo rápido', 'Eso dicen todos, hasta que ven el polvo del siglo XVI.', 1], ['Tengo alergia al incienso', 'Vaya. Pues yo huelo a incienso hasta en vacaciones.', -1], ['¿Y si te invito a un café?', 'Con porra. Sin porra no es una cita, es una reunión.', 2]],
    date: 'Te ha explicado la diferencia entre plateresco y barroco durante dos horas. Y tú, encantado.', bad: 'Se ha ido a mitad del café: dice que tienes una grieta estructural.',
  },
  {
    id: 'julian', name: 'Julián', age: 36, job: 'Conductor de autobús', bio: 'Llego a mi hora. A veces. Me gustan los domingos y las rotondas despejadas.', keen: 0.8,
    hello: 'Buenas. Próxima parada: conocernos.',
    replies: [['¿Tú piropeas siempre así?', 'Es que me paso el día anunciando paradas. Deformación profesional.', 1], ['Bájame en la siguiente', 'Tienes que pulsar el botón. Y se paga igual.', -1], ['Dame una vuelta por la ciudad', 'La línea circular dura cuarenta minutos. Trae bocadillo.', 2]],
    date: 'Te ha llevado a ver el atardecer desde la última parada. No ha cobrado billete.', bad: 'Ha llegado cuarenta minutos tarde y le ha echado la culpa al tráfico.',
  },
  {
    id: 'nuria', name: 'Nuria', age: 29, job: 'Doctoranda en cigüeñas', bio: 'Llevo cuatro años mirando un nido. Tengo paciencia para lo que haga falta.', keen: 0.55,
    hello: 'Hola. ¿Eres de los que migran o de los que se quedan?',
    replies: [['Me quedo si hay tortilla', 'Buen comportamiento alimentario. Lo apunto.', 2], ['Migro cada fin de semana', 'Entonces te pongo una anilla y te sigo por satélite.', 1], ['¿Qué es una cigüeña?', 'Mira, no.', -2]],
    date: 'Prismáticos, manta y tortilla en un tejado. Ha dicho tu nombre más veces que el de la cigüeña.', bad: 'Has espantado al nido entero con un estornudo. Cuatro años de tesis.',
  },
  {
    id: 'ramiro', name: 'Ramiro', age: 58, job: 'Jubilado con huerto', bio: 'Viudo, bailo pasodoble y tengo más tomates de los que puedo comer.', keen: 0.85,
    hello: 'Hola. Mi nieta me ha instalado esto. ¿Dónde se pone la foto del tomate?',
    replies: [['Mándamela a mí', 'Te la mando y te mando también el tomate.', 2], ['¿Bailas de verdad?', 'Tengo una medalla del Hogar del Pensionista. Tú dirás.', 1], ['Prefiero los de bote', 'Lo nuestro se ha acabado.', -2]],
    date: 'Tres pasodobles, dos cañas y cinco kilos de tomates. Te duelen los pies y la espalda.', bad: 'Le has pisado en el segundo pasodoble. Con la bota. Tres veces.',
  },
  {
    id: 'lorena', name: 'Lorena', age: 33, job: 'Mecánica', bio: 'Si tu coche hace un ruido raro, ya tenemos de qué hablar.', keen: 0.6,
    hello: 'He visto tu foto. ¿Ese coche del fondo pierde aceite o es la luz?',
    replies: [['Es la luz', 'Mentira. Eso es la junta de culata.', 1], ['Pierde de todo, como yo', 'Ja. Tráelo, y te echo un vistazo. Al coche.', 2], ['No tengo coche', '¿Y cómo pensabas escapar de una mala cita?', 0]],
    date: 'Habéis cenado encima de un capó. Encima te ha cambiado el filtro.', bad: 'Ha oído tu motor al llegar y no ha podido pensar en otra cosa.',
  },
  {
    id: 'bea', name: 'Bea', age: 47, job: 'Guía turística', bio: 'Llevo un paraguas en alto hasta en casa. Si me pierdes, sígueme.', keen: 0.65,
    hello: 'Bienvenido a mi perfil. A la derecha, mis virtudes. No toquen nada.',
    replies: [['¿Hay visita nocturna?', 'Con farolillo y reserva previa. Mira tú por dónde.', 2], ['Yo ya he visto Cáceres', 'Has visto las piedras. Te falta la explicación.', 1], ['Voy por libre', 'Pues por libre te quedas.', -1]],
    date: 'Paseo de noche por la ciudad vieja, con leyenda en cada esquina. En la última no hacía falta leyenda.', bad: 'Se le ha unido un grupo de cuarenta jubilados. Tú has acabado haciendo la foto.',
  },
  {
    id: 'gonzalo', name: 'Gonzalo', age: 27, job: 'Poeta y repartidor', bio: 'Escribo versos entre pedido y pedido. Riman poco y llegan fríos.', keen: 0.75,
    hello: 'Tu perfil / es una calle en cuesta / y yo sin freno.',
    replies: [['Qué bonito', 'Gracias. Tengo cuatrocientos más. ¿Tienes sitio?', 1], ['¿Eso rima?', 'Rima por dentro.', 0], ['Y yo, sin casco', '…Me lo apunto. Vamos a cenar.', 2]],
    date: 'Te ha leído once poemas. El séptimo era bueno.', bad: 'Te ha leído once poemas. En un bar con karaoke.',
  },
  {
    id: 'charo', name: 'Charo', age: 64, job: 'Encargada de mercería', bio: 'Tengo botones de todos los colores y ninguna gana de tonterías.', keen: 0.45,
    hello: 'A ver, que tengo la tienda abierta. ¿Tú qué quieres?',
    replies: [['Conocerte', 'Muy directo. Me gusta. Pero abróchate esa camisa.', 2], ['Una cremallera', 'De quince centímetros, supongo.', 1], ['No lo sé', 'Pues piénsalo en la cola, que hay gente.', -1]],
    date: 'Te ha cosido el botón que te faltaba. En su idioma, eso es una declaración.', bad: 'Se ha pasado la cena mirándote el dobladillo. Con pena.',
  },
];

/** ¿Le gustas también? Depende de lo suyo y de un dado entre 0 y 1. */
export const matches = (s: Single, roll: number): boolean => roll < s.keen;
/** ¿Sale bien la cita? Cuenta lo acertado de la conversación. */
export const clicks = (score: number, roll: number): boolean => roll < 0.35 + score * 0.25;
export const DATE_COST = 24;

// --------------------------------------------------------------- humor

export interface Joke {
  ask: string;
  answer: string;
}

export const JOKES: readonly Joke[] = [
  { ask: '¿Qué hace una cigüeña con hipoteca?', answer: 'Dormir a una pata. La otra es del banco.' },
  { ask: '—Doctor, veo cuestas por todas partes.', answer: '—Usted no está enfermo, usted vive en la ciudad vieja.' },
  { ask: '¿Por qué el adoquín fue al psicólogo?', answer: 'Porque todo el mundo le pasaba por encima.' },
  { ask: '—Camarero, este pincho está frío.', answer: '—Es que lleva desde 1986 siendo patrimonio.' },
  { ask: '¿En qué se parecen un turista y un caracol?', answer: 'En que los dos suben a la Montaña con la casa a cuestas y paran en cada curva.' },
  { ask: '—¿Este autobús para en la Cruz?', answer: '—Como no frene, desde luego.' },
  { ask: 'Un jamón entra en una biblioteca.', answer: 'El silencio duró lo que se tarda en encontrar un cuchillo.' },
  { ask: '¿Cuál es el colmo de un cerrajero?', answer: 'Que su mujer le cambie la cerradura y él la admire.' },
  { ask: '—Agente, me han robado el reloj.', answer: '—¿A qué hora? —Eso quisiera saber yo.' },
  { ask: '¿Qué le dice una teja a otra?', answer: 'Tú agárrate, que ya han dicho que hará bueno.' },
  { ask: 'Mi abuela ha aprendido a usar el móvil.', answer: 'Ahora me grita desde más lejos.' },
  { ask: '¿Por qué nadie juega al escondite en la Plaza Mayor?', answer: 'Porque siempre hay un primo tuyo que te saluda.' },
];

export const MONOLOGUES: readonly { title: string; by: string; lines: readonly string[] }[] = [
  { title: 'Aparcar es un estado mental', by: 'Paco el de la Zona Azul', lines: ['Yo no conduzco por Cáceres. Yo doy vueltas a Cáceres con un coche.', 'El otro día encontré sitio a la primera. Me asusté. Llamé a mi madre.', 'Lo dejé allí y me fui andando a por el pan, a Trujillo. Ese hueco no lo suelto yo.', 'Mi hijo me pregunta: «Papá, ¿dónde vamos?». Y yo: «A ningún sitio, hijo. Estamos aparcados».'] },
  { title: 'El calor de agosto', by: 'Toñi Sinfiltro', lines: ['En agosto, aquí no hace calor. En agosto, aquí hace callar.', 'Sales a las cuatro y la única sombra es la tuya, y va pegada a la pared.', 'El otro día un lagarto me pidió fuego. Y se lo di, porque lo tenía en la mano.', 'A las doce de la noche refresca: baja a treinta. Y sale mi vecina con una rebeca.'] },
  { title: 'Las bodas de mi pueblo', by: 'Eusebio Trompeta', lines: ['En mi pueblo a la boda van todos. Los novios, si pueden.', 'Quinientos invitados. Mi primo no sabía quién se casaba. Era él.', 'El menú tenía siete platos. A la mitad llegó el entierro del primero.', 'Y siempre hay una tía que dice: «Yo me siento un poco y me voy». Eso fue en 1994. Sigue allí.'] },
];

// ------------------------------------------------------------- picardías

/** Lo que promete el titular y lo que hay detrás: todo el chiste está en la decepción. */
export const TEASES: readonly { bait: string; truth: string }[] = [
  { bait: 'MADURA y jugosa, a 300 metros de ti', truth: 'Una breva. Está en la higuera de Damián y él vigila con una vara.' },
  { bait: 'Se lo quita TODO delante de la cámara', truth: 'Fermín pela un langostino en cuatro segundos. Cámara lenta incluida.' },
  { bait: 'Vecina muy CALIENTE te espera en la cama', truth: 'Es una bolsa de agua con funda de ganchillo. Doce euros. Envío gratis.' },
  { bait: 'Tres tíos, una tabla y ningún control', truth: 'Hora y media montando una estantería. Sobran seis tornillos.' },
  { bait: 'Lo hacen en la cocina, sin cortarse', truth: 'Migas para doce. No se cortan porque han escondido el cuchillo.' },
  { bait: 'Mojada de arriba abajo y no puede parar', truth: 'La fregona de la comunidad. El desagüe del 2.º B otra vez.' },
  { bait: 'La tiene ENORME y la saca a pasear', truth: 'Una mastina de noventa kilos. Se llama Bizcocho y muerde solo sombreros.' },
  { bait: 'Tu ex te espía por la ventana', truth: 'Es una paloma. Pero sí, se parece.' },
];

export const FLIRT: readonly (readonly [string, string])[] = [
  ['¿Qué llevas puesto?', 'Bata de boatiné, calcetines gordos y las gafas de cerca. No te embales.'],
  ['Dime algo atrevido', 'Ayer tendí la ropa blanca con la de color. Y me quedé tan ancha.'],
  ['¿Estás sola?', 'Con la gata, el brasero y mi madre al teléfono. Te manda recuerdos.'],
  ['Me estás poniendo malo', 'Eso es la mortadela, cielo. Mira la fecha.'],
  ['¿Quedamos?', 'Quedamos en que te cambias de compañía de la luz, que me llevo comisión.'],
];
export const FLIRT_COST = 3;

export const SPAM: readonly (readonly [string, string])[] = [
  ['Premio Seguro', '¡Enhorabuena! Ha ganado usted un yate. Para enviárselo solo necesitamos que viva cerca del mar.'],
  ['Candela, +18', 'Cariño, te has dejado la sesión abierta. Y el gas.'],
  ['Príncipe de Fuera', 'Estimado amigo: tengo doce millones y ningún bolsillo. ¿Me presta el suyo?'],
];

// ------------------------------------------------------------ horóscopo

export const SIGNS = ['Aries', 'Tauro', 'Géminis', 'Cáncer', 'Leo', 'Virgo', 'Libra', 'Escorpio', 'Sagitario', 'Capricornio', 'Acuario', 'Piscis'] as const;
const LOVE = ['Alguien te mira. Llevas la etiqueta por fuera.', 'Hoy el amor llama a tu puerta. Es el del gas.', 'Habla claro. Y mastica antes.', 'Tu media naranja está en zumo. Busca otra.', 'Un viejo amor vuelve. Quiere su táper.', 'Buen día para dar el primer paso. Mira si hay escalón.'] as const;
const CASH = ['Encontrarás dinero en un abrigo. No es tu abrigo.', 'Evita los gastos grandes. Y los medianos. Mejor no salgas.', 'Un negocio redondo: una rotonda. No entres.', 'Lo que ganes hoy lo cobra mañana el taller.', 'Los astros te deben veinte euros. No te hagas ilusiones.'] as const;
const FATE = ['Número de la suerte: el de la abogada.', 'Color del día: azul. Si parpadea, corre.', 'Evita los zancos y los poetas.', 'Una paloma tiene planes para ti.', 'Si oyes una sirena, seguramente no sea por ti. Seguramente.', 'Mercurio va marcha atrás. Como todos en la calle Moret.'] as const;

/** Lo que dicen los astros a un signo un día: siempre lo mismo ese día. */
export function horoscope(sign: number, day: number): { love: string; cash: string; fate: string; stars: number } {
  const at = (n: number): number => (sign * 7 + day * 11 + n * 5) >>> 0;
  return { love: LOVE[at(1) % LOVE.length]!, cash: CASH[at(2) % CASH.length]!, fate: FATE[at(3) % FATE.length]!, stars: 1 + (at(4) % 5) };
}

// ------------------------------------------------------------ cuestionario

export const QUIZ: readonly { ask: string; options: readonly string[]; right: number; note: string }[] = [
  { ask: '¿Cómo se llamaba la colonia romana?', options: ['Norba Caesarina', 'Augusta Adoquina', 'Villa Cigüeña'], right: 0, note: 'Norba Caesarina, del siglo I antes de Cristo.' },
  { ask: '¿Qué torre vigila la Plaza Mayor?', options: ['La de Pisa', 'La de Bujaco', 'La del Homenaje'], right: 1, note: 'Bujaco. Se levantó en época almohade.' },
  { ask: '¿Qué le pasa al Arco de la Estrella?', options: ['Que está torcido', 'Que es de cartón', 'Que gira'], right: 0, note: 'Se hizo en esviaje para que pasaran los carruajes.' },
  { ask: '¿Contra quién lucha San Jorge cada abril?', options: ['Contra el calor', 'Contra un dragón', 'Contra el aparcamiento'], right: 1, note: 'Y el dragón arde en la Plaza Mayor.' },
  { ask: '¿Dónde está el santuario de la patrona?', options: ['En la Montaña', 'En el campus', 'En Aldea Moret'], right: 0, note: 'La Virgen de la Montaña, con las mejores vistas.' },
  { ask: '¿A qué hora se acaban los buses?', options: ['A las once', 'Nunca', 'Cuando llegas tú'], right: 0, note: 'A las once. Aunque la tercera también valía.' },
];

export function verdict(right: number): string {
  if (right === QUIZ.length) return 'Cacereño de pata negra. Te sabes hasta los baches.';
  if (right >= 4) return 'Buen nivel. Ya puedes quejarte del aparcamiento con propiedad.';
  if (right >= 2) return 'Turista repetidor. Un paseo más y te aprendes dos calles.';
  return '¿Seguro que esto no es Badajoz?';
}

// ------------------------------------------------------------------ foro

export const THREADS: readonly { title: string; posts: readonly (readonly [string, string])[] }[] = [
  { title: '¿Dónde se aparca por Cánovas?', posts: [['nuevo_en_la_ciudad', 'Hola, llego mañana. ¿Dónde se aparca cerca de Cánovas?'], ['veterano74', 'En Plasencia.'], ['laPuri', 'Yo aparqué en 2011 y no lo he movido.'], ['nuevo_en_la_ciudad', 'Voy en serio.'], ['veterano74', 'Y yo.']] },
  { title: 'Mi vecino toca la trompeta a las 7', posts: [['insomne', '¿Se puede denunciar?'], ['abogado_de_barra', 'Si desafina, sí.'], ['trompeta7am', 'He oído eso.'], ['insomne', 'Y yo a ti, todos los días.']] },
  { title: 'La tortilla: ¿con cebolla?', posts: [['moderador', 'Último aviso: este hilo se ha cerrado once veces.'], ['cebollista', 'Con.'], ['purista', 'Sin.'], ['moderador', 'Hilo cerrado.']] },
  { title: 'He visto un dragón en San Mateo', posts: [['ojo_de_lince', 'Verde, unos dos metros, comiendo pan.'], ['laPuri', 'Eso es mi cuñado con el impermeable.'], ['ojo_de_lince', 'Ah. Dale recuerdos.']] },
];

export const RETORTS = ['+1', 'Pues en mi pueblo eso no pasa.', '¿Alguien ha probado a apagarlo y encenderlo?', 'Esto con las pesetas no ocurría.'] as const;

// ---------------------------------------------------------------- vídeos

export const VIDEOS: readonly { title: string; by: string; views: string; scenery: Scenery; lines: readonly string[] }[] = [
  { title: 'Intento cruzar la Plaza Mayor en tacones', by: 'Vane sobre ruedas', views: '1,2 M', scenery: 'city', lines: ['Hola, chicos, hoy vamos a cruzar la plaza en tacones.', 'Primer adoquín, bien.', 'Segundo adoquín…', '(Ruido de tacón.)', 'Bueno, pues hoy os enseño las urgencias del hospital.'] },
  { title: '10 horas de cigüeña quieta (relajante)', by: 'NidoTV', views: '84 K', scenery: 'field', lines: ['(Cigüeña quieta.)', '(Cigüeña quieta.)', '(La cigüeña parpadea.)', '(Cigüeña quieta.)'] },
  { title: 'Reacciono al precio de un café en París', by: 'Un tío normal', views: '310 K', scenery: 'city', lines: ['Me han dicho que me siente para ver esto.', 'Siete euros. ¡Siete!', '¿Viene con taza? ¿Me la puedo llevar?', 'Suscríbete, que tengo que pagarlo.'] },
  { title: 'Cómo hacer migas sin perder amigos', by: 'Tomasa cocina', views: '56 K', scenery: 'field', lines: ['Primero, el pan. De ayer. El de hoy, para los flojos.', 'Se remueve. Se sigue removiendo.', 'Si alguien pregunta cuánto falta, se le da la cuchara.', 'Y ya no vuelve a preguntar.'] },
  { title: 'He subido a la Montaña a la pata coja', by: 'Retos Absurdos', views: '2,4 M', scenery: 'peaks', lines: ['Kilómetro uno. Me encuentro genial.', 'Kilómetro uno y medio. Era una mala idea.', 'Me ha adelantado una señora con la compra.', 'Me ha vuelto a adelantar. Bajando.'] },
];
