import type { CastDef, CornerDef } from '../../game/corners';
import { localToWorld, type BuildingDef } from '../building';
import { any, bye, no, quiz } from './rincon';

/**
 * Gente de las discotecas de La Madrila. Cada sala es un rincón más, solo que
 * bajo techo: los sitios van en metros desde la esquina del fondo del local, como sus muebles.
 */
type Night = Omit<CornerDef, 'x' | 'z' | 'angle' | 'hours' | 'chance'>;

const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
const BACK = Math.PI;

const NIGHTS: Readonly<Record<string, Night>> = {
  'SALA NIZA': {
    id: 'sala-niza', name: 'La pista de la Sala Niza', hint: 'Vinilos y bola de espejos en la calle Doctor Fleming. Abre a las 23:00.',
    cast: [
      { name: 'Rulo', title: 'pincha vinilos desde que eran novedad', look: { hair: 0x8f8a84, hairStyle: 'long', beardStyle: 'goatee', shirt: 0x5a2a7a, headphones: 0x1d1d20 }, at: [2.9, 0.6], turn: 0, does: ['groove', 'reach', 'groove'], busy: true, lines: ['¡Esta la bailó tu madre aquí mismo!', 'Sin ordenador. Si salta la aguja, es que os habéis pasado botando.'] },
      { name: 'Marta', title: 'la que se sabe todas las letras', female: true, look: { hair: 0x9a4a2a, hairStyle: 'long', shirt: 0xe04aa8, shortSleeves: true }, at: [2.1, 3.2], turn: 0.5, does: ['dance', 'jump'], beat: true, lines: ['¡Me la sé! ¡Esta me la sé!', 'Mañana no tengo voz. Mañana no tengo nada.'] },
      { name: 'Goyo', title: 'el que baila siempre igual', look: { hair: 0x2a2018, hairStyle: 'short', shirt: 0xe2ddd0, glasses: 'clear' }, at: [3.6, 3.3], turn: -0.6, does: ['groove'], lines: ['Un paso a la izquierda y otro a la derecha. No falla.', 'Llevo veinte años con este paso. Es un clásico.'] },
      { name: 'Irene', title: 'vino solo a acompañar', female: true, look: { hair: 0x1d1713, hairStyle: 'bob', jacket: 0x34495c }, at: [2.7, 4.6], turn: BACK, does: ['dance', 'groove', 'film'], beat: true, lines: ['Una y me voy. Eso dije hace tres horas.', 'Solo he venido a acompañar a Marta.'] },
      { name: 'Sergio', title: 'el que no suelta el vaso', look: { hair: 0x4a3626, hairStyle: 'curly', shirt: 0x2e6b7a }, at: [4.1, 4.9], turn: -2.4, does: ['drink', 'groove', 'drink'], lines: ['Es agua con gas. En serio. Conduzco yo.', 'Bailo mejor con algo en la mano. Me da equilibrio.'] },
      { name: 'Lola', title: 'espera a que pongan una lenta', female: true, look: { hair: 0xc8a05a, hairStyle: 'bun', shirt: 0x8c3f45 }, at: [0.62, 3.1], turn: EAST, seated: true, does: ['phone', 'watch', 'clap'], lines: ['Estos zapatos son para estar sentada.', 'Si ponen una lenta, me levanto. Si no, no.'] },
      { name: 'Bruno', title: 'portero de la Sala Niza', look: { hair: 0x1d1713, hairStyle: 'bald', beardStyle: 'full', jacket: 0x1c1d20 }, at: [2.65, 8.75], turn: 0, does: ['guard', 'behind', 'guard'], lines: ['Buenas noches. Despacito, que hay escalón.', 'Dentro, sin empujar. Fuera, sin gritar. Que hay vecinos.'] },
    ],
    chats: [
      [[1, '¡Rulo! ¡La de siempre!'], [0, 'La de siempre la he puesto dos veces.'], [1, '¡Pues tres!']],
      [[3, 'Goyo, ¿tú cambias alguna vez de paso?'], [2, '¿Para qué, si este funciona?']],
      [[4, '¿Alguien ha visto mi chaqueta?'], [3, 'La llevas atada a la cintura, Sergio.']],
    ],
    talk: (c, seat) => (seat === 6 ? {
      who: 6, text: c.memory.amigo ? 'Hombre, tú. Pasa, que hoy hay sitio.' : 'Noche tranquila. Dentro se baila, y aquí se respira. ¿Todo bien?',
      replies: [
        { say: '¿Hay mucha gente?', then: bye('La justa para que no se note cuando bailas mal.') },
        { say: '¿Nunca entras a bailar?', then: () => { c.memory.amigo = 1; c.cheer(0.2); return 'A las cinco, cuando cierro. Con la fregona. No se lo cuentes a nadie.'; } },
        no('Buenas noches.', 'Buenas noches.'),
      ],
    } : {
      who: seat, text: seat === 0 ? '¡Habla alto! ¿Petición o queja?' : seat === 5 ? 'Siéntate si quieres. Aquí se ve todo y no se suda nada.' : any(c, ['¡Muévete, que la pista se enfría!', '¿Vienes a bailar o a sujetar la pared?']),
      replies: seat === 0 ? [
        { say: 'Una de las que se cantan a gritos.', then: () => { c.act(null, 'jump', 9); c.cheer(0.4); c.say(1, '¡¡Esta es la mía!!', 'jump', true); return '¡Marchando! ¡Sujetad los vasos!'; } },
        { say: 'Una lenta, para Lola.', then: () => { c.memory.lenta = 1; c.act(null, 'sway', 10); c.cheer(0.3); c.say(5, '¡Por fin! ¡Alguien con criterio!', 'clap'); return 'Hacía seis años que nadie me pedía una lenta. Toma ya.'; } },
        { say: '¿Qué disco es ese?', then: (k) => quiz(k, 'A ver si sabes algo. Un vinilo de los pequeños, de una canción por cara, ¿a cuántas vueltas va?', 'A cuarenta y cinco.', ['A treinta y tres.', 'A cien.'], (s) => { s.memory.amigo = 1; s.cheer(0.3); return '¡Este ha tenido tocadiscos! Pide lo que quieras.'; }, () => 'Con esa respuesta te pongo un pasodoble.') },
        no('Nada, sigue.', '¡A mandar!'),
      ] : [
        { say: '¡A bailar!', then: () => { c.act(null, 'dance', 10); c.cheer(0.4); return '¡Así me gusta! ¡Hacedle sitio!'; } },
        { say: '¿Venís mucho por aquí?', then: bye('Todos los sábados. Y los jueves. Y algún martes, por error.') },
        { say: 'Hazme un hueco, que ahora vengo.', then: bye('¡Te guardo una baldosa! ¡La de la esquina!') },
        no('Mejor miro.', 'Mirar también es gratis.'),
      ],
    }),
    incidents: [
      {
        id: 'aguja', note: 'Se ha parado la música en la Sala Niza.', prompt: 'Hablar con Rulo', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Quietos! ¡Que ha saltado la aguja!', loud: true, does: 'handsup' }, { at: 3, who: 1, say: '¡Nooo! ¡En el estribillo no!', loud: true, does: 'mourn' }, { at: 7, who: 2, say: 'Yo sigo. Lo llevo por dentro.', does: 'groove' }, { at: 12, who: 0, say: 'Necesito algo que pese. Poco. Una moneda.', does: 'reach' }],
        offer: (c) => ({ text: '¿Tienes una moneda? Es para el brazo del plato. Truco de viejo.', replies: [
          { say: 'Toma, y que suene.', cost: 1, then: () => { c.cheer(0.6); c.act(null, 'jump', 9); c.hearsay('Anoche en la Sala Niza arreglaron el tocadiscos con un euro.'); return '¡Como nuevo! ¡Un euro bien gastado!'; } },
          { say: 'Pues que canten ellos.', then: () => { c.cheer(0.4); c.act(null, 'clap', 8); c.say(1, '¡¡Laaa, la-la-laaa!! ¡No, esa no, la otra!', 'clap', true); return '¡A capela! ¡Seguid, que lo arreglo!'; } },
          { say: 'Será la edad del aparato.', then: () => { c.cheer(-0.2); return 'El aparato y yo somos de la misma quinta. Cuidado.'; } },
        ] }),
        missed: (c) => c.say(0, '¡Ya está! ¡Ha vuelto! ¡Seguimos para bingo!', 'fist', true),
      },
      {
        id: 'pendiente', note: 'Irene busca algo por el suelo de la pista.', prompt: 'Ayudar a Irene', seconds: 36, who: 3,
        beats: [{ at: 0, who: 3, say: '¡Parad! ¡Que se me ha caído un pendiente!', loud: true, does: 'kneel' }, { at: 4, who: 4, say: '¿Cómo es?' }, { at: 7, who: 3, say: 'Pequeño y brillante.', does: 'kneel' }, { at: 10, who: 2, say: 'Irene, aquí brilla todo.', does: 'point' }],
        offer: (c) => ({ text: 'Era de mi abuela. Y con esta bola de espejos hay mil brillos en el suelo.', replies: [
          { say: 'Lo busco por los bordes.', then: () => { c.task({ steps: [{ ...at7(c, [1.35, 5.4]), label: 'Mira en la esquina de la pista', hold: 1.4 }, { ...at7(c, [3, 6.6]), label: 'Mira cerca de la barra', hold: 1.4 }], seconds: 50, who: 3, done: (k) => { k.cheer(0.7); k.earn(15); return '¡Es este! ¡Mi abuela te invita desde donde esté!'; }, fail: bye('Déjalo. Ya aparecerá cuando barran.') }); return '¡Gracias! Yo miro por aquí.'; } },
          { say: 'Que apaguen la bola un momento.', then: () => { c.cheer(0.5); c.act(3, 'clap', 4); c.say(0, '¡Luz blanca, diez segundos! ¡Nadie se mire al espejo!', undefined, true); return '¡Ahí está! ¡Qué listo eres!'; } },
          { say: 'Pues ponte solo el otro.', then: () => { c.cheer(-0.2); return 'Ja. Ja. Aparta el pie.'; } },
        ] }),
        missed: (c) => c.say(3, 'Lo llevaba enganchado en el pelo. No digáis nada.', 'scratch'),
      },
    ],
    recall: {
      events: {
        aguja: { good: [0, '¡El técnico! La moneda sigue en el brazo del plato.'], bad: [0, 'El aparato sigue vivo. Y yo. Por si preguntabas.'], missed: [0, 'La otra noche casi me quedo sin aguja. Qué susto.'] },
        pendiente: { good: [3, '¡Mira! Los llevo puestos. Los dos.'], bad: [3, 'He venido sin pendientes. Por si te daba la risa.'], lost: [3, 'El pendiente salió al barrer. Entero.'], missed: [3, 'El otro día me viste a gatas. Olvídalo.'] },
      },
      work: { good: [3, '¡El de la vista de lince! ¿Bailas?'], lost: [3, 'El pendiente apareció solo. Gracias por mirar.'] },
      friend: [[1, '¡¡Has venido!! ¡Rulo, ponle la suya!'], [0, 'Para este, cara B. Que sabe apreciarla.']],
      foe: [[2, 'Yo a ese no le enseño mi paso.'], [1, 'Vaya, ya se ha enfriado la pista.']],
      gift: [0, 'He vendido un disco repetido. Tu parte, que tú me lo hiciste sonar.', 15],
    },
  },
  'LA LUCIÉRNAGA': {
    id: 'luciernaga', name: 'La noche de La Luciérnaga', hint: 'Electrónica y luces verdes junto a la plaza de Albatros. Abre a las 23:30.',
    cast: [
      { name: 'Tania', title: 'residente de La Luciérnaga', female: true, look: { hair: 0x5fd08a, hairStyle: 'bob', shirt: 0x1d1e22, shortSleeves: true, headphones: 0xd8ff3e }, at: [11.78, 5.2], turn: WEST, does: ['groove', 'jump', 'reach'], busy: true, lines: ['¡Esas manos! ¡Que no las veo!', 'Lo que viene ahora lo he hecho en mi cocina.'] },
      { name: 'Jairo', title: 'lleva gafas de sol a las tres de la mañana', look: { hair: 0x1d1713, hairStyle: 'cropped', shirt: 0xd8ff3e, shortSleeves: true, glasses: 'sun' }, at: [9.4, 4.4], turn: 0.9, does: ['jump', 'dance'], beat: true, lines: ['No veo nada. Es parte de la experiencia.', '¡Que baja! ¡Que baja! ¡¡Ahora!!'] },
      { name: 'Noelia', title: 'baila con los ojos cerrados', female: true, look: { hair: 0x3a2a4a, hairStyle: 'long', shirt: 0x2ee6a0, shortSleeves: true }, at: [7.6, 3.9], turn: 1.6, does: ['groove', 'dance'], lines: ['No me hables, que estoy dentro de la canción.', 'He pisado a tres personas. Todas muy majas.'] },
      { name: 'Raúl', title: 'el que cuenta los compases', look: { hair: 0x6a4a2a, hairStyle: 'short', shirt: 0x34495c, beardStyle: 'full' }, at: [8.6, 5.7], turn: 2, does: ['jump', 'groove'], beat: true, lines: ['Siete, ocho… ¡y ahora!', 'Todo va de ocho en ocho. La vida también.'] },
      { name: 'Carla', title: 'graba todas las canciones enteras', female: true, look: { hair: 0xb98a48, hairStyle: 'ponytail', shirt: 0xf0ece0, skirt: 0x23563c }, at: [7, 6.3], turn: 1.4, does: ['film', 'dance', 'film'], lines: ['Tengo doscientos vídeos. No he visto ninguno.', '¡Sonríe, que sales!'] },
      { name: 'Óscar', title: 'perdió a sus amigos a la una', look: { hair: 0x8a5a34, hairStyle: 'curly', jacket: 0x5b7a4e }, at: [4.6, 6], turn: 1.2, does: ['phone', 'watch', 'drink'], lines: ['Uno llevaba camisa blanca. Aquí hay cuarenta camisas blancas.', 'He quedado en la barra. No sé en qué parte de la barra.'] },
      { name: 'Paula', title: 'se ha hecho fuerte en el sofá', female: true, look: { hair: 0x241a15, hairStyle: 'bun', shirt: 0xc8a13a }, at: [9.2, 9.82], turn: BACK, seated: true, does: ['clap', 'phone', 'watch'], lines: ['Guardo los abrigos de ocho. Soy el perchero.', 'Si me levanto, pierdo el sofá. Y el sofá es poder.'] },
      { name: 'Vito', title: 'portero de La Luciérnaga', look: { hair: 0x3a3a3e, hairStyle: 'short', beardStyle: 'moustache', jacket: 0x1c1d20 }, at: [7.4, 11.4], turn: 0, does: ['behind', 'guard', 'watch'], lines: ['Adelante. Cuidado con la oscuridad, que está nada más entrar.', 'Fui apicultor. Esto es más tranquilo.'] },
    ],
    chats: [
      [[3, '¡Atentos! Cinco, seis, siete…'], [1, '¡¡Ocho!!'], [3, 'Has ido tarde.']],
      [[5, '¿Has visto a uno con camisa blanca?'], [6, '¿Uno solo?'], [5, 'Era un grupo de seis.'], [6, 'He visto a sesenta.']],
      [[4, '¡Noelia, abre los ojos para la foto!'], [2, '¿Qué foto?'], [4, 'Déjalo, ha quedado preciosa.']],
    ],
    talk: (c, seat) => (seat === 7 ? {
      who: 7, text: c.memory.enjambre ? '¡El valiente! Pasa, que ya no queda ninguna.' : 'Buenas noches. Si oyes un zumbido, son los graves. Creo.',
      replies: [
        { say: '¿Apicultor, de verdad?', then: () => { c.cheer(0.2); return 'Treinta colmenas en las Villuercas. Las abejas hacen cola mejor que la gente.'; } },
        { say: '¿Por qué se llama así el sitio?', then: bye('Porque de noche se enciende y de día no la encuentra nadie.') },
        no('Gracias, paso.', 'Adelante.'),
      ],
    } : {
      who: seat, text: seat === 0 ? '¡Rápido, que entra la siguiente! ¿Qué quieres?' : seat === 5 ? 'Perdona, ¿tú eres de mi grupo? Ya no me acuerdo de las caras.' : seat === 6 ? 'Puedes sentarte, pero el abrigo gris no se toca. Es de Carla.' : any(c, ['¡¡NO TE OIGO!! ¡¡PERO SÍ!!', '¡Espera, espera, que ahora viene lo bueno!']),
      replies: seat === 0 ? [
        { say: 'Súbelo hasta que tiemblen los vasos.', then: () => { c.act(null, 'jump', 10); c.cheer(0.4); return '¡Me caes bien! ¡Agarraos!'; } },
        { say: '¿Lo haces tú todo?', then: () => { c.memory.fan = 1; c.cheer(0.2); return 'Todo. Ese golpe es una olla. Y ese pitido, mi microondas.'; } },
        no('Nada, sigue así.', '¡Ni un segundo pienso parar!'),
      ] : [
        ...(seat === 5 ? [{ say: 'Pregunta en la puerta, anda.', then: (): string => { c.memory.oscar = 1; c.cheer(0.3); c.say(7, 'Seis con camisa blanca se fueron a las dos. A por churros.', undefined, true); return '¿A por churros? ¿Sin mí?'; } }] : []),
        { say: '¡Todos arriba!', then: () => { c.act(null, 'jump', 9); c.cheer(0.4); return '¡¡ARRIBA!!'; } },
        { say: '¿Siempre está así de lleno?', then: bye('Los jueves más. Los jueves vienen los del campus.') },
        no('Voy a la barra.', '¡Tráeme agua! ¡O hielo! ¡O las dos!'),
      ],
    }),
    incidents: [
      {
        id: 'apagon', note: 'Se ha ido la luz en La Luciérnaga.', prompt: 'Hablar con Tania', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Eh! ¡Que me he quedado sin corriente!', loud: true, does: 'handsup' }, { at: 3, who: 1, say: '¿Se ha ido la luz? Yo no he notado nada.', does: 'scratch' }, { at: 6, who: 3, say: '¡No perdáis la cuenta! ¡Tres, cuatro…!', loud: true, does: 'clap' }, { at: 11, who: 0, say: 'Es el cable de la cabina. Alguien lo ha pisado.', does: 'kneel' }],
        offer: (c) => ({ text: 'El enchufe está al otro lado y yo no puedo soltar esto. ¿Me echas una mano?', replies: [
          { say: 'Voy a mirar los cables.', then: () => { c.task({ steps: [{ ...at12(c, [9.9, 7.6]), label: 'Mira el cable junto a los altavoces', hold: 1.6 }, { ...at12(c, [9.9, 2.8]), label: 'Mira el otro altavoz', hold: 1.6 }], seconds: 45, who: 0, done: (k) => { k.act(null, 'jump', 10); k.cheer(0.7); k.earn(20); return '¡¡VOLVEMOS!! ¡Un aplauso para el electricista!'; }, fail: bye('Ya está, lo ha enchufado Vito. Con una mano.') }); return '¡Eres un sol! ¡O una bombilla!'; } },
          { say: 'Que alumbren con los móviles.', then: () => { c.act(null, 'film', 8); c.cheer(0.5); c.hearsay('En La Luciérnaga se fue la luz y siguieron bailando con los móviles.'); return '¡Mirad eso! ¡Parecéis luciérnagas de verdad!'; } },
          { say: 'Por fin un poco de silencio.', then: () => { c.cheer(-0.2); return 'La biblioteca está en el campus, cielo.'; } },
        ] }),
        missed: (c) => c.say(0, '¡Ya ha vuelto! ¡Nadie ha visto nada!', 'fist', true),
      },
      {
        id: 'enjambre', note: 'Un bicho verde ha puesto la pista patas arriba.', prompt: 'Hablar con Noelia', seconds: 34, who: 2,
        beats: [{ at: 0, who: 2, say: '¡¡Tengo algo en el pelo!!', loud: true, does: 'handsup' }, { at: 3, who: 1, say: '¡Está encendido! ¡El bicho está encendido!', loud: true, does: 'point' }, { at: 7, who: 4, say: '¡No te muevas, que lo estoy grabando!', does: 'film' }, { at: 11, who: 7, say: '¡Que nadie lo pise! ¡Voy!', loud: true }],
        offer: (c) => ({ text: '¡Quítamelo, quítamelo! ¿Pica? ¡Dime que no pica!', replies: [
          { say: 'Es una luciérnaga. No pica.', then: () => { c.memory.enjambre = 1; c.cheer(0.6); c.act(null, 'clap', 5); c.hearsay('En La Luciérnaga apareció una luciérnaga. De las de verdad.'); return '¿De verdad? ¡Pues que se quede! ¡Ha pagado entrada!'; } },
          { say: 'La saco yo a la calle.', then: () => { c.memory.enjambre = 1; c.cheer(0.5); c.earn(8); return '¡Con cuidado! Toma, para que se tome algo por el camino.'; } },
          { say: '¡Una avispa! ¡Corred!', then: () => { c.act(null, 'cower', 5); c.cheer(-0.2); return '¡¡LO SABÍA!!'; } },
        ] }),
        missed: (c) => c.say(7, 'Ya está. Se ha ido sola. Tenía mejor criterio que nosotros.', 'behind'),
      },
    ],
    recall: {
      events: {
        apagon: { good: [0, '¡Mi electricista! Ese cable lleva tu nombre en cinta aislante.'], bad: [0, 'Aquí el silencio lo servimos aparte.'], lost: [0, 'Al final lo enchufó Vito. Pero gracias por el paseo.'], missed: [0, 'El otro día nos quedamos a oscuras. Fue bonito, y horrible.'] },
        enjambre: { good: [2, '¡El del bicho! Le hemos puesto nombre: Bombilla.'], bad: [2, '¿Una avispa, eh? Estuve una hora en el baño.'], missed: [2, 'Se me posó una luciérnaga y no lo creyó nadie. Tú lo viste.'] },
      },
      work: { good: [0, '¡Abrid paso, que viene mantenimiento!'], lost: [0, 'Los cables, mejor los miro yo.'] },
      friend: [[1, '¡Ese es! ¡El de siempre! No lo veo, pero lo noto.'], [6, 'Ven, que te he guardado medio sofá.']],
      foe: [[4, 'A este no lo grabo.'], [6, 'El sofá está ocupado. Entero.']],
      gift: [7, 'Miel de las mías. Bueno, no tengo aquí. Toma, y te la compras.', 15],
    },
  },
  'SALA PENUMBRA': {
    id: 'penumbra', name: 'La madrugada de Penumbra', hint: 'La última en cerrar, en la plaza de Albatros. Abre a medianoche.',
    cast: [
      { name: 'Ángela', title: 'pone la música sin mirar a nadie', female: true, look: { hair: 0x141216, hairStyle: 'long', jacket: 0x1a1a1e, glasses: 'sun', headphones: 0xc02a38 }, at: [5, 0.62], turn: 0, does: ['groove', 'reach', 'groove'], busy: true, lines: ['No acepto peticiones. Acepto silencio.', 'Esta dura once minutos. No tengáis prisa.'] },
      { name: 'Lucas', title: 'viste de negro hasta en agosto', look: { hair: 0x141216, hairStyle: 'long', shirt: 0x1c1b20 }, at: [4.2, 3.8], turn: 0.4, does: ['groove', 'sway'], beat: true, lines: ['No es tristeza. Es el estilo.', 'He sonreído dos veces esta noche. Estoy desatado.'] },
      { name: 'Mónica', title: 'enfermera; mañana libra', female: true, look: { hair: 0xa8502e, hairStyle: 'ponytail', shirt: 0xc02a38, shortSleeves: true }, at: [6.3, 4], turn: -0.7, does: ['jump', 'dance'], beat: true, lines: ['Seis noches de guardia. Esta la mando yo.', 'Si alguien se marea, que sea después de esta canción.'] },
      { name: 'Álex', title: 'baila como si ganara un concurso', look: { hair: 0xd8c08a, hairStyle: 'short', shirt: 0xf2f2ff, shortSleeves: true }, at: [5.3, 5.6], turn: BACK, does: ['dance', 'jump', 'dance'], lines: ['¿Me estáis mirando? Seguid mirando.', 'Esto lo ensayo en el pasillo de casa.'] },
      { name: 'Sandra', title: 'la que arrastra a los demás', female: true, look: { hair: 0x241a15, hairStyle: 'curly', shirt: 0x3a5bff }, at: [3.7, 5.9], turn: 2.2, does: ['dance', 'wave', 'groove'], lines: ['¡La última! ¡Venga, la última!', 'Nadie se va hasta que lo diga Ángela. Y Ángela no habla.'] },
      { name: 'Iñigo', title: 'filosofa a partir de las cuatro', look: { hair: 0x5a4a3a, hairStyle: 'short', beardStyle: 'full', jacket: 0x4a3a2a }, at: [5.75, 8.2], turn: WEST, does: ['talk', 'drink', 'scratch'], lines: ['¿La noche se acaba, o nos acabamos nosotros?', 'La oscuridad es luz que se ha tomado la noche libre.'] },
      { name: 'Cristina', title: 'escucha a Iñigo', female: true, look: { hair: 0x8f6a3a, hairStyle: 'bob', shirt: 0x5d5474 }, at: [4.4, 8.2], turn: EAST, does: ['listen', 'drink', 'watch'], lines: ['Lleva así desde las cuatro. Yo asiento.', 'Tiene razón en una de cada diez. Hay que estar atenta.'] },
      { name: 'Marcos', title: 'portero de Penumbra', look: { hair: 0x241a15, hairStyle: 'cropped', beardStyle: 'full', jacket: 0x141417 }, at: [6.9, 12.9], turn: 0, does: ['guard', 'behind', 'pockets'], lines: ['Pasa. Los ojos se acostumbran en dos minutos.', 'La gente entra de noche y sale de día. Yo los veo cambiar.'] },
    ],
    chats: [
      [[5, 'Bailar es andar sin ir a ningún sitio.'], [6, 'Eso también es mi trabajo, Iñigo.']],
      [[2, 'Lucas, ¿te lo estás pasando bien?'], [1, 'Muchísimo.'], [2, 'Pues avisa a tu cara.']],
      [[4, '¡Ángela! ¿Es la última?'], [0, 'No.'], [4, '¡Ha hablado!']],
    ],
    talk: (c, seat) => (seat === 7 ? {
      who: 7, text: c.memory.paz ? 'Contigo da gusto. Pasa.' : 'Buenas. Aquí se entra tranquilo y se sale más tranquilo todavía. ¿Estamos?',
      replies: [
        { say: 'Estamos.', then: bye('Pues adelante. Y si ves a uno filosofando, asiente.') },
        { say: '¿Noche larga?', then: () => { c.cheer(0.2); return 'Todas duran lo mismo. Unas se hacen de noche y otras, de día.'; } },
        no('Solo miraba el cartel.', 'Es bonito, ¿eh? Lo pinté yo.'),
      ],
    } : {
      who: seat, text: seat === 0 ? '…' : seat === 5 ? 'Tú, que vienes de fuera: ¿existe la calle si nadie la mira?' : seat === 6 ? 'Quédate un rato, por favor. Que somos dos para asentir.' : any(c, ['¿Te unes? Aquí nadie ve cómo bailas.', '¡Llegas en lo mejor! Bueno, lo mejor dura seis horas.']),
      replies: seat === 0 ? [
        { say: '…', then: () => { c.memory.silencio = 1; c.cheer(0.4); return 'Me gusta cómo piensas.'; } },
        { say: '¿Tienes algo más alegre?', then: () => { c.act(null, 'jump', 8); c.say(1, 'No. Por favor. Alegre no.', 'handsup'); return 'Una vez al año. Hoy. Disfrútala.'; } },
        no('Perdona.', 'Hm.'),
      ] : seat === 5 ? [
        { say: 'La calle está. Vengo de allí.', then: () => { c.cheer(0.1); return 'Un testigo. Cristina, apunta: un testigo.'; } },
        { say: 'Depende de quién pague la ronda.', then: () => { c.cheer(0.4); c.act(6, 'clap', 4); return '¡Un pragmático! Por fin alguien con quien discutir.'; } },
        no('Yo venía por el baño.', 'Todos venimos por el baño, en el fondo.'),
      ] : [
        { say: '¡Venga, a la pista!', then: () => { c.act(null, 'dance', 10); c.cheer(0.4); return '¡Eso! ¡Hasta que Ángela diga basta!'; } },
        { say: '¿A qué hora cerráis?', then: bye('A las seis y media. Luego, churros. Es la tradición.') },
        no('Paso, gracias.', 'La pista no se va a ningún sitio.'),
      ],
    }),
    incidents: [
      {
        id: 'roce', note: 'Dos se encaran en la pista de Penumbra.', prompt: 'Meterse en medio', seconds: 34, who: 3,
        beats: [{ at: 0, who: 3, say: '¡Eh! ¡Que me has pisado!', loud: true, does: 'fist' }, { at: 3, who: 1, say: 'Estabas en mi sitio. Es mi baldosa.', does: 'hips' }, { at: 7, who: 3, say: '¿Tu qué? ¿Tiene tu nombre la baldosa?', loud: true, does: 'point' }, { at: 11, who: 2, say: '¡Que os separo yo, y mañana libro!', loud: true, does: 'hips' }],
        offer: (c) => ({ text: '¡Díselo tú! ¡Dile que las baldosas no son de nadie!', replies: [
          { say: 'Que lo decida un duelo de baile.', then: () => { c.memory.paz = 1; c.act(3, 'dance', 10); c.act(1, 'groove', 10); for (const i of [2, 4, 5, 6]) c.act(i, 'clap', 9); c.cheer(0.6); c.earn(10); return '¡Hecho! ¡Y el que pierda, invita! Toma, juez.'; } },
          { say: 'Marcos, ¿puedes venir?', then: () => { c.memory.paz = 1; c.cheer(0.2); c.say(7, '¿Qué pasa ahí dentro? ¿Salgo o entro?', undefined, true); return 'No, no. Si ya estaba. Somos amigos. ¿A que sí, Lucas?'; } },
          { say: '¡Dale, dale!', then: () => { c.act(3, 'fist', 5); c.act(1, 'fist', 5); c.cheer(-0.3); return '¿Y tú de parte de quién estás?'; } },
        ] }),
        missed: (c) => c.say(1, 'Te la cambio por aquella. Tiene mejor luz.', 'point'),
      },
      {
        id: 'mareo-penumbra', note: 'Cristina se ha puesto pálida.', prompt: 'Atender a Cristina', seconds: 34, who: 6,
        beats: [{ at: 0, who: 6, say: 'Uf. Hace mucho calor, ¿no?', does: 'tipsy' }, { at: 4, who: 5, say: '¿Ha sido algo que he dicho?', does: 'scratch' }, { at: 8, who: 2, say: '¡Dejadle aire! ¡Soy enfermera!', loud: true, does: 'point' }],
        offer: (c) => ({ text: 'Estoy bien. Es que llevo dos horas de pie, escuchando.', replies: [
          { say: 'Toma, agua. Y vamos a la puerta.', cost: 2, then: () => { c.cheer(0.6); c.act(6, 'drink', 6); c.say(2, 'Bien hecho. Agua, aire y nada de filosofía.', 'clap'); return 'Ay, qué bien. El aire no hace preguntas.'; } },
          { say: 'Iñigo, cinco minutos callado.', then: () => { c.cheer(0.4); c.act(5, 'mourn', 6); return 'Gracias. Mira. Ya se me pasa. Era eso.'; } },
          { say: 'Pues siéntate en el suelo.', then: () => { c.cheer(-0.2); return '¿Tú has visto este suelo?'; } },
        ] }),
        missed: (c) => c.say(6, 'Ya estoy mejor. Sigue, Iñigo. Pero más bajito.', 'listen'),
      },
    ],
    recall: {
      events: {
        roce: { good: [3, '¡El juez! Lucas me debe una. Baila fatal, pero paga.'], bad: [3, 'Mira, el que animaba la pelea. Hoy pisas tú con cuidado.'], missed: [1, 'Ahora compartimos la baldosa. Por turnos.'] },
        'mareo-penumbra': { good: [6, 'Gracias por lo del otro día. Hoy he traído un taburete.'], bad: [6, 'Hoy no me mareo. Y si me mareo, no te aviso.'], missed: [6, 'La otra noche casi me caigo. Iñigo lo llamó «vértigo existencial».'] },
      },
      friend: [[4, '¡Ha venido! ¡Ahora sí que no se va nadie!'], [0, 'Hm. Hola.']],
      foe: [[4, 'Uy, qué tarde es. Mira por dónde.'], [0, '…']],
      gift: [5, 'Me han publicado un libro de frases. La tuya era la mejor. Tu parte.', 15],
    },
  },
};

/** De metros del local a ejes del rincón, que tiene su centro en el de la sala. */
const from = (w: number, d: number) => ([x, z]: readonly [number, number]): [number, number] => [x - w / 2, z - d / 2];
const at7 = (c: { world(at: readonly [number, number]): { x: number; z: number } }, p: readonly [number, number]): { x: number; z: number } => c.world(from(7.2, 7.9)(p));
const at12 = (c: { world(at: readonly [number, number]): { x: number; z: number } }, p: readonly [number, number]): { x: number; z: number } => c.world(from(12.5, 10.5)(p));

/** Un rincón por discoteca, dentro de su local. */
export const clubCorners = (shops: readonly BuildingDef[]): readonly CornerDef[] => shops.flatMap((b) => {
  const [club, night] = [b.fit?.club, NIGHTS[b.name ?? '']];
  if (!club || !night) return [];
  const place = from(b.w, b.d);
  const cast = night.cast.map((c): CastDef => ({ ...c, at: place(c.at) }));
  // Siempre hay gente mientras esté abierta: es su horario, no una casualidad.
  return [{ ...night, ...localToWorld(b, b.x0 + b.w / 2, b.z0 + b.d / 2), angle: b.angle ?? 0, hours: [club.hours], chance: 1, cast }];
});
