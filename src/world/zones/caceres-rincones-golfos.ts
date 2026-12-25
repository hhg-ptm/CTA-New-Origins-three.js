import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Lo menos ejemplar del campus y alrededores. Todos son mayores de edad, y de lo escabroso se habla: no se enseña. */
export const GOLFOS: readonly CornerDef[] = [
  {
    id: 'botellon', name: 'El botellón del jueves', hint: 'Los jueves por la noche, detrás de la Politécnica, se estudia hidráulica con hielo.', x: 2888, z: -1050, angle: FACING, hours: [[21.5, 27]], chance: 0.7, set: 'botellon',
    cast: [
      { name: 'Borja', title: 'quinto de Caminos, primero de hielos', look: { hair: 0x6a4a2a, hairStyle: 'curly', shirt: 0xe8e4da, jacket: 0x2a3a5a }, at: [0, -1.4], turn: 0, does: ['drink', 'talk', 'dance'], lines: ['El hielo lo he calculado yo. Falta hielo.', 'Mañana tengo clase a las ocho. Mañana es un concepto.'] },
      { name: 'Rocío', title: 'pone la música y las normas', female: true, look: { hair: 0x8a2a3a, hairStyle: 'ponytail', shirt: 0x2a2a2e, jacket: 0x7a2a4a }, at: [1.6, 0.3], turn: -0.9, does: ['dance', 'point', 'clap'], lines: ['Aquí nadie coge el coche. Aquí nadie coge ni la bici.', 'La basura, a la bolsa. Somos golfos, no guarros.'] },
      { name: 'Toñín', title: 'su primera semana fuera de casa', look: { hair: 0xb08a4a, hairStyle: 'short', shirt: 0x4a8a5a }, at: [-1.6, 0.3], turn: 0.9, does: ['tipsy', 'drink', 'huddle'], lines: ['Yo solo he bebido dos. Dos de cada.', 'Os quiero mucho. ¿Cómo os llamabais?'] },
      { name: 'Macarena', title: 'segundo de Enfermería, de guardia siempre', female: true, look: { hair: 0x2a1c14, hairStyle: 'bun', shirt: 0xd0d8d4, jacket: 0x3a7a7a }, at: [0, 1.7], turn: 3.1, does: ['hips', 'watch', 'listen'], lines: ['Agua entre copa y copa. Agua. Lo transparente que no es eso.', 'He venido a divertirme y llevo tres heridas curadas.'] },
    ],
    chats: [
      [[0, 'Yo controlo.'], [3, 'Estás hablando con una papelera.'], [0, 'Es que me entiende.']],
      [[1, '¿Quién ha pedido un pasodoble?'], [2, 'Mi abuela.'], [1, '¿Y dónde está?'], [2, 'En Trujillo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.botellon ? '¡El héroe del jueves! Para ti hay vaso limpio. Bueno, vaso.' : any(c, ['¡Coge vaso! ¿Conduces? Entonces coge refresco.', 'No somos ruidosos, es que la noche está muy callada.']),
      replies: [
        { say: 'Un refresco y me quedo un rato.', cost: 3, then: () => { c.cheer(0.4); c.act(null, 'dance', 6); return '¡Rocío, súbela! Que este viene a bailar.'; } },
        { say: 'Yo os hago la pregunta del jueves.', then: (k) => quiz(k, 'A ver, listo tú: ¿qué es lo único que quita la borrachera?', 'El tiempo. Y agua mientras.', ['Un café bien cargado.', 'Una ducha fría.'], (s) => { s.memory.botellon = 1; s.cheer(0.5); s.earn(10); s.act(null, 'clap', 4); return 'Correcto, y lo dice una de Enfermería. Toma, el bote de los que fallaron.'; }, (s) => { s.cheer(0.1); return 'Falso. Eso solo te deja borracho y despierto. O borracho y mojado.'; }) },
        { say: 'Bajad eso, que hay gente durmiendo.', then: () => { c.cheer(-0.3); c.act(1, 'hips', 4); return '¿Dónde? Si aquí solo hay cimientos y un laboratorio.'; } },
        no('Buenas noches.', 'Eso queremos.'),
      ],
    }),
    incidents: [
      {
        id: 'desmayo', note: 'En el botellón de la Politécnica hay uno que no se tiene en pie.', prompt: 'Ayudar al chico', seconds: 40, who: 3,
        beats: [{ at: 0, who: 3, say: '¡Toñín! ¡Toñín, mírame! ¡Apagad la música!', loud: true, does: 'kneel' }, { at: 6, who: 0, say: 'Está durmiendo la mona. Dejadlo ahí.', does: 'hips' }, { at: 14, who: 3, say: 'Boca arriba no se le deja. Nunca. ¡Echad una mano!', loud: true, does: 'point' }],
        offer: (c) => ({ text: 'Ha bebido muchísimo y no contesta bien. Tú estás sereno: ¿qué hacemos?', replies: [
          { say: 'De lado, abrigo y llamamos al 112.', then: () => { c.memory.botellon = 1; c.task({ steps: [{ ...c.world([3.8, -1.2]), label: 'Coge una manta', hold: 1.4 }, { ...c.world([-1.2, 1.6]), label: 'Ponlo de lado y abrígalo', hold: 2.4 }], seconds: 70, who: 3, done: (k) => { k.earn(20); k.cheer(0.7); k.act(null, 'clap', 4); return 'Ya vienen, y él ya protesta. Buena señal. Esto que ha hecho usted salva vidas. Tenga, de todos.'; }, fail: () => 'Lo he puesto yo de lado. Está mejor, pero el susto no me lo quita nadie.' }); return '¡Eso! De lado, para que no se ahogue. Las mantas están junto a los altavoces.'; } },
          { say: 'Que duerma, ya se le pasará.', then: () => { c.cheer(-0.5); c.act(3, 'fist', 4); return 'Así se han muerto unos cuantos. Quita, que llamo yo.'; } },
          { say: 'Llevadlo a casa entre dos.', then: () => { c.memory.botellon = 1; c.cheer(0.1); return 'Y que alguien se quede con él toda la noche. Borja, te ha tocado.'; } },
        ] }),
        missed: (c) => c.say(3, 'Ya ha venido la ambulancia. Se acabó la fiesta, y menos mal.', 'mourn'),
      },
      {
        id: 'patrulla', note: 'Dicen que una patrulla sube hacia el botellón de la Politécnica.', prompt: 'Avisar o callar', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Luces! ¡Azules! ¡Que nadie corra, que es peor!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'Esto es una práctica de campo. De campo.', does: 'talk' }, { at: 14, who: 2, say: '¿Son los tunos?', does: 'tipsy' }],
        offer: (c) => ({ text: 'Son trescientos euros por cabeza y tengo catorce en el banco. ¿Alguna idea?', replies: [
          { say: 'Recogemos todo a la carrera.', then: () => { c.memory.botellon = 1; c.task({ steps: [{ ...c.world([4.4, 1]), label: 'Recoge las botellas', hold: 1.8, load: true }, { ...c.world([-4.4, 1]), label: 'Recoge los vasos', hold: 1.8, load: true }, { ...c.world([0, 2.8]), label: 'Vuelve con Rocío' }], seconds: 70, who: 1, done: (k) => { k.earn(18); k.cheer(0.5); return 'Han pasado, han mirado y han dicho «qué limpio». Nos hemos quedado con cara de tontos. Toma.'; }, fail: () => 'Nos han pillado con la bolsa en la mano. Al menos la multa es por horario, no por basura.' }); return '¡Bolsas! ¡Tú, cristal! ¡Toñín, tú quieto, que restas!'; } },
          { say: 'Decidles la verdad y bajad la música.', then: () => { c.memory.botellon = 1; c.cheer(0.3); return 'Nos han dicho «media hora y a casa». La verdad funciona. Qué cosa más rara.'; } },
          { say: 'He sido yo quien los ha llamado.', then: () => { c.cheer(-0.6); c.act(null, 'point', 4); return 'Pues ponte cómodo, que te ha tocado explicárselo a catorce.'; } },
        ] }),
        missed: (c) => c.say(0, 'Multa para todos. La pagaremos en hielo.', 'mourn'),
      },
    ],
  },
  {
    id: 'botanica', name: 'El club de botánica', hint: 'En un rincón del parque del campus hay un club de botánica muy relajado.', x: 3166, z: -1004, angle: FACING, hours: [[17, 21.5]], chance: 0.6, set: 'picnic',
    cast: [
      { name: 'Rasta Paco', title: 'presidente vitalicio de un club sin papeles', look: { hair: 0x5a4028, hairStyle: 'long', beardStyle: 'full', shirt: 0x7a8a3a, jacket: 0x4a3a2a }, at: [0, -1.3], turn: 0, does: ['pockets', 'talk', 'sway'], lines: ['Es romero. Oficialmente, es todo romero.', 'Yo iba a ser ingeniero agrónomo. Y en parte lo soy.'] },
      { name: 'Zaida', title: 'hace la tesis sobre nubes; hoy, trabajo de campo', female: true, look: { hair: 0xc8a24a, hairStyle: 'bun', shirt: 0xb0647a, glasses: 'clear' }, at: [1.5, 0.4], turn: -0.9, does: ['sway', 'read', 'scratch'], lines: ['Esa nube parece un tribunal de tesis.', 'Tengo hambre. No. Tengo un hambre.'] },
      { name: 'Severino', title: 'pregunta mucho y no fuma nada', look: { hair: 0x3a3028, hairStyle: 'cropped', beardStyle: 'moustache', shirt: 0x9a9a92, jacket: 0x3a3e44, glasses: 'sun' }, at: [-1.5, 0.4], turn: 0.9, does: ['watch', 'phone', 'hips'], lines: ['Muy buena esta… hierba. Sí. La hierba que se fuma.', '¿Y esto lo vendéis mucho, colegas? Pregunto por preguntar.'] },
    ],
    chats: [
      [[2, '¿Quién es el jefe aquí?'], [0, 'Aquí mandan las plantas, hombre.'], [2, '¿Y las plantas dónde viven?']],
      [[1, '¿Y si el césped también nos mira?'], [0, 'Pues que salude.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.botanica ? 'Hombre, el botánico. Siéntate, que el césped es de todos.' : any(c, ['Paz, vecino. ¿Vienes por la botánica o te has perdido?', 'Aquí hablamos bajito, que las plantas escuchan.']),
      replies: [
        { say: 'Dame algo de lo tuyo.', cost: 10, then: () => { c.memory.botanica = 1; c.cheer(0.2); return 'Toma. Orégano de la sierra, denominación de origen. Para pizza es una locura. ¿Qué te creías?'; } },
        { say: 'Ese del bigote huele a comisaría.', then: () => { c.memory.botanica = 1; c.cheer(0.3); c.say(2, '¿Yo? Qué va, tronco. Molón. Fetén.', 'handsup'); return '¿Severino? Pues lleva unos zapatos muy limpios, ahora que lo dices…'; } },
        { say: '¿Y eso no os deja tontos?', then: () => { c.say(1, 'A mí la tesis se me ha parado dos años. Igual es eso.', 'scratch'); return 'Hombre, listo no te deja. Y con dieciocho recién cumplidos, menos. Eso se lo digo a todos.'; } },
        no('Yo solo paseaba.', 'Pasear es lo mejor que hay. Y no te cachean.'),
      ],
    }),
    incidents: [
      {
        id: 'infiltrado', note: 'En el club de botánica del campus sospechan que hay un infiltrado.', prompt: 'Meter baza', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: 'A ver, una pregunta tonta: ¿por qué te pita la chaqueta, Severino?', does: 'point' }, { at: 6, who: 2, say: 'Es… el marcapasos. Con cobertura.', does: 'handsup' }, { at: 14, who: 1, say: 'Acaba de decir «cambio y corto» al marcapasos.', does: 'scratch' }],
        offer: (c) => ({ text: 'Tú, que vienes de fuera y ves con claridad: ¿este hombre es policía o es así?', replies: [
          { say: 'Es policía. Tirad el romero.', then: () => { c.memory.botanica = 1; c.task({ steps: [{ ...c.world([4.4, -1.2]), label: 'Vacía la primera maceta', hold: 1.6 }, { ...c.world([-4.2, 1.6]), label: 'Vacía la segunda maceta', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Rasta Paco' }], seconds: 70, who: 0, done: (k) => { k.earn(25); k.cheer(0.5); return 'Dos años de botánica, a la acequia. Mira, igual acabo la carrera. Toma, por la claridad.'; }, fail: () => 'Se ha llevado las macetas como prueba. Que las riegue, por lo menos.' }); return 'Con disimulo. Silba algo. Eso no, que es el himno.'; } },
          { say: 'Agente, son suyos.', then: () => { c.memory.botanica = 1; c.earn(30); c.cheer(-0.7); c.say(2, '¡Cuatro meses de barba tirados! Tenga, por colaborar.', 'hips'); return 'Qué feo, vecino. Las plantas se acordarán de ti.'; } },
          { say: 'Es que es así, el pobre.', then: () => { c.memory.botanica = 1; c.cheer(0.4); c.say(2, 'Gracias. Es lo más bonito que me han dicho en acto de servicio.', 'talk'); return '¿En acto de qué?'; } },
        ] }),
        missed: (c) => c.say(2, 'Queda incautado un kilo de… ¿orégano? Otra vez no.', 'read'),
      },
    ],
  },
  {
    id: 'mural', name: 'Los del aerosol', hint: 'De noche, en una valla de obra del polígono Mejostilla, hay quien pinta sin permiso y con gusto.', x: 774, z: -3642, angle: FACING, hours: [[22.5, 27.5]], chance: 0.65, set: 'mural',
    cast: [
      { name: 'Trazo', title: 'firma en cuarenta tapias y en ningún contrato', look: { hair: 0x1c1a1a, hairStyle: 'cropped', shirt: 0x2a2a30, jacket: 0x1f2428, cap: 0x3a3a3a }, at: [0, -1.7], turn: 3.14, does: ['wipe', 'point', 'hips'], lines: ['Esto no es ensuciar. Ensuciar es el gris que había debajo.', 'Si ves una linterna, yo soy un poste.'] },
      { name: 'Lince', title: 'vigila; ve fatal de noche', female: true, look: { hair: 0x3a5a9a, hairStyle: 'short', shirt: 0x5a2a6a, jacket: 0x2a2a30 }, at: [1.5, 0.4], turn: -0.9, does: ['watch', 'phone', 'huddle'], lines: ['Todo despejado. Ah, no, que eres tú.', 'He avisado de dos patrullas. Una era un camión de la basura.'] },
      { name: 'Doña Virtudes', title: 'su nieto la trajo a mirar y se quedó a pintar', female: true, elder: true, look: { hair: 0xd0ccc6, hairStyle: 'bun', shirt: 0x7a5a8a, jacket: 0x4a5a4a }, at: [-1.5, 0.4], turn: 0.9, does: ['wipe', 'talk', 'fist'], lines: ['Yo pinto geranios. A mí no me multa nadie.', 'Con una mascarilla, hijo, que este bote te deja el pulmón de colores.'] },
    ],
    chats: [
      [[2, '¿Eso qué pone?'], [0, 'Mi nombre.'], [2, 'Pues parece que te has caído.']],
      [[1, '¡Que viene alguien!'], [0, '¿Quién?'], [1, 'Un gato. Pero iba con intención.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.mural ? 'El de confianza. ¿Traes manos o traes consejos?' : any(c, ['¿Eres de los que pintan o de los que llaman?', 'Buenas. Nosotros no estamos aquí y tú tampoco.']),
      replies: [
        { say: 'Para un bote de rojo.', cost: 5, then: () => { c.memory.mural = 1; c.cheer(0.5); c.act(0, 'wipe', 5); return 'Con el rojo cierro el cielo. Te pongo una estrella con tu nombre.'; } },
        { say: 'Los monumentos no se tocan, ¿verdad?', then: () => { c.cheer(0.4); c.say(2, 'Al que pinte la muralla lo pinto yo a él.', 'fist'); return 'Jamás. Ni piedra vieja ni casa de nadie. Hay un código, aunque no lo parezca.'; } },
        { say: 'Eso es vandalismo.', then: () => { c.cheer(-0.3); return 'Y la nave vacía desde hace veinte años, ¿eso qué es? Urbanismo.'; } },
        no('Yo no he visto nada.', 'Lince tampoco. Es su trabajo.'),
      ],
    }),
    incidents: [
      {
        id: 'vigilante', note: 'Un vigilante ronda la tapia de los grafiteros del polígono.', prompt: 'Decidir de qué lado estás', seconds: 36, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Linterna! ¡Esta vez es una linterna de verdad!', loud: true, does: 'point' }, { at: 6, who: 0, say: 'Me falta la mitad. Medio mural no es nada, es una mancha.', does: 'fist' }, { at: 14, who: 2, say: 'Yo le digo que soy de Patrimonio.', does: 'talk' }],
        offer: (c) => ({ text: 'Dos minutos y lo acabo. ¿Me echas un cable o echas a correr?', replies: [
          { say: 'Dame un bote. Lo acabamos.', then: () => { c.memory.mural = 1; c.task({ steps: [{ ...c.world([4.2, -1.4]), label: 'Rellena el azul', hold: 2.2 }, { ...c.world([-4.2, -1.4]), label: 'Rellena el naranja', hold: 2.2 }, { ...c.world([0, 2.2]), label: 'Vuelve con Trazo' }], seconds: 65, who: 0, done: (k) => { k.earn(22); k.cheer(0.6); k.act(null, 'clap', 4); return 'Acabado. El vigilante le ha hecho una foto y se ha ido. Esto es el arte. Toma, de la hucha.'; }, fail: () => 'Se ha quedado a medias. Diré que es abstracto.' }); return '¡Sin salirte! Bueno, sálete si es con intención.'; } },
          { say: 'Entretengo yo al vigilante.', then: () => { c.memory.mural = 1; c.cheer(0.5); c.earn(8); return '¿Le has preguntado por su familia? Veinte minutos lleva contándotelo. Eres un genio.'; } },
          { say: '¡Aquí! ¡Están aquí!', then: () => { c.memory.mural = 1; c.earn(15); c.cheer(-0.7); return 'Te han dado quince euros por chivarte. Es lo que cuesta un bote. Piénsalo.'; } },
        ] }),
        missed: (c) => c.say(2, 'Me ha multado a mí. ¡A mí! La enmarco.', 'hips'),
      },
    ],
  },
  {
    id: 'salud', name: 'La mesa del amor prudente', hint: 'En la plaza de Letras una asociación reparte preservativos y consejos, sin sonrojarse.', x: 3400, z: -1150, angle: FACING, hours: [[10, 14], [16.5, 19.5]], chance: 0.7, set: 'salud',
    cast: [
      { name: 'Ainhoa', title: 'sexóloga; ha oído de todo y peor contado', female: true, look: { hair: 0x9a3a2a, hairStyle: 'short', shirt: 0xd86a8a, glasses: 'clear' }, at: [0, -1.7], turn: 0, does: ['talk', 'point', 'clap'], lines: ['Preguntad, que lo raro es no preguntar.', 'Sí es sí. Lo demás es no, aunque venga con flores.'] },
      { name: 'Ximo', title: 'voluntario; lleva el disfraz porque perdió la apuesta', look: { hair: 0x2a2018, hairStyle: 'short', beardStyle: 'goatee', shirt: 0xe8c83a, vest: 0xe8c83a }, at: [1.8, 0.2], turn: -0.9, does: ['wave', 'dance', 'hips'], lines: ['Hoy no vengo de plátano. Vengo de lo que cubre al plátano.', 'Mi madre me ha visto en el periódico. Ha pedido tres ejemplares.'] },
      { name: 'Demetrio', title: 'viudo, setenta y cuatro, y con novia nueva', elder: true, look: { hair: 0xd8d4ce, hairStyle: 'cropped', shirt: 0x8a9ab0, jacket: 0x5a4a3a }, at: [-1.8, 0.4], turn: 0.9, does: ['read', 'scratch', 'listen'], lines: ['En mis tiempos esto se pedía en voz baja y te daban aspirinas.', 'Deme otra caja. Que el verano es largo.'] },
    ],
    chats: [
      [[2, '¿Y esto caduca?'], [0, 'Mire la fecha.'], [2, 'Pues me da tiempo.'], [1, '¡Ole!']],
      [[1, '¿Por qué nadie me toma en serio?'], [0, 'Ximo, te sobresale el depósito.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.salud ? '¡Hombre, el voluntario! ¿Vienes a ayudar o a rellenar existencias?' : any(c, ['¿Preservativos, folletos o conversación? Es todo gratis.', 'Acércate, que aquí no se le va a ruborizar nadie más que tú.']),
      replies: [
        { say: 'Pregúntame, a ver qué sé.', then: (k) => quiz(k, 'Vale. Dos preservativos, uno encima de otro, ¿protegen el doble?', 'No: rozan y se rompen antes.', ['Claro, doble seguro.', 'Solo si son de sabores.'], (s) => { s.memory.salud = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡Premio! No sabes la de ingenieros que fallan esa. Toma, el bote del concurso.'; }, (s) => { s.cheer(0.2); return 'Al revés. Uno, bien puesto y sin prisa. Llévate el folleto grande.'; }) },
        { say: 'Dame un par, por si acaso.', then: () => { c.cheer(0.3); c.say(2, 'Optimista el muchacho. Así empecé yo.', 'clap'); return 'Toma tres. Y nunca en la cartera: el calor los estropea.'; } },
        { say: 'Para la hucha.', cost: 5, then: () => { c.memory.salud = 1; c.cheer(0.5); c.act(1, 'dance', 5); return '¡Gracias! Con esto compramos otro disfraz. De talla humana.'; } },
        no('Uf, qué corte.', 'Corte es la sala de espera de después. Tú verás.'),
      ],
    }),
    incidents: [
      {
        id: 'cajas', note: 'En la plaza de Letras se han desparramado quinientos preservativos. Hay viento.', prompt: 'Ayudar con las cajas', seconds: 36, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Se ha roto la caja! ¡La grande! ¡La de quinientos!', loud: true, does: 'handsup' }, { at: 6, who: 2, say: 'Tranquilos, que yo me hago cargo de una parte.', does: 'pick' }, { at: 14, who: 0, say: 'Y hoy es la visita del señor rector. A las doce. Son menos cinco.', does: 'watch' }],
        offer: (c) => ({ text: 'Van plaza abajo camino del salón de actos. ¿Nos ayudas a recogerlos sin hacer chistes?', replies: [
          { say: 'Los recojo. Sin chistes no prometo.', then: () => { c.memory.salud = 1; c.task({ steps: [{ ...c.world([4.5, 1]), label: 'Recoge los del pasillo', hold: 1.7 }, { ...c.world([-4.5, 1]), label: 'Recoge los del banco', hold: 1.7 }, { ...c.world([0, 2.6]), label: 'Vuelve con Ainhoa' }], seconds: 75, who: 0, done: (k) => { k.earn(16); k.cheer(0.6); k.act(null, 'clap', 4); return 'Cuatrocientos noventa y siete. Los tres que faltan los lleva Demetrio. Toma, por discreto.'; }, fail: () => 'Ha llegado el rector. Ha pisado uno. Ha cogido dos.' }); return 'Los envueltos valen. Si ves uno sin envolver, no es nuestro.'; } },
          { say: 'Dejadlos: así llegan a más gente.', then: () => { c.memory.salud = 1; c.cheer(0.4); return 'Es la campaña de reparto más eficaz de la historia. Lo pongo en la memoria anual.'; } },
          { say: 'Qué vergüenza de universidad.', then: () => { c.cheer(-0.5); c.say(2, 'Vergüenza es enterarse a los cincuenta, caballero.', 'point'); return 'Lo que se tapa no se cura. Que pase usted un buen día.'; } },
        ] }),
        missed: (c) => c.say(1, 'Uno se ha pegado en el busto del fundador. Le favorece.', 'point'),
      },
    ],
  },
  {
    id: 'despedida', name: 'La despedida de soltero', hint: 'De noche, por el parque del polígono Mejostilla, pasea un novio vestido de gallina.', x: 952, z: -3490, angle: FACING, hours: [[20, 26]], chance: 0.6,
    cast: [
      { name: 'Chema', title: 'se casa el sábado; hoy es gallina', look: { hair: 0x4a3020, hairStyle: 'short', shirt: 0xf0d84a, vest: 0xf0ece0 }, at: [0, -1.3], turn: 0, does: ['tipsy', 'dance', 'cower'], lines: ['Yo quería una cena. Una cena con mantel.', 'Me han quitado el móvil y los pantalones, por ese orden.'] },
      { name: 'Rober', title: 'padrino, y por tanto culpable', look: { hair: 0x1c1816, hairStyle: 'cropped', beardStyle: 'full', shirt: 0x3a6a9a }, at: [1.5, 0.4], turn: -0.9, does: ['clap', 'drink', 'megaphone'], lines: ['¡El novio paga! El novio no lleva bolsillos. ¡Pues canta!', 'Hay un programa. Lo he perdido, pero hay un programa.'] },
      { name: 'Kevin Dallas', title: 'artista de despedidas; de día, administrativo', look: { hair: 0x2a1c14, hairStyle: 'short', shirt: 0x24344e, cap: 0x24344e, glasses: 'sun' }, at: [-1.5, 0.4], turn: 0.9, does: ['flourish', 'hips', 'dance'], lines: ['Me quito la gorra y ya. Lo demás es otra tarifa.', 'El uniforme es de verdad. De verdad barato.'] },
    ],
    chats: [
      [[0, '¿Queda mucho?'], [1, 'Solo la tirolina.'], [0, '¿Qué tirolina?']],
      [[2, 'Yo venía a una despedida de soltera.'], [1, '¿Y esta qué le pasa?'], [2, 'Que nadie grita.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.despedida ? '¡El invitado de honor! ¡Que baile la gallina!' : any(c, ['¡Tú! Un consejo para el novio, que se casa el sábado. ¡Uno!', '¿Tú sabes dónde hay un taxi que admita gallinas?']),
      replies: [
        { say: 'Que hablen todo. Y que friegue él.', then: () => { c.memory.despedida = 1; c.cheer(0.5); c.act(null, 'clap', 4); return 'Llevamos cuatro horas de despedida y es lo primero sensato que oigo.'; } },
        { say: 'Una ronda para la gallina.', cost: 9, then: () => { c.memory.despedida = 1; c.cheer(0.6); c.act(null, 'dance', 6); return '¡Que baile! ¡Kevin, la gorra!'; } },
        { say: 'Aún estás a tiempo de escapar.', then: () => { c.say(1, '¡Eso no se dice, que tengo el chaqué alquilado!', 'fist'); return 'Que no. Que la quiero. Lo que no quiero es la tirolina.'; } },
        no('Que seáis muy felices.', '¡Gracias! ¿Me prestas unos pantalones?'),
      ],
    }),
    incidents: [
      {
        id: 'agente', note: 'En la despedida del polígono Mejostilla ha aparecido un segundo policía.', prompt: 'Aclarar el malentendido', seconds: 36, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Ha venido otro! ¡Otro policía! ¡Que empiece el espectáculo!', loud: true, does: 'clap' }, { at: 6, who: 2, say: 'Rober, que ese no es de la agencia. Que ese es de la comisaría.', does: 'handsup' }, { at: 14, who: 0, say: 'Le ha metido un billete en el cinturón. A un cabo. Me caso en el calabozo.', does: 'cower' }],
        offer: (c) => ({ text: 'Tú que llevas pantalones, das confianza: ¿qué le decimos al cabo?', replies: [
          { say: 'La verdad, y una disculpa.', then: () => { c.memory.despedida = 1; c.cheer(0.6); c.earn(14); return 'Se ha reído. Se casó en junio y lo vistieron de langosta. Toma, el billete, que no lo ha querido.'; } },
          { say: 'Busquemos los pantalones del novio.', then: () => { c.memory.despedida = 1; c.task({ steps: [{ ...c.world([4.4, 1.2]), label: 'Mira detrás de los conos', hold: 1.6 }, { ...c.world([-4.4, -1]), label: 'Mira junto a la valla', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Chema' }], seconds: 75, who: 0, done: (k) => { k.earn(18); k.cheer(0.6); return '¡Mis pantalones! ¡Y con el móvil! Catorce llamadas de mi suegra. Toma, y reza por mí.'; }, fail: () => 'Me ha tomado declaración de gallina. Sale en el atestado: «ave de corral, varón».' }); return 'Son vaqueros. Con dignidad dentro, si la ves.'; } },
          { say: 'Que baile Kevin y se le pase.', then: () => { c.cheer(-0.2); c.act(2, 'flourish', 5); return 'Está bailando. El cabo está sacando la libreta. Está puntuando.'; } },
        ] }),
        missed: (c) => c.say(2, 'Me ha pedido la licencia de espectáculos. Tengo la de pesca.', 'scratch'),
      },
    ],
  },
  {
    id: 'cristales', name: 'Los cristales empañados', hint: 'De noche, en un aparcamiento del campus, alguien vigila un coche con los cristales empañados.', x: 2838, z: -1310, angle: FACING, hours: [[22, 26.5]], chance: 0.6,
    cast: [
      { name: 'Azucena', title: 'detrás de un seto por amor propio', female: true, look: { hair: 0x5a2a1a, hairStyle: 'ponytail', shirt: 0x3a3a42, jacket: 0x6a4a3a }, at: [0, -1.3], turn: 0, does: ['watch', 'fist', 'film'], lines: ['Pilates, me dijo. ¡Pilates! A las once de la noche y en un utilitario.', 'Ese coche se mueve. Y viento no hace.'] },
      { name: 'Montse', title: 'la amiga que trae las pipas', female: true, look: { hair: 0xc8a46a, hairStyle: 'short', shirt: 0x8a4a6a }, at: [1.5, 0.4], turn: -0.9, does: ['drink', 'hips', 'talk'], lines: ['Yo te apoyo, pero he traído silla.', 'Si es él, le grito yo. Que tú tienes la garganta mal.'] },
      { name: 'Wenceslao', title: 'vigilante del aparcamiento, treinta años de discreción', elder: true, look: { hair: 0x9a948c, hairStyle: 'cropped', beardStyle: 'moustache', shirt: 0x4a5a6a, cap: 0x2a3442 }, at: [-1.5, 0.4], turn: 0.9, does: ['read', 'scratch', 'behind'], lines: ['Yo doy dos golpecitos en el techo y me voy silbando. Es lo elegante.', 'De este aparcamiento han salido once bodas. Y tres divorcios.'] },
    ],
    chats: [
      [[0, '¿Tú crees que es él?'], [1, 'Lleva su pegatina, su bola y su matrícula.'], [0, 'Hay muchos así.']],
      [[2, 'Lo mejor es irse a casa, señora.'], [1, 'Lo mejor es irse a casa CON FOTOS.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.cristales ? '¡Tú otra vez! Agáchate, agáchate, que hoy hay función.' : any(c, ['¡Chsss! ¡Agáchate! ¿Tú conoces a un Julián que hace pilates?', 'Baja la voz. Y la cabeza. ¿Pipas?']),
      replies: [
        { say: 'Lo que haya dentro es cosa suya.', then: () => { c.say(2, 'Eso digo yo. Y sin mirar, que grabar a nadie ahí es delito.', 'point'); c.cheer(0.1); return 'Suya y mía, que la hipoteca es de los dos.'; } },
        { say: 'Si no te fías, ya tienes la respuesta.', then: () => { c.memory.cristales = 1; c.cheer(0.4); return '… Montse, recoge la silla. Este desconocido me ha hecho la terapia gratis.'; } },
        { say: 'Unas pipas y me quedo.', cost: 2, then: () => { c.memory.cristales = 1; c.cheer(0.3); return 'Las de sal son mías. Mira, mira, ha bajado un dedo la ventanilla.'; } },
        no('Buenas noches y suerte.', 'La que no tuve yo con el pilates.'),
      ],
    }),
    incidents: [
      {
        id: 'puerta', note: 'En el aparcamiento del campus se abre la puerta del coche empañado.', prompt: 'Intervenir', seconds: 36, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Se abre! ¡Se abre la puerta! ¡Azucena, respira!', loud: true, does: 'point' }, { at: 6, who: 0, say: 'Ese no es Julián. Ese es… ¿mi jefe?', does: 'handsup' }, { at: 14, who: 2, say: 'Señoras, por favor. Vista al frente y a silbar.', does: 'behind' }],
        offer: (c) => ({ text: 'Que sale mi jefe con la de Contabilidad, ¡y viene para acá! ¿Qué hago yo detrás de un seto?', replies: [
          { say: 'Digo que buscas las llaves. Busquemos.', then: () => { c.memory.cristales = 1; c.task({ steps: [{ ...c.world([4.4, 0.8]), label: 'Haz que buscas a la derecha', hold: 1.6 }, { ...c.world([-4.4, 0.8]), label: 'Haz que buscas a la izquierda', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Azucena' }], seconds: 70, who: 0, done: (k) => { k.earn(24); k.cheer(0.6); return 'Ni él me ha visto ni yo a él. Mañana me sube el sueldo, ya verás. Toma, por adelantado.'; }, fail: () => 'Me ha saludado. Con la camisa del revés. Mañana la reunión va a ser preciosa.' }); return 'Llaves. Eso. En un seto. A las doce. Tú tranquilo.'; } },
          { say: 'Llama a Julián y sal de dudas.', then: () => { c.memory.cristales = 1; c.cheer(0.5); c.say(1, '¡Pues sí que hace pilates! ¡Se oye a la monitora!', 'clap'); return 'Está en pilates. Existe el pilates de las once. Me quiero morir. Me apunto.'; } },
          { say: 'Grábalo y pídele un ascenso.', then: () => { c.cheer(-0.4); c.say(2, 'Eso es chantaje, y lo otro también es delito. Circulen.', 'hips'); return 'Que no, que no. Que yo solo quería pillar a Julián.'; } },
        ] }),
        missed: (c) => c.say(0, 'Me ha dado las buenas noches por mi nombre completo. Dimito.', 'mourn'),
      },
    ],
  },
  {
    id: 'novatada', name: 'La novatada', hint: 'Junto a las residencias del campus unos veteranos tienen a los nuevos cantando.', x: 3244, z: -1407, angle: FACING, hours: [[18, 23]], chance: 0.55, set: 'pilon',
    cast: [
      { name: 'Jacobo', title: 'veterano; repite primero por tercera vez', look: { hair: 0x8a6a3a, hairStyle: 'short', shirt: 0xe6e2da, jacket: 0x1f2f4a }, at: [0, -1.3], turn: 0, does: ['point', 'hips', 'clap'], lines: ['Esto es tradición. A mí me hicieron lo mismo. Bueno, lo mismo no.', '¡Más alto, que en la residencia no os oyen!'] },
      { name: 'Eloy', title: 'novato; diecinueve años y un cubo en la cabeza', look: { hair: 0x3a2a1c, hairStyle: 'curly', shirt: 0x5a8ab0 }, at: [1.5, 0.4], turn: -0.9, does: ['cower', 'handsup', 'squat'], lines: ['Ha dicho que si me voy no tendré amigos. ¿Estos son los amigos?', 'Yo he venido a estudiar Historia. No a serlo.'] },
      { name: 'Xiana', title: 'novata; ya se ha apuntado todos los nombres', female: true, look: { hair: 0x7a3a24, hairStyle: 'bun', shirt: 0x4a7a4a, jacket: 0x7a7a70 }, at: [-1.5, 0.4], turn: 0.9, does: ['hips', 'phone', 'fist'], lines: ['Hago Derecho. Vais a ser mi trabajo de fin de grado.', 'Tradición también era la peste y se curó.'] },
    ],
    chats: [
      [[0, '¡Ahora, la canción del pollito!'], [2, 'Ahora, el artículo ciento setenta y tres.'], [0, '¿Ese cuál es?'], [2, 'El del trato degradante.']],
      [[1, '¿Me puedo quitar el cubo?'], [0, 'No.'], [2, 'Sí.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.novatada ? 'Anda, el que se mete donde no lo llaman. Y menos mal.' : any(c, ['Circula, que esto es cosa de la residencia.', '¿Tú eres veterano, novato o testigo?']),
      replies: [
        { say: 'Testigo. Y con buena memoria.', then: () => { c.memory.novatada = 1; c.cheer(0.4); c.say(2, 'Apúntese aquí, que vamos por cuatro.', 'read'); return 'Bueno, bueno… que era una broma. Eloy, quítate el cubo, anda.'; } },
        { say: 'Refrescos para los nuevos.', cost: 5, then: () => { c.memory.novatada = 1; c.cheer(0.5); c.say(1, '¡Sin cubo sabe muchísimo mejor!', 'drink'); return 'Pues… sí que era más fácil hacer amigos así.'; } },
        { say: 'A mí me hicieron cosas peores.', then: () => { c.cheer(-0.3); return '¿Ves? Y mira qué bien ha… Mira. Bueno. Mira.'; } },
        no('Yo me voy.', 'Eso quisiera Eloy.'),
      ],
    }),
    incidents: [
      {
        id: 'fuente', note: 'Junto a las residencias quieren tirar a un novato al pilón.', prompt: 'Plantarse', seconds: 34, who: 1,
        beats: [{ at: 0, who: 0, say: '¡Al pilón! ¡Al pilón! ¡Al pilón!', loud: true, does: 'clap' }, { at: 6, who: 1, say: 'Que no sé nadar. Que es en serio. ¡Que no sé!', loud: true, does: 'cower' }, { at: 14, who: 2, say: 'Tócalo y mañana te lee la ficha mi profesora de Penal.', does: 'point' }],
        offer: (c) => ({ text: 'Por favor. Dígales algo. A mí no me hacen caso, y con el cubo menos.', replies: [
          { say: 'Se acabó. Venid conmigo los dos.', then: () => { c.memory.novatada = 1; c.task({ steps: [{ ...c.world([4.6, 1.6]), label: 'Acompaña a Eloy a la luz' }, { ...c.world([4.6, -1.6]), label: 'Recoge su mochila', hold: 1.6 }], seconds: 60, escort: 1, done: (k) => { k.earn(15); k.cheer(0.7); return 'Gracias. De verdad. Me ha llamado mi madre, le he dicho que ya tengo un amigo. Tome, para un café.'; }, fail: () => 'Me han mojado. Pero Xiana lo tiene todo grabado, y fechado.' }); return '¿Ahora? ¿Así de fácil? ¿Solo había que irse?'; } },
          { say: 'Al pilón va el veterano, por turno.', then: () => { c.memory.novatada = 1; c.cheer(0.5); c.act(null, 'clap', 4); return '¡Eso, eso! ¿Dónde vas, Jacobo? ¿No era tradición?'; } },
          { say: '¡Al pilón!', then: () => { c.cheer(-0.7); c.say(2, 'Uno más para la lista. ¿Su nombre, por favor?', 'read'); return 'Pues hala. Mayor de edad, y se apunta el primero.'; } },
        ] }),
        missed: (c) => c.say(2, 'Expediente a tres. El cubo queda como prueba.', 'read'),
      },
    ],
  },
  {
    id: 'trileros', name: 'El juego de los vasitos', hint: 'Junto a la Universidad Laboral hay una caja de cartón, tres vasos y mucha gente con prisa.', x: 2183, z: -1081, angle: FACING, hours: [[11, 14], [17, 20.5]], chance: 0.6, set: 'vasitos',
    cast: [
      { name: 'Manolete el Rápido', title: 'mueve los vasos; las manos son prestadas', look: { hair: 0x14110f, hairStyle: 'short', beardStyle: 'moustache', shirt: 0x8a2a2a, vest: 0x2a2a2a }, at: [0, -1.2], turn: 0, does: ['flourish', 'point', 'clap'], lines: ['¡La bolita, la bolita! ¿Dónde está la bolita? Conmigo no, que soy honrado.', '¡Aquí gana todo el mundo! Menos el que juega.'] },
      { name: 'Encarna la de las Joyas', title: 'gana siempre; qué casualidad', female: true, look: { hair: 0xa86a2a, hairStyle: 'bun', shirt: 0xc89a3a, jacket: 0x5a2a3a }, at: [1.4, 0.4], turn: -0.9, does: ['clap', 'watch', 'wave'], lines: ['¡Otra vez! ¡He ganado otra vez! No lo conozco de nada, ¿eh?', 'Si es facilísimo, hijo. Si gano hasta yo, que somos fam… que soy torpe.'] },
      { name: 'Arsenio', title: 'lleva cuarenta euros buscando la bolita', look: { hair: 0x8a8078, hairStyle: 'cropped', shirt: 0x6a7a5a, jacket: 0x4a4a3a }, at: [-1.4, 0.4], turn: 0.9, does: ['scratch', 'fist', 'point'], lines: ['Estaba en el del medio. Lo he visto. Estaba.', 'La siguiente la saco. Llevo la mala suerte ya muy gastada.'] },
    ],
    chats: [
      [[2, '¿Y si levanto yo el vaso?'], [0, 'Eso rompe la magia.'], [2, '¿Y mis cuarenta euros?'], [0, 'Magia.']],
      [[1, '¡Agua, agua!'], [2, '¿Tiene sed?'], [0, 'Es que ha visto a un policía.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.trileros ? 'Tú no juegas, que miras con mala idea.' : any(c, ['¡Caballero! ¿Buena vista? Una bolita, tres vasos y toda la vida por delante.', '¡Acérquese! Cinco euros y se lleva diez. O una lección.']),
      replies: [
        { say: 'Van cinco euros.', cost: 5, then: (k) => (k.memory.trileros ? 'Que no, que contigo no.' : {
          who: 0, text: '¡Vamos allá! Izquierda, derecha, vuelta y vuelta… ¿Dónde está la bolita?',
          replies: [
            { say: 'En el de la izquierda.', then: () => { k.cheer(0.1); return '¡Uy! ¡Casi! ¡Por un vaso! ¿Otra? La siguiente es suya, se lo leo en la cara.'; } },
            { say: 'En el del medio.', then: () => { k.cheer(0.1); return '¡Uy, uy, uy! Estaba. Ha estado. Ya no está. ¿Otra?'; } },
            { say: 'En tu manga. Levántala.', then: () => { k.memory.trileros = 1; k.earn(20); k.cheer(-0.2); k.say(2, '¡En la manga! ¡Lo sabía! ¡Bueno, no lo sabía!', 'fist'); return 'Baja la voz, hombre… Toma, lo tuyo y un poco más. Y no nos hemos visto.'; } },
          ],
        }) },
        { say: 'Arsenio, la que gana es su cuñada.', then: () => { c.memory.trileros = 1; c.cheer(-0.2); c.say(2, '¿¡Su cuñada!? ¡Pero si me ha dado ánimos!', 'fist'); return '¡Mentira! ¡Prima! ¡Que es mi prima!'; } },
        no('Yo no juego.', 'Usted es listo. Mala cosa para el negocio.'),
      ],
    }),
    incidents: [
      {
        id: 'agua', note: 'Junto a la Universidad Laboral los trileros recogen a toda prisa.', prompt: 'Aprovechar el lío', seconds: 32, who: 2,
        beats: [{ at: 0, who: 1, say: '¡Agua! ¡Agua! ¡Que viene el agua!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'Señores, ha sido un placer. ¡Encarna, la caja!', does: 'haul' }, { at: 13, who: 2, say: '¡Mis cuarenta euros! ¡Que alguien los pare!', loud: true, does: 'point' }],
        offer: (c) => ({ text: 'Que se van con mi dinero. Era para el regalo de mi mujer. ¿Me ayuda usted?', replies: [
          { say: 'Les corto el paso.', then: () => { c.memory.trileros = 1; c.task({ steps: [{ ...c.world([4.6, -1]), label: 'Corta el paso a la derecha' }, { ...c.world([-4.6, -1]), label: 'Corta el paso a la izquierda' }, { ...c.world([0, 2.2]), label: 'Vuelve con Arsenio' }], seconds: 40, who: 2, done: (k) => { k.earn(20); k.cheer(0.4); return '¡Los cuarenta! ¡Y otros veinte que no eran míos! Esos para usted. Yo ya he aprendido.'; }, fail: () => 'Se han ido en un taxi. Con mi billete han pagado la carrera.' }); return '¡Por ahí! ¡No, por ahí! ¡Se mueven como los vasos!'; } },
          { say: 'Eso le pasa por jugar.', then: () => { c.cheer(-0.3); return 'Eso mismo me dirá mi mujer. Pero ella con la sartén en la mano.'; } },
          { say: 'Tenga veinte y no juegue más.', cost: 20, then: () => { c.memory.trileros = 1; c.cheer(0.8); c.act(2, 'clap', 4); return 'No sé qué decir. Que Dios se lo pague, porque yo, visto lo visto, no debería.'; } },
        ] }),
        missed: (c) => c.say(2, 'Me han dejado un vaso. De recuerdo.', 'mourn'),
      },
    ],
  },
];
