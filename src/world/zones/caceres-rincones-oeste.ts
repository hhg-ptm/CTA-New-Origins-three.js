import type { CornerDef, Stage } from '../../game/corners';
import { any, bye, FACING, no, quiz } from './rincon';

/** Rincones del oeste: la noche de La Madrila, el parque del Príncipe y Virgen de Guadalupe. */
export const WEST: readonly CornerDef[] = [
  {
    id: 'madrila', name: 'La cola de La Madrila', hint: 'De noche, en la plaza de Bruselas, no se ponen de acuerdo en adónde ir.', x: -237, z: -227.6, angle: FACING, hours: [[22, 28]], chance: 0.6,
    cast: [
      { name: 'Triana', title: 'la que cumple veinte', female: true, look: { hair: 0x241a15, hairStyle: 'long', shirt: 0xc8a13a, skirt: 0x2a2628 }, at: [0, -0.7], turn: 0, does: ['talk', 'dance', 'film'], lines: ['¡Que cumplo veinte y estoy en una acera!', 'Hoy no se recoge nadie antes que yo.'] },
      { name: 'Saúl', title: 'el que reservó para otro día', look: { hairStyle: 'curly', hair: 0x4a3626, jacket: 0x34495c, glasses: 'clear' }, at: [1.4, 0.1], turn: -0.9, does: ['phone', 'scratch', 'call'], lines: ['Juro que ponía sábado.', 'Si volvemos a las doce, igual nos dejan.'] },
      { name: 'Ainara', title: 'la que se sabe todos los bares', female: true, look: { hair: 0x9a2f4a, hairStyle: 'bob', jacket: 0x2a2a2e }, at: [-1.4, 0.2], turn: 0.9, does: ['point', 'talk', 'hips'], lines: ['En el de abajo ponen tapa. En el de arriba ponen caras.', 'Aquí antes había una discoteca en cada portal.'] },
      { name: 'Hugo', title: 'el que conduce hoy', look: { hairStyle: 'short', shirt: 0x5b7a4e, beardStyle: 'full' }, at: [0.5, 1.5], turn: 2.9, does: ['drink', 'pockets', 'listen'], lines: ['Yo, tónica. Cuatro llevo. No duermo hasta el jueves.', 'Las llaves las tengo yo. Aviso.'] },
    ],
    chats: [
      [[0, '¿Y bien? ¿Adónde?'], [2, 'A la calle Niza.'], [1, 'Está llena.'], [2, 'La Madrila entera está llena, Saúl. Es la gracia.']],
      [[3, '¿Cenamos algo antes?'], [0, 'Son las tantas, Hugo.'], [3, 'Por eso.']],
      [[1, 'Mi padre dice que esto era el doble.'], [2, 'Todos los padres dicen eso de todo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.party ? '¡Ha vuelto! ¡El de la otra noche! ¿Te apuntas?' : '¡Tú! Tú desempatas. ¿Bailar, o sentarnos en algún sitio como personas mayores?',
      replies: [
        { say: 'A bailar, que son veinte.', then: () => { c.memory.party = 1; c.cheer(0.4); c.act(null, 'dance', 10); return '¡Lo ha dicho! ¡Decidido! …¿Y dónde?'; } },
        { say: 'Sentados, que mañana es otro día.', then: () => { c.act(0, 'mourn', 4); c.cheer(-0.05); return 'Hugo te acaba de querer. Los demás, regular.'; } },
        { say: 'Voy yo a ver si hay sitio.', then: () => {
          c.memory.party = 1;
          c.task({ steps: [{ ...c.world([-5.5, 2]), label: 'Pregunta en la esquina de La Madrila', hold: 1.8 }, { ...c.world([6, -1]), label: 'Pregunta en la otra esquina', hold: 1.8 }, { ...c.world([0, 3]), label: 'Vuelve con Triana y los suyos' }], seconds: 90, who: 0, done: (k) => { k.earn(12); k.cheer(0.5); return '¡Mesa para cinco! Toma, lo que íbamos a gastar en taxi.'; }, fail: bye('Déjalo, nos quedamos en el banco. Tiene su encanto.') });
          return '¡Eres un sol! Di que somos cuatro. Cinco, si te quedas.';
        } },
        no('Yo ya me iba.', '¡Nadie se va! Bueno, tú sí. ¡Adiós!'),
      ],
    }),
    incidents: [
      {
        id: 'tarta', note: 'Se han dejado las velas de la tarta de Triana.', prompt: 'Hablar con Saúl', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: 'Oye… ¿quién traía las velas?', does: 'scratch' }, { at: 5, who: 2, say: 'Tú, Saúl. Tú traías las velas.', does: 'hips' }, { at: 12, who: 1, say: 'Vale. Que nadie mire a Triana.' }],
        offer: (c) => ({ text: '(Bajito) ¿No tendrás un mechero? O una vela. O una idea.', replies: [
          { say: 'Toma, compra unas en el veinticuatro horas.', cost: 3, then: () => { c.memory.party = 1; c.cheer(0.6); for (const i of [1, 2, 3]) c.say(i, '¡Cumpleaños feliz…!', 'clap', true); c.earn(10); return '¡Salvado! Y toma, lo que sobra del bote.'; } },
          { say: 'Que sople las luces de los móviles.', then: () => { c.memory.party = 1; c.act(null, 'film', 7); c.cheer(0.5); c.say(0, '¡Uno, dos y… fuera!', undefined, true); return 'Eso… ¡eso es buenísimo! ¡Móviles arriba!'; } },
          { say: 'Dile que se te han olvidado.', then: () => { c.cheer(-0.2); c.say(0, '¿¡Las velas también!?', 'fist', true); return 'Gracias por nada, ¿eh?'; } },
        ] }),
        missed: (c) => c.say(0, 'Saúl, que lo he oído todo.', 'hips'),
      },
      {
        id: 'vecina', note: 'Una vecina se queja desde la ventana.', prompt: 'Mediar con Triana', seconds: 32, who: 0,
        beats: [{ at: 0, who: 3, say: '¡Bajad la voz! Hay una señora asomada en el tercero.', does: 'point' }, { at: 5, who: 0, say: '¡Perdone, señora! ¡Que es mi cumple!', loud: true, does: 'wave' }, { at: 12, who: 2, say: 'Dice que baja. ¡Que baja!' }],
        offer: (c) => ({ text: '¿Qué le digo? Tiene cara de tener una zapatilla en la mano.', replies: [
          { say: 'Pídele perdón e id a otro lado.', then: () => { c.cheer(0.2); c.hearsay('Unos chicos de La Madrila pidieron perdón a una vecina. Y se callaron.'); return 'Tienes razón. ¡Buenas noches, señora! Uy, me ha tirado un beso.'; } },
          { say: 'Invítala a tarta.', then: () => { c.earn(8); c.cheer(0.5); c.act(null, 'wave', 6); return '¡Que dice que sí! ¡Que se la subamos! Toma, por genio.'; } },
          { say: '¡Más alto!', then: () => { c.cheer(-0.2); c.act(3, 'mourn', 5); c.hearsay('En La Madrila, otra noche sin pegar ojo.'); return '¡NO, que esa conoce a mi madre!'; } },
        ] }),
      },
    ],
  },
  {
    id: 'yoga', name: 'Los del saludo al sol', hint: 'Estiran en el parque del Príncipe, temprano y al caer la tarde.', x: -451, z: -168, angle: FACING, hours: [[7.5, 11], [18, 21]], set: 'esterillas',
    cast: [
      { name: 'Amparo', title: 'profesora de yoga y fisioterapeuta', female: true, look: { hair: 0x8a5a34, hairStyle: 'bun', shirt: 0x7a4a6a, shortSleeves: true }, at: [0, -1.5], turn: 0, does: ['stretch', 'reach', 'stretch'], beat: true, lines: ['Inspira… y ese móvil, fuera.', 'Suelta el cuello. Ese no, el tuyo.'] },
      { name: 'Benito', title: 'cartero, de baja por la espalda', look: { hairStyle: 'cropped', hair: 0x6a6460, shirt: 0xd8b13a, shortSleeves: true }, at: [-1.7, 1.1], turn: Math.PI, does: ['stretch', 'scratch', 'reach'], beat: true, lines: ['He oído un crujido. ¿Era yo?', 'Veinte años repartiendo cartas. Mira mi hombro.'] },
      { name: 'Chon', title: 'jubilada con más aguante que nadie', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'short', shirt: 0x2f6b66, shortSleeves: true }, at: [0, 1.4], turn: Math.PI, does: ['reach', 'stretch', 'stretch'], beat: true, lines: ['Setenta y cuatro años y me toco los pies.', 'Luego me tomo unas migas, eh. Que nadie se engañe.'] },
      { name: 'Aritz', title: 'opositor a bombero', look: { hairStyle: 'cropped', hair: 0x241a15, shirt: 0xc8402f, shortSleeves: true }, at: [1.7, 1.1], turn: Math.PI, does: ['stretch', 'squat', 'reach'], beat: true, lines: ['Levanto cien kilos y no llego a la rodilla.', 'Esto cansa más que la cuerda.'] },
    ],
    chants: { every: [11, 17], list: [{ who: 0, call: 'Inspiramos…', reply: '…', does: 'reach' }, { who: 0, call: '…y soltamos el lunes.', reply: '¡Uf!', does: 'stretch' }] },
    chats: [
      [[1, '¿Cuánto queda?'], [0, 'Acabamos de empezar, Benito.'], [1, 'Ya. ¿Y cuánto queda?']],
      [[3, 'Chon, ¿cómo lo haces?'], [2, 'No teniendo prisa, hijo. Y no teniendo tu espalda de armario.']],
    ],
    talk: (c, seat) => ({
      who: seat === 0 ? 0 : seat, text: c.memory.bendy ? '¡El alumno aventajado! Hay sitio, ponte ahí.' : 'Buenas. Si te quedas, te estiras. Es la única norma.',
      replies: [
        { say: 'Venga, enséñame.', then: () => {
          c.memory.bendy = 1;
          c.act(null, 'reach', 5);
          return { who: 0, text: 'Pies juntos. Brazos arriba. Ahora baja, sin doblar las rodillas. ¿Hasta dónde llegas?', replies: [
            { say: 'A la puntera, y sobra.', then: () => { c.act(0, 'clap', 4); c.cheer(0.3); return 'Mentira, pero qué bien dicha. Vuelve mañana.'; } },
            { say: 'A la rodilla. De otro.', then: () => { c.cheer(0.4); c.act(null, 'clap', 4); return '¡Así empezamos todos! Benito empezó peor.'; } },
          ] };
        } },
        { say: '¿Y esto para qué sirve?', then: () => ({ who: 1, text: 'A mí me dijeron que me operaba. Llevo tres meses viniendo, y ayer me até los zapatos solo.', replies: [{ say: 'Eso sí que es un título.', then: () => { c.cheer(0.3); return 'Pues lloré y todo. No lo cuentes.'; } }] }) },
        { say: 'Yo ya hago deporte: corro. Delante de la policía.', then: () => { c.act(3, 'point', 4); return 'Ja. Pues estira, que un tirón a media huida es muy triste.'; } },
        no(),
      ],
    }),
    incidents: [
      {
        id: 'tiron', note: 'A Benito le ha dado un tirón.', prompt: 'Ayudar a Benito', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Ay! ¡Ay, ay, ay! ¡La espalda!', loud: true, does: 'mourn' }, { at: 5, who: 0, say: '¡Quietos! Que nadie tire de él.', does: 'handsup' }, { at: 13, who: 1, say: 'Dejadme aquí. Traedme las cartas.', does: 'mourn' }],
        offer: (c) => ({ text: 'No me muevas… ¿Tú entiendes de esto?', replies: [
          { say: 'Respira hondo y apóyate en mí.', then: () => { c.memory.bendy = 1; c.cheer(0.4); c.act(0, 'clap', 4); c.earn(10); return 'Ya… ya sale. Oye, qué manos. Toma, para un zumo.'; } },
          { say: 'Te acerco a un banco, despacito.', then: () => { c.task({ steps: [{ ...c.world([4.6, 3.4]), label: 'Acompaña a Benito a sentarse', hold: 1 }], seconds: 60, escort: 1, done: (k) => { k.earn(12); k.cheer(0.4); return 'Aquí, aquí. Eres más cuidadoso que mi médico. Ten.'; }, fail: bye('Déjalo. Ya voy yo. Mañana, pero voy.') }); return 'Pasitos cortos. De procesión. De procesión con lumbago.'; } },
          { say: 'Un golpe seco y listo.', then: () => { c.cheer(-0.3); c.say(0, '¡Ni se te ocurra!', 'fist', true); return '¡Mira, ya estoy bien! ¡Del susto!'; } },
        ] }),
        missed: (c) => c.say(2, 'Anda, Benito, que te enderezo yo.', 'reach'),
      },
      {
        id: 'llave', note: 'Aritz ha perdido la llave de su casa en la hierba.', prompt: 'Buscar la llave de Aritz', seconds: 40, who: 3,
        beats: [{ at: 0, who: 3, say: 'La llave… ¡La llevaba en la mano!', does: 'pick' }, { at: 6, who: 2, say: 'Busca donde has hecho la voltereta.', does: 'point' }, { at: 15, who: 3, say: 'Mi compañero de piso no vuelve hasta el domingo.', does: 'scratch' }],
        offer: (c) => ({ text: 'Es pequeña, con un llavero de un casco. ¿Me echas un ojo?', replies: [
          { say: 'Yo miro por ese lado.', then: () => { c.task({ steps: [{ ...c.world([-4, 3.6]), label: 'Busca la llave de Aritz entre la hierba', hold: 2 }, { ...c.world([3.6, 4.4]), label: 'Mira también por aquí', hold: 2 }, { ...c.world([1.7, 2.6]), label: 'Devuélvele la llave a Aritz' }], seconds: 80, who: 3, done: (k) => { k.earn(18); k.cheer(0.5); k.memory.bendy = 1; return '¡Esa es! El día que se te queme la casa, pregunta por mí.'; }, fail: bye('Nada. Llamaré a un cerrajero. O a un bombero, qué ironía.') }); return 'Despacio, que con la hierba seca no se ve.'; } },
          { say: '¿Y entrar por la ventana?', then: () => { c.act(3, 'squat', 4); return 'Es un quinto. …Pero me valdría de entrenamiento.'; } },
        ] }),
      },
    ],
  },
  {
    id: 'mirador', name: 'El mirador del Atardecer', hint: 'A última hora, en lo alto del parque del Príncipe, alguien espera nervioso.', x: -568, z: -530, angle: FACING, hours: [[18, 22]], chance: 0.5, set: 'picnic',
    cast: [
      { name: 'Rodrigo', title: 'lleva un anillo en el bolsillo', look: { hair: 0x4a3626, hairStyle: 'short', shirt: 0xe9e6dc, vest: 0x34495c }, at: [-1.4, -0.6], turn: 0.6, does: ['pockets', 'watch', 'scratch'], lines: ['Tranquilo. Es una pregunta. Cuatro palabras.', 'El sol se pone a su hora. Ella no.'] },
      { name: 'Lucía', title: 'guitarrista contratada para la ocasión', female: true, look: { hair: 0xb98a48, hairStyle: 'ponytail', shirt: 0x7a4a6a }, at: [1.6, -0.7], turn: -0.5, seated: true, does: ['guitar'], busy: true, lines: ['Me sé tres canciones románticas y una de un camión.', 'Cobro igual si dice que no.'] },
      { name: 'Abuela Teo', title: 'abuela del novio, y de la idea', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x5a3f6b, skirt: 0x2a2628 }, at: [0.5, 1.8], turn: 2.9, does: ['talk', 'point', 'wave'], lines: ['A mí se me declararon en un trillo. Y aquí estamos.', 'Este niño lleva seis meses con el anillo encima.'] },
    ],
    chats: [
      [[0, '¿Y si dice que no?'], [2, 'Pues te comes tú la tortilla.'], [0, 'Abuela…'], [2, 'La he hecho con cebolla. Dirá que sí.']],
      [[1, '¿Empiezo ya?'], [0, '¡No! Cuando yo te haga una seña.'], [1, '¿Qué seña?'], [0, 'Me verás llorar.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.ring ? '¡El del día grande! Ven, que hay tortilla.' : seat === 2 ? 'Chsss. Mi nieto se va a declarar. No mires. Bueno, mira, pero con disimulo.' : 'Perdona, ¿tú le ves a esto cara de pedida, o de merienda?',
      replies: [
        { say: 'Ensáyalo conmigo.', then: () => ({ who: 0, text: 'Vale. Ejem. «Marta: llevo cuatro años queriendo decirte…» ¿Qué va después?', replies: [
          { say: '«…que contigo todo me parece casa».', then: (s: Stage) => { s.memory.ring = 1; s.cheer(0.6); s.act(2, 'mourn', 5); s.act(1, 'clap', 1); s.earn(10); return 'Me la apunto. ¡Me la apunto! Abuela, no llores. Toma, por derechos de autor.'; } },
          { say: '«…que roncas».', then: (s: Stage) => { s.cheer(0.1); s.say(2, '¡Eso, sinceridad!', 'clap'); return 'Es verdad que ronca. Pero no abro con eso.'; } },
          { say: '«…que nos vamos a vivir a Badajoz».', then: (s: Stage) => { s.act(2, 'fist', 5); return 'He dicho declararme, no romper.'; } },
        ] }) },
        { say: 'Dicen que desde aquí se ve la puesta mejor que en ningún sitio.', then: () => { c.act(2, 'point', 5); return any(c, ['Detrás de aquella sierra se va. Cuando se pone roja, ni los perros ladran.', 'Tú espera a que dé en las torres. Entonces te callas solo.']); } },
        no('Suerte.', 'La suerte es que haya tortilla.'),
      ],
    }),
    incidents: [
      {
        id: 'anillo', note: 'A Rodrigo se le ha caído el anillo.', prompt: 'Ayudar a Rodrigo a buscar', seconds: 44, who: 0,
        beats: [{ at: 0, who: 0, say: '¿Dónde está? ¡Estaba en este bolsillo!', loud: true, does: 'pockets' }, { at: 5, who: 2, say: '¡Ay, el anillo de mi madre!', does: 'mourn' }, { at: 12, who: 0, say: 'Marta llega en nada. ¡En nada!', does: 'pick' }],
        offer: (c) => ({ text: '¡Ayúdame, por favor! Se me ha tenido que caer subiendo.', replies: [
          { say: 'Tú quédate, que yo lo busco.', then: () => { c.task({ steps: [{ ...c.world([-4.5, 4]), label: 'Busca el anillo por la hierba', hold: 2.4 }, { ...c.world([3.4, 5]), label: 'Mira junto al camino', hold: 2.4 }, { ...c.world([-1.2, 1]), label: 'Dale el anillo a Rodrigo' }], seconds: 85, who: 0, done: (k) => { k.memory.ring = 1; k.earn(40); k.cheer(0.9); k.hearsay('En el mirador del parque del Príncipe hubo pedida. Y dijo que sí.'); return '¡Estaba ahí! Me has salvado la vida. Entera. Toma, y estás invitado.'; }, fail: bye('Se lo pediré con una anilla de refresco. Marta lo entenderá.') }); return 'Es finito, con una piedra verde. ¡Que no lo pise nadie!'; } },
          { say: '¿Lo has mirado en el otro bolsillo?', then: () => { c.memory.ring = 1; c.cheer(0.5); c.act(2, 'hips', 5); return '…Está en el otro bolsillo. Esto no ha pasado.'; } },
          { say: 'Si lo encuentro me lo quedo.', then: () => { c.cheer(-0.5); c.say(2, '¡Sinvergüenza! ¡Que era de mi madre!', 'fist', true); return 'Vete. Vete, por favor.'; } },
        ] }),
        missed: (c) => c.say(2, 'Rodrigo, hijo: lo tienes en el dedo.', 'point'),
      },
    ],
  },
  {
    id: 'aves', name: 'Los de los prismáticos', hint: 'Cuentan pájaros junto a la laguna del parque del Príncipe.', x: -478, z: -450, angle: FACING, hours: [[8, 13], [17, 20.5]], set: 'telescopio',
    cast: [
      { name: 'Remedios', title: 'ornitóloga', female: true, look: { hair: 0x8f8a82, hairStyle: 'ponytail', vest: 0x6b6a48, shirt: 0xcfc8b0, cap: 0x6b6a48 }, at: [0, -0.75], turn: 0, does: ['guard', 'point', 'read'], lines: ['Chsss. Ese no es un gorrión. Es un gorrión moruno.', 'Hoy vamos por diecinueve especies. Y una zapatilla.'] },
      { name: 'Dimas', title: 'pastor trashumante jubilado', elder: true, look: { hair: 0xb9b5ac, hairStyle: 'bald', vest: 0x575048, shirt: 0xe9e2d2 }, at: [-1.6, 0.2], turn: 0.6, does: ['cane', 'listen', 'point'], lines: ['Yo esto lo sabía sin libro.', 'Si la golondrina vuela baja, recoge la ropa.'] },
      { name: 'Alma', title: 'diez años y una libreta llena', female: true, look: { hair: 0x5a3a24, hairStyle: 'ponytail', shirt: 0xd86a4a, shortSleeves: true, backpack: 0x3f7f9a }, at: [1.3, 0.3], turn: -0.6, does: ['read', 'point', 'wave'], lines: ['Tengo ciento cuatro. Mi primo tiene doce.', 'De mayor quiero ser abubilla. O bióloga.'] },
    ],
    chats: [
      [[2, '¡Ahí! ¡Ahí, ahí, ahí!'], [0, 'Eso es una bolsa, cielo.'], [2, 'La apunto igual.']],
      [[1, 'Ese canta a tormenta.'], [0, 'La ciencia no dice eso, Dimas.'], [1, 'La ciencia no lleva boina.']],
      [[0, '¿Has visto la cigüeña?'], [1, 'Y ella a mí. Nos conocemos.']],
    ],
    talk: (c, seat) => {
      const birds = [
        ['Blanca y negra, pico rojo, y hace el nido en las torres. ¿Quién soy?', 'La cigüeña', ['La urraca', 'El cernícalo']],
        ['Vivo en los tejados del casco viejo, cazo saltamontes y vengo de África. ¿Quién soy?', 'El cernícalo primilla', ['El mirlo', 'La perdiz']],
        ['Llevo cresta, y el nido me huele a rayos. ¿Quién soy?', 'La abubilla', ['La garza', 'El gorrión']],
        ['No aterrizo casi nunca: duermo volando. ¿Quién soy?', 'El vencejo', ['La paloma', 'El búho']],
      ] as const;
      const bird = birds[(c.memory.bird ?? 0) % birds.length]!;
      return {
        who: seat, text: c.memory.bird ? 'Pisa flojito, que hoy están confiadas. ¿Otra adivinanza?' : 'Buenas. Despacio y sin aspavientos, que se nos va el martinete.',
        replies: [
          { say: 'A ver, ponedme a prueba.', then: () => ({ ...quiz(c, bird[0], bird[1], bird[2], (s) => { s.memory.bird = (s.memory.bird ?? 0) + 1; s.earn(8); s.cheer(0.4); s.act(2, 'clap', 5); return '¡Sí! ¡Y sin mirar mi libreta! Toma, de la hucha del club.'; }, (s) => { s.memory.bird = (s.memory.bird ?? 0) + 1; s.act(2, 'hips', 4); return `¡Nooo! Era ${bird[1][0]!.toLowerCase()}${bird[1].slice(1)}. Está en la página uno.`; }), who: 2 }) },
          { say: '¿Puedo mirar?', then: () => { c.act(0, 'point', 5); c.cheer(0.2); return any(c, ['Ahí, en la orilla. Quieto como un poste. Eso es una garza, y lleva así una hora.', 'Junto al agua. ¿Ves esa cola que sube y baja? Lavandera. Siempre con prisa.']); } },
          { say: '¡BUUU!', then: () => { c.cheer(-0.5); c.act(null, 'fist', 4); c.say(2, '¡Se ha ido! ¡Era la ciento cinco!', undefined, true); return 'Tres horas esperando. Tres. Gracias.'; } },
          no(),
        ],
      };
    },
    incidents: [
      {
        id: 'pollo', note: 'Alma ha encontrado un pollo de vencejo en el suelo.', prompt: 'Ver qué ha encontrado Alma', seconds: 42, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Se ha caído! ¡Está vivo, está vivo!', loud: true, does: 'kneel' }, { at: 6, who: 1, say: 'No lo toques mucho, que se asusta.' }, { at: 14, who: 0, say: 'Habría que ponerlo en alto y a la sombra.', does: 'point' }],
        offer: (c) => ({ text: 'Es muy pequeño… ¿Tú sabes qué se hace?', replies: [
          { say: 'Lo llevo yo a la sombra, con cuidado.', then: () => { c.task({ steps: [{ ...c.world([-5, 1.5]), label: 'Lleva el vencejo a la sombra', hold: 2.5 }, { ...c.world([1.2, 1.8]), label: 'Vuelve a contárselo a Alma' }], seconds: 65, who: 2, done: (k) => { k.memory.bird = (k.memory.bird ?? 0) + 1; k.cheer(0.9); k.earn(12); k.hearsay('En el parque del Príncipe salvaron un vencejo entre una niña y uno que pasaba.'); return '¡Ha volado! ¡Lo he visto! Le voy a poner tu nombre. ¿Cómo te llamas?'; }, fail: bye('Lo ha subido Dimas al árbol. Con el bastón. Ha sido increíble.') }); return 'Así, con las dos manos. Y no le hables, que le das miedo.'; } },
          { say: 'Llama al centro de recuperación.', then: () => { c.cheer(0.4); c.act(0, 'call', 7); return 'Eso es lo correcto. Bien dicho. Llamo ahora mismo, que me conocen.'; } },
          { say: 'Que se busque la vida.', then: () => { c.cheer(-0.6); c.say(1, 'Muchacho, eso no se dice delante de una niña.', 'cane'); return '…Eres muy malo.'; } },
        ] }),
        missed: (c) => c.say(1, 'Ya está en la rama. Con la gorra lo he subido.', 'point'),
      },
    ],
  },
  {
    id: 'paella', name: 'La comida del barrio', hint: 'La asociación de Virgen de Guadalupe cocina para todos en la plaza de la Unión Europea.', x: -428, z: 196, angle: FACING, hours: [[11.5, 17]], chance: 0.45, set: 'paella',
    cast: [
      { name: 'Paquito', title: 'cocinero de la asociación', look: { hair: 0x6a6460, hairStyle: 'short', apron: 0xe9e2d2, shirt: 0xb0382a }, at: [0, -0.8], turn: 0, does: ['reach', 'wipe', 'reach'], lines: ['Esto no es paella. Es arroz con cosas, y a mucha honra.', 'Doscientas raciones. Doscientas veinte, si llora alguien.'] },
      { name: 'Charo', title: 'presidenta de los vecinos', female: true, look: { hair: 0x9a4a2c, hairStyle: 'bob', shirt: 0x3f7f9a, scarf: 0xe0a021 }, at: [2.2, 0.4], turn: -0.6, does: ['point', 'talk', 'wave'], lines: ['¡Tique en mano, que os veo repetir!', 'Llevamos dos años pidiendo una fuente que funcione.'] },
      { name: 'Wilson', title: 'panadero, de Guayaquil', look: { skin: 0xb08a68, hair: 0x15110f, hairStyle: 'cropped', shirt: 0xf0ece0, apron: 0x5b7a4e }, at: [-2.1, -0.5], turn: 0.6, does: ['talk', 'pick', 'listen'], lines: ['Pan he traído ochenta barras. Y un encebollado, por si acaso.', 'En mi tierra a esto le ponemos plátano.'] },
      { name: 'Don Elías', title: 'el que vigila el arroz', elder: true, look: { hair: 0xd0ccc4, hairStyle: 'bald', shirt: 0x8a8f94, vest: 0x4a4038 }, at: [0.4, 1.9], turn: 3, does: ['behind', 'scratch', 'point'], lines: ['Le falta sal.', 'Yo no digo nada. Pero le falta sal.'] },
    ],
    chats: [
      [[3, 'Le falta sal.'], [0, 'No le falta sal, Elías.'], [3, 'Tú verás.'], [0, '…Pásame la sal.']],
      [[1, '¿Cuántos tiques van?'], [2, 'Ciento sesenta. Y el del perro.'], [1, '¿Qué perro?']],
      [[2, 'Paquito, ¿y un plátano?'], [0, 'Wilson, te quiero mucho. No.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.neighbour ? '¡Hombre, vecino! Te he guardado del que se pega.' : seat === 3 ? 'Tú que tienes cara de entender: ¿a que le falta sal?' : '¡Buenas! Tres euros el plato, y es para arreglar el parque de los niños.',
      replies: [
        { say: 'Ponme un plato.', cost: 3, then: () => { c.memory.neighbour = 1; c.cheer(0.3); c.act(0, 'wave', 4); return any(c, ['Ahí va, con su limón. Y el pegado, que es lo mejor.', '¡Marchando! Si te gusta, lo dices alto. Si no, bajito.']); } },
        { say: '¿Os hace falta una mano?', then: () => { c.memory.neighbour = 1; c.task({ steps: [{ ...c.world([-5.2, 2.6]), label: 'Coge un saco de leña', hold: 1.2 }, { ...c.world([-1.4, 2]), label: 'Llévalo hasta el fuego', load: true }, { ...c.world([5, 2.4]), label: 'Coloca las sillas de los mayores', hold: 2 }], seconds: 85, who: 1, done: (k) => { k.earn(25); k.cheer(0.6); return '¡Contigo sí se puede! Toma, del bote. Y te sientas a comer, que es una orden.'; }, fail: bye('Nada, ya lo ha hecho Wilson. Este hombre vale por tres.') }); return '¿Una? ¡Las dos! La leña está ahí, y luego las sillas.'; } },
        { say: seat === 3 ? 'Le falta sal.' : '¿Qué pedís al ayuntamiento?', then: () => { if (seat === 3) { c.cheer(0.2); c.say(0, '¡Otro!', 'fist', true); return '¿Ves? ¿VES? ¡Paquito, que lo dice un experto!'; } return 'Sombra, bancos y que arreglen la fuente. No pedimos la luna. La luna ya la tenemos.'; } },
        no('Ya he comido.', '¿Y eso qué tiene que ver?'),
      ],
    }),
    incidents: [
      {
        id: 'fuego', note: 'Al arroz se le apaga el fuego.', prompt: 'Ayudar a Paquito con el fuego', seconds: 38, who: 0,
        beats: [{ at: 0, who: 0, say: '¡Que se me apaga! ¡Leña, leña!', loud: true, does: 'handsup' }, { at: 5, who: 3, say: 'Os lo dije. Dije que faltaba leña.', does: 'point' }, { at: 14, who: 0, say: '¡Doscientos arroces crudos! ¡Me exilio!' }],
        offer: (c) => ({ text: '¡Rápido! ¡Lo que sea que arda, menos las sillas!', replies: [
          { say: 'Voy a por leña.', then: () => { c.task({ steps: [{ ...c.world([-5.2, 2.6]), label: '¡Corre a por la leña!', hold: 0.8 }, { ...c.world([-1.2, 1.8]), label: 'Llévala al fuego antes de que se apague', load: true }], seconds: 40, who: 0, done: (k) => { k.memory.neighbour = 1; k.earn(22); k.cheer(0.7); k.act(null, 'clap', 5); return '¡Ya hierve! ¡Tú comes gratis hasta que yo me muera!'; }, fail: bye('Pues hoy, bocadillos. ¡Wilson, el pan!') }); return '¡Ahí, detrás de las cajas! ¡Vuela!'; } },
          { say: 'Abanica, que aún hay brasa.', then: () => { c.cheer(0.4); c.act(3, 'wave', 7); c.act(1, 'wave', 7); c.earn(8); return '¡Todos a soplar! ¡Elías, la boina! …¡Prende! ¡Prende!'; } },
          { say: 'Pues ensalada.', then: () => { c.cheer(-0.2); c.say(3, 'Ensalada. En esta plaza. Válgame Dios.', 'mourn'); return '¡Sal de mi cocina!'; } },
        ] }),
        missed: (c) => c.say(2, '¡He quemado las cajas del pan! ¡Ya tira!', 'handsup', true),
      },
      {
        id: 'tique', note: 'Falta un plato y sobra una discusión.', prompt: 'Hablar con Charo', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: 'Aquí falta un tique. Alguien ha comido dos veces.', does: 'hips' }, { at: 5, who: 3, say: 'A mí no me mires.', does: 'handsup' }, { at: 9, who: 2, say: 'Elías, llevas arroz en el chaleco.', does: 'point' }],
        offer: (c) => ({ text: 'Son tres euros. No es por los tres euros. Bueno, sí: es por el parque.', replies: [
          { say: 'Los pongo yo, y que aproveche.', cost: 3, then: () => { c.memory.neighbour = 1; c.cheer(0.6); c.earn(10); c.say(3, 'Un señor. He aquí un señor.', 'wave'); return 'Así da gusto. Toma, y es de la rifa: te ha tocado. Sí, ahora mismo.'; } },
          { say: 'Que friegue Don Elías.', then: () => { c.cheer(0.3); c.act(3, 'wipe', 8); return '¡Hecho! Elías, el estropajo. Doscientos platos te miran.'; } },
          { say: 'Sin pruebas no hay delito.', then: () => { c.act(3, 'clap', 4); return 'Tiene arroz en la CEJA.'; } },
        ] }),
      },
    ],
  },
];
