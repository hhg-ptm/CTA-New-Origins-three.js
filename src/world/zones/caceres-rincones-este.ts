import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del este: el mirador de San Marquino, las huertas del Marco, el complejo San Francisco y la Ribera. */
export const EAST: readonly CornerDef[] = [
  {
    id: 'lluvia', name: 'Los de las estrellas', hint: 'De noche, en el mirador de San Marquino, unos miran al cielo y otros a la muralla.', x: 1000, z: -243, angle: FACING, hours: [[20.5, 27]], chance: 0.75, set: 'telescopio',
    cast: [
      { name: 'Nicanor', title: 'astrónomo de azotea', elder: true, look: { hairStyle: 'short', hair: 0xc9c4b8, beardStyle: 'full', jacket: 0x2c3a4f, glasses: 'clear' }, at: [0, -1.2], turn: 0, does: ['reach', 'point', 'behind'], lines: ['Eso no es una estrella: es Júpiter. No se ofende, pero casi.', 'Desde aquí se ve media ciudad y todo el universo.'] },
      { name: 'Malena', title: 'viene por las estrellas; se queda por el bocadillo', female: true, look: { hair: 0x7a3a22, hairStyle: 'bob', shirt: 0xd9a03a }, at: [1.5, 0.4], turn: -0.9, does: ['watch', 'drink', 'point'], lines: ['He pedido tres deseos. Dos eran el mismo.', 'La torre iluminada también cuenta como estrella.'] },
      { name: 'Quico', title: 'teme a la oscuridad y no lo dice', look: { hairStyle: 'cropped', hair: 0x241a15, shirt: 0x5b6b4a }, at: [-1.5, 0.4], turn: 0.9, does: ['huddle', 'phone', 'scratch'], lines: ['¿Eso que suena es un búho? Será un búho.', 'La linterna es para los demás.'] },
    ],
    chats: [
      [[1, '¿Cuánto tarda en llegar esa luz?'], [0, 'Cuatro mil años.'], [2, 'Como el autobús.']],
      [[2, '¿Y si miramos hacia donde hay farolas?'], [0, 'Quico, las farolas no salen en el catálogo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.star ? '¡El del ojo fino! Hoy se ve Saturno. Con su anillo y todo.' : 'Apaga el móvil, haz el favor. Los ojos tardan veinte minutos en creerse la noche.',
      replies: [
        { say: '¿Me dejas mirar?', then: (k) => quiz(k, 'Mira. ¿Ves esa anaranjada que no parpadea? ¿Qué es?', 'Un planeta: no parpadea.', ['Un avión parado.', 'La antena de la Montaña.'], (s) => { s.memory.star = 1; s.cheer(0.5); s.act(1, 'clap', 4); s.earn(5); return '¡Por fin alguien! Toma, la apuesta era con Quico y la has ganado tú.'; }, () => 'Eso mismo dijo Quico. Os voy a apuntar juntos.') },
        { say: 'Prefiero las vistas de abajo.', then: () => { c.act(1, 'point', 4); c.say(1, 'Pues aquella es la torre de las Cigüeñas, y aquello, Santa María. La luna la ponemos nosotros.'); return 'Mucho mirar abajo y se pierde lo de arriba. Pero sí, está guapa.'; } },
        no('Yo, de noche, duermo.', 'Eso dicen las estrellas de día.'),
      ],
    }),
    incidents: [
      {
        id: 'linterna', note: 'A los del mirador se les ha apagado la linterna.', prompt: 'Hablar con Quico', seconds: 34, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Se ha apagado! ¿Quién ha apagado?', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'La pila, Quico. Se ha muerto la pila.' }, { at: 14, who: 1, say: 'Mejor: ahora se ve la Vía Láctea.', does: 'point' }],
        offer: (c) => ({ text: 'No es miedo, ¿eh? Es… prudencia. ¿Tú llevas una pila?', replies: [
          { say: 'Toma dos, por si acaso.', cost: 2, then: () => { c.memory.star = 1; c.cheer(0.5); return 'Eres un amigo. Y de esto, ni palabra.'; } },
          { say: 'Quédate cerca de Malena.', then: () => { c.act(1, 'hug', 4); c.cheer(0.3); return '…Oye, pues no es mal consejo.'; } },
          { say: '¡Detrás de ti!', then: () => { c.cheer(-0.3); c.act(2, 'cower', 4); return '¡¡QUÉ!! …Muy gracioso. Mucho.'; } },
        ] }),
        missed: (c) => c.say(1, 'Ya está. Con el móvil. Ha bajado hasta tu dignidad, Quico.', 'film'),
      },
    ],
  },
  {
    id: 'huertas', name: 'La guerra de la calabaza', hint: 'En los huertos del Marco compiten dos vecinas por la calabaza más grande.', x: 990, z: 941, angle: FACING, hours: [[8, 13.5], [17.5, 21]], chance: 0.8,
    cast: [
      { name: 'Eufemia', title: 'campeona de calabazas tres años seguidos', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x4f6b46, skirt: 0x3a3430 }, at: [-1.3, -0.4], turn: 0.7, does: ['hips', 'till', 'point'], lines: ['A las plantas se les habla. A esa vecina, no.', 'Agua del Marco, y paciencia. No hay más.'] },
      { name: 'Obdulia', title: 'aspirante al título', female: true, elder: true, look: { hair: 0x8a7a6a, hairStyle: 'short', shirt: 0xb5552a, skirt: 0x2f2c30 }, at: [1.3, -0.4], turn: -0.7, does: ['till', 'squat', 'hips'], lines: ['La suya tiene aire. La mía es toda calabaza.', 'Yo no espío. Yo paseo mirando al suelo.'] },
      { name: 'Sabas', title: 'juez, y marido de una de las dos', elder: true, look: { hairStyle: 'cropped', hair: 0xc9c4b8, shirt: 0xe6dcc4 }, at: [0, 1.2], turn: 3.1, does: ['cane', 'scratch', 'mourn'], lines: ['Yo no opino. Vivo con una de ellas.', 'Este año voto a los tomates.'] },
    ],
    chats: [
      [[0, 'He medido la mía: metro y diez.'], [1, '¿Con la cinta de coser? Esa encoge.'], [2, 'Yo me voy a ver los patos.']],
      [[1, 'Alguien ha pisado mis surcos.'], [0, 'Serían las hormigas. Con botas.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.pumpkin ? '¡Hombre, el jurado! Este año no te dejes comprar. Salvo por mí.' : 'Tú, que no eres de aquí: ¿cuál es más grande? Piénsalo bien.',
      replies: [
        { say: 'La de Eufemia, de largo.', then: () => { c.memory.pumpkin = 1; c.act(0, 'clap', 4); c.act(1, 'fist', 4); c.say(1, 'Tú no entiendes. Ni de calabazas, ni de vecinas.'); return '¡Se lo dije! ¡Metro y diez!'; } },
        { say: 'La de Obdulia tiene mejor color.', then: () => { c.memory.pumpkin = 1; c.act(1, 'clap', 4); c.act(0, 'mourn', 4); c.say(0, '¡Color! Que lo pinte, ya que está.'); return '¿Lo has oído, Eufemia? El color.'; } },
        { say: 'Os ayudo a regar y lo pienso.', then: () => {
          c.task({ steps: [{ ...c.world([-4, 1]), label: 'Coge agua del pilón', hold: 1.8 }, { ...c.world([4, 1]), label: 'Riega el bancal', hold: 1.8 }, { ...c.world([0, 2.2]), label: 'Vuelve con las hortelanas' }], seconds: 75, who: 0, done: (k) => { k.memory.pumpkin = 1; k.earn(15); k.cheer(0.6); return 'Bien regado. Toma, y unos tomates. Los tomates te los imaginas.'; }, fail: () => 'Se ha secado. Como el tiempo que llevas.' });
          return 'Eso es hablar. El pilón, ahí. Y sin pisar.';
        } },
      ],
    }),
    incidents: [
      {
        id: 'gallina', note: 'Una gallina suelta amenaza las calabazas del Marco.', prompt: 'Hablar con Eufemia', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: '¡La gallina! ¡Que pica! ¡Que pica la mía!', loud: true, does: 'handsup' }, { at: 7, who: 1, say: 'Pobre animal. Tendrá criterio.', does: 'hips' }, { at: 15, who: 2, say: 'La gallina es nuestra, Eufemia.' }],
        offer: (c) => ({ text: '¡Échala tú, que corres más! ¡Hacia la tapia!', replies: [
          { say: 'Voy. ¡Pitas, pitas!', then: () => { c.memory.pumpkin = 1; c.task({ steps: [{ ...c.world([4.5, -1]), label: 'Corta el paso a la gallina', hold: 1.2 }, { ...c.world([-4.5, 1.5]), label: 'Llévala a la tapia', hold: 1.2 }, { ...c.world([0, 2.2]), label: 'Vuelve con Eufemia' }], seconds: 60, who: 0, done: (k) => { k.earn(12); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Qué arte! Toma. Y si pone, el huevo es tuyo.'; }, fail: () => 'Se ha comido media hoja. La buena.' }); return '¡Por ahí! ¡No, por el otro ahí!'; } },
          { say: 'La naturaleza es sabia.', then: () => { c.cheer(-0.2); c.act(1, 'clap', 4); return 'La naturaleza, al puchero.'; } },
        ] }),
        missed: (c) => c.say(2, 'Ya se ha ido sola. Prefiere las lechugas.', 'point'),
      },
    ],
  },
  {
    id: 'ensayo', name: 'El cuarteto que son tres', hint: 'Ante el complejo San Francisco ensaya un cuarteto al que siempre le falta uno.', x: 848, z: 346.5, angle: FACING, hours: [[10, 14], [17, 22]], chance: 0.75,
    cast: [
      { name: 'Clotilde', title: 'primer violín, y lo recuerda', female: true, look: { hair: 0x1d1613, hairStyle: 'bun', shirt: 0x26242a }, at: [0, -1.3], turn: 0, does: ['flourish', 'hips', 'watch'], lines: ['Desde el compás doce. Otra vez. Con ganas.', 'El silencio también se ensaya. Sobre todo el tuyo, Efrén.'] },
      { name: 'Efrén', title: 'guitarra; el violonchelo no cabía en el autobús', look: { hairStyle: 'short', hair: 0x4a3626, beardStyle: 'full', shirt: 0x6a4a5f }, at: [1.5, 0.4], turn: -0.9, does: ['guitar'], lines: ['Un cuarteto con guitarra es moderno. Lo dice mi madre.', 'Yo entro cuando me mira. A veces no me mira.'] },
      { name: 'Vera', title: 'pasa las páginas y sabe más que todos', female: true, look: { hair: 0xb98a48, hairStyle: 'ponytail', shirt: 0x8fa9c0, glasses: 'clear' }, at: [-1.5, 0.4], turn: 0.9, does: ['read', 'sway', 'listen'], lines: ['Esa nota no está en el papel. Ni en ninguno.', 'El cuarto se llama Damián. Creemos.'] },
    ],
    chats: [
      [[0, '¿Y Damián?'], [1, 'Aparcando.'], [2, 'Lleva aparcando desde octubre.']],
      [[1, '¿Tocamos algo alegre?'], [0, 'Esto es alegre. Es de alguien que se murió tarde.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.quartet ? '¡El cuarto! Hoy con más fuerza en el compás nueve.' : any(c, ['¿Eres Damián? No tienes cara de Damián.', 'Nos falta uno. ¿Sabes contar hasta cuatro?']),
      replies: [
        { say: 'Sé dar palmas a compás.', then: (k) => quiz(k, 'A ver. Un vals: ¿cada cuántas palmas cae la fuerte?', 'Cada tres.', ['Cada dos.', 'Cuando me canso.'], (s) => { s.memory.quartet = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 5); return '¡Contratado! Esto es lo de la funda. Lo de Damián, vaya.'; }, () => 'Damián también empezó así. Y míralo.') },
        { say: 'Tomad, para el autobús.', cost: 5, then: () => { c.cheer(0.4); c.act(0, 'wave', 4); return 'Un mecenas. Vera, apúntalo en el programa.'; } },
        no('Yo soy más de verbena.', 'La verbena también se afina, caballero.'),
      ],
    }),
    incidents: [
      {
        id: 'partitura', note: 'Al cuarteto se le vuela la partitura.', prompt: 'Ayudar a Vera', seconds: 34, who: 2,
        beats: [{ at: 0, who: 2, say: '¡La página cuatro! ¡Se va la cuatro!', loud: true, does: 'reach' }, { at: 5, who: 1, say: 'Yo la cuatro no la toco nunca.', does: 'guitar' }, { at: 13, who: 0, say: 'Eso explica muchas cosas.', does: 'hips' }],
        offer: (c) => ({ text: 'Está ahí, dando vueltas. Si se pierde, acabamos en la tres.', replies: [
          { say: 'La cojo al vuelo.', then: () => { c.memory.quartet = 1; c.cheer(0.5); c.earn(8); c.act(null, 'clap', 4); return '¡Qué reflejos! Toma. Era la parte buena, menos mal.'; } },
          { say: 'Improvisad.', then: () => { c.act(1, 'flourish', 4); c.say(1, '¡Eso digo yo siempre! ¿Lo oyes, Clotilde?'); return 'No le des ideas, por favor te lo pido.'; } },
          { say: 'Mejor así, más corto.', then: () => { c.cheer(-0.3); return 'Qué público. Qué público.'; } },
        ] }),
        missed: (c) => c.say(0, 'Pues desde la cinco. Que nadie lo note.', 'flourish'),
      },
    ],
  },
  {
    id: 'verbena', name: 'La verbena de San Marquino', hint: 'Los vecinos de San Marquino montan mesas junto a la ermita a la menor excusa.', x: 1083, z: -316.5, angle: FACING, hours: [[12.5, 16], [20, 25]], chance: 0.6, set: 'tertulia',
    cast: [
      { name: 'Rosario', title: 'presidenta de todo lo que se deje', female: true, look: { hair: 0x3a2018, hairStyle: 'bob', shirt: 0xc23a4a }, at: [0, -1.6], turn: 0, does: ['point', 'hips', 'clap'], lines: ['Tú, coge una silla. No, esa no.', 'Desde esta cuesta se ve Cáceres como Dios manda.'] },
      { name: 'Amador', title: 'electricista del barrio y de la guirnalda', look: { hairStyle: 'cropped', hair: 0x6a5a4a, shirt: 0x2f5f8a }, at: [1.8, 0.6], turn: -1, does: ['twist', 'scratch', 'drink'], lines: ['Si se funde una, se funden todas. Como en mi casa.', 'El cable es provisional. Desde el noventa y ocho.'] },
      { name: 'Yolanda', title: 'subió la cuesta con la tortilla en la mano', female: true, look: { hair: 0xb06a3a, hairStyle: 'ponytail', shirt: 0xe9c56d }, at: [-1.8, 0.6], turn: 1, does: ['drink', 'talk', 'wave'], lines: ['Con cebolla. Y no se discute más.', 'Esta cuesta quita las penas. Y el aliento.'] },
    ],
    chats: [
      [[0, '¿Quién trae el hielo?'], [1, 'Yo traje el del año pasado.'], [2, 'Y ahí sigue, Amador. En tu casa.']],
      [[2, 'Este año, pasodoble.'], [0, 'Este año y todos.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.feast ? '¡Pero si es de casa! Siéntate, que hoy hay croquetas.' : '¡Pasa, pasa! Aquí no se pregunta de dónde eres. Se pregunta qué traes.',
      replies: [
        { say: 'Traigo hambre.', then: () => { c.cheer(0.2); c.act(2, 'clap', 3); c.say(2, 'Eso es lo que falta siempre. Toma tortilla. Cuidado, que quema de ayer.'); return 'Pues has venido al sitio. Aquí se sale rodando, cuesta abajo.'; } },
        { say: 'Pongo para refrescos.', cost: 6, then: () => { c.memory.feast = 1; c.cheer(0.5); c.act(null, 'clap', 4); return '¡Socio de honor! La próxima, con discurso.'; } },
        no('Llevo prisa.', '¿Prisa, aquí arriba? Eso es de los de abajo.'),
      ],
    }),
    incidents: [
      {
        id: 'guirnalda', note: 'En San Marquino se han quedado sin luces para la verbena.', prompt: 'Hablar con Amador', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Nadie toque nada! …He tocado algo.', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'Amador, que llega el cura.', does: 'hips' }, { at: 14, who: 2, say: 'Yo tengo velas. De cumpleaños.' }],
        offer: (c) => ({ text: 'Sujétame el otro cabo mientras empalmo. No pasa nada. Casi nunca.', replies: [
          { say: 'Sujeto. Tú tranquilo.', then: () => { c.memory.feast = 1; c.task({ steps: [{ ...c.world([4, -1]), label: 'Sujeta el cable junto a la tapia', hold: 2.4 }, { ...c.world([-4, 1]), label: 'Engancha el otro cabo', hold: 2 }, { ...c.world([0, 2]), label: 'Vuelve a la mesa' }], seconds: 75, who: 0, done: (k) => { k.earn(18); k.cheer(0.6); k.act(null, 'clap', 5); return '¡Hágase la luz! Toma, del bote. Y una silla para siempre.'; }, fail: () => 'Bueno. Con las velas también se ve la tortilla.' }); return 'Eso es. Si oyes un zumbido, suelta.'; } },
          { say: '¿Y un electricista?', then: () => { c.cheer(-0.1); return 'Yo SOY el electricista.'; } },
        ] }),
        missed: (c) => c.say(2, 'Pues a la luz de la luna. Más romántico.', 'wave'),
      },
    ],
  },
];
