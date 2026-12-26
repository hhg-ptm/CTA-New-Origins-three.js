import type { Vec2 } from '../../core/geom';
import type { CornerDef, Stage, Talk } from '../../game/corners';
import { RECALLS } from './caceres-recuerdos';
import { WEST } from './caceres-rincones-oeste';
import { DEEP } from './caceres-rincones-hondo';
import { HIGH } from './caceres-rincones-alto';
import { ARMS } from './caceres-rincones-brazos';
import { CAMPUS } from './caceres-rincones-campus';
import { FERIAL } from './caceres-rincones-ferial';
import { MONTE } from './caceres-rincones-monte';
import { GOLFOS } from './caceres-rincones-golfos';
import { FARWEST } from './caceres-rincones-poniente';
import { EAST } from './caceres-rincones-este';
import { SOUTH } from './caceres-rincones-sur';
import { any, bye, FACING, no, quiz } from './rincon';

/**
 * Rincones de Cáceres: gente que solo está ahí, y lo que pasa con ella. Todos los
 * nombres son inventados; los datos de historia y costumbres son los de la ciudad.
 * Los sitios van en ejes del rincón: +Z es hacia donde mira el grupo.
 */
const EXAM: readonly (readonly [string, string, readonly string[]])[] = [
  ['¿En qué año fue Cáceres Patrimonio de la Humanidad?', 'En 1986', ['En 1992', 'En 1974']],
  ['¿Qué rey conquistó la villa en 1229?', 'Alfonso IX', ['Fernando III', 'Carlos V']],
  ['¿Cómo se llamaba la colonia romana?', 'Norba Caesarina', ['Emerita Augusta', 'Itálica']],
  ['¿Quién es el patrón de la ciudad?', 'San Jorge', ['San Isidro', 'San Fermín']],
  ['¿Qué hay debajo de la Casa de las Veletas?', 'Un aljibe andalusí', ['Un teatro romano', 'Una mina de plata']],
  ['¿Qué arroyo regaba las huertas de la ciudad?', 'La Ribera del Marco', ['El Guadiana', 'El Jerte']],
  ['¿Quién mandó desmochar las torres?', 'Isabel la Católica', ['Napoleón', 'Felipe II']],
];

const CAUSES = [
  {
    banner: 'POR UN TREN DIGNO', signs: ['TREN DIGNO YA', 'QUEREMOS LLEGAR', 'VÍA MUERTA NO', 'MÁS TREN MENOS CUENTO', 'ESTACIÓN VIVA'],
    chants: [['¿Qué queremos?', '¡Un tren digno!'], ['¿Cuándo lo queremos?', '¡Ayer!'], ['¡Aquí también vivimos!', '¡Tren digno ya!']],
    why: 'Que el tren se para en mitad del campo un día sí y otro también. Pedimos lo mismo que tienen los demás: llegar.',
  },
  {
    banner: 'MÉDICOS EN LOS PUEBLOS', signs: ['SANIDAD PARA TODOS', 'MI PUEBLO TAMBIÉN', 'SIN MÉDICO NO HAY PUEBLO', 'CUIDAD AL QUE CUIDA', 'MENOS ESPERA'],
    chants: [['¡Si nos quitan el médico…!', '¡…nos quitan el pueblo!'], ['¿Qué queremos?', '¡Sanidad pública!'], ['¡Esto no se vende!', '¡Se defiende!']],
    why: 'En mi pueblo el médico viene los martes. Pues que nadie se ponga malo un miércoles, oiga.',
  },
  {
    banner: 'VIVIR EN EL CENTRO', signs: ['BARRIO CON VECINOS', 'ALQUILER JUSTO', 'MI CASA NO ES UN HOTEL', 'QUEREMOS QUEDARNOS', 'MENOS MALETAS'],
    chants: [['¿Qué queremos?', '¡Quedarnos en el barrio!'], ['¡Barrio sin vecinos…!', '¡…es un decorado!'], ['¡Techo sí!', '¡Pelotazo no!']],
    why: 'En mi calle quedan tres timbres con nombre. Los demás tienen un cajetín con la llave dentro.',
  },
] as const;
const cause = CAUSES[new Date().getDate() % CAUSES.length]!;

/** Marcha por el paseo de Cánovas: sube por un andén y baja por el otro. */
const march = (walk: (along: number, side: number) => Vec2): CornerDef => {
  const at = walk(0, 8.6);
  return {
    id: 'manifestacion', name: 'La manifestación', hint: 'Marcha por Cánovas a mediodía y por la tarde.', ...at, angle: 0,
    hours: [[10.5, 14.5], [17.5, 21]], chance: 0.35,
    path: [walk(-55, 8.6), walk(135, 8.6), walk(135, -10.3), walk(-55, -10.3)],
    banner: { left: 0, right: 1, text: cause.banner },
    cast: [
      { name: 'Milagros', title: 'portavoz de la marcha', female: true, look: { hairStyle: 'curly', shirt: 0x8c3f45, scarf: 0x5b7a4e }, at: [-1.15, 0], turn: 0, does: [undefined], carriage: 'banner', busy: true, lines: ['¡No aflojéis, que nos ve todo Cánovas!', 'Juntos, que parecemos más.'] },
      { name: 'Fulgencio', title: 'sindicalista jubilado', elder: true, look: { vest: 0x7a2f2a, shirt: 0xcfd3cf }, at: [1.15, 0], turn: 0, does: [undefined], carriage: 'banner', busy: true, lines: ['Llevo en esto desde el setenta y siete.', 'Con esta rodilla y aquí estoy.'] },
      { name: 'Jara', title: 'la del megáfono', female: true, look: { hairStyle: 'ponytail', hair: 0x9a2f4a, jacket: 0x34495c }, at: [0, 1.5], turn: 0, does: ['megaphone'], carriage: 'megaphone', busy: true, lines: ['¡Que se oiga!', '¡Más alto, que hay ventanas cerradas!'] },
      ...([['Ángel', false, 0x6f8a8c], ['Maricarmen', true, 0xc9a13f], ['Quique', false, 0x3b3a40], ['Felisa', true, 0xb5607a], ['Germán', false, 0x5b7a4e]] as const).map(([name, female, shirt], i) => ({
        name, title: ['maestro de escuela', 'enfermera', 'repartidor', 'vecina de Moctezuma', 'agricultor'][i]!, female, look: { shirt }, at: [[-0.95, 0.95, 0, -0.95, 0.95][i]!, [-1.5, -1.5, -2.7, -3.9, -3.9][i]!] as const, turn: 0,
        does: [undefined], carriage: 'sign' as const, slogan: cause.signs[i]!, busy: true, lines: [['Hoy la clase la doy en la calle.', 'Mis alumnos me han pintado el cartel.'], ['Vengo de guardia, sin dormir.', 'Luego entro otra vez a las ocho.'], ['Me descuentan el día, pero vengo.', 'He dejado la bici atada en la fuente.'], ['Es mi primera manifestación. ¡Qué gusto gritar!', 'A mi edad, ya no me calla nadie.'], ['He dejado las ovejas con mi cuñado.', 'Dos horas de coche para venir.']][i]!,
      })),
    ],
    chants: { every: [9, 15], list: cause.chants.map(([call, reply]) => ({ who: 2, call, reply, does: 'megaphone' as const })) },
    chats: [
      [[3, '¿Cuántos somos?'], [6, 'Según nosotros, quinientos.'], [3, '¿Y según ellos?'], [6, 'Ocho y un perro.']],
      [[7, '¿Esto acaba en la Cruz?'], [4, 'Y vuelta a empezar, hijo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.joined ? '¡Hombre, el compañero! ¿Otra vuelta con nosotros?' : any(c, ['¡Eh! ¿Se viene con nosotros o solo mira?', 'Estamos juntando firmas, que hacen falta todas.']),
      replies: [
        { say: 'Dame octavillas, yo las reparto.', then: (s) => {
          s.memory.joined = 1;
          const steps = [walk(-14, 5.5), walk(16, 6.5), walk(16, -5.5)];
          s.task({ steps: steps.map((p, i) => ({ ...p, label: `Reparte octavillas por el paseo (${i + 1} de 3)`, hold: 1.2 })), seconds: 150, who: 2, done: (k) => { k.earn(15); k.cheer(0.4); return '¡Todas repartidas! Tome, para un café, que se lo ha ganado.'; }, fail: bye('Las octavillas, al suelo. En fin.') });
          return '¡Así se habla! Hay tres corrillos esperando papel.';
        } },
        { say: '¿Y qué pedís?', then: () => ({ who: seat, text: cause.why, replies: [
          { say: 'Pues tenéis razón. ¿Dónde firmo?', then: (s) => { s.cheer(0.3); s.act(null, 'fist', 4); return 'Aquí, y el DNI, si se lo sabe. ¡Gracias!'; } },
          { say: 'Suerte con eso.', then: bye('Suerte no: gente. Pero gracias.') },
        ] }) },
        { say: 'A trabajar tenían que ir.', then: (s) => { s.act(null, 'fist', 5); s.cheer(-0.3); return '¡Es mi día libre, listo! ¡Y lo gasto en esto!'; } },
      ],
    }),
    incidents: [
      {
        id: 'voz', note: 'La del megáfono se ha quedado sin voz.', prompt: 'Coger el megáfono de Jara', seconds: 34, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Compañ… ejem… compañeros…!' }, { at: 5, who: 0, say: '¡Jara, que no se te oye!' }, { at: 9, who: 2, say: 'No puedo más. ¿Quién sigue?' }, { at: 18, who: 1, say: '¡Alguien que grite, por Dios!' }],
        offer: () => ({ text: '(Con un hilo de voz) Grita tú algo, anda, que se nos para la gente.', replies: [
          { say: cause.chants[0][0], then: (c) => { c.memory.joined = 1; c.cheer(0.5); for (const i of [0, 1, 3, 4, 5, 6, 7]) c.say(i, cause.chants[0][1], undefined, true); c.earn(5); return '¡Qué pulmones! Toma, mis caramelos y cinco euros de la caja.'; } },
          { say: '¡Viva la Virgen de la Montaña!', then: (c) => { for (const i of [1, 4, 6]) c.say(i, '¡Viva!', undefined, true); return 'Hombre, no era eso… pero ha funcionado.'; } },
          { say: '¡Tortilla con cebolla!', then: (c) => { c.say(5, '¡Sin cebolla!', undefined, true); c.say(3, '¡CON cebolla!', undefined, true); c.cheer(0.2); return 'Has partido la manifestación en dos.'; } },
        ] }),
        missed: (c) => c.say(1, '¡Pues grito yo, que para eso tengo setenta años!', undefined, true),
      },
      {
        id: 'mareo', note: 'Una manifestante se ha mareado.', prompt: 'Ayudar a Felisa', seconds: 32, who: 6,
        beats: [{ at: 0, who: 6, say: 'Ay… que se me va la cabeza.', does: 'mourn' }, { at: 5, who: 7, say: '¡Un poco de agua, por favor!', loud: true }, { at: 14, who: 6, say: 'No es nada, el sol…', does: 'mourn' }],
        offer: () => ({ text: 'Ay, hijo, qué mareo. Desde el desayuno no pruebo nada.', replies: [
          { say: 'Tome, le compro un agua.', cost: 2, then: (c) => { c.cheer(0.4); c.act(null, 'clap', 4); c.hearsay('En la manifestación de Cánovas un chico ha ayudado a una señora mareada.'); c.earn(12); return 'Dios se lo pague. Y si no, yo: tome, que no quiero deberle nada.'; } },
          { say: 'Apóyese en mí y respire.', then: (c) => { c.cheer(0.25); return 'Ya se me pasa. Qué brazo más firme, oiga.'; } },
          { say: 'Pues quédese en casa.', then: (c) => { c.cheer(-0.4); c.say(4, '¡Será maleducado!', 'fist', true); return 'Mire, ya se me ha pasado. Del disgusto.'; } },
        ] }),
      },
    ],
  };
};

const others: readonly CornerDef[] = [
  {
    id: 'erasmus', name: 'Los del piso de estudiantes', hint: 'Estudian junto al Palacio de la Generala, de la universidad.', x: 542, z: -474, angle: FACING, hours: [[9, 14.5], [16, 20.5]], set: 'apuntes',
    cast: [
      { name: 'Kasia', title: 'estudiante Erasmus, de Cracovia', female: true, look: { hair: 0xd0a868, hairStyle: 'long', shirt: 0xe2ddd0, backpack: undefined, skin: 0xffffff }, at: [-0.95, 0.5], turn: 0.5, seated: true, does: ['read', 'read', 'phone', undefined], lines: ['«Migas»… ¿pero no son migajas?', 'En Cracovia nieva y aquí voy en camiseta.'] },
      { name: 'Matteo', title: 'estudiante Erasmus, de Bolonia', look: { hairStyle: 'curly', hair: 0x1d1713, beardStyle: 'goatee', jacket: 0x34495c }, at: [0.95, 0.5], turn: -0.5, seated: true, does: ['talk', 'phone', 'drink', undefined], lines: ['La pasta de la residencia es un delito.', 'Me he perdido tres veces en la parte antigua.'] },
      { name: 'Elisa', title: 'estudiante de Historia, de Coria', female: true, look: { hairStyle: 'bob', glasses: 'clear', shirt: 0x2f6b66 }, at: [0, -0.75], turn: 0, does: ['read', 'scratch', 'read'], lines: ['Mañana examen y voy por el tema dos.', 'A 1229 he llegado. De ahí, nada.'] },
      { name: 'Bakary', title: 'estudiante de Veterinaria, de Dakar', look: { skin: 0x6f5040, hair: 0x15110f, hairStyle: 'cropped', headphones: 0xc08a2e, jacket: 0x9a4a3c }, at: [1.7, -0.7], turn: -0.5, does: ['phone', 'sway', 'hips'], lines: ['Hoy he operado a una oveja. Está mejor que yo.', 'El frío de aquí no sale en los folletos.'] },
    ],
    chats: [
      [[0, 'Matteo, ¿qué es «no ni ná»?'], [1, 'Que sí. Tres veces no es sí.'], [0, '¡Este idioma está roto!']],
      [[2, '¿Bujaco era romana o almohade?'], [3, 'Almohade, y encima de lo romano.'], [2, 'Tú estudias vacas, ¿cómo lo sabes?'], [3, 'Porque escucho.']],
      [[1, '¿Quién friega hoy?'], [3, 'El que pregunta.']],
    ],
    talk: (c, seat) => {
      const next = (n: number, hits: number): Talk | string => {
        if (n === 3) {
          if (hits === 3) { c.earn(20); c.act(null, 'clap', 5); c.memory.exam = 1; c.cheer(0.5); return '¡Tres de tres! Habíamos puesto un bote. Tuyo es, profe.'; }
          return hits === 2 ? 'Dos de tres. Notable. Eso ya lo querría yo mañana.' : 'Uf. Estamos igual, entonces. ¡A septiembre!';
        }
        const [q, good, bad] = EXAM[((c.memory.seed ?? 0) + n) % EXAM.length]!;
        return { ...quiz(c, q, good, bad, () => next(n + 1, hits + 1), () => next(n + 1, hits)), who: 2 };
      };
      return {
        who: seat, text: seat === 0 ? 'Hola… ¿tú eres de aquí? Es que mañana tenemos examen de historia de Cáceres.' : seat === 3 ? '¿Vienes a estudiar o a distraer? Lo segundo se nos da bien.' : '¿Nos tomas la lección? Tres preguntas, que si no, no nos la sabemos.',
        replies: [
          { say: 'Venga, preguntadme a mí.', then: () => { c.memory.seed = Math.floor(c.rnd() * EXAM.length); return next(0, 0); } },
          { say: '¿Y qué tal en Cáceres?', then: () => ({ who: seat, text: any(c, ['La gente te da de comer aunque no quieras.', 'Todo está a quince minutos. ¡Todo! Hasta lo que está lejos.', 'De noche, la parte antigua parece de mentira.']), replies: [
            { say: 'Os invito a una ronda.', cost: 8, then: () => { c.cheer(0.6); c.act(null, 'clap', 4); c.hearsay('En el Foro de los Balbos invitan a los estudiantes, dicen.'); c.memory.round = 1; return '¡Tú sí que sabes integrar extranjeros!'; } },
            no('Que os vaya bien.', '¡Gracias! ¡Chao, pescao! …¿Se dice así?'),
          ] }) },
          no('A estudiar.', 'Sí, mamá.'),
        ],
      };
    },
    incidents: [
      {
        id: 'viento', note: 'Se les han volado los apuntes.', prompt: 'Recoger los apuntes de Elisa', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Los apuntes! ¡Que se vuelan!', loud: true, does: 'handsup' }, { at: 2, who: 1, say: '¡El tema cuatro! ¡Coged el tema cuatro!', loud: true }, { at: 9, who: 0, say: '¿En polaco también se vuelan? ¡Sí!' }],
        offer: (c) => ({ text: '¡Ayúdame, que son de Lucía y me mata! Han caído por ahí tres montones.', replies: [
          { say: 'Voy a por ellos.', then: () => { c.task({ steps: ([[3.2, 3.6], [-3.4, 2.6], [-0.4, 4.6]] as const).map((p, i) => ({ ...c.world(p), label: `Recoge los apuntes (${i + 1} de 3)`, hold: 0.7 })), seconds: 45, who: 2, done: (k) => { k.earn(10); k.cheer(0.4); return '¡Están todos! Hasta el dibujo del aljibe. Toma, para un bocadillo.'; }, fail: (k) => { k.cheer(-0.3); return 'Se los ha llevado el aire. Adiós, carrera.'; } }); return '¡Corre!'; } },
          { say: 'El saber no ocupa lugar.', then: () => { c.cheer(-0.2); return 'Pues ocupaba dos carpetas. Gracias por nada.'; } },
        ] }),
        missed: (c) => c.say(2, 'Perdidos. Mañana escribo un poema en el examen.', 'mourn'),
      },
      {
        id: 'llamada', note: 'Kasia habla con su madre y no sabe explicarse.', prompt: 'Echarle una mano a Kasia', seconds: 30, who: 0,
        beats: [{ at: 0, who: 0, say: 'Mamo, mówię ci… ¿cómo se dice «torta»?', does: 'call' }, { at: 8, who: 0, say: 'No, mamo, nadie me ha dado una torta. ¡Es queso!', does: 'call' }],
        offer: (c) => quiz(c, 'Mi madre pregunta qué es la torta del Casar. ¿Qué le digo?', 'Queso de oveja, tan cremoso que se unta', ['Un bizcocho de almendra', 'Una bofetada típica'],
          () => { c.cheer(0.4); c.earn(5); return '«Ser owczy»… ¡Dice que le lleve tres! Toma, para que me traigas uno.'; }, () => { c.cheer(0.1); return 'Mmm… mi madre dice que eso no lo encuentra en internet.'; }),
      },
    ],
  },
  {
    id: 'extranjeros', name: 'El viaje de los tres idiomas', hint: 'Turistas de medio mundo ante la concatedral de Santa María.', x: 646, z: -499, angle: FACING, hours: [[9.5, 20.5]],
    cast: [
      { name: 'Haruka', title: 'viajera, de Osaka', female: true, look: { hair: 0x15110f, hairStyle: 'bob', hat: 0xd8cba8, camera: true, shirt: 0xe2ddd0, skirt: 0x34495c }, at: [-0.7, 0], turn: 0.2, does: ['photo', 'photo', 'point'], lines: ['¡Sugoi! Piedra, piedra, ¡cigüeña!', 'Mil doscientas fotos. Hoy.'] },
      { name: 'Kenji', title: 'viajero, de Osaka', elder: true, look: { hair: 0xb9b5ac, hairStyle: 'cropped', hat: 0x5a5148, backpack: 0x4a5a3a, jacket: 0x6f8a8c }, at: [0.3, 0.1], turn: -0.1, does: ['read', 'behind', 'read'], lines: ['El mapa dice izquierda. La calle dice no.', 'Muy bonito. Muchas cuestas.'] },
      { name: 'Birgit', title: 'profesora jubilada, de Hamburgo', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'short', shirt: 0xd98a4e, shortSleeves: true, glasses: 'sun', skirt: undefined, pants: 0xb8a888 }, at: [1.6, -0.5], turn: -0.5, does: ['hips', 'read', 'drink'], lines: ['Wunderbar. Y sin colas.', 'Este gótico es muy sobrio. Me gusta.'] },
      { name: 'Declan', title: 'mochilero, de Cork', look: { hair: 0x7a3320, hairStyle: 'long', beardStyle: 'full', skin: 0xffffff, backpack: 0x9a3b30, shorts: true, shirt: 0x5b7a4e, shortSleeves: true }, at: [-1.9, -0.7], turn: 0.6, does: ['drink', 'straps', 'stretch'], lines: ['En Irlanda esto sería un castillo con goteras.', 'Me he quemado hasta las orejas.'] },
    ],
    chats: [
      [[1, 'Haruka, el guía dijo a las cinco.'], [0, 'El guía dijo «sobre» las cinco.'], [1, '¿Qué hora es «sobre»?']],
      [[3, '¿Es verdad que comen a las tres?'], [2, 'A las tres empiezan a pensar en comer.']],
    ],
    talk: (c, seat) => {
      if (seat === 0 || seat === 1) {
        return { who: 0, text: 'Sumimasen… ¿foto? ¿Nosotros dos, y la iglesia detrás? ¿Por favor?', replies: [
          { say: 'Claro. ¡Decid «patata»!', then: () => { c.act(0, 'wave', 4); c.act(1, 'wave', 4); c.flash(); c.memory.photos = (c.memory.photos ?? 0) + 1; c.cheer(0.4); if (c.memory.photos === 1) c.earn(5); return c.memory.photos === 1 ? '¡Pa-ta-ta! Arigatō. Esto, para usted, por favor.' : '¡Otra más! Ya casi somos familia.'; } },
          { say: '¡Una, dos y…! (Te haces el selfi tú)', then: () => { c.flash(); c.cheer(0.15); return '…Sale usted. Solo usted. Muy bien peinado.'; } },
          no('Tengo prisa.', 'Prisa. Sí. También en Osaka.'),
        ] };
      }
      const sights = [['el Arco de la Estrella', 590, -524], ['la plaza de San Mateo', 600, -334], ['la iglesia de Santiago', 753, -670], ['la iglesia de San Jorge', 655, -396]] as const;
      const [name, x, z] = any(c, sights);
      const [dx, dz] = [x - c.def.x, z - c.def.z];
      const sides = ['al norte', 'al sur', 'al este', 'al oeste'] as const;
      const main = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 3) : dz > 0 ? 1 : 0;
      const bad = sides.filter((_, i) => i !== main).sort(() => c.rnd() - 0.5).slice(0, 2);
      return quiz(c, `Entschuldigung… perdone. Busco ${name}. En el mapa todo es cuesta. ¿Hacia dónde está?`.replace('Entschuldigung… p', seat === 2 ? 'Entschuldigung… p' : 'Sorry, mate… p'), `Está ${sides[main]}.`, bad.map((s) => `Está ${s}.`),
        () => { c.earn(8); c.act(seat, 'wave', 3); c.cheer(0.3); return '¡Lo he encontrado en el plano, es verdad! Tenga, para una cerveza.'; },
        () => { c.cheer(-0.2); return 'Mmm. El mapa dice otra cosa. (Con la M verás la ciudad entera, con el norte arriba.)'; });
    },
    incidents: [
      {
        id: 'cartera', note: 'A Birgit le falta la cartera.', prompt: 'Ayudar a Birgit con su cartera', seconds: 45, who: 2,
        beats: [{ at: 0, who: 2, say: 'Mein Portemonnaie! ¡Mi cartera!', loud: true, does: 'handsup' }, { at: 6, who: 3, say: '¿No la tenías en la foto de la escalera?' }, { at: 14, who: 2, say: 'Estaba aquí… o allí… Oh nein.', does: 'mourn' }],
        offer: (c) => ({ text: 'He perdido mi cartera. La tenía hace diez minutos, haciendo fotos por esa parte.', replies: [
          { say: 'Yo la busco.', then: () => {
            const step = { ...c.world([-4.6, 5.4]), label: 'Busca la cartera en el suelo de la plaza', hold: 1.5 };
            c.task({ steps: [step, { ...c.world([1.6, 0.9]), label: 'Has encontrado la cartera. Devuélvesela a Birgit' }], seconds: 70, who: 2, done: (k) => { k.earn(40); k.cheer(0.6); k.act(null, 'clap', 5); k.hearsay('Un vecino le ha devuelto la cartera a una alemana en Santa María.'); return '¡Está todo! ¡Hasta los cupones! Cuarenta euros para usted, y no discuta.'; }, fail: bye('Nada. Llamaré a mi banco. En alemán. Una hora.') });
            return 'Danke, danke! Es marrón, con un gato.';
          } },
          { say: '¿Llevaba mucho dentro?', then: () => { c.cheer(-0.3); return '…Esa pregunta no me ha gustado nada.'; } },
        ] }),
        missed: (c) => c.say(2, '¡Estaba en el otro bolsillo! Ay, qué vergüenza.', 'wave'),
      },
      {
        id: 'nido', note: 'Los turistas discuten qué es lo que hay en la torre.', prompt: 'Aclararle a Kenji lo del nido', seconds: 28, who: 1,
        beats: [{ at: 0, who: 1, say: '¿Qué es eso de la torre? ¿Escoba?', does: 'point' }, { at: 4, who: 3, say: 'Una antena, seguro.' }, { at: 9, who: 0, say: '¡Se mueve! ¡La antena se mueve!', does: 'photo' }],
        offer: (c) => quiz(c, 'Señor de aquí: ¿qué es ese montón de palos de la torre?', 'Un nido de cigüeña', ['Una antena', 'Un gorro de invierno'], () => { c.cheer(0.4); c.act(0, 'photo', 4); c.earn(5); return '¡Kōnotori! Mi mujer va a necesitar otra tarjeta de memoria. Tenga.'; }, () => { c.act(null, 'photo', 4); return '(Lo apunta en su libreta, muy serio.)'; }),
      },
    ],
  },
  {
    id: 'flamenco', name: 'La familia Salazar', hint: 'Cante, guitarra y cajón al fresco, en la plaza de Caldereros.', x: 554, z: -443, angle: FACING, hours: [[12, 15], [18.5, 25]], set: 'corro',
    cast: [
      { name: 'Tío Joaquín', title: 'guitarrista, patriarca de los Salazar', elder: true, look: { hair: 0xb9b5ac, hairStyle: 'short', beardStyle: 'moustache', shirt: 0xe8e6e0, vest: 0x2a2628, hat: 0x2f2b30, pants: 0x25262b, skin: 0xd2a98c }, at: [0, -0.7], turn: 0, seated: true, does: ['guitar'], busy: true, beat: true, lines: ['Esta guitarra la hizo mi padre.', 'El toque extremeño se aprende en casa, no en libros.'] },
      { name: 'Saray', title: 'cantaora', female: true, look: { hair: 0x15110f, hairStyle: 'bun', shirt: 0x8c3f45, skirt: 0x2a2628, skin: 0xe0bda4 }, at: [-1.25, -0.2], turn: 0.45, does: ['clap', 'clap', 'talk'], beat: true, lines: ['A mí me enseñó a cantar mi abuela, fregando.', 'Los tangos nuestros no los tiene nadie.'] },
      { name: 'Israel', title: 'cajonero y estudiante de conservatorio', look: { hair: 0x15110f, hairStyle: 'cropped', shirt: 0x3b3a40, pants: 0x3f4a63, skin: 0xd2a98c }, at: [1.25, -0.2], turn: -0.45, seated: true, does: ['drum'], busy: true, beat: true, lines: ['Por la mañana, Bach. Por la tarde, esto.', 'Escucha el compás: es lo primero.'] },
      { name: 'Samara', title: 'bailaora', female: true, look: { hair: 0x1d1713, hairStyle: 'ponytail', shirt: 0x9a3b30, skirt: 0x9a3b30, skin: 0xe0bda4 }, at: [0.2, 1.9], turn: Math.PI, does: ['flourish', 'flourish', 'clap'], beat: true, lines: ['Doy clases los martes, por si te animas.', 'El baile no está en los pies: está en la espalda.'] },
      { name: 'Tía Remedios', title: 'la que manda aquí', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x2f2b30, scarf: 0x2f6b66, skirt: 0x2a2628, skin: 0xd2a98c }, at: [-2.2, 0.7], turn: 0.95, does: ['clap', 'clap', undefined], beat: true, lines: ['Mis nietos: una maestra, un enfermero y este artista.', 'Come algo, criatura, que estás en los huesos.'] },
    ],
    chants: { every: [11, 18], list: [{ who: 1, call: '♪ Ay, que por la calle Caleros… ♪', does: 'clap', reply: '¡Ole!' }, { who: 1, call: '♪ …va cantando la mañana ♪', does: 'clap', reply: '¡Ezo eh!' }, { who: 4, call: '¡Arsa, mi niña!', does: 'clap' }, { who: 1, call: '♪ Que me lleve la Ribera… ♪', does: 'clap', reply: '¡Agua!' }] },
    chats: [
      [[4, 'Joaquín, más despacio, que se nos ahoga la niña.'], [0, 'Más despacio es un pasodoble, Reme.']],
      [[3, 'Israel, ¿aprobaste armonía?'], [2, 'Con nueve.'], [4, '¡Ole mi niño! ¡Un nueve!']],
    ],
    talk: (c, seat) => ({
      who: seat === 2 || seat === 3 ? seat : seat === 1 ? 1 : 0, text: c.memory.friend ? '¡Mira quién vuelve! Siéntate, que esta va por ti.' : 'Buenas. Acércate, hombre, que la música no muerde. ¿Te canta la Saray algo?',
      replies: [
        { say: 'Unos tangos extremeños, por favor.', cost: 5, then: () => { c.memory.friend = 1; c.cheer(0.4); c.act(3, 'flourish', 14); c.act(1, 'clap', 14); c.act(4, 'clap', 14); c.say(1, '♪ Yo no le temo a la noche, que la luna es de Cáceres… ♪', 'clap', true); return 'De los de aquí, sí, señor. ¡Vamos, familia!'; } },
        { say: '¿Me enseñáis a llevar las palmas?', then: () => quiz(c, 'Eso lo primero. A ver si tienes oído: ¿cuántos tiempos tiene la bulería?', 'Doce', ['Cuatro', 'Siete'], () => { c.memory.friend = 1; c.cheer(0.5); c.act(null, 'clap', 8); c.earn(10); return '¡Doce! Este ha mamado flamenco. Quédate con lo que ha caído en la gorra.'; }, () => { c.act(null, 'clap', 5); return 'Doce, alma mía, doce. Vuelve mañana y te lo digo otra vez.'; }) },
        { say: '¿Lleváis mucho en esto?', then: () => ({ who: 0, text: 'Mi familia lleva en Cáceres desde antes que muchos palacios. Tratantes, herreros, músicos… Y mi nieta, maestra.', replies: [{ say: 'Eso es historia de la ciudad.', then: () => { c.memory.friend = 1; c.cheer(0.5); return 'Eso digo yo. Y casi nadie la pregunta. Gracias, hijo.'; } }, no('Muy bien, me voy.', 'Ve con salud.')] }) },
        no('Solo pasaba.', 'Pues pasa cuando quieras.'),
      ],
    }),
    incidents: [
      {
        id: 'cuerda', note: 'A Tío Joaquín se le ha roto una cuerda.', prompt: 'Ayudar a Tío Joaquín', seconds: 40, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Vaya! La prima, y hoy que había público.' }, { at: 5, who: 4, say: '¡Te dije que la cambiaras!', does: 'hips' }, { at: 12, who: 1, say: 'Pues canto a palo seco, tío.' }],
        offer: (c) => ({ text: 'Sin la prima no hago nada. En la esquina tengo la funda, con cuerdas de repuesto, pero si me levanto no me siento.', replies: [
          { say: 'Le traigo la funda.', then: () => { c.task({ steps: [{ ...c.world([-3.4, 3.2]), label: 'Coge las cuerdas de la funda', hold: 1 }, { ...c.world([-0.6, 0.6]), label: 'Llévaselas a Tío Joaquín' }], seconds: 45, who: 0, done: (k) => { k.memory.friend = 1; k.cheer(0.6); k.earn(12); k.act(3, 'flourish', 10); k.act(1, 'clap', 10); return '¡Eres un sol! Reme, dale algo, y esta por bulerías.'; }, fail: bye('Déjalo, hijo, ya va la niña.') }); return 'La negra, la que está pegada a la pared.'; } },
          { say: 'Le compro una cuerda nueva.', cost: 4, then: () => { c.memory.friend = 1; c.cheer(0.5); return 'Eso no se olvida. Aquí tienes una familia.'; } },
          no('Vaya, hombre.', 'Vaya, sí.'),
        ] }),
      },
      {
        id: 'baile', note: 'Samara busca pareja de baile.', prompt: 'Salir a bailar con Samara', seconds: 30, who: 3,
        beats: [{ at: 0, who: 3, say: '¡A ver! ¿Quién me saca a bailar?', loud: true, does: 'hips' }, { at: 6, who: 4, say: '¡Ese, ese que está mirando!', does: 'point' }],
        offer: (c) => ({ text: '¡Tú mismo! No te apures: espalda recta y cara de que sabes.', replies: [
          { say: '¡Que no se diga!', then: () => { c.memory.friend = 1; c.cheer(0.7); c.act(3, 'flourish', 10); for (const i of [1, 4]) c.act(i, 'clap', 10); c.say(4, '¡Mira cómo se mueve el muchacho!', 'clap', true); c.hearsay('En Caldereros había uno bailando con los Salazar que daba gloria verlo.'); c.earn(8); return '¡Ole tu arte! Pisar, me has pisado, pero con gracia.'; } },
          { say: 'Mejor doy palmas.', then: () => { c.cheer(0.2); c.act(null, 'clap', 6); return 'Eso también es bailar.'; } },
          no('Me da vergüenza.', 'La vergüenza se deja en casa. ¡Otro!'),
        ] }),
      },
    ],
  },
  {
    id: 'mercadillo', name: 'El mercadillo', hint: 'Puestos por la mañana en la plaza de Antonio Canales. Se regatea.', x: 79, z: -669, angle: FACING, hours: [[8.5, 15.5]], set: 'mercado',
    cast: [
      { name: 'Encarni', title: 'puesto de mantas y ropa', female: true, look: { hair: 0x1d1713, hairStyle: 'ponytail', shirt: 0xb5607a, apron: 0x2f4a3a, skin: 0xe0bda4 }, at: [-3.9, -0.95], turn: 0, does: ['stall', 'stall', 'hips'], lines: ['¡Tres por diez, reina, tres por diez!', 'Mercadillo de toda la vida: mi suegra, mi madre y yo.'] },
      { name: 'Rafael', title: 'puesto de mantas y ropa', look: { hair: 0x15110f, hairStyle: 'short', beardStyle: 'full', shirt: 0x34495c, skin: 0xd2a98c }, at: [-2.6, -0.95], turn: 0, does: ['reach', 'listen', 'stall'], lines: ['A las cinco ya estábamos montando.', '¡Mantas que abrigan hasta en Hervás!'] },
      { name: 'Antonia', title: 'quesos y miel de la sierra', female: true, elder: true, look: { hair: 0xb9b5ac, hairStyle: 'curly', shirt: 0xe8e6e0, apron: 0x5a2a2a }, at: [0, -0.95], turn: 0, does: ['stall', 'wipe', 'reach'], lines: ['Pruebe, pruebe, que probar no cuesta.', 'Las cabras tienen nombre. Una se llama como mi cuñada.'] },
      { name: 'Cheikh', title: 'puesto de cestas y cuero', look: { hair: 0x15110f, hairStyle: 'bald', skin: 0x6f5040, shirt: 0xc9a13f, beardStyle: 'goatee' }, at: [3.3, -0.95], turn: 0, does: ['stall', 'talk', 'phone'], lines: ['Doce años en Cáceres. Mis hijas hablan más extremeño que tú.', '¡Bolsos, cinturones, cestas! ¡Todo cosido a mano!'] },
      { name: 'Doña Visi', title: 'clienta con mucho oficio', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x7a4a6a, skirt: 0x2f3138 }, at: [-0.7, 1.25], turn: Math.PI, does: ['pick', 'hips', 'point'], lines: ['Hace veinte años esto costaba la mitad.', 'Yo no regateo: yo informo.'] },
    ],
    chants: { every: [10, 17], list: [{ who: 0, call: '¡Mantas, colchas, a la rica manta!', does: 'stall' }, { who: 2, call: '¡Queso de cabra! ¡Miel de encina!', does: 'stall' }, { who: 3, call: '¡Barato, barato y bueno!', does: 'stall' }, { who: 0, call: '¡Que me los quitan de las manos!', does: 'stall' }] },
    chats: [
      [[4, 'Antonia, este queso ha encogido.'], [2, 'El queso no, Visi: el billete.']],
      [[1, 'Cheikh, ¿me vigilas el puesto?'], [3, '¿Otra vez el café?'], [1, 'El primero no cuenta.']],
    ],
    talk: (c, seat) => {
      if (seat === 4) return { text: 'Joven, aprenda: el primer precio es de mentira, el segundo es de prueba y el tercero es el bueno.', replies: [{ say: '¿Y si pido el tercero directamente?', then: bye('Entonces le quita la gracia. Y la gracia va incluida.') }, no('Tomo nota.', 'Y cuente el cambio.')] };
      const [thing, key, price, kind] = seat === 2 ? ['un queso de cabra', 'queso', 14, 'queso'] as const : seat === 3 ? ['un cinturón de cuero', 'cinturon', 18, 'cinturón'] as const : ['una manta de lana', 'manta', 24, 'manta'] as const;
      const bought = (paid: string) => (): string => { c.bag.add(key); c.note(key === 'manta' ? 'Llevas una manta. A alguien que toma el fresco de noche le vendría bien.' : key === 'queso' ? 'Llevas un queso. Más de un caminante lo agradecería.' : 'Llevas un cinturón nuevo.'); return paid; };
      const low = Math.round(price * 0.45);
      const mid = Math.round(price * 0.7);
      return { who: seat, text: `Tengo ${thing} que es una maravilla. ${price} euros, y le regalo la conversación.`, replies: [
        { say: `Te doy ${low}.`, then: () => (c.rnd() < 0.3 ? { who: seat, text: `¿${low}? ¡Me arruina! …Venga, porque es usted.`, replies: [{ say: `Hecho, ${low}.`, cost: low, then: bought('Y no se lo diga a la Visi.') }, no()] } : { who: seat, text: `¿${low}? Por eso le doy el papel de envolver. ${mid} y no hablamos más.`, replies: [{ say: `Venga, ${mid}.`, cost: mid, then: bought('Así da gusto. ¡Vuelva!') }, no('Me lo pienso.', 'Piénselo, piénselo, que a las tres recogemos.')] }) },
        { say: `Me lo llevo por ${price}.`, cost: price, then: bought(`¿Sin regatear? Tome, y una bolsa de regalo. ${kind[0]!.toUpperCase()}${kind.slice(1)} de la buena.`) },
        no('Solo miraba.', 'Mirar es gratis, y hasta que cierre.'),
      ] };
    },
    incidents: [
      {
        id: 'toldo', note: 'El viento se lleva un toldo del mercadillo.', prompt: 'Sujetar el toldo de Encarni', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡El toldo! ¡Rafael, que se nos va el toldo!', loud: true, does: 'reach' }, { at: 4, who: 1, say: '¡No llego! ¡Una mano aquí!', loud: true, does: 'reach' }],
        offer: (c) => ({ text: '¡Corre, sujeta esa esquina mientras Rafael ata la cuerda!', replies: [
          { say: '¡La tengo!', then: () => { c.task({ steps: [{ ...c.world([-5.6, 1.4]), label: 'Sujeta la esquina del toldo sin moverte', hold: 5 }], seconds: 25, who: 0, done: (k) => { k.cheer(0.5); k.earn(15); return '¡Atado! Toma, y la próxima manta, a mitad de precio.'; }, fail: bye('Se ha rajado. Ay, qué mañana llevamos.') }); return '¡Ahí, en la punta!'; } },
          no('No soy de ese gremio.', '¡Pues aparta, que da el palo!'),
        ] }),
      },
      {
        id: 'cambio', note: 'Doña Visi discute por el cambio.', prompt: 'Poner paz con Doña Visi', seconds: 32, who: 4,
        beats: [{ at: 0, who: 4, say: '¡Le he dado cincuenta, no veinte!', loud: true, does: 'fist' }, { at: 4, who: 2, say: '¡Veinte, Visi, y lo tengo en la mano!', loud: true, does: 'hips' }, { at: 10, who: 4, say: '¡Que venga alguien con estudios!', does: 'point' }],
        offer: (c) => quiz(c, 'A ver, usted que tiene cara de sumar: 20 euros, un queso de 14 y dos euros que le debía yo. ¿Cuánto me devuelve?', '4 euros', ['6 euros', '36 euros'], () => { c.cheer(0.4); c.earn(4); c.say(2, '¡Gracias a Dios, alguien que sabe restar!', 'clap'); return 'Cuatro… Pues para usted, por listo.'; }, () => { c.say(2, '¡Otro igual!', 'mourn'); return '¿Ve, Antonia? ¡Este tampoco sabe, y va por la calle!'; }),
      },
    ],
  },
  {
    id: 'obra', name: 'La obra y sus inspectores', hint: 'Albañiles en San Blas, y jubilados que lo supervisan todo.', x: 675, z: -1080, angle: FACING, hours: [[8, 14.5], [15.5, 19.5]], chance: 0.6, set: 'obra',
    cast: [
      { name: 'Eusebio', title: 'encargado de la obra', look: { shirt: 0xcfd3cf, vest: 0xe07a28, reflective: true, cap: 0xf0f0ea, hairStyle: 'short', beardStyle: 'moustache', pants: 0x35507a }, at: [0, 1.1], turn: 0.2, does: ['point', 'hips', 'call', 'watch'], lines: ['Esto tenía que estar acabado en marzo. No digo de qué año.', '¡Ese nivel, que parece la torre de Pisa!'] },
      { name: 'Vasile', title: 'albañil', look: { shirt: 0x8a5a3a, vest: 0xe07a28, reflective: true, cap: 0xe8c83a, hairStyle: 'cropped', gloves: true, pants: 0x35507a }, at: [-1.7, -0.6], turn: -0.4, does: ['kneel', 'till', 'till'], lines: ['Veinte años levantando Cáceres. Media ciudad es mía.', 'El mortero es como la masa: paciencia.'] },
      { name: 'Toñi', title: 'oficial de primera', female: true, look: { shirt: 0x6f7f8c, vest: 0xe07a28, reflective: true, cap: 0xe8c83a, hairStyle: 'ponytail', gloves: true, pants: 0x35507a }, at: [1.6, -0.5], turn: 0.5, does: ['till', 'hips', 'kneel'], lines: ['La única con título y la única que barre.', '¡Vasile, la paleta!'] },
      { name: 'Hamza', title: 'peón', look: { shirt: 0x9a9a90, vest: 0xe07a28, reflective: true, cap: 0xe8c83a, hairStyle: 'cropped', gloves: true, skin: 0xc79a7c }, at: [3, 0.7], turn: -0.8, does: ['haul', 'stretch', 'drink'], lines: ['El saco pesa veinticinco. A las seis de la tarde, cincuenta.', 'Estoy sacándome el carné de grúa.'] },
      { name: 'Don Teófilo', title: 'jubilado, inspector de obras por libre', elder: true, look: { hat: 0x5a5148, vest: 0x575048, shirt: 0xe2ddd0, hairStyle: 'bald' }, at: [-1.5, 4.7], turn: Math.PI, carriage: 'behind', does: [undefined, undefined, 'point'], lines: ['Eso en mis tiempos se hacía con dos.', 'A esa zanja le falta un palmo. Se lo digo yo.'] },
      { name: 'Severiano', title: 'jubilado, inspector adjunto', elder: true, look: { beanie: 0x3b4a5a, jacket: 0x5d5474, hairStyle: 'cropped' }, at: [-0.5, 4.95], turn: Math.PI, carriage: 'behind', does: [undefined, 'listen', undefined], lines: ['Yo vengo por el médico: me ha mandado andar.', 'La de la Ronda va mejor. Ayer estuve.'] },
    ],
    chats: [
      [[4, 'Ese andamio está torcido.'], [5, 'El torcido eres tú, Teófilo.'], [4, 'Pues desde aquí se ve torcido.']],
      [[0, '¡Señores, no se apoyen en la valla!'], [4, 'No nos apoyamos: la calibramos.']],
      [[2, 'Hamza, ¿aprobaste el teórico?'], [3, 'Sin fallos.'], [1, '¡Invita a algo, entonces!']],
    ],
    talk: (c, seat) => {
      if (seat >= 4) return { who: seat, text: 'Chsss. Mire, mire cómo echa la mezcla. Eso no fragua ni en agosto.', replies: [
        { say: 'Poca agua, ¿no?', then: () => { c.cheer(0.3); c.memory.expert = 1; return '¡Este sabe! Póngase aquí, que desde esta valla se ve mejor.'; } },
        { say: '¿Y por qué no entran a ayudar?', then: bye('Hijo, porque alguien tiene que mirar.') },
        no('Les dejo trabajar.', 'Gracias. No paramos.'),
      ] };
      const base = { ...c.world([4.4, 2.6]), label: 'Coge un saco del palé', hold: 0.6 };
      const mixer = { ...c.world([-3.9, 1.2]), label: 'Lleva el saco a la hormigonera', load: true };
      return { who: seat, text: c.memory.shift ? '¡El refuerzo! Hoy también nos falta un par de brazos.' : 'Oiga, ¿tiene la espalda buena? Nos falta gente y hay tres sacos que mover.', replies: [
        { say: '¿Cuánto pagas?', then: () => ({ who: seat, text: 'Veinticinco, en mano y ahora. Del palé a la hormigonera, tres viajes.', replies: [
          { say: 'Hecho.', then: () => { c.task({ steps: [base, mixer, base, mixer, base, mixer].map((s, i) => ({ ...s, label: `${s.label} (${Math.floor(i / 2) + 1} de 3)` })), seconds: 110, who: 0, done: (k) => { k.earn(25); k.memory.shift = (k.memory.shift ?? 0) + 1; k.cheer(0.4); k.say(4, 'Ese trabaja bien. Demasiado deprisa, pero bien.'); return '¡Buen trabajo! Veinticinco, contados.'; }, fail: bye('Déjalo, que se nos hace de noche.') }); return 'Los sacos, en aquel palé. ¡Dobla las rodillas!'; } },
          no('Por eso no me agacho.', 'Pues circule, que hay zanja.'),
        ] }) },
        { say: '¿Qué estáis haciendo?', then: bye('Cambiar una tubería. En cuanto dejen de salir piedras con letras.') },
        no('Hoy no puedo.', 'Ni hoy ni mañana, como todos.'),
      ] };
    },
    incidents: [
      {
        id: 'hallazgo', note: 'En la zanja ha aparecido una piedra con letras.', prompt: 'Asomarse a la zanja con Vasile', seconds: 48, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Jefe! Aquí hay una piedra con letras.', loud: true, does: 'point' }, { at: 4, who: 0, say: 'Dime que no. Dime que es un bordillo.', does: 'mourn' }, { at: 10, who: 4, say: '¡Romana! ¡Lo sabía!', loud: true, does: 'point' }, { at: 16, who: 2, say: 'Si llamamos, nos paran la obra un año.' }],
        offer: (c) => quiz(c, 'Pone «D·M·S». ¿Será una marca de cemento?', 'Es una lápida romana: «Dis Manibus Sacrum»', ['Es del fabricante, tapadla', 'Son las siglas de la compañía del agua'],
          () => ({ text: '¿Una lápida? ¿Y ahora qué hago yo con esto?', replies: [
            { say: 'Llama al museo, es lo suyo.', then: () => { c.cheer(0.2); c.earn(30); c.memory.finder = 1; c.hearsay('En San Blas ha salido una lápida romana en una obra.'); c.say(4, '¡Mañana salimos en el periódico, Seve!', 'clap', true); return 'Llamado. Dicen que hay recompensa por avisar: tome su parte.'; } },
            { say: 'Vendédmela por lo bajo.', cost: 60, then: () => { c.cheer(-0.2); c.hearsay('Dicen que de la obra de San Blas se han llevado una piedra romana.'); c.say(5, 'Yo no he visto nada. Pero lo he visto.'); return 'Yo no le he visto a usted en la vida.'; } },
          ] }), () => { c.say(4, '¡Bárbaros!', 'fist', true); return 'Pues a tapar. (Los jubilados se llevan las manos a la cabeza.)'; }),
        missed: (c) => c.say(0, 'Ya he llamado yo al museo. Adiós, plazos.', 'mourn'),
      },
      {
        id: 'bocadillo', note: 'Hamza se ha dejado el bocadillo en casa.', prompt: 'Hablar con Hamza', seconds: 34, who: 3, fits: (c) => c.hour < 14,
        beats: [{ at: 0, who: 3, say: 'No. No. ¡El bocadillo! En la encimera.', does: 'mourn' }, { at: 6, who: 2, say: 'Otra vez no, Hamza. Te doy medio.' }],
        offer: (c) => ({ text: 'Son las doce y no he comido desde las seis. ¿Conoces algo barato por aquí?', replies: [
          { say: 'Toma, para uno de tortilla.', cost: 4, then: () => { c.cheer(0.5); c.memory.shift = c.memory.shift ?? 0; c.hearsay('En la obra de San Blas invitan a comer, qué cosa.'); return '¿En serio? Te debo una. Si necesitas mover algo gordo, aquí me tienes.'; } },
          { say: 'Compartid, hombre.', then: () => { c.say(1, 'Toma, del mío. Es de sarmale, no preguntes.', 'reach'); c.cheer(0.2); return 'Al final voy a comer mejor que nadie.'; } },
        ] }),
      },
    ],
  },
  {
    id: 'rodaje', name: '«La sombra de Norba»', hint: 'Ruedan una de época en la plaza de San Jorge. Falta gente.', x: 659, z: -409, angle: FACING, hours: [[8, 13.5], [16, 23]], set: 'rodaje',
    cast: [
      { name: 'Valeria Montes', title: 'directora de cine', female: true, look: { hair: 0x1d1713, hairStyle: 'short', glasses: 'clear', jacket: 0x3b3a40, headphones: 0x2a2a2e, scarf: 0xb3806a }, at: [1.3, 2.5], turn: Math.PI + 0.3, does: ['listen', 'point', 'hips'], lines: ['La luz. Se nos va la luz.', '¿Quién ha puesto un coche del siglo XXI en mi siglo XV?'] },
      { name: 'Iker', title: 'operador de cámara', look: { hairStyle: 'long', hair: 0x35241a, beardStyle: 'full', shirt: 0x24272e, vest: 0x4a5a3a }, at: [-0.4, 2.6], turn: Math.PI, does: ['camera'], carriage: 'camera', busy: true, lines: ['Treinta y siete tomas. El hombro ya no lo siento.', 'Quieto todo el mundo, que grabo.'] },
      { name: 'Leonor de Paz', title: 'actriz, hace de doña Isabel', female: true, look: { hair: 0x4a3626, hairStyle: 'long', shirt: 0x5a2a4a, skirt: 0x5a2a4a, pants: 0x2a2628 }, at: [-0.7, -0.9], turn: 0.4, does: ['talk', 'hips', undefined], lines: ['«¡Entregad las llaves de la villa!» …¿O era «la vida»?', 'Con esto puesto hace cuarenta grados.'] },
      { name: 'Rodrigo Vela', title: 'actor, hace de capitán', look: { hair: 0x1d1713, hairStyle: 'long', beardStyle: 'full', shirt: 0x6a3a2a, vest: 0x4a3626, pants: 0x2f2b30, boots: 0x6b5030, gloves: true }, at: [0.7, -0.9], turn: -0.4, does: ['point', 'hips', 'fist'], lines: ['«¡Ni un paso atrás, por Alfonso!»', 'La espada es de goma. No se lo digas a nadie.'] },
      { name: 'Nacho', title: 'ayudante de dirección', look: { hairStyle: 'cropped', shirt: 0xd8c23a, shortSleeves: true, headphones: 0x2a2a2e, shorts: true }, at: [2.7, 0.9], turn: -1.4, does: ['read', 'call', 'watch'], lines: ['Necesito tres plebeyos y un burro. Para ayer.', 'No pise la marca, por favor.'] },
    ],
    chants: { every: [22, 32], list: [{ who: 0, call: '¡Silencio, se rueda! ¡Acción!', does: 'point' }, { who: 0, call: '¡Corten! Otra. La última.', does: 'handsup' }] },
    chats: [
      [[3, '«Señora, la torre es vuestra.»'], [2, '«Pues quitadme de ahí ese cable, capitán.»'], [0, '¡Corten! ¿Qué cable?']],
      [[1, 'Se me ha metido una cigüeña en plano.'], [0, 'La cigüeña se queda. Es la única que actúa bien.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.extra ? '¡El extra de antes! Hoy te doy frase… bueno, medio gruñido.' : 'Tú. Esa cara. ¿Has hecho cine? Da igual: me falta un aldeano.',
      replies: [
        { say: '¿Qué tengo que hacer?', then: () => ({ who: seat, text: 'Ir a la marca y quedarte ocho segundos quieto, mirando al infinito. Treinta euros.', replies: [
          { say: 'Nací para esto.', then: () => { c.task({ steps: [{ ...c.world([-2.6, -1.4]), label: 'Ponte en la marca del suelo y no te muevas', hold: 8 }], seconds: 40, who: 0, done: (k) => { k.earn(30); k.flash(); k.memory.extra = 1; k.act(null, 'clap', 5); k.hearsay('En San Jorge ruedan una película y han cogido a uno de la calle.'); return '¡Corten! ¡Qué presencia! ¡Qué manera de no hacer nada!'; }, fail: bye('Te has movido. Hasta la cigüeña lo ha hecho mejor.') }); c.act(1, 'camera', 20); return '¡Todos a su sitio! ¡Silencio!'; } },
          no('Yo sin guion no trabajo.', 'Ni yo, y mira.'),
        ] }) },
        { say: '¿De qué va la película?', then: bye('De una princesa, un túnel y una gallina de oro. Los del pueblo ya sabéis cuál.') },
        no('Paso, que me sacan feo.', 'Es de época: todos salen feos.'),
      ],
    }),
    incidents: [
      {
        id: 'frase', note: 'A la actriz se le ha olvidado la frase.', prompt: 'Soplarle la frase a Leonor', seconds: 34, who: 2,
        beats: [{ at: 0, who: 0, say: '¡Acción!', loud: true, does: 'point' }, { at: 2.5, who: 2, say: '«Capitán… la… la villa…»', does: 'scratch' }, { at: 8, who: 3, say: '(Bajito) Las llaves, Leonor.' }, { at: 13, who: 2, say: '¡Frase! ¡Que alguien me dé la frase!', loud: true }],
        offer: (c) => quiz(c, '¡Pst! ¡El guion! Lo del santo del día en que se tomó la ciudad… «¡Por…!»', '«¡Por San Jorge!»', ['«¡Por San Valentín!»', '«¡Por Santa Rita, Rita!»'], () => { c.cheer(0.5); c.earn(15); c.say(0, '¡Corten! ¡Buena! ¡Era la buena!', 'clap', true); return '«¡Por San Jorge!» …Me has salvado. Toma, para tus nervios.'; }, () => { c.say(0, '¡Corten! ¿Qué ha dicho?', 'mourn', true); c.act(1, 'camera', 6); return 'Lo he dicho. Con esa cara. Y se ha grabado.'; }),
      },
      {
        id: 'dron', note: 'El ayudante de dirección está al borde del llanto.', prompt: 'Preguntarle a Nacho qué pasa', seconds: 34, who: 4,
        beats: [{ at: 0, who: 4, say: '¡El burro! ¡Que no viene el burro!', loud: true, does: 'mourn' }, { at: 6, who: 0, say: 'Sin burro no hay escena, Nacho.', does: 'hips' }],
        offer: (c) => ({ text: 'El burro se ha plantado en la Cuesta de Aldana y no baja. ¿Tú sabes de burros?', replies: [
          { say: 'Ruédalo de lejos y pon el rebuzno.', then: () => { c.cheer(0.4); c.earn(20); return '¡Eso es… cine! Toma. Y yo no he dicho que fuera idea tuya.'; } },
          { say: 'Hago yo de burro.', then: () => { c.cheer(0.5); c.act(null, 'clap', 5); c.earn(5); c.hearsay('Uno ha hecho de burro en la película de San Jorge. Y bien, además.'); return 'Te… te lo agradezco. Te apunto en los créditos: «Burro: tú».'; } },
          no('Es listo, el burro.', 'Más que yo, que sí bajé.'),
        ] }),
      },
    ],
  },
  {
    id: 'peregrinos', name: 'Los del camino', hint: 'Peregrinos de la Vía de la Plata, a la puerta de Santiago.', x: 748, z: -643, angle: FACING, hours: [[6.5, 12], [16.5, 21.5]], set: 'mochilas',
    cast: [
      { name: 'Marisol', title: 'peregrina, desde Sevilla a pie', female: true, look: { hair: 0x4a3626, hairStyle: 'ponytail', hat: 0xa58a62, backpack: undefined, shirt: 0x5b7a4e, shorts: true, boots: 0x8a7a70 }, at: [-0.8, 0], turn: 0.3, does: ['stretch', 'drink', 'read'], lines: ['Doce días andando. El primero fue el peor. Y el segundo.', 'El camino te quita kilos y te da ampollas.'] },
      { name: 'Jean-Luc', title: 'peregrino, de Tours', elder: true, look: { hair: 0xd8d4cc, hairStyle: 'cropped', beardStyle: 'full', hat: 0x5a5148, shirt: 0x6f8a8c, shorts: true, boots: 0x8a7a70 }, at: [0.5, -0.1], turn: -0.2, carriage: 'cane', does: [undefined, 'watch', undefined], lines: ['Mil kilómetros y aún discuto con mi mujer. Por teléfono.', 'En Francia hay más sombra. Aquí hay más cielo.'] },
      { name: 'Hermana Paula', title: 'hospitalera del albergue', female: true, elder: true, look: { hair: 0xb9b5ac, hairStyle: 'short', shirt: 0xe2ddd0, vest: 0x44545e, skirt: 0x44545e }, at: [1.9, 0.5], turn: -0.9, does: ['talk', 'wave', 'listen'], lines: ['Sopa a las ocho. Y a las diez, silencio.', 'El que llega cojo, sale andando.'] },
    ],
    chats: [
      [[1, '¿Mañana, cuántos kilómetros?'], [0, 'Once. Un paseo.'], [1, 'Eso dijiste de los treinta.']],
      [[2, '¿Quién ha dejado las botas en la ventana?'], [0, 'Están castigadas, hermana.']],
    ],
    talk: (c, seat) => {
      if (seat === 2) return { text: 'Buenas. Si va a pie, hay cama. Si va en coche, hay cartel de «completo».', replies: [
        { say: 'Tome, para el albergue.', cost: 10, then: () => { c.cheer(0.5); c.memory.donor = 1; c.hearsay('Alguien ha dejado un donativo en el albergue de Santiago.'); return 'Dios se lo pague, y los de la sopa también.'; } },
        no('Yo soy más de sofá.', 'El sofá también es un camino. Cortito.'),
      ] };
      return { who: seat, text: 'Buen camino, amigo. ¿Tú eres de aquí? Una duda tenemos…', replies: [
        ...(c.bag.has('queso') ? [{ say: 'Os he traído un queso.', then: (s: Stage): string => { s.bag.delete('queso'); s.cheer(0.8); s.earn(20); s.act(null, 'clap', 5); return '¡Un queso entero! Esto vale más que la credencial. Ten, lo que llevábamos para cenar.'; } }] : []),
        { say: 'Dime, dime.', then: () => quiz(c, '¿Cuál es la siguiente etapa hacia el norte, saliendo de Cáceres?', 'Casar de Cáceres', ['Mérida', 'Zafra'], () => { c.earn(6); c.cheer(0.4); return '¡Casar! Y dicen que allí el queso se unta. Toma una concha, y para un café.'; }, () => { c.cheer(-0.1); return '¡Pero si de ahí venimos! Casi nos haces andar una semana hacia atrás.'; }) },
        { say: '¿Por qué lo hacéis?', then: () => ({ who: seat, text: seat === 0 ? 'Cerró la tienda donde trabajaba. Y pensé: o me siento, o ando.' : 'Prometí hacerlo con mi hermano. Él no llegó. Yo llevo su sombrero.', replies: [{ say: 'Que os vaya bien, de verdad.', then: () => { c.cheer(0.4); return 'Eso ya ayuda. Buen camino a ti también.'; } }] }) },
        no('Buen camino.', '¡Y buenas piernas!'),
      ] };
    },
    incidents: [
      {
        id: 'ampolla', note: 'Marisol no puede apoyar el pie.', prompt: 'Ayudar a Marisol', seconds: 38, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Ay! La ampolla. Ya no era una: son familia.', does: 'mourn' }, { at: 5, who: 1, say: 'Hay que coserla. Con hilo.', does: 'point' }, { at: 9, who: 0, say: '¿Con hilo? ¡Tú estás loco, Jean-Luc!' }],
        offer: (c) => ({ text: 'No doy un paso, y el botiquín se me quedó en la fuente, al lado de la iglesia.', replies: [
          { say: 'Voy a por él.', then: () => { c.task({ steps: [{ ...c.world([3.6, 4.2]), label: 'Coge el botiquín', hold: 1 }, { ...c.world([-0.8, 0.9]), label: 'Llévaselo a Marisol' }], seconds: 50, who: 0, done: (k) => { k.earn(12); k.cheer(0.6); return '¡Bendito seas! Mañana llego a Casar aunque sea a la pata coja.'; }, fail: bye('Déjalo, ya voy descalza. Como los de antes.') }); return 'Es una bolsita roja. ¡Gracias!'; } },
          { say: 'Tome, para un taxi.', cost: 8, then: () => { c.cheer(0.2); return '¿Un taxi? ¿En el camino? …No se lo digas a nadie.'; } },
          no('Ánimo.', 'Ánimo tengo. Me falta pie.'),
        ] }),
      },
    ],
  },
  {
    id: 'tuna', name: 'La tuna', hint: 'Rondan la Plaza Mayor en cuanto anochece.', x: 547, z: -536, angle: FACING, hours: [[20, 25.5]],
    cast: [
      ...([['«Bigotes»', 'tuno, guitarra', 'guitar', -0.8, 'moustache', 0x9a3b30], ['«Cuatrojos»', 'tuno, bandurria', 'guitar', 0.8, 'goatee', 0x2f7fae], ['«El Nuevo»', 'pardillo de la tuna, pandereta', 'clap', -2.1, undefined, 0xc9a13f]] as const).map(([name, title, does, x, beard, ribbon], i) => ({
        name, title, look: { shirt: 0x1c1b20, vest: 0x121116, pants: 0x17161a, scarf: ribbon, hairStyle: 'short' as const, beardStyle: beard, boots: 0x3a3a3e, ...(i === 1 ? { glasses: 'clear' as const } : {}) }, at: [x, i === 2 ? 0.3 : 0] as const, turn: 0, does: [does], busy: true, beat: true,
        lines: [['Repetí tercero cuatro veces. Por amor a la música.', 'Esta capa ha visto más mundo que un ministro.'], ['Estudio Derecho. Desde hace nueve años.', 'La bandurria no se toca: se convence.'], ['Me han hecho cargar con todo.', 'Yo quería apuntarme a natación.']][i]!,
      })),
      { name: 'Charito', title: 'la rondada', female: true, look: { hair: 0x35241a, hairStyle: 'long', shirt: 0xb5607a, skirt: 0x34495c }, at: [0.2, 2.6], turn: Math.PI, does: ['sway', 'listen', 'clap'], beat: true, lines: ['Es mi cumpleaños y mi hermana me ha hecho esto.', 'La tercera canción es la misma que la primera.'] },
    ],
    chants: { every: [9, 14], list: [{ who: 0, call: '♪ Asómate a la ventana, paloma cacereña… ♪', reply: '♪ …que la tuna ya está aquí ♪' }, { who: 1, call: '♪ Cuando la luna se asoma por Bujaco… ♪', reply: '♪ …canta la estudiantina ♪' }, { who: 0, call: '♪ Triste y sola se queda la Generala… ♪', reply: '♪ …sin estudiantes ♪' }] },
    chats: [[[2, '¿Puedo dejar ya la pandereta?'], [0, 'En tercero, Nuevo. En tercero.']], [[3, '¿Esa no la habéis cantado ya?'], [1, 'Es la versión larga.']]],
    talk: (c, seat) => ({
      who: seat === 3 ? 3 : 0, text: seat === 3 ? 'Ayúdame. Llevan media hora. ¿Los distraes tú?' : '¡Noble caballero! ¿Una ronda a cambio de unas monedas para nuestra pobre cena?',
      replies: seat === 3 ? [
        { say: '¡Eh, tunos! ¡Una para mí!', then: () => { c.cheer(0.3); c.memory.savior = 1; c.earn(10); c.say(0, '¡A sus órdenes, caballero!', 'guitar', true); return '(Te mete algo en el bolsillo.) Eres mi héroe.'; } },
        no('Feliz cumpleaños.', 'Gracias. Ya van seis veces hoy.'),
      ] : [
        { say: 'Dedicádsela a esa chica.', cost: 6, then: () => { c.act(3, 'sway', 12); c.cheer(0.5); c.say(1, '♪ Clavelitos no: ¡encinitas de mi tierra! ♪', 'guitar', true); return '¡Va por usted, Charito, de parte de un admirador con bolsillo!'; } },
        { say: 'Cantadme algo a mí.', cost: 6, then: () => { c.cheer(0.4); for (const i of [1, 2]) c.say(i, '♪ ¡Y olé! ♪', undefined, true); return '♪ Caballero, caballero, no se vaya sin cenar… ♪ ¡Y nosotros tampoco!'; } },
        { say: '¿Y vosotros cuándo estudiáis?', then: bye('En septiembre, caballero. Siempre en septiembre.') },
        no('No llevo suelto.', 'También aceptamos croquetas.'),
      ],
    }),
    incidents: [
      {
        id: 'agua', note: 'Un vecino amenaza con vaciar un cubo sobre la tuna.', prompt: 'Calmar los ánimos con Bigotes', seconds: 32, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Cuidado, que en el segundo tienen un cubo!', loud: true, does: 'point' }, { at: 4, who: 2, say: '¡A mí no, que la capa es prestada!', loud: true, does: 'cower' }, { at: 9, who: 0, say: '¡El arte no se rinde!', loud: true }],
        offer: (c) => ({ text: '¡Vecino hostil a las doce! ¿Resistimos o tocamos retirada?', replies: [
          { say: 'Una nana, y bajito.', then: () => { c.cheer(0.4); c.earn(10); c.act(null, 'sway', 8); return '♪ Duerme, vecino, duerme… ♪ ¡Ha cerrado la ventana! Eres un estratega.'; } },
          { say: '¡Más fuerte!', then: (s) => { for (const i of [1, 2]) s.say(i, '♪ ¡¡ASÓMATE A LA VENTANA!! ♪', undefined, true); s.act(null, 'cower', 3); s.hearsay('Anoche tiraron un cubo de agua a la tuna en la Plaza.'); return '¡¡ASÓM…!! Glub. Agua fría. Mucha.'; } },
          { say: 'Retirada.', then: bye('Una tuna no se retira: cambia de balcón.') },
        ] }),
        missed: (c) => c.act(null, 'cower', 3),
      },
    ],
  },
  {
    id: 'estatua', name: 'El hidalgo de piedra', hint: 'Una estatua de la Plaza Mayor que, a veces, respira.', x: 553, z: -531, angle: FACING, hours: [[10.5, 19.5]], set: 'pedestal',
    cast: [
      { name: 'El hidalgo', title: 'estatua viviente', look: { skin: 0x8f8f94, hair: 0x9a9a9c, shirt: 0xa6a6a8, vest: 0x8e8e92, pants: 0x9a9a9c, boots: 0xa2a2a6, hat: 0x9c9ca0, gloves: true, hairStyle: 'short', beardStyle: 'goatee', glasses: undefined, manner: { stoop: 0, swing: 0, sway: 0, chin: 0 } }, at: [0, 0], turn: 0, does: ['statue'], busy: true, lines: ['…'] },
      { name: 'Vega', title: 'la que pasa la gorra', female: true, look: { hair: 0x9a2f4a, hairStyle: 'curly', jacket: 0xc9a13f, hat: undefined }, at: [1.7, 0.5], turn: -0.7, does: ['wave', 'hips', 'clap'], lines: ['¡Una moneda y el hidalgo despierta!', 'Lleva dos horas sin rascarse. ¡Dos!', 'De noche se le quita con agua y jabón.'] },
    ],
    chats: [],
    talk: (c, seat) => ({
      who: seat === 0 ? 1 : seat, text: 'No contesta, no. Una moneda en la gorra y a lo mejor.',
      replies: [
        { say: '(Echas un euro)', cost: 1, then: () => { c.act(0, 'flourish', 6); c.memory.coins = (c.memory.coins ?? 0) + 1; c.cheer(0.2); c.say(0, any(c, ['Doncel, vuestra bolsa os honra.', 'Bajo las Veletas hay agua, y en el agua, un secreto.', 'Me pica la nariz desde las once.', 'Yo conocí a los Golfines. Gente difícil.']), 'flourish'); return '¡Ha hablado! Es que hoy está dicharachero.'; } },
        { say: '(Le haces cosquillas)', then: () => { if (c.rnd() < 0.5) { c.act(0, 'stretch', 3); c.earn(5); c.cheer(0.4); return '¡Se ha reído! Es la primera vez en tres años. Ten, apuesta perdida.'; } c.cheer(-0.2); return 'Nada. Es un profesional. Y tú, un pesado.'; } },
        no('Bonita estatua.', 'Es mi marido.'),
      ],
    }),
    incidents: [
      {
        id: 'paloma', note: 'Una paloma se ha posado en el hidalgo.', prompt: 'Ayudar al hidalgo', seconds: 26, who: 1,
        beats: [{ at: 0, who: 1, say: '¡No te muevas! ¡Tienes una paloma en el sombrero!', loud: true, does: 'handsup' }, { at: 5, who: 0, say: '(Sin mover los labios) Quítamela.' }, { at: 12, who: 0, say: '(Sin mover los labios) Se ha hecho caca, ¿verdad?' }],
        offer: (c) => ({ text: 'Si se mueve, pierde el récord. ¡Haz algo, por favor!', replies: [
          { say: '¡Fus, fus!', then: () => { c.cheer(0.4); c.earn(8); c.say(0, '(Sin mover los labios) Gracias.'); return '¡Se ha ido! Tres horas quieto, ¡récord de la Plaza!'; } },
          { say: '(Das una palmada enorme)', then: () => { c.act(0, 'handsup', 2.5); c.cheer(-0.2); c.say(0, '¡Ay, qué susto!', 'handsup', true); return '¡Récord perdido! ¡Tres horas a la basura!'; } },
          { say: 'Queda más realista.', then: bye('…Pues tienes razón. Ahora sí parece de verdad.') },
        ] }),
      },
    ],
  },
  {
    id: 'fiesta', name: 'La quedada de Albatros', hint: 'De noche, música y baile en la plaza de Albatros.', x: -146, z: -331, angle: FACING, hours: [[21.5, 27.5]], set: 'fiesta',
    cast: [
      { name: 'Noa', title: 'pinchadiscos de la quedada', female: true, look: { hair: 0x3a5f8a, hairStyle: 'bob', headphones: 0x2a2a2e, jacket: 0x3b3a40 }, at: [0.2, -0.35], turn: 0, does: ['sway', 'reach', 'dance'], beat: true, lines: ['Peticiones, a partir de la una.', 'La batería, al siete por ciento. Rezad.'] },
      { name: 'Izan', title: 'el que no para de bailar', look: { shirt: 0xd4562e, shortSleeves: true, hairStyle: 'curly', hair: 0x1d1713 }, at: [-1.5, 1.7], turn: 2.4, does: ['dance'], beat: true, lines: ['¡Esta es mi canción! ¡Todas son mi canción!', 'Mañana tengo examen de conducir.'] },
      { name: 'Aitana', title: 'estudiante de Enfermería', female: true, look: { hair: 0xb98a48, hairStyle: 'long', shirt: 0xe2ddd0, skirt: 0x7a4a6a }, at: [0, 2.6], turn: Math.PI, does: ['dance', 'dance', 'drink'], beat: true, lines: ['Yo cuento los vasos, que luego pasa lo que pasa.', '¡No piséis el altavoz!'] },
      { name: 'Yeray', title: 'el que siempre pide algo', look: { hair: 0x241a15, hairStyle: 'cropped', jacket: 0x5b7a4e, cap: 0x35353a }, at: [1.6, 1.6], turn: -2.3, does: ['drink', 'dance', 'phone'], beat: true, lines: ['¿Alguien tiene hielo?', '¿Alguien tiene cargador?', '¿Alguien tiene cinco euros?'] },
      { name: 'Claudia', title: 'la que quiere irse a casa', female: true, look: { hair: 0x4a3626, hairStyle: 'bun', jacket: 0x8c3f45 }, at: [2.9, 0.4], turn: -1.3, does: ['phone', 'watch', 'listen'], lines: ['Una más y nos vamos. Eso dijisteis hace tres.', 'Tengo frío, sueño y hambre. Por ese orden.'] },
    ],
    chats: [[[4, '¿Nos vamos?'], [1, '¡La última!'], [4, 'Eso dijiste a las once.']], [[3, '¿Alguien tiene…?'], [2, 'No, Yeray.']], [[0, '¿Más bajo o más alto?'], [2, 'Más bajo, que hay gente durmiendo.'], [1, '¡Más alto!']]],
    talk: (c, seat) => ({
      who: seat, text: seat === 4 ? 'Dime que tienes coche. O que eres un taxi. O una cama.' : seat === 3 ? 'Eh, ¿tienes cinco euros? Es para hielo. Te lo juro.' : '¡Vente, que cabemos todos! ¿Bailas o eres de los de la pared?',
      replies: [
        ...(seat === 3 ? [{ say: 'Toma, anda.', cost: 5, then: (): string => { c.cheer(0.4); c.memory.ice = 1; return '¡Grande! Vuelvo en dos minutos. (No va a volver.)'; } }] : []),
        ...(seat === 4 ? [{ say: 'Venga, te acompaño hasta la parada.', then: (): string => { c.task({ steps: [{ ...c.world([9, 11]), label: 'Acompaña a Claudia hasta la calle' }], seconds: 70, escort: 4, done: (k) => { k.earn(10); k.cheer(0.4); return 'Ya veo el taxi. Gracias, en serio. Toma, tu parte de la carrera.'; }, fail: bye('Da igual, me quedo. Una más. La última.') }); return '¡Por fin alguien! Despacito, que llevo estos zapatos.'; } }] : []),
        { say: '¡A bailar!', then: () => { c.act(null, 'dance', 12); c.cheer(0.5); c.memory.dancer = (c.memory.dancer ?? 0) + 1; return c.memory.dancer > 1 ? '¡Ya es de la casa! ¡Subid eso!' : '¡Eso es! ¡Suelta los hombros! …Los tuyos.'; } },
        { say: 'Bajad la música, que es tarde.', then: () => { c.act(null, 'listen', 5); c.cheer(-0.15); c.memory.quiet = 1; c.hearsay('En Albatros bajaron la música en cuanto alguien se lo pidió bien.'); return 'Vale, vale… La bajo. Pero que conste que era un temazo.'; } },
        no('Mañana madrugo.', '¡Mañana es dentro de mucho!'),
      ],
    }),
    incidents: [
      {
        id: 'patrulla', note: 'Dicen que viene la policía a mirar la quedada.', prompt: 'Hablar con Noa', seconds: 32, who: 0,
        beats: [{ at: 0, who: 4, say: '¡Que suben los municipales!', loud: true, does: 'point' }, { at: 3, who: 1, say: '¿Otra vez? ¡Si no hacemos nada!', does: 'handsup' }, { at: 7, who: 0, say: '¿Qué hago? ¿La quito o la dejo?' }],
        offer: (c) => ({ text: '¡Rápido! Tú tienes cara de saber de leyes. ¿Qué hacemos?', replies: [
          { say: 'Apágala, recoged y aquí no ha pasado nada.', then: () => { c.cheer(0.2); c.earn(10); c.act(null, 'kneel', 5); return '¡Todos a recoger vasos! Has salvado el altavoz. Toma, del bote.'; } },
          { say: 'Diles que es un cumpleaños.', then: () => { for (const i of [1, 2, 3]) c.say(i, '¡Cumpleaños feliiiz…!', 'clap', true); c.cheer(0.4); return '¿Y de quién? …¡De Claudia! ¡Felicidades, Claudia!'; } },
          { say: '¡Sube el volumen!', then: () => { c.act(null, 'dance', 10); c.hearsay('Anoche en Albatros no se podía dormir.'); return '¡Que nos multen bailando!'; } },
        ] }),
        missed: (c) => c.say(1, 'Era el camión de la basura. ¡Sigue, sigue!', 'dance', true),
      },
      {
        id: 'mareo', note: 'Izan no se encuentra bien.', prompt: 'Atender a Izan', seconds: 32, who: 1,
        beats: [{ at: 0, who: 1, say: 'Uy. Se me mueve la plaza.', does: 'tipsy' }, { at: 5, who: 2, say: '¡Izan, siéntate! ¡Dejadle aire!', loud: true, does: 'point' }, { at: 12, who: 1, say: 'Estoy perfectíssssimo.', does: 'tipsy' }],
        offer: (c) => ({ text: 'Tío… ¿tú también tienes dos cabezas?', replies: [
          { say: 'Bebe agua y siéntate. Toma.', cost: 2, then: () => { c.cheer(0.5); c.act(1, 'drink', 6); c.earn(6); c.say(2, 'Gracias. Una futura enfermera te lo agradece.'); return 'Agua… qué invento. Eres mi mejor amigo. ¿Cómo te llamas?'; } },
          { say: 'Llama a tu madre.', then: () => { c.act(1, 'handsup', 3); return '¡A mi madre no! Mira, ya estoy sobrio. Mira qué sobrio.'; } },
        ] }),
      },
    ],
  },
  {
    id: 'fresca', name: 'Las del fresco', hint: 'Sillas a la puerta en la Judería Vieja, al caer la tarde.', x: 686, z: -297, angle: FACING, hours: [[18.5, 25]], set: 'tertulia',
    cast: [
      { name: 'Doña Purificación', title: 'la memoria del barrio', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x2f2b30, skirt: 0x2a2628, scarf: undefined, glasses: 'clear' }, at: [-1, -0.2], turn: 0.4, seated: true, does: [undefined, 'talk', 'wave'], lines: ['En esta calle hemos sido treinta niños. Hoy, tres gatos.', 'Yo he visto rodar aquí a romanos, a caballeros y a un dragón.'] },
      { name: 'Marcelina', title: 'la que lo sabe todo', female: true, elder: true, look: { hair: 0xa8a39b, hairStyle: 'curly', shirt: 0x7a4a6a, skirt: 0x34495c }, at: [0.1, -0.5], turn: 0, seated: true, does: ['talk', 'point', 'listen'], lines: ['No es por hablar, pero voy a hablar.', 'La del cuatro ha cambiado las cortinas. Por algo será.'] },
      { name: 'Señor Ovidio', title: 'zapatero retirado', elder: true, look: { hair: 0xb9b5ac, hairStyle: 'bald', shirt: 0x6f8a8c, vest: 0x575048 }, at: [1.2, -0.2], turn: -0.4, seated: true, does: ['listen', undefined, 'drink'], lines: ['Los zapatos hablan. Los suyos dicen que corre mucho.', 'Yo aquí ni pincho ni corto. Escucho.'] },
    ],
    chats: [
      [[1, '¿Habéis visto a la nieta de la Juani?'], [0, '¿La que vive en Madrid?'], [1, 'Vivía. Ha vuelto. ¡Con uno!'], [2, 'Dejad a la muchacha.']],
      [[2, 'Mañana llueve.'], [0, 'Tú y tu rodilla.'], [2, 'La rodilla no miente, Puri.']],
      [[0, 'Antes se dormía con la puerta abierta.'], [1, 'Antes no había nada que robar.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.guest ? 'Ya está aquí este. Siéntate, hijo, aunque sea en el escalón.' : 'Buenas noches nos dé Dios. ¿Y tú de quién eres?',
      replies: [
        ...(c.bag.has('manta') ? [{ say: 'Le traigo una manta, que refresca.', then: (s: Stage): string => { s.bag.delete('manta'); s.memory.guest = 1; s.cheer(0.9); s.earn(35); s.hearsay('A la Purificación le han regalado una manta. ¡Uno de la calle!'); return '¿Para mí? Ay… Toma, esto lo guardaba para un nieto que no viene. No digas que no.'; } }] : []),
        { say: 'Cuénteme algo de por aquí.', then: () => {
          c.memory.guest = 1;
          const n = c.memory.tale = (c.memory.tale ?? -1) + 1;
          const tales = [
            'Lo de la Mansaborá. La hija del caíd se enamoró de un capitán cristiano y le dio la llave de un pasadizo. Tomaron la villa.',
            'Las torres estaban mochas porque la reina Isabel las mandó cortar. Menos la de las Cigüeñas, que su dueño era de los suyos.',
            'Debajo de las Veletas hay un aljibe con columnas como una iglesia. De niña me asomaba y me contestaba el agua.',
          ];
          const ends = ['Y su padre la maldijo: gallina de oro para siempre. La noche de San Jorge sale con sus polluelos. Yo la he oído.', 'Desde entonces, los demás miran esa torre de reojo. Han pasado quinientos años y ahí siguen.', 'Y no te asomes de noche, que contesta otra cosa.'];
          return { who: 0, text: tales[n % 3]!, replies: [{ say: '¿Y qué pasó?', then: () => { c.cheer(0.3); return ends[n % 3]!; } }, no('Eso son cuentos.', 'Cuentos, dice. Y tú qué sabrás.')] };
        } },
        { say: '¿Qué se dice por el barrio?', then: () => ({ who: 1, text: any(c, ['Que en la obra de San Blas sacan más piedras que tubos.', 'Que la tuna le ronda a una que no la aguanta.', 'Que hay uno de piedra en la Plaza que respira.', 'Que ruedan una película en San Jorge y pagan por estarse quieto.', 'Que en Caldereros canta la Saray, y que hay que oírla.']), replies: [{ say: '¡No me diga!', then: () => { c.cheer(0.2); return 'Lo que oyes. Pero yo no te he dicho nada.'; } }] }) },
        no('Buenas noches.', 'Con Dios, hijo. Abrígate.'),
      ],
    }),
    incidents: [
      {
        id: 'gato', note: 'A Doña Purificación se le ha escapado el gato.', prompt: 'Hablar con Doña Purificación', seconds: 45, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Bujaquito! ¿Dónde está mi gato?', loud: true, does: 'handsup' }, { at: 5, who: 1, say: 'Lo he visto tirar para abajo. Con mucha prisa.', does: 'point' }, { at: 14, who: 0, say: 'Es que es muy mayor, y no ve…', does: 'mourn' }],
        offer: (c) => ({ text: 'Es pardo y contesta por Bujaquito. Se mete siempre por el mismo rincón, ahí abajo.', replies: [
          { say: 'Yo se lo traigo.', then: () => { c.memory.guest = 1; c.task({ steps: [{ ...c.world([-1.6, 5.2]), label: 'Busca al gato, sin asustarlo', hold: 2.5 }, { ...c.world([-1, 1.3]), label: 'Lleva a Bujaquito con Doña Purificación' }], seconds: 65, who: 0, done: (k) => { k.earn(20); k.cheer(0.8); return '¡Bujaquito, sinvergüenza! Toma, hijo, para un helado. ¡No me lo desprecies!'; }, fail: bye('Ya volverá cuando tenga hambre. Como todos los hombres.') }); return 'Llámalo bajito, que se asusta.'; } },
          { say: 'Los gatos vuelven solos.', then: () => { c.cheer(-0.2); return 'Los gatos sí. Los que se van son los hijos.'; } },
        ] }),
        missed: (c) => c.say(2, 'Puri, lo tienes debajo de la silla.', 'point'),
      },
    ],
  },
  {
    id: 'juzgado', name: 'Las noticias', hint: 'Una reportera hace guardia ante la Audiencia.', x: 680, z: -741, angle: FACING, hours: [[8.5, 14.5], [17, 19.5]],
    cast: [
      { name: 'Nerea Lobo', title: 'reportera de Canal Adarve', female: true, look: { hair: 0xb98a48, hairStyle: 'bob', jacket: 0x2f6b8a, pants: 0x25262b }, at: [0, 0.2], turn: 0, does: ['mic', 'mic', 'phone'], carriage: 'mic', lines: ['¿Estamos en directo? ¿No? ¿Y ahora?', 'Seis horas para veinte segundos de tele.'] },
      { name: 'Txema', title: 'cámara de Canal Adarve', look: { hair: 0x5f4630, hairStyle: 'bald', beardStyle: 'full', vest: 0x4a5a3a, shirt: 0x3b3a40 }, at: [0.3, 2.1], turn: Math.PI, does: ['camera'], carriage: 'camera', busy: true, lines: ['Un paso a la izquierda, que sale una papelera.', 'Grabando. O no. Espera.'] },
      { name: 'Don Celedonio', title: 'abogado', elder: true, look: { hair: 0xb9b5ac, hairStyle: 'short', jacket: 0x2f343c, pants: 0x2f3138, satchel: 0x4a3020, glasses: 'clear' }, at: [-1.7, -0.4], turn: 0.7, does: ['watch', 'call', 'listen'], lines: ['Mi cliente es inocente. ¿Cuál? Todos.', 'Protesto. Es la costumbre.'] },
      { name: 'Amelia', title: 'procuradora', female: true, look: { hair: 0x1d1713, hairStyle: 'bun', jacket: 0x575048, skirt: 0x2f3138, pants: 0x2a2628 }, at: [-2.7, 0.5], turn: 1.1, does: ['read', 'phone', 'hips'], lines: ['El sumario pesa cuatro kilos. Lo he pesado.', 'A las dos cierra el registro. A las dos menos cinco, en realidad.'] },
    ],
    chats: [[[0, 'Txema, ¿se me ve bien?'], [1, 'Se te ve. Bien ya es otra cosa.']], [[2, 'Compañera, ¿café?'], [3, 'Me debe usted cuatro.'], [2, 'Prescribieron.']]],
    talk: (c, seat) => {
      if (seat >= 2) return { who: seat, text: 'Una consulta son veinte euros. Un consejo, cinco. Callarme, también cinco.', replies: [
        { say: 'Un consejo, venga.', cost: 5, then: () => any(c, ['Si le siguen dos patrullas, cambie de calle y de ritmo. Y no me cite.', 'Lo que no se ve, no se declara.', 'Nunca corra delante de un guardia. Ande. Con la cabeza alta.']) },
        { say: '¿Ganan muchos juicios?', then: bye('Los empatamos, que tiene más mérito.') },
        no(),
      ] };
      return { who: 0, text: '¡Disculpe! Canal Adarve. ¿Dos preguntas para las noticias? Será un segundo.', replies: [
        { say: 'Adelante.', then: () => { c.act(1, 'camera', 20); c.flash(); return { who: 0, text: any(c, ['¿Qué es lo mejor de Cáceres?', '¿Se vive bien aquí?', '¿Qué le pediría al alcalde?']), replies: [
          { say: 'La gente. Y las migas.', then: () => { c.earn(10); c.cheer(0.4); c.hearsay('¡Te he visto en la tele! Hablabas de las migas.'); return '¡Perfecto! Sale a las nueve. Y esto, por el tiempo.'; } },
          { say: 'Que todo está a quince minutos.', then: () => { c.earn(10); c.hearsay('Ha salido uno en la tele diciendo que aquí todo está a quince minutos. ¡Y es verdad!'); return 'Eso lo dicen todos. ¡Porque es verdad! Gracias.'; } },
          { say: '¡Hola, mamá!', then: () => { c.act(1, 'mourn', 4); c.hearsay('En las noticias salió uno saludando a su madre.'); return '…Corta, Txema. Corta.'; } },
        ] }; } },
        { say: 'Sin comentarios.', then: () => { c.hearsay('Dicen que hay uno que sale del juzgado sin hacer declaraciones. Algo habrá hecho.'); return '¡«Sin comentarios»! ¡Txema, eso es un titular!'; } },
        no('No me saque.', 'Lo pixelamos, no se apure.'),
      ] };
    },
    incidents: [
      {
        id: 'directo', note: 'Entran en directo y les falta el invitado.', prompt: 'Salvar el directo de Nerea', seconds: 34, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Nerea, treinta segundos para el directo!', loud: true }, { at: 3, who: 0, say: '¿Y el experto? ¿Dónde está el experto?', loud: true, does: 'handsup' }, { at: 12, who: 1, say: '¡Quince!', loud: true }],
        offer: (c) => ({ text: '¡Usted! Es experto en… ¡patrimonio! ¿Verdad que sí? ¡Tres, dos, uno…!', replies: [
          { say: 'Lo importante aquí es la piedra: granito y cuarcita.', then: () => { c.flash(); c.earn(35); c.cheer(0.6); c.act(1, 'camera', 6); c.hearsay('¿Has visto al experto en piedras de la tele? Qué bien habla.'); return '¡…y desde la Audiencia, devolvemos la conexión! ¡Es usted un crack!'; } },
          { say: 'Yo solo venía a por el pan.', then: () => { c.flash(); c.earn(10); c.cheer(0.2); c.hearsay('Hay uno en la tele que iba a por el pan. ¡Lo que me he reído!'); return '…«La voz de la calle», señoras y señores. ¡Gracias!'; } },
          { say: '(Sales corriendo)', then: bye('¡Vuelva! ¡Vuelva, por favor!') },
        ] }),
        missed: (c) => c.say(0, '…y hoy, en la Audiencia, hace… bueno. Viento.', 'mic'),
      },
    ],
  },
  {
    id: 'reparto', name: 'La mesa de voluntarios', hint: 'Recogida de alimentos en la plaza de los Conquistadores.', x: 379, z: 114, angle: FACING, hours: [[9.5, 14.5], [16.5, 20.5]], set: 'reparto',
    cast: [
      { name: 'Inmaculada', title: 'coordinadora de voluntarios', female: true, look: { hair: 0x5f4630, hairStyle: 'short', shirt: 0xe2ddd0, vest: 0x2f8a6a, reflective: true, glasses: 'clear' }, at: [-0.6, -0.8], turn: 0, does: ['talk', 'reach', 'read'], lines: ['Legumbre hay de sobra. Lo que falta es aceite.', 'Cada caja es una familia. Así las cuento yo.'] },
      { name: 'Samu', title: 'voluntario de diecinueve años', look: { hair: 0x1d1713, hairStyle: 'curly', shirt: 0x6f8a8c, vest: 0x2f8a6a, reflective: true }, at: [0.7, -0.8], turn: 0, does: ['reach', 'wave', 'reach'], lines: ['Vine por los créditos y me quedé por la gente.', '¡Un kilo de arroz, aunque sea!'] },
      { name: 'Gloria', title: 'vecina de Aldea Moret', female: true, look: { hair: 0x15110f, hairStyle: 'ponytail', skin: 0x9a7660, shirt: 0xc9a13f, skirt: 0x34495c }, at: [-0.4, 1.4], turn: Math.PI, does: ['talk', 'listen', 'hips'], lines: ['El año pasado venía a pedir. Este vengo a dar.', 'Mis hijos comen como limas.'] },
    ],
    chats: [[[1, '¿Cuántas cajas van?'], [0, 'Ciento doce. Y dos con patas, que se mueven.'], [1, '¡Es el gato otra vez!']], [[2, 'Traigo lentejas, y un abrazo.'], [0, 'El abrazo, primero.']]],
    talk: (c, seat) => ({
      who: seat, text: c.memory.gave ? '¡Nuestro benefactor! ¿Vienes a dar o a cargar?' : 'Recogemos comida para familias de la ciudad. Lo que sea ayuda.',
      replies: [
        { say: 'Toma, diez euros.', cost: 10, then: () => { c.memory.gave = (c.memory.gave ?? 0) + 1; c.cheer(0.5); c.act(null, 'clap', 4); c.hearsay('En Conquistadores hay uno que da dinero para las cajas de comida.'); return 'Con esto salen dos cajas. Gracias de corazón.'; } },
        { say: '¿Os ayudo a cargar?', then: () => { const from = { ...c.world([-3.2, 2.4]), label: 'Coge un saco de legumbres', hold: 0.5 }; const to = { ...c.world([3.6, 1.6]), label: 'Llévalo al montón del reparto', load: true }; c.task({ steps: [from, to, from, to], seconds: 80, who: 0, done: (k) => { k.memory.gave = (k.memory.gave ?? 0) + 1; k.cheer(0.6); k.say(1, '¡Vaya brazos!', 'clap'); return 'Hoy cenan dos familias más. Eso no se paga, pero toma un café.'; }, fail: bye('No pasa nada. Mañana habrá más, por desgracia.') }); return '¡Manos! Lo que más falta hace. Dos viajes.'; } },
        { say: '¿Y si me llevo yo la caja?', then: () => { c.cheer(-0.5); c.act(null, 'hips', 4); return 'Si te hace falta, te la doy. Si no, piénsalo esta noche.'; } },
        no('Otro día.', 'Aquí estaremos. Ojalá no hiciera falta.'),
      ],
    }),
    incidents: [
      {
        id: 'pena', note: 'Gloria no sabe cómo pedir algo.', prompt: 'Hablar con Gloria', seconds: 34, who: 2,
        beats: [{ at: 0, who: 2, say: 'Inma… ¿no habrá leche de bebé?' }, { at: 4, who: 0, say: 'Se acabó ayer, Gloria. Lo siento.', does: 'mourn' }, { at: 10, who: 2, say: 'Bueno. Ya me apaño. Siempre me apaño.', does: 'mourn' }],
        offer: (c) => ({ text: 'Nada, nada. Es para mi vecina, que ha tenido una niña y está sola.', replies: [
          { say: 'Toma, compra la que haga falta.', cost: 12, then: () => { c.cheer(0.9); c.act(null, 'clap', 5); c.memory.gave = (c.memory.gave ?? 0) + 1; c.hearsay('Una niña de Aldea Moret tiene leche porque uno que pasaba la pagó.'); return 'Esa niña se va a llamar como tú. ¿Cómo te llamas? …Ay, espero que sea bonito.'; } },
          { say: 'Pregunta en la farmacia de Antonio Hurtado.', then: () => { c.cheer(0.2); return 'Ahí no se me había ocurrido. Voy ahora mismo.'; } },
          no('Qué mala suerte.', 'Suerte es otra cosa.'),
        ] }),
      },
    ],
  },
];

/** Todos los rincones; `walk` da los puntos del paseo de Cánovas. */
export const cornersOf = (walk: (along: number, side: number) => Vec2): readonly CornerDef[] => [march(walk), ...others, ...WEST, ...SOUTH, ...EAST, ...DEEP, ...HIGH, ...ARMS, ...CAMPUS, ...MONTE, ...FERIAL, ...GOLFOS, ...FARWEST].map((def) => {
  const recall = RECALLS[def.id];
  return recall ? { ...def, recall } : def;
});
