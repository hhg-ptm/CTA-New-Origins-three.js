import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del campus y del polígono Mejostilla: la víspera de examen, los de Veterinaria y la autoescuela de las prácticas. */
export const CAMPUS: readonly CornerDef[] = [
  {
    id: 'examen', name: 'La víspera del examen', hint: 'En el campus hay tres que estudian al sol. Lo de estudiar es un decir.', x: 2706, z: -1162, angle: FACING, hours: [[10, 14], [16, 20.5]], chance: 0.8,
    cast: [
      { name: 'Almudena', title: 'delegada de clase por no decir que no', female: true, look: { hair: 0x3a2418, hairStyle: 'ponytail', shirt: 0x2f7a6a, glasses: 'clear' }, at: [0, -1.3], turn: 0, does: ['read', 'point', 'scratch'], lines: ['El tema siete no entra. El tema siete entra siempre.', 'Me he hecho un horario precioso. Ya no me queda tarde para cumplirlo.'] },
      { name: 'Aitor', title: 'séptimo año, tercera carrera', look: { hairStyle: 'curly', hair: 0x4a3322, beardStyle: 'full', shirt: 0xc26a2a }, at: [1.5, 0.4], turn: -0.9, does: ['drink', 'stretch', 'phone'], lines: ['Yo a este profesor lo he visto llegar. De becario.', 'Lo importante es dormir. Llevo tres cursos dándole importancia.'] },
      { name: 'Yasmina', title: 'la que sí lo lleva al día', female: true, look: { skin: 0xb08058, hair: 0x15110f, hairStyle: 'bun', shirt: 0x8a3a6a }, at: [-1.5, 0.4], turn: 0.9, does: ['read', 'listen', 'clap'], lines: ['Son cuatrocientas páginas. Las cuatrocientas interesantes.', 'He prestado los apuntes a once personas. Han vuelto cuatro.'] },
    ],
    chats: [
      [[0, '¿A qué hora es?'], [2, 'A las nueve.'], [1, '¿De la mañana? Eso no lo ponía.']],
      [[1, 'Pregúntame algo.'], [2, '¿Cómo se llama la asignatura?'], [1, 'Algo más fácil.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.exam ? '¡El profe particular! Siéntate, que vamos por el tema dos. Otra vez.' : any(c, ['¿Tú entiendes de algo? De lo que sea, no estamos para elegir.', 'Shhh. Estamos en silencio. Llevamos así un minuto y ya es récord.']),
      replies: [
        { say: 'Tomadme la lección a mí.', then: (k) => quiz(k, 'Vale. De la nuestra: ¿en qué dos ciudades nació esta universidad, en 1973?', 'Cáceres y Badajoz.', ['Mérida y Plasencia.', 'Salamanca y Sevilla.'], (s) => { s.memory.exam = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡Matrícula! Toma, el bote de los cafés. Te lo has ganado tú y no nosotros.'; }, (s) => { s.cheer(0.1); return 'A septiembre. Que ahora es en julio, pero duele igual.'; }) },
        { say: 'Una ronda de cafés, dobles.', cost: 6, then: () => { c.memory.exam = 1; c.cheer(0.6); c.act(null, 'clap', 4); return 'Te vamos a citar en la bibliografía.'; } },
        no('Yo ya acabé de estudiar.', 'Eso decía Aitor. Mira.'),
      ],
    }),
    incidents: [
      {
        id: 'apuntes', note: 'En el campus se han volado los apuntes la víspera de un examen.', prompt: 'Ayudar con los apuntes', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Los apuntes! ¡El aire! ¡El tema cuatro va hacia Trujillo!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'Es una señal. Yo la veo clarísima.', does: 'point' }, { at: 14, who: 0, say: 'Están numerados. Dime que están numerados.', does: 'scratch' }],
        offer: (c) => ({ text: 'Son azules, a dos caras y con dibujitos. ¿Nos echas una mano?', replies: [
          { say: 'Corro detrás de ellos.', then: () => { c.memory.exam = 1; c.task({ steps: [{ ...c.world([4.5, -1.5]), label: 'Recoge los del césped', hold: 1.6 }, { ...c.world([-4.5, 1.5]), label: 'Recoge los del camino', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Yasmina' }], seconds: 80, who: 2, done: (k) => { k.earn(15); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Están todos! Y uno de más, que es una multa. Toma, y te regalo el tema siete.'; }, fail: () => 'Falta el cuatro. Pues el cuatro no se estudia. Decidido.' }); return 'Si pone «esto cae», ese el primero.'; } },
          { say: 'Haced un examen de los que quedan.', then: () => { c.memory.exam = 1; c.cheer(0.2); c.say(1, 'Por fin alguien con visión.'); return 'Quedan seis hojas y una es la lista de la compra. Me parece justo.'; } },
          { say: 'Haberlos subido a la nube.', then: () => { c.cheer(-0.4); c.act(2, 'hips', 4); return 'En la nube están. Míralos, por allí van.'; } },
        ] }),
        missed: (c) => c.say(0, 'Han caído todos en la fuente. Ahora el temario es una sopa.', 'scratch'),
      },
    ],
  },
  {
    id: 'practicas', name: 'La clase de prácticas', hint: 'En el polígono Mejostilla hay una pista con conos. Los conos no opinan lo mismo.', x: 763, z: -3613, angle: FACING, hours: [[9, 14], [16.5, 20.5]], chance: 0.8,
    cast: [
      { name: 'Eulogia', title: 'profesora de autoescuela, nervios de acero', female: true, look: { hair: 0x9a5a2a, hairStyle: 'short', shirt: 0xe8e4da, vest: 0xd8c23a, reflective: true }, at: [0, -1.3], turn: 0, does: ['point', 'hips', 'read'], lines: ['El pedal del medio, corazón. El del medio.', 'Treinta años de profesión y dos frenos de mano. Míos los dos.'] },
      { name: 'Édison', title: 'lleva el autobús en Quito; aquí, los papeles', look: { skin: 0xa87850, hairStyle: 'cropped', hair: 0x15110f, beardStyle: 'moustache', shirt: 0x3a5a9a }, at: [1.5, 0.4], turn: -0.9, does: ['watch', 'drink', 'clap'], lines: ['Yo he subido un autobús a tres mil metros. Aquí me pueden las glorietas.', 'El examen dice «¿puede?». Poder, puedo. Deber es otra lección.'] },
      { name: 'Fuensanta', title: 'se saca el carné a los sesenta y ocho', female: true, elder: true, look: { hair: 0xb8b2aa, hairStyle: 'short', shirt: 0x9a3a5a, jacket: 0x5a6a7a }, at: [-1.5, 0.4], turn: 0.9, does: ['stretch', 'fist', 'talk'], lines: ['Mi marido decía que no hacía falta. Pues ya no hace falta él.', 'Aparqué a la primera. Entre dos conos. Uno todavía vive.'] },
    ],
    chats: [
      [[2, '¿Y ese cono?'], [0, 'Ese cono era un peatón, Fuensanta.'], [2, 'Pues que mire.']],
      [[1, '¿Quién tiene preferencia?'], [0, 'El de la izquierda.'], [2, 'La educación, hijo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.cones ? '¡Mira, el de los conos! Hoy no hemos tirado ninguno. Aún es pronto.' : any(c, ['Si vienes a examinarte, respira. Si vienes a mirar, detrás de la valla.', '¿Tú conduces? Digo bien. Que conducir, conduce cualquiera.']),
      replies: [
        { say: 'Hazme una pregunta del teórico.', then: (k) => quiz(k, 'De las que fallan todos: en una glorieta, ¿quién pasa primero?', 'El que ya está dentro.', ['El que llega más deprisa.', 'El que pita antes.'], (s) => { s.memory.cones = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return 'Apto. Toma, la vuelta de la matrícula. Y cuéntaselo a los demás, por favor.'; }, (s) => { s.cheer(0.1); return 'No apto. Pero te veo futuro: así conduce media ciudad.'; }) },
        { say: 'Para conos nuevos.', cost: 6, then: () => { c.memory.cones = 1; c.cheer(0.5); c.act(2, 'clap', 4); return 'Los pondremos de goma. Más todavía.'; } },
        no('Yo voy andando.', 'Pues por la acera, que hoy conduce Fuensanta.'),
      ],
    }),
    incidents: [
      {
        id: 'conos', note: 'En la pista de prácticas del polígono Mejostilla no queda un cono en pie.', prompt: 'Ayudar con los conos', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡El freno! ¡El otro freno! ¡Fuensanta, el freno!', loud: true, does: 'handsup' }, { at: 6, who: 2, say: 'Ha sido marcha atrás. Marcha atrás no vale.', does: 'hips' }, { at: 14, who: 1, say: 'Nueve. En Quito, por nueve, te dan un trofeo.', does: 'clap' }],
        offer: (c) => ({ text: 'En diez minutos viene el examinador y esto parece una bolera. ¿Me los colocas?', replies: [
          { say: 'Los pongo en su sitio.', then: () => { c.memory.cones = 1; c.task({ steps: [{ ...c.world([4.5, 1.2]), label: 'Levanta los de la derecha', hold: 1.6 }, { ...c.world([-4.5, 1.2]), label: 'Levanta los de la izquierda', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Eulogia' }], seconds: 80, who: 0, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return 'En fila y a la distancia. Tú has sido instructor o muy ordenado. Toma.'; }, fail: () => 'Ya está aquí. Le he dicho que es un ejercicio de emergencia.' }); return 'Separados cinco pasos. De los míos, no de los de Édison.'; } },
          { say: 'Que examine a los conos.', then: () => { c.memory.cones = 1; c.cheer(0.3); c.say(2, 'Pues alguno aprobaba.'); return 'No me des ideas, que llevo así desde las ocho.'; } },
          { say: 'Que esa señora no conduzca.', then: () => { c.cheer(-0.5); c.act(2, 'fist', 4); return 'Esa señora se levanta a las seis para venir. ¿Y tú?'; } },
        ] }),
        missed: (c) => c.say(0, 'Ha venido el examinador. Ha preguntado si era un bolo. Aprobada.', 'clap'),
      },
    ],
  },
];
