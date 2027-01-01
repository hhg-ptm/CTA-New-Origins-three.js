import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del sur profundo: la cueva de Maltravieso, la estación de autobuses, Las Trescientas y Nuevo Cáceres. */
export const DEEP: readonly CornerDef[] = [
  {
    id: 'cueva', name: 'Las manos de Maltravieso', hint: 'En el parque de Maltravieso una guía cuenta las manos pintadas de la cueva.', x: 640, z: 1410, angle: FACING, hours: [[10, 14], [16.5, 20.5]], chance: 0.75,
    cast: [
      { name: 'Micaela', title: 'guía de la cueva y de los que se pierden', female: true, look: { hair: 0x4a2c1c, hairStyle: 'ponytail', shirt: 0xa8582f }, at: [0, -1.3], turn: 0, does: ['point', 'talk', 'hips'], lines: ['La cueva no se visita: se protege. Por eso sigue ahí.', 'La encontraron en una cantera, en 1951. Con el susto correspondiente.'] },
      { name: 'Telmo', title: 'ocho libros de prehistoria y ninguna duda', look: { hairStyle: 'short', hair: 0x8a7a68, beardStyle: 'full', shirt: 0x5b6b4a, glasses: 'clear' }, at: [1.5, 0.4], turn: -0.9, does: ['read', 'scratch', 'reach'], lines: ['Decenas de miles de años. Y yo pierdo las llaves en una tarde.', 'Al meñique lo taparon. O no. De eso va mi noveno libro.'] },
      { name: 'Nuria', title: 'ha venido por la sombra', female: true, look: { hair: 0x1d1613, hairStyle: 'bob', shirt: 0xe0c060 }, at: [-1.5, 0.4], turn: 0.9, does: ['phone', 'watch', 'listen'], lines: ['¿Y tienda de recuerdos no hay?', 'Yo pinté una mano en casa y me riñeron.'] },
    ],
    chats: [
      [[2, '¿Y por qué manos?'], [1, 'Porque es lo que tenían a mano.'], [0, 'Telmo, por favor.']],
      [[0, 'La copia está en el centro de interpretación.'], [2, '¿Hay aire acondicionado?'], [0, 'Hay.'], [2, 'Me interesa muchísimo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.hands ? '¡El de los dedos bien contados! Quédate, que hoy hay grupo.' : any(c, ['¿Vienes a la explicación? Es corta. La prehistoria, no.', 'Pisas encima de unas manos muy, muy antiguas.']),
      replies: [
        { say: 'Cuéntame algo de las manos.', then: (k) => quiz(k, 'Muchas manos de la cueva tienen algo raro. ¿Qué les falta?', 'El dedo meñique.', ['El pulgar.', 'Los anillos.'], (s) => { s.memory.hands = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡El meñique! Toma, lo del bote. Hoy te lo has ganado.'; }, (s) => { s.cheer(-0.1); return 'No. Cuenta otra vez. Con los tuyos, si hace falta.'; }) },
        { say: 'Un donativo para la cueva.', cost: 5, then: () => { c.memory.hands = 1; c.cheer(0.4); c.act(0, 'clap', 4); return 'Gracias. Ella lleva miles de años esperando. Nosotros, desde enero.'; } },
        no('Yo solo paseaba.', 'También ellos. Y mira la que liaron con las paredes.'),
      ],
    }),
    incidents: [
      {
        id: 'excursion', note: 'A la guía de Maltravieso se le ha despistado un visitante.', prompt: 'Ayudar a Micaela', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Falta uno! ¡Traía doce y cuento once!', loud: true, does: 'handsup' }, { at: 6, who: 2, say: '¿Te has contado a ti?', does: 'watch' }, { at: 14, who: 1, say: 'Estadísticamente, aparecerá.', does: 'read' }],
        offer: (c) => ({ text: '¿Me echas un ojo por los senderos? Lleva gorra y poca atención.', replies: [
          { say: 'Doy una vuelta y vuelvo.', then: () => { c.memory.hands = 1; c.task({ steps: [{ ...c.world([5, -2]), label: 'Mira detrás de las encinas', hold: 1.6 }, { ...c.world([-5, 2]), label: 'Mira junto al sendero', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con la guía' }], seconds: 80, who: 0, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Estaba al teléfono, detrás de una encina! Gracias. Esto, por las piernas.'; }, fail: () => 'Ha vuelto solo. Dice que nunca se fue.' }); return 'Eres un sol. Despacio, que hay raíces.'; } },
          { say: 'Que lo encuentren dentro de mil años.', then: () => { c.cheer(-0.3); c.act(0, 'hips', 4); return 'Muy fino. Se lo digo a la familia de tu parte.'; } },
        ] }),
        missed: (c) => c.say(2, 'Ya viene. Estaba en el bar. Hombre listo.', 'point'),
      },
    ],
  },
  {
    id: 'autobuses', name: 'Los del autobús de las doce', hint: 'En la estación de autobuses siempre hay alguien esperando el de las doce.', x: -353.5, z: 1140, angle: FACING, hours: [[7, 14], [16, 22]], chance: 0.8, set: 'mochilas',
    cast: [
      { name: 'Benigna', title: 'llega dos horas antes a todo', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x6a4a6f, skirt: 0x2f2c30 }, at: [0, -1.3], turn: 0, does: ['watch', 'hips', 'talk'], lines: ['Más vale esperar sentada que correr de pie.', 'Llevo chorizo para mi hijo. En Madrid no saben.'] },
      { name: 'Rodri', title: 'estudiante con la colada a cuestas', look: { hairStyle: 'cropped', hair: 0x2a1d15, jacket: 0x2f4f6f }, at: [1.5, 0.4], turn: -0.9, does: ['phone', 'stretch', 'scratch'], lines: ['Ida con la ropa sucia, vuelta con las croquetas.', 'El asiento de la ventana es mío. Lo dice el billete.'] },
      { name: 'Samira', title: 'baja en Trujillo, si se despierta', female: true, look: { hair: 0x1a1412, hairStyle: 'ponytail', shirt: 0x3f8a7a }, at: [-1.5, 0.4], turn: 0.9, does: ['drink', 'phone', 'watch'], lines: ['La última vez amanecí en Talavera.', '¿Es este andén? Siempre es el otro.'] },
    ],
    chats: [
      [[0, '¿Ese es el nuestro?'], [1, 'Ese es el de la limpieza, señora.'], [0, 'Pues qué bien lo llevan.']],
      [[2, 'Despertadme en Trujillo.'], [1, 'Yo me duermo en Aldea Moret.'], [0, 'Yo os despierto. Y a los de delante.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.trip ? '¡Hombre, el que ayuda con los bultos! ¿Hoy también te quedas en tierra?' : any(c, ['¿Tú sabes si el de las doce sale a las doce?', 'Oye, ¿este andén es el de Madrid o el de la suerte?']),
      replies: [
        { say: 'Os cuido las maletas un rato.', then: () => { c.memory.trip = 1; c.cheer(0.4); c.act(1, 'stretch', 4); c.say(1, 'Voy por un café. Si se mueve la bolsa, es el queso.'); return 'Qué apañado. La de cuadros no la levantes, que lleva el chorizo.'; } },
        { say: 'Toma, para un café de máquina.', cost: 2, then: () => { c.memory.trip = 1; c.cheer(0.4); return 'Eso no es un café, pero el gesto sí es un gesto.'; } },
        no('Yo voy en coche.', 'Claro. Y luego a ver dónde lo dejas.'),
      ],
    }),
    incidents: [
      {
        id: 'maleta', note: 'En la estación de autobuses se ha abierto una maleta.', prompt: 'Ayudar a Rodri', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡La cremallera! ¡Se ha rendido la cremallera!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'Hijo, ¿eso son calcetines?', does: 'point' }, { at: 14, who: 2, say: 'Eran calcetines.' }],
        offer: (c) => ({ text: 'Siéntate encima mientras tiro. Es una técnica de familia.', replies: [
          { say: 'Peso lo justo. Tira.', then: () => { c.memory.trip = 1; c.cheer(0.5); c.earn(8); c.act(null, 'clap', 4); return '¡Cerrada! Toma, lo del bocadillo. Mi madre te adoptaría.'; } },
          { say: 'Llévalo puesto todo.', then: () => { c.cheer(0.1); c.say(0, 'Pues así viajó mi difunto. Tres abrigos.'); return 'En agosto. Buen plan. Genial.'; } },
          { say: 'Qué espectáculo.', then: () => { c.cheer(-0.3); return 'Gracias por el apoyo, de verdad.'; } },
        ] }),
        missed: (c) => c.say(0, 'Ya está: con el cinturón de la bata. Mano de santo.', 'clap'),
      },
    ],
  },
  {
    id: 'fresco', name: 'Al fresco en Las Trescientas', hint: 'En las callejas de Las Trescientas sacan las sillas a la puerta.', x: 253.5, z: 1432.5, angle: FACING, hours: [[11, 13.5], [19, 25]], chance: 0.75, set: 'tertulia',
    cast: [
      { name: 'Leonor', title: 'saca la silla desde que hay calleja', female: true, elder: true, look: { hair: 0xc9c4b8, hairStyle: 'short', shirt: 0x4f6b8a, skirt: 0x3a3430 }, at: [0, -1.6], turn: 0, does: ['listen', 'talk', 'hips'], lines: ['Aquí no pasan coches. Pasan noticias.', 'Las trescientas las conozco. Por dentro, casi todas.'] },
      { name: 'Eladio', title: 'vigila las macetas, propias y ajenas', elder: true, look: { hairStyle: 'cropped', hair: 0xb9b4a8, shirt: 0xe6dcc4 }, at: [1.8, 0.6], turn: -1, does: ['cane', 'point', 'scratch'], lines: ['Esa maceta estaba ayer dos dedos a la izquierda.', 'El geranio es de quien lo riega. Lo dijo un juez. O un cuñado.'] },
      { name: 'Iria', title: 'nieta de una y vecina de todos', female: true, look: { hair: 0x8a4a2a, hairStyle: 'bob', shirt: 0xc86a7a }, at: [-1.8, 0.6], turn: 1, does: ['phone', 'drink', 'wave'], lines: ['Sin portero automático: se grita y sale quien sea.', 'Mi abuela sabe la clave de todas las redes. De todas.'] },
    ],
    chats: [
      [[0, '¿Habéis oído al del siete?'], [1, 'Al del siete lo oye Mérida.']],
      [[2, 'Abuela, que eso es cotilleo.'], [0, 'Es información vecinal.'], [1, 'Con sillas.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.fresh ? '¡Ya estás aquí! Tu silla es la de enea. La buena no, que es del difunto.' : 'Tú no eres de la calleja. No pasa nada. En diez minutos ya sabemos de quién eres.',
      replies: [
        { say: '¿Qué se cuenta por aquí?', then: () => { c.memory.fresh = 1; c.cheer(0.3); c.act(1, 'point', 4); c.say(1, 'Que alguien riega de más. No miro a nadie. Leonor.'); return '¿Tienes prisa? ¿No? Pues empiezo por el noventa y dos.'; } },
        { say: 'Traigo para una sandía.', cost: 4, then: () => { c.memory.fresh = 1; c.cheer(0.5); c.act(null, 'clap', 4); return '¡Este sí sabe visitar! Iria, el cuchillo grande.'; } },
        no('Solo cruzaba.', 'Nadie cruza. Se pierden, que es distinto.'),
      ],
    }),
    incidents: [
      {
        id: 'maceta', note: 'En Las Trescientas ha desaparecido un geranio.', prompt: 'Hablar con Eladio', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡El geranio! ¡Me falta el rojo!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'A mí no me mires.', does: 'hips' }, { at: 14, who: 2, say: 'Abuela, te está mirando.' }],
        offer: (c) => ({ text: 'Tú tienes piernas. Mira por las puertas, con disimulo. Rojo, tiesto azul.', replies: [
          { say: 'Investigo la calleja.', then: () => { c.memory.fresh = 1; c.task({ steps: [{ ...c.world([3.5, -1.5]), label: 'Mira en la primera puerta', hold: 1.4 }, { ...c.world([-3.5, 1.5]), label: 'Mira en la de enfrente', hold: 1.4 }, { ...c.world([0, 2]), label: 'Vuelve con Eladio' }], seconds: 75, who: 1, done: (k) => { k.earn(14); k.cheer(0.5); k.act(2, 'clap', 4); return 'Estaba al sol. En mi propia ventana. Esto se queda entre nosotros. Toma.'; }, fail: () => 'Déjalo. Ya florecerá la culpa.' }); return 'Con disimulo, ¿eh? Silba.'; } },
          { say: 'Ha sido Leonor.', then: () => { c.cheer(-0.1); c.act(0, 'fist', 4); c.say(0, '¡Oye! ¡Con lo que te iba a dar de sandía!'); return 'Yo no lo he dicho. Pero lo has dicho muy bien.'; } },
        ] }),
        missed: (c) => c.say(2, 'Eladio, está en tu ventana. Desde el lunes.', 'point'),
      },
    ],
  },
  {
    id: 'junta', name: 'Junta de vecinos en la calle', hint: 'En Nuevo Cáceres la junta de vecinos se celebra en la acera: en el portal no caben.', x: -180, z: 1440, angle: FACING, hours: [[11.5, 14], [18.5, 22.5]], chance: 0.7,
    cast: [
      { name: 'Aurelio', title: 'presidente porque le tocó', look: { hairStyle: 'short', hair: 0x5a4a3a, jacket: 0x3a4450, glasses: 'clear' }, at: [0, -1.3], turn: 0, does: ['read', 'hips', 'mourn'], lines: ['Punto uno: el ascensor. Punto dos: el ascensor.', 'Dimití en marzo. No consta en acta.'] },
      { name: 'Marifé', title: 'tercero B, y no se calla', female: true, look: { hair: 0xa83a2a, hairStyle: 'bob', shirt: 0x2f8a6a }, at: [1.5, 0.4], turn: -0.9, does: ['fist', 'point', 'talk'], lines: ['Yo vivo en el tercero. Con el ascensor roto, en el Himalaya.', 'Que conste en acta. Todo. Hasta esto.'] },
      { name: 'Gaspar', title: 'vive en el bajo y vota que no', look: { hairStyle: 'cropped', hair: 0x2c211a, beardStyle: 'full', shirt: 0xb8863a }, at: [-1.5, 0.4], turn: 0.9, does: ['scratch', 'phone', 'scratch'], lines: ['Yo el ascensor no lo uso. Lo he visto en fotos.', 'Voto que no. ¿Qué se votaba?'] },
    ],
    chats: [
      [[1, '¡Tres meses sin ascensor!'], [2, 'Pues se os ve en forma.'], [0, 'Que no conste.']],
      [[0, '¿Alguien quiere ser presidente?'], [2, '…'], [1, '…'], [0, 'Me lo temía.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.board ? '¡El árbitro! Pase. Hoy toca el color del toldo. Traiga paciencia.' : any(c, ['Usted es neutral. ¿A que el ascensor lo pagan todos?', 'Perdone, ¿nos hace de testigo? Es un minuto. Llevamos dos horas.']),
      replies: [
        { say: 'El ascensor lo pagan todos.', then: () => { c.memory.board = 1; c.cheer(0.3); c.act(1, 'clap', 5); c.act(2, 'mourn', 4); c.say(2, 'Pues yo pienso montar en él todos los días. Arriba y abajo.'); return 'Que conste en acta: lo ha dicho uno que pasaba. Mayoría absoluta.'; } },
        { say: 'Que pague quien lo use.', then: () => { c.memory.board = 1; c.act(2, 'clap', 5); c.act(1, 'fist', 4); c.say(1, '¡Súbame usted la compra, entonces!'); return 'Lo que me faltaba: jurisprudencia.'; } },
        no('Yo vivo de alquiler.', 'Qué suerte. No sabe usted lo que es una derrama.'),
      ],
    }),
    incidents: [
      {
        id: 'acta', note: 'En Nuevo Cáceres la junta de vecinos se ha quedado sin acta.', prompt: 'Hablar con Aurelio', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡El acta! ¿Quién tiene el acta?', loud: true, does: 'handsup' }, { at: 6, who: 2, say: '¿Eso era el acta? Tenía mostaza.', does: 'scratch' }, { at: 14, who: 1, say: '¡Dos horas de reunión en un bocadillo!', does: 'fist' }],
        offer: (c) => ({ text: 'Usted ha oído algo. Dícteme, que yo escribo. Lo que sea.', replies: [
          { say: 'Se aprueba arreglar el ascensor.', then: () => { c.memory.board = 1; c.cheer(0.5); c.earn(9); c.act(1, 'clap', 5); return '«Se aprueba». Precioso. Tome, de la caja de la comunidad. No conste.'; } },
          { say: 'Se nombra presidente a Gaspar.', then: () => { c.memory.board = 1; c.cheer(0.3); c.act(2, 'handsup', 4); c.say(2, '¡Eso no vale! ¡Yo venía por el bocadillo!'); return 'Es usted un genio. Firme aquí.'; } },
          { say: 'Se levanta la sesión.', then: () => { c.cheer(-0.1); return 'La sesión lleva levantada desde que empezó.'; } },
        ] }),
        missed: (c) => c.say(1, 'Pues volvemos a empezar. Punto uno.', 'point'),
      },
    ],
  },
];
