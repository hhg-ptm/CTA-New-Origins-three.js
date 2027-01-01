import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones de los tres brazos: el almuerzo de Las Capellanías, el campamento de Cáceres el Viejo, los mineros de Aldea Moret y la grada de Vegas del Mocho. */
export const ARMS: readonly CornerDef[] = [
  {
    id: 'almuerzo', name: 'El almuerzo del polígono', hint: 'A media mañana, Las Capellanías se paran. El bocadillo, no.', x: -3150, z: -1540, angle: FACING, hours: [[9, 12.5], [16.5, 19.5]], chance: 0.8,
    cast: [
      { name: 'Rosa Mari', title: 'encargada de almacén', female: true, look: { hair: 0x8a4a2a, hairStyle: 'ponytail', shirt: 0x2f4a6a, vest: 0xd8c23a, reflective: true }, at: [0, -1.3], turn: 0, does: ['phone', 'point', 'hips'], lines: ['Diez minutos de descanso. Llevamos cuarenta, pero bien aprovechados.', 'Tengo un palé que no es de nadie. Lleva aquí desde Navidad.'] },
      { name: 'Paco', title: 'carretillero, marcha atrás incluida', look: { hairStyle: 'cropped', hair: 0x3a2c22, beardStyle: 'moustache', shirt: 0x7a8288, vest: 0xe07a28, reflective: true }, at: [1.5, 0.4], turn: -0.9, does: ['drink', 'stretch', 'watch'], lines: ['Yo pito hasta cuando ando hacia atrás en mi casa.', 'Panceta con queso. Lo demás es picar.'] },
      { name: 'Denisa', title: 'reparte ruedas por media provincia', female: true, look: { hair: 0xc8a05a, hairStyle: 'bun', shirt: 0x9a3b30, cap: 0x2a2a2e }, at: [-1.5, 0.4], turn: 0.9, does: ['read', 'listen', 'clap'], lines: ['El navegador dice «ha llegado a su destino». Es una rotonda.', 'Todas las naves son iguales. Hasta que tienes que descargar.'] },
    ],
    chats: [
      [[0, '¿Y el pedido de las nueve?'], [2, 'Llegó a las nueve. De ayer.']],
      [[1, '¿Te vas a comer eso?'], [2, 'Sí.'], [1, '¿Todo?'], [2, 'Paco.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.pallet ? '¡El del palé! Siéntate, que hoy hay tortilla.' : any(c, ['¿Vienes a recoger o a entregar? Si es a mirar, coge sitio.', 'Si buscas la nave catorce, es la quince. No preguntes.']),
      replies: [
        { say: 'Pago los cafés.', cost: 5, then: () => { c.memory.pallet = 1; c.cheer(0.5); c.act(null, 'clap', 4); return 'Con esa actitud te hago fijo.'; } },
        { say: '¿De quién es ese palé?', then: (k) => quiz(k, 'Eso quisiéramos saber. Pone «frágil», pesa cien kilos y suena a campanillas. ¿Tú qué dices?', 'Que lo abráis entre todos.', ['Que es mío.', 'Que lo tiréis.'], (s) => { s.memory.pallet = 1; s.cheer(0.6); s.earn(9); s.act(null, 'clap', 4); return '¡Cencerros! ¡Son cencerros! Toma, para que calles. Y uno de regalo no, que suena.'; }, (s) => { s.cheer(-0.1); return 'Ya, claro. Pues ahí se queda, haciendo compañía.'; }) },
        no('Sigo mi camino.', 'Por la derecha, que por la izquierda sale Paco.'),
      ],
    }),
    incidents: [
      {
        id: 'pale', note: 'En Las Capellanías se ha volcado un palé de naranjas.', prompt: 'Ayudar con las naranjas', seconds: 36, who: 0,
        beats: [{ at: 0, who: 1, say: '¡Las naranjas! ¡Que ruedan! ¡Que se van a Portugal!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'Paco, dijiste que el flejado era opinable.', does: 'hips' }, { at: 14, who: 2, say: 'Una ha cogido la rotonda por fuera. Mejor que muchos.', does: 'point' }],
        offer: (c) => ({ text: 'Cuatro manos más y no se entera nadie. ¿Te animas?', replies: [
          { say: 'Voy a por las que han rodado.', then: () => { c.memory.pallet = 1; c.task({ steps: [{ ...c.world([4.5, -1.5]), label: 'Recoge naranjas junto a la valla', hold: 1.6 }, { ...c.world([-4.5, 1.5]), label: 'Recoge las del bordillo', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Rosa Mari' }], seconds: 80, who: 0, done: (k) => { k.earn(17); k.cheer(0.5); k.act(null, 'clap', 4); return 'Están todas. Menos una, que la lleva Paco en la boca. Toma, te lo has ganado.'; }, fail: () => 'Ya está. Hay zumo en el asfalto, pero ya está.' }); return 'Las blandas, a la caja de Paco.'; } },
          { say: 'Me llevo un par y aquí no ha pasado nada.', then: () => { c.cheer(-0.2); c.act(0, 'hips', 4); return 'Dos. Contadas. Y sin bolsa.'; } },
        ] }),
        missed: (c) => c.say(2, 'Pues ya huele el polígono a azahar. Eso que ganamos.', 'clap'),
      },
    ],
  },
  {
    id: 'legion', name: 'La décima y pico', hint: 'En el parque de Cáceres el Viejo unos vecinos ensayan de legionarios.', x: 1899, z: -2800, angle: FACING, hours: [[10, 13.5], [17.5, 21.5]], chance: 0.75,
    cast: [
      { name: 'Máximo', title: 'centurión los sábados, fontanero el resto', look: { hairStyle: 'short', hair: 0x5a4a3a, beardStyle: 'full', shirt: 0x9a2a26, vest: 0x8a7a5a, skirt: 0x9a2a26 }, at: [0, -1.3], turn: 0, does: ['point', 'hips', 'talk'], lines: ['¡En formación! ¡En formación he dicho! ¡Eso es una cola!', 'El campamento era ahí mismo. Con mejores vistas que el mío.'] },
      { name: 'Livia', title: 'maestra; corrige los escudos y las faltas', female: true, look: { hair: 0x2a1d15, hairStyle: 'bun', shirt: 0xe6dcc4, skirt: 0xe6dcc4, scarf: 0x7a3a5a }, at: [1.5, 0.4], turn: -0.9, does: ['read', 'clap', 'scratch'], lines: ['Ese casco es de otro siglo. Y de otra película.', 'Dos mil años de historia, y siempre llega tarde alguien.'] },
      { name: 'Nico', title: 'legionario raso, y muy raso', look: { hairStyle: 'curly', hair: 0x6a4a2a, shirt: 0x9a2a26, vest: 0x9a9a9c }, at: [-1.5, 0.4], turn: 0.9, does: ['stretch', 'scratch', 'drink'], lines: ['La lanza es el palo de la fregona. No se lo digas a Livia.', 'Me prometieron un caballo. Me dieron un tambor.'] },
    ],
    chats: [
      [[0, '¿Quién falta?'], [2, 'Los bárbaros.'], [0, '¿Y dónde están?'], [2, 'En la piscina.']],
      [[1, 'Máximo, el reloj.'], [0, '¿Qué le pasa?'], [1, 'Que no había.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.legion ? '¡Ave, vecino! Te guardamos un escudo.' : any(c, ['¡Alto! ¿Amigo, enemigo o vienes a pasear al perro?', '¿Tienes una sábana blanca? Nos falta un senador.']),
      replies: [
        { say: 'Preguntadme algo de romanos.', then: (k) => quiz(k, 'De casa, entonces: ¿cómo llamaban los romanos a la colonia de la que viene Cáceres?', 'Norba Caesarina.', ['Caesaraugusta.', 'Roma la Chica.'], (s) => { s.memory.legion = 1; s.cheer(0.6); s.earn(11); s.act(null, 'clap', 4); return '¡Asciende a decurión! Toma, la soldada. En sal no nos quedaba.'; }, (s) => { s.cheer(0.1); return 'A galeras. O a la biblioteca, que está más cerca.'; }) },
        { say: 'Para cascos de verdad.', cost: 6, then: () => { c.memory.legion = 1; c.cheer(0.5); c.act(0, 'clap', 4); return 'El Imperio te lo agradece. Y Nico, que lleva un colador.'; } },
        no('Yo soy de Lusitania.', 'Otro que dice que no. Así no hay quien conquiste.'),
      ],
    }),
    incidents: [
      {
        id: 'estandarte', note: 'En el parque de Cáceres el Viejo ha desaparecido el águila de la legión.', prompt: 'Ayudar a Máximo', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: '¡El águila! ¿Dónde está el águila?', loud: true, does: 'handsup' }, { at: 6, who: 2, say: 'La apoyé en un árbol. En uno verde.', does: 'scratch' }, { at: 14, who: 1, say: 'Por menos de esto se perdió Germania.', does: 'hips' }],
        offer: (c) => ({ text: 'Es dorada, de cartón, y lleva dos noches de trabajo. ¿Buscas con nosotros?', replies: [
          { say: 'La encuentro yo.', then: () => { c.memory.legion = 1; c.task({ steps: [{ ...c.world([5, -2]), label: 'Mira junto a los árboles', hold: 1.6 }, { ...c.world([-5, 2]), label: 'Mira junto al camino', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Máximo' }], seconds: 80, who: 0, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Salve! Le falta un ala, pero así vuela más bajo. Toma tu parte del botín.'; }, fail: () => 'Era una urraca. Se la ha llevado otra águila, como quien dice.' }); return 'Si ves una urraca con cara de contenta, síguela.'; } },
          { say: 'Haced otra. De papel de plata.', then: () => { c.memory.legion = 1; c.cheer(0.2); c.say(1, 'De plata. Pues históricamente cuela.'); return '¿Quién trae bocadillo? ¡El papel, legionarios, el papel!'; } },
          { say: 'Pues sin águila no hay legión.', then: () => { c.cheer(-0.4); c.act(2, 'mourn', 4); return 'Ya lo sé. No hacía falta decirlo delante de la tropa.'; } },
        ] }),
        missed: (c) => c.say(2, 'La tenía yo detrás. Todo el rato. ¿Ensayamos?', 'scratch'),
      },
    ],
  },
  {
    id: 'mineros', name: 'Los del pozo', hint: 'En el poblado minero de Aldea Moret aún se cuenta la mina en primera persona.', x: -1291.5, z: 2350, angle: FACING, hours: [[10.5, 13.5], [17, 21]], chance: 0.8,
    cast: [
      { name: 'Señor Emeterio', title: 'nieto, hijo y padre de mineros', elder: true, look: { hair: 0xd8d4cc, hairStyle: 'short', shirt: 0x5a6a72, vest: 0x3a342e, hat: 0x4a4238 }, at: [0, -1.3], turn: 0, does: ['point', 'talk', 'listen'], lines: ['La Abundancia, se llamaba. La mina. La paga, no.', 'Con lo que salió de aquí abajo comieron los trigos de media España.'] },
      { name: 'Vicenta', title: 'guarda la llave y las fotos', female: true, elder: true, look: { hair: 0xb9b5ac, hairStyle: 'bun', shirt: 0x6a3a4a, skirt: 0x2f2b30 }, at: [1.5, 0.4], turn: -0.9, does: ['reach', 'read', 'hips'], lines: ['Esta de la foto soy yo. Y esa, la cuba. Yo era la guapa.', 'Mi padre sabía la hora por el eco.'] },
      { name: 'Violeta', title: 'geóloga con botas prestadas', female: true, look: { hair: 0x7a4a28, hairStyle: 'ponytail', shirt: 0xc8b890, vest: 0x5a6a3a, glasses: 'clear' }, at: [-1.5, 0.4], turn: 0.9, does: ['watch', 'scratch', 'clap'], lines: ['Fosforita. Parece una piedra. Es una piedra. Pero qué piedra.', 'He venido a medir y llevo tres horas escuchando.'] },
    ],
    chats: [
      [[2, '¿Y no daba miedo bajar?'], [0, 'Bajar, no. Lo malo era el día que no se bajaba.']],
      [[1, 'Emeterio, que eso lo contaste ayer.'], [0, 'Ayer iba por el pozo dos.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.mine ? 'Pasa, hombre, pasa. Tú ya eres del turno de tarde.' : any(c, ['¿Vienes por la mina o por la sombra? De las dos hay.', 'Arrímate. Esto no sale en las guías, y si sale, sale mal.']),
      replies: [
        { say: 'Cuéntemelo desde el principio.', then: (k) => quiz(k, 'Así me gusta. A ver si atiendes: ¿qué se sacaba de aquí?', 'Fosfatos, para abono.', ['Oro.', 'Carbón.'], (s) => { s.memory.mine = 1; s.cheer(0.6); s.earn(9); s.act(null, 'clap', 4); return 'Este ha escuchado. Toma, del bote de las visitas, que hoy el visitante eres tú.'; }, (s) => { s.cheer(0.1); return '¡Oro, dice! Con oro habría puesto yo ascensor. Empiezo otra vez.'; }) },
        { say: 'Para arreglar el castillete.', cost: 7, then: () => { c.memory.mine = 1; c.cheer(0.6); c.act(1, 'clap', 5); return 'Cada tornillo lleva un nombre. El tuyo, uno de arriba.'; } },
        no('Otro día, que me esperan.', 'Eso decíamos nosotros, y luego era doble turno.'),
      ],
    }),
    incidents: [
      {
        id: 'llave', note: 'En el poblado minero no aparece la llave del museo.', prompt: 'Ayudar a Vicenta', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡La llave! ¡No tengo la llave! ¡Y viene un colegio!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'En la mina no se perdía nada. Se quedaba.', does: 'point' }, { at: 14, who: 2, say: 'Son cincuenta niños. Cincuenta.', does: 'scratch' }],
        offer: (c) => ({ text: 'Es de hierro, larga como una mano. He ido al pan, al banco y a regañar a Emeterio.', replies: [
          { say: 'Hago yo el recorrido.', then: () => { c.memory.mine = 1; c.task({ steps: [{ ...c.world([4.5, 1.5]), label: 'Mira donde el pan', hold: 1.6 }, { ...c.world([-4.5, -1.5]), label: 'Mira junto al banco', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Vicenta' }], seconds: 80, who: 1, done: (k) => { k.earn(18); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Dentro de la barra! ¡La había metido en la barra! Toma, y un cuscurro.'; }, fail: () => 'Ha aparecido en el delantal. No digas nada.' }); return 'Al pan he ido dos veces. Mira bien.'; } },
          { say: 'Que cuente Emeterio la visita fuera.', then: () => { c.memory.mine = 1; c.cheer(0.5); c.earn(8); c.act(0, 'talk', 5); return '¡Eso! Cincuenta niños callados, vas a ver. Toma, por la idea.'; } },
          { say: 'Pues cerrad, y a casa.', then: () => { c.cheer(-0.4); c.act(1, 'hips', 4); return 'Eso dijeron en el sesenta. Y aquí seguimos.'; } },
        ] }),
        missed: (c) => c.say(1, 'Estaba puesta en la cerradura. Desde el jueves.', 'reach'),
      },
    ],
  },
  {
    id: 'grada', name: 'La grada de Vegas del Mocho', hint: 'Junto a los campos de fútbol, tres entrenadores que nadie ha contratado.', x: 1355.5, z: -2124, angle: FACING, hours: [[10, 13.5], [17, 22]], chance: 0.8,
    cast: [
      { name: 'Teodoro', title: 'pide falta hasta en los calentamientos', elder: true, look: { hair: 0xa8a39b, hairStyle: 'bald', shirt: 0x2f6a4a, jacket: 0x3a4a3a }, at: [0, -1.3], turn: 0, does: ['fist', 'point', 'phone'], lines: ['¡Falta! ¿Que no están jugando? ¡Pues mala organización!', 'Yo a ese lo ponía de lateral. O de taquillero.'] },
      { name: 'Sole', title: 'madre del portero, y se le nota', female: true, look: { hair: 0x1d1613, hairStyle: 'short', shirt: 0xd8a03a, scarf: 0x2f6a4a }, at: [1.5, 0.4], turn: -0.9, does: ['clap', 'handsup', 'drink'], lines: ['Le han metido seis. Pero qué bonito se ha tirado.', 'Llevo naranjas, tiritas y otro par de guantes. Y otro niño.'] },
      { name: 'Gorka', title: 'lesionado desde que se inscribió', look: { hairStyle: 'cropped', hair: 0x2c211a, shirt: 0x2f6a4a, shorts: true }, at: [-1.5, 0.4], turn: 0.9, does: ['stretch', 'watch', 'scratch'], lines: ['Esta semana vuelvo. Esta semana digo que vuelvo.', 'Es el gemelo. No, el mío no: mi hermano, que tampoco viene.'] },
    ],
    chats: [
      [[0, '¡Fuera de juego!'], [1, 'Fermín, que es el jardinero.']],
      [[2, '¿Cómo vamos?'], [1, 'Seis a uno.'], [2, '¿A favor?'], [1, 'Hijo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.match ? '¡El fichaje! Hoy ganamos. Hoy o el año que viene.' : any(c, ['¿Tú de quién vienes? ¿De los verdes o de los que saben jugar?', 'Hay sitio. Siempre hay sitio. Ese es el problema.']),
      replies: [
        { say: '¡Vamos, verdes!', then: () => { c.memory.match = 1; c.cheer(0.5); c.act(null, 'clap', 4); return '¡Así! ¡Más fuerte, que el portero está de espaldas!'; } },
        { say: 'Una rifa para las camisetas.', cost: 4, then: () => { c.memory.match = 1; c.cheer(0.5); c.act(1, 'clap', 5); return 'El número trece. Toca un jamón. O un balón pinchado, según.'; } },
        no('No me gusta el fútbol.', 'Pues a nosotros nos pasa igual, viéndolos.'),
      ],
    }),
    incidents: [
      {
        id: 'balon', note: 'En los campos de Vegas del Mocho se han quedado sin balón.', prompt: 'Buscar el balón', seconds: 34, who: 2,
        beats: [{ at: 0, who: 2, say: '¡A la calle! ¡Se ha ido a la calle! ¡El único que teníamos!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: '¡Penalti!', does: 'fist' }, { at: 14, who: 1, say: 'Que no corra el de la pierna, que se nos rompe.', does: 'point' }],
        offer: (c) => ({ text: 'Yo iría, pero el gemelo. ¿Vas tú? Mirando si vienen coches.', replies: [
          { say: 'Lo traigo.', then: () => { c.memory.match = 1; c.task({ steps: [{ ...c.world([5, 1]), label: 'Mira junto a la valla', hold: 1.6 }, { ...c.world([-4.3, 0.3]), label: 'Mira entre los setos', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Iván' }], seconds: 80, who: 2, done: (k) => { k.earn(15); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Qué toque! Tú juegas el domingo. Toma, la prima por partido. Es la primera que pagamos.'; }, fail: () => 'Déjalo. Seguimos con una naranja de Sole.' }); return 'Es el que era blanco.'; } },
          { say: 'Que jueguen con una naranja.', then: () => { c.memory.match = 1; c.cheer(0.2); c.say(1, 'De las mías no, que son las del descanso.'); return 'Mira, así por lo menos la tocamos.'; } },
          { say: 'Mejor, así no perdéis.', then: () => { c.cheer(-0.4); c.act(0, 'fist', 4); return '¡Tarjeta! ¡A este, tarjeta!'; } },
        ] }),
        missed: (c) => c.say(1, 'Lo ha traído un señor en furgoneta. Se queda de delantero.', 'clap'),
      },
    ],
  },
];
