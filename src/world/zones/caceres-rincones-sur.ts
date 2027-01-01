import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del sur: la estación, el lago del Rodeo, la Ciudad Deportiva, el hospital, los juzgados y el Palacio de Congresos. */
export const SOUTH: readonly CornerDef[] = [
  {
    id: 'estacion', name: 'Los del tren de las tantas', hint: 'A la puerta de la estación siempre hay alguien esperando un tren que no llega.', x: -634, z: 984, angle: FACING, hours: [[7, 11], [15, 21]], chance: 0.7,
    cast: [
      { name: 'Casilda', title: 'va a Madrid a ver a su nieta', female: true, elder: true, look: { hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0x6a4a5f, skirt: 0x2f2c30 }, at: [0, -1], turn: 0, does: ['watch', 'talk', 'mourn'], lines: ['Pone «retrasado». Eso ya lo sabía yo sin panel.', 'Llevo un táper de croquetas. Como tarde más, llega vacío.'] },
      { name: 'Unai', title: 'soldado de permiso', look: { hairStyle: 'cropped', hair: 0x2a1f18, shirt: 0x5b6b4a }, at: [1.5, 0.3], turn: -0.9, does: ['phone', 'straps', 'watch'], lines: ['Tres días de permiso y uno se va en vías.', 'Mi madre ya ha recalentado la cena dos veces.'] },
      { name: 'Celia', title: 'ingeniera, viene y va cada semana', female: true, look: { hair: 0x4a3626, hairStyle: 'bob', jacket: 0x34495c, glasses: 'clear' }, at: [-1.5, 0.3], turn: 0.9, does: ['call', 'hips', 'phone'], lines: ['Mi récord son cuatro horas y un autobús.', 'He escrito media tesis en este andén.'] },
    ],
    chats: [
      [[0, '¿Han dicho algo por megafonía?'], [2, 'Han dicho «rogamos disculpen».'], [0, 'Ah. Entonces, una hora.']],
      [[1, 'En el cuartel nos levantan antes.'], [2, 'Y llegáis. Esa es la diferencia.']],
      [[2, 'Dicen que el rápido viene ya.'], [0, 'Eso le decían a mi marido, que en paz descanse.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.train ? '¡Hombre, el del tren! Hoy trae solo veinte minutos. Una fiesta.' : any(c, ['¿Tú también esperas el de Madrid? Pues ponte cómodo.', '¿Sabes si ha salido ya de Mérida?']),
      replies: [
        { say: 'Pregunto yo dentro.', then: () => {
          c.memory.train = 1;
          c.task({ steps: [{ ...c.world([-4, 1.5]), label: 'Mira el panel de salidas', hold: 1.6 }, { ...c.world([3.5, 2.5]), label: 'Pregunta a un taxista', hold: 1.6 }, { ...c.world([0, 1.6]), label: 'Vuelve con los viajeros' }], seconds: 75, who: 0, done: (k) => { k.earn(10); k.cheer(0.4); return '¿Cuarenta minutos? ¡Pues da tiempo a una croqueta! Toma, y esto por la carrera.'; }, fail: () => 'Se habrá subido al tren. A cualquiera.' });
          return '¿De verdad? Anda, que a mí ya me conocen y se esconden.';
        } },
        { say: 'En coche se llega antes.', then: () => { c.act(2, 'point', 4); return 'En burro se llega antes. Pero aquí se conoce gente.'; } },
        no('Yo solo pasaba.', 'Como el tren. Pero tú, de verdad.'),
      ],
    }),
    incidents: [
      {
        id: 'maleta', note: 'Alguien se ha dejado una maleta en la estación.', prompt: 'Hablar con Casilda', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: '¿Y esa maleta? ¿De quién es esa maleta?', loud: true, does: 'point' }, { at: 6, who: 1, say: 'Que nadie la toque. Protocolo.', does: 'guard' }, { at: 14, who: 2, say: 'Tiene una pegatina de Plasencia.' }],
        offer: (c) => ({ text: 'Hijo, ¿tú no habrás visto a un señor con gorra? Iba con ella.', replies: [
          { say: 'Lo busco, no andará lejos.', then: () => { c.task({ steps: [{ ...c.world([4.5, -1]), label: 'Busca al señor de la gorra', hold: 2 }, { ...c.world([-4, 2.5]), label: 'Mira junto a la puerta', hold: 2 }, { ...c.world([0, 1.6]), label: 'Vuelve con Casilda' }], seconds: 80, who: 0, done: (k) => { k.earn(15); k.cheer(0.5); return '¡Estaba tomando café! Dice que la maleta es de quesos. Toma, de su parte.'; }, fail: () => 'Se la ha llevado el jefe de estación. Con los quesos.' }); return 'Corre, que huele a algo. Y no es a miedo.'; } },
          { say: 'Que avisen al jefe de estación.', then: () => { c.cheer(0.2); return 'Eso es lo suyo. Qué formal, el muchacho.'; } },
          { say: '¿Y si la abrimos?', then: () => { c.cheer(-0.3); c.say(1, 'Ni lo sueñes.', 'fist', true); return '¡Quita esa mano! Lo ajeno no se mira ni de lejos.'; } },
        ] }),
        missed: (c) => c.say(2, 'Ya ha vuelto el dueño. Eran quesos.', 'hips'),
      },
    ],
  },
  {
    id: 'lago', name: 'Los del lago del Rodeo', hint: 'Junto al lago del Rodeo, por las tardes, discuten por los patos.', x: 583, z: 451, angle: FACING, hours: [[10, 13.5], [17, 21]], chance: 0.8,
    cast: [
      { name: 'Fermín', title: 'guarda jubilado del parque', elder: true, look: { hairStyle: 'cropped', hair: 0xc9c4b8, beardStyle: 'full', shirt: 0x4f6b46 }, at: [0, -1.2], turn: 0, does: ['cane', 'point', 'behind'], lines: ['Ese de ahí es Ramiro. El pato, digo.', 'Treinta años cuidando esto. Y sigo sin saber nadar.'] },
      { name: 'Leire', title: 'siete años y medio, bióloga', female: true, look: { hair: 0xb98a48, hairStyle: 'ponytail', shirt: 0xd86a8a }, at: [1.4, 0.4], turn: -0.8, does: ['film', 'point', 'wave'], lines: ['Los patos duermen con un ojo abierto. Como tú.', 'He contado trece. Ayer eran catorce.'] },
      { name: 'Iván', title: 'su padre, que solo quería sentarse', look: { hairStyle: 'short', hair: 0x3a2a20, shirt: 0x7a8fa3 }, at: [-1.4, 0.5], turn: 0.8, does: ['pockets', 'phone', 'scratch'], lines: ['Cinco minutos, me dijo. Hace una hora.', 'Ya sé más de patos que de mi trabajo.'] },
    ],
    chats: [
      [[1, '¿Por qué no se hunden?'], [0, 'Porque nadie se lo ha dicho.'], [2, 'Fermín, que luego lo pone en un examen.']],
      [[2, '¿Nos vamos, Leire?'], [1, 'Falta uno por contar.'], [2, 'Siempre falta uno.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.duck ? '¡El de los patos! Ramiro ha preguntado por ti. A su manera.' : 'Chsss. Que se acercan. ¿Traes pan?',
      replies: [
        { say: 'Pan, no: les sienta mal.', then: (k) => quiz(k, '¡Uno que sabe! A ver, listo: ¿qué se les echa entonces?', 'Lechuga, o maíz.', ['Galletas sin azúcar.', 'Lo que sobre del bocadillo.'], (s) => { s.memory.duck = 1; s.cheer(0.5); s.earn(5); s.act(1, 'clap', 4); return '¡Correcto! Toma, para que compres una lechuga. Para ellos, ¿eh?'; }, (s) => { s.act(0, 'mourn', 4); return 'Ay. Con lo bien que ibas.'; }) },
        { say: '¿Cuántos hay?', then: () => { c.act(1, 'point', 5); return { who: 1, text: 'Trece. Pero hay uno que se esconde. ¿Me ayudas a buscarlo?', replies: [
          { say: 'Venga, por la orilla.', then: () => { c.memory.duck = 1; c.task({ steps: [{ ...c.world([4, 1.5]), label: 'Busca al pato que falta', hold: 1.8 }, { ...c.world([-3.5, 2]), label: 'Mira por el otro lado', hold: 1.8 }, { ...c.world([0, 1.6]), label: 'Cuéntaselo a Leire' }], seconds: 80, who: 1, done: (k) => { k.earn(8); k.cheer(0.5); return '¡CATORCE! ¡Papá, catorce! Toma, es mi paga. La mitad.'; }, fail: () => 'Pues seguimos en trece.' }); return '¡Sin hacer ruido! Que se ofenden.'; } },
          { say: 'Se habrá ido de vacaciones.', then: () => 'Los patos no tienen vacaciones. Ni trabajo. Tienen suerte.' },
        ] }; } },
        no('Yo soy más de palomas.', 'Pues la plaza está al otro lado.'),
      ],
    }),
    incidents: [
      {
        id: 'cometa', note: 'A Leire se le ha volado el cuaderno hacia el agua.', prompt: 'Ayudar a Leire', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Mi cuaderno! ¡Mis patos!', loud: true, does: 'reach' }, { at: 5, who: 2, say: 'Leire, ¡al agua no!', loud: true, does: 'handsup' }, { at: 13, who: 0, say: 'Yo, con esta rodilla, no llego.', does: 'cane' }],
        offer: (c) => ({ text: '¡Está ahí, en la orilla! ¿Llegas tú, que eres largo?', replies: [
          { say: 'Llego. Aparta.', then: () => { c.memory.duck = 1; c.cheer(0.6); c.earn(10); c.act(null, 'clap', 5); return '¡Está un poco mojado, pero están todos! Hasta Ramiro.'; } },
          { say: 'Que baje tu padre.', then: () => { c.act(2, 'mourn', 5); return 'Mi padre dice que es el que mejor se moja. Que va él.'; } },
          { say: 'Los patos sabrán leerlo.', then: () => { c.cheer(-0.3); return 'No tiene gracia. Ni para un pato.'; } },
        ] }),
        missed: (c) => c.say(2, 'Ya lo tengo. Y los zapatos, también mojados.', 'mourn'),
      },
    ],
  },
  {
    id: 'corredores', name: 'El club de los domingueros', hint: 'Junto a la Ciudad Deportiva calientan unos que nunca llegan a correr.', x: 630, z: 550, angle: FACING, hours: [[8, 11], [18.5, 22]], chance: 0.75,
    cast: [
      { name: 'Merche', title: 'entrenadora por vocación', female: true, look: { hair: 0x2a1f18, hairStyle: 'ponytail', shirt: 0xe8562a, shortSleeves: true }, at: [0, -1.4], turn: 0, does: ['hips', 'clap', 'stretch'], lines: ['¡Venga, que el sofá no se mueve de casa!', 'Cinco kilómetros. Suaves. Hacia arriba.'] },
      { name: 'Tomé', title: 'estrena zapatillas y excusa', look: { hairStyle: 'short', hair: 0x6a4a30, shirt: 0x2f8a5a, shortSleeves: true }, at: [-1.5, 0.8], turn: 2.6, does: ['stretch', 'scratch', 'squat'], lines: ['Me noto cargado. De la siesta.', 'El reloj dice que estoy muerto. Será la pila.'] },
      { name: 'Aicha', title: 'corre medias maratones, y calla', female: true, look: { hair: 0x1d1613, hairStyle: 'bun', shirt: 0x34495c, shortSleeves: true }, at: [1.5, 0.8], turn: -2.6, does: ['stretch', 'reach', 'watch'], lines: ['Yo ya vengo corriendo de casa.', 'En la pista azul hay menos charla.'] },
    ],
    chants: { every: [14, 22], list: [{ who: 0, call: '¡Y uno, y dos!', reply: '¡Y basta!', does: 'clap' }] },
    chats: [
      [[1, '¿Hoy cuánto toca?'], [0, 'Lo mismo que ayer.'], [1, 'Ayer no vine.'], [0, 'Pues el doble.']],
      [[2, 'Tomé, llevas los cordones sin atar.'], [1, 'Es una estrategia.']],
    ],
    talk: (c, seat) => ({
      who: seat === 0 ? 0 : seat, text: c.memory.runner ? '¡El fichaje! ¿Repetimos vuelta?' : '¿Vienes a correr o a mirar? Mirar cansa menos, pero no cuenta.',
      replies: [
        { say: 'Una vuelta, y os gano.', then: () => {
          c.memory.runner = 1;
          c.task({ steps: [{ ...c.world([5, 1]), label: 'Corre hasta la primera marca' }, { ...c.world([-4.3, 2.8]), label: 'Vuelve hasta la otra' }, { ...c.world([5, 1]), label: 'Otra vez a la primera' }, { ...c.world([0, 1.6]), label: 'Llega a la meta' }], seconds: 28, who: 0, done: (k) => { k.earn(15); k.cheer(0.5); k.act(null, 'clap', 5); return '¡Tiempo de club! Toma: el bote era para quien aguantase el ritmo.'; }, fail: () => 'Bueno. Tomé ha tardado más. Tomé no ha salido.' });
          return '¿Preparado? ¡Ya! ¡Ya, he dicho!';
        } },
        { say: '¿Para qué entrenáis?', then: () => ({ who: 1, text: 'Para la carrera del Rodeo. Yo quiero acabarla. En el mismo día.', replies: [{ say: 'Tú puedes, Tomé.', then: () => { c.cheer(0.3); return 'Eso dice mi madre. Y tampoco me ha visto correr.'; } }, { say: 'Apunta a la del año que viene.', then: () => { c.act(1, 'mourn', 4); return 'Eso ya lo dije el año pasado.'; } }] }) },
        no('Yo, solo si me persiguen.', 'Pues eso también es entrenar.'),
      ],
    }),
    incidents: [
      {
        id: 'flato', note: 'A Tomé le ha dado flato antes de empezar.', prompt: 'Hablar con Tomé', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Ay! ¡Flato! ¡Es flato!', loud: true, does: 'huddle' }, { at: 5, who: 0, say: 'Tomé, si no hemos salido.', does: 'hips' }, { at: 13, who: 2, say: 'Respira. Y no hables.' }],
        offer: (c) => ({ text: 'Dile a Merche que no puedo. A ti te cree, que tienes cara seria.', replies: [
          { say: 'Toma, agua. Y luego corres.', cost: 1, then: () => { c.memory.runner = 1; c.cheer(0.5); c.earn(6); return 'Bah… Vale. Ya se me pasa. Toma, para otra botella.'; } },
          { say: 'Merche, este hombre está fatal.', then: () => { c.act(0, 'mourn', 4); return '¡Gracias! Te debo una caña. Bueno, media.'; } },
          { say: 'Merche, es mentira.', then: () => { c.cheer(0.1); c.say(0, '¡Lo sabía! ¡Dos vueltas más!', 'point', true); return 'Con amigos así, uno acaba en forma.'; } },
        ] }),
        missed: (c) => c.say(2, 'Ya se le ha pasado. Al oler el bar.', 'talk'),
      },
    ],
  },
  {
    id: 'hospital', name: 'La espera del San Pedro', hint: 'A la puerta del hospital se espera de todo, y casi siempre bueno.', x: 803, z: 477, angle: FACING, hours: [[8, 22]], chance: 0.65,
    cast: [
      { name: 'Gonzalo', title: 'va a ser padre de un momento a otro', look: { hairStyle: 'short', hair: 0x3a2a20, shirt: 0xe9e6dc }, at: [0, -1], turn: 0, does: ['scratch', 'watch', 'call'], lines: ['Me han dicho que salga a respirar. ¿Se me nota?', '¿Tú sabes doblar un carrito? Yo tampoco.'] },
      { name: 'Presentación', title: 'su suegra, con todo previsto', female: true, elder: true, look: { hair: 0xb9b0a4, hairStyle: 'short', shirt: 0x8a4a5a, skirt: 0x34302e }, at: [1.4, 0.4], turn: -0.9, does: ['hips', 'talk', 'point'], lines: ['El caldo, hecho. La cuna, montada. Él, sin montar.', 'Yo tuve cuatro y no me temblaba el móvil.'] },
      { name: 'Rubén', title: 'celador en su descanso', look: { hairStyle: 'cropped', hair: 0x241a15, shirt: 0x8fc0b4, shortSleeves: true }, at: [-1.4, 0.4], turn: 0.9, does: ['drink', 'listen', 'pockets'], lines: ['Diez minutos de descanso. Llevo ocho escuchando nombres.', 'Aquí se llora de las dos maneras.'] },
    ],
    chats: [
      [[0, '¿Y si no llego?'], [1, 'Estás en la puerta, Gonzalo.'], [0, '¿Y si no encuentro la puerta?']],
      [[1, 'Se va a llamar como mi padre: Restituto.'], [0, 'Lo estamos hablando.'], [2, 'No digas nada, Gonzalo. No digas nada.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.baby ? '¡Fue niña! Y no, no se llama Restituta.' : '¿Tú tienes hijos? ¿No? Pues dime algo igualmente.',
      replies: [
        { say: 'Tranquilo, lo harás bien.', then: () => { c.memory.baby = 1; c.cheer(0.4); c.act(0, 'hug', 4); return 'Gracias. Eres la primera persona que no me da un consejo.'; } },
        { say: 'Duerme ahora, que luego no podrás.', then: () => { c.act(2, 'clap', 3); return 'Eso me lo han dicho nueve veces. Y ninguna con una cama.'; } },
        no('Yo venía por una tirita.', 'Pues suerte: urgencias está hasta arriba.'),
      ],
    }),
    incidents: [
      {
        id: 'chupete', note: 'Gonzalo ha perdido la bolsa del bebé.', prompt: 'Ayudar a Gonzalo', seconds: 38, who: 0,
        beats: [{ at: 0, who: 0, say: '¡La bolsa! ¿Dónde está la bolsa?', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'Te la di en el coche, Gonzalo.', does: 'hips' }, { at: 14, who: 0, say: '¿Qué coche?', does: 'mourn' }],
        offer: (c) => ({ text: 'Es azul, con patos. La habré dejado por aquí. ¿Me ayudas?', replies: [
          { say: 'Miro yo, tú no te muevas.', then: () => { c.memory.baby = 1; c.task({ steps: [{ ...c.world([4, 1]), label: 'Busca la bolsa azul', hold: 1.8 }, { ...c.world([-4, 1.5]), label: 'Mira por el otro lado', hold: 1.8 }, { ...c.world([0, 1.6]), label: 'Devuélvele la bolsa a Gonzalo' }], seconds: 80, who: 0, done: (k) => { k.earn(20); k.cheer(0.6); return '¡Los patos! ¡Son los patos! Toma, y si es niño, le pongo tu nombre. ¿Cómo te llamas?'; }, fail: () => 'La tenía mi suegra. La ha tenido siempre mi suegra.' }); return '¡No me muevo! ¡Ni respiro!'; } },
          { say: 'Mírate el hombro.', then: () => { c.cheer(0.4); c.act(2, 'clap', 4); return '…La llevo puesta. No se lo cuentes a nadie.'; } },
          { say: 'Pues empezamos bien.', then: () => { c.cheer(-0.2); return 'Eso, anímame.'; } },
        ] }),
        missed: (c) => c.say(1, 'La llevas al hombro, criatura.', 'point'),
      },
    ],
  },
  {
    id: 'gallo', name: 'El pleito del gallo', hint: 'En la Hispanidad, ante los juzgados, se arreglan cosas que dentro no.', x: 846, z: 787, angle: FACING, hours: [[8.5, 15]], chance: 0.7,
    cast: [
      { name: 'Begoña', title: 'abogada de oficio, con tres juicios hoy', female: true, look: { hair: 0x5a3a24, hairStyle: 'bun', jacket: 0x23262b, glasses: 'clear' }, at: [0, -1.1], turn: 0, does: ['call', 'read', 'watch'], lines: ['A las diez, una linde. A las once, un gallo.', 'Si se dan la mano aquí, me ahorro la sala.'] },
      { name: 'Anselmo', title: 'dueño del gallo', elder: true, look: { hairStyle: 'cropped', hair: 0xa8a29a, shirt: 0x6b5a3f }, at: [1.5, 0.4], turn: -1.2, does: ['fist', 'cane', 'point'], lines: ['Mi gallo canta cuando sale el sol. Que denuncie al sol.', 'Se llama Plácido. Fíjate tú.'] },
      { name: 'Verónica', title: 'la vecina que no duerme', female: true, look: { hair: 0x9a5a3a, hairStyle: 'long', shirt: 0x3f6f8a }, at: [-1.5, 0.4], turn: 1.2, does: ['mourn', 'hips', 'talk'], lines: ['A las cinco. TODOS los días a las cinco.', 'He probado con tapones. El gallo también se los sabe.'] },
    ],
    chats: [
      [[2, 'Póngale una hora, por lo menos.'], [1, '¿A un gallo?'], [0, 'Vamos a respirar los tres.']],
      [[1, 'Le traje huevos en Navidad.'], [2, 'Eso es verdad. Buenísimos.'], [0, 'Eso, eso. Sigan por ahí.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.rooster ? '¡El mediador! Plácido canta ahora a las ocho. Le han puesto una cortina.' : '¿Usted qué opina? ¿Un gallo puede cantar a las cinco, o no?',
      replies: [
        { say: 'Que duerma el gallo a oscuras.', then: () => { c.memory.rooster = 1; c.cheer(0.5); c.earn(12); c.act(0, 'clap', 4); return { who: 0, text: '¡Una persiana! Tres meses de papeles, y era una persiana. Tenga, y aprenda: esto no lo cobro yo.', replies: [{ say: 'Un placer, letrada.', then: () => 'Si algún día lo detienen, pregunte por mí. Tiene usted cara de que sí.' }] }; } },
        { say: 'El gallo tiene razón.', then: () => { c.act(1, 'clap', 4); c.act(2, 'mourn', 4); return '¿Lo ve? ¡El pueblo ha hablado!'; } },
        { say: 'Caldo.', then: () => { c.cheer(-0.3); c.say(1, '¡A Plácido ni tocarlo!', 'fist', true); return 'Eso no consta en acta.'; } },
        no('Yo no sé nada, y no estuve allí.', 'Esa me la sé. La oigo cada mañana.'),
      ],
    }),
    incidents: [
      {
        id: 'papeles', note: 'A la abogada se le han volado los papeles.', prompt: 'Ayudar a Begoña', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡No, no, no! ¡El expediente!', loud: true, does: 'reach' }, { at: 5, who: 1, say: 'Ahí va la linde.', does: 'point' }, { at: 12, who: 2, say: '¡Y el gallo!' }],
        offer: (c) => ({ text: '¡Entro en cinco minutos! ¿Me coge los de aquel lado?', replies: [
          { say: 'Voy a por ellos.', then: () => { c.task({ steps: [{ ...c.world([3.8, 1.4]), label: 'Recoge los folios', hold: 1.2 }, { ...c.world([-3.8, 1.8]), label: 'Recoge los del otro lado', hold: 1.2 }, { ...c.world([0, 1.6]), label: 'Dale los papeles a Begoña' }], seconds: 55, who: 0, done: (k) => { k.earn(20); k.cheer(0.5); k.hearsay('A una abogada se le volaron los papeles en los juzgados. Los recogió uno que pasaba.'); return '¡Están todos! Hasta el del gallo. Tenga, y mi tarjeta. Por si acaso.'; }, fail: () => 'Pediré un aplazamiento. Otro.' }); return '¡Los de la grapa roja primero!'; } },
          { say: 'Justicia divina.', then: () => { c.cheer(-0.3); return 'Divina, no: de oficio. Y me falta un folio.'; } },
        ] }),
        missed: (c) => c.say(0, 'Ya está. Falta el siete. Siempre falta el siete.', 'mourn'),
      },
    ],
  },
  {
    id: 'congreso', name: 'El congreso del jamón cuántico', hint: 'En la explanada del Palacio de Congresos siempre hay alguien con una acreditación al cuello.', x: -201, z: 951, angle: FACING, hours: [[9, 14], [16, 20]], chance: 0.6,
    cast: [
      { name: 'Doctora Salas', title: 'ponente, a falta de ponencia', female: true, look: { hair: 0xc9c4b8, hairStyle: 'bob', jacket: 0x5a3f6b, glasses: 'clear' }, at: [0, -1.2], turn: 0, does: ['read', 'talk', 'watch'], lines: ['«La curación como proceso no reversible». Me quedé sin diapositivas.', 'He venido desde Oviedo a hablar de sal.'] },
      { name: 'Nicolás', title: 'azafato, estudiante y traductor', look: { hairStyle: 'curly', hair: 0x4a3020, shirt: 0xe9e6dc, vest: 0x2f3a5a }, at: [1.5, 0.4], turn: -0.8, does: ['point', 'phone', 'wave'], lines: ['Acreditaciones a la derecha. Jamón, al fondo.', 'Me pagan por sonreír. Hoy, poco.'] },
      { name: 'Mr. Whitcombe', title: 'viene por la ciencia, dice', look: { hairStyle: 'short', hair: 0xb8623a, beardStyle: 'full', jacket: 0x6b6350 }, at: [-1.5, 0.4], turn: 0.8, does: ['drink', 'photo', 'listen'], lines: ['The science is… very good. ¿Hay más ciencia de bellota?', 'I came for one talk. Llevo seis platos.'] },
    ],
    chats: [
      [[2, '¿A qué hora es la… degustación?'], [1, 'Es una ponencia, señor.'], [2, 'Yes, yes. The ponencia. ¿Con pan?']],
      [[0, '¿Hay proyector?'], [1, 'Hay enchufe.'], [0, 'Algo es algo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.ham ? '¡Colega! Su aportación sale en las actas. En una nota al pie.' : '¿Viene usted al congreso? Dígame que sí. Tengo once sillas vacías.',
      replies: [
        { say: 'Claro. Pregúnteme lo que sea.', then: (k) => quiz(k, 'Muy bien, colega. ¿Qué le da el sabor a un jamón de bellota?', 'La bellota, la dehesa y el tiempo.', ['El cuchillo.', 'La etiqueta negra.'], (s) => { s.memory.ham = 1; s.earn(10); s.cheer(0.5); s.act(null, 'clap', 4); return '¡Exacto! Eso son cuarenta minutos de mi ponencia. Tenga: dieta de ponente.'; }, (s) => { s.act(2, 'mourn', 4); return 'Vaya. Usted es de los de la mesa redonda.'; }) },
        { say: '¿Se puede probar la ciencia?', then: () => { c.act(2, 'clap', 4); return { who: 2, text: 'I like this one. Follow me. Al fondo a la derecha, tell them you are Finnish.', replies: [{ say: 'Kiitos.', then: () => { c.cheer(0.4); return 'Perfect. Very Finnish.'; } }] }; } },
        no('Yo soy vegetariano.', 'Chsss. Aquí no lo diga tan alto.'),
      ],
    }),
    incidents: [
      {
        id: 'ponencia', note: 'La doctora no encuentra las notas de su ponencia.', prompt: 'Hablar con la doctora Salas', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: 'Mis notas. ¡Entro en diez minutos!', loud: true, does: 'scratch' }, { at: 6, who: 1, say: 'Las tenía en la mesa del jamón.', does: 'point' }, { at: 13, who: 2, say: 'Oh. Those were… notes?', does: 'behind' }],
        offer: (c) => ({ text: 'Creo que han envuelto algo con ellas. ¿Qué hago?', replies: [
          { say: 'Cuéntelo sin papeles. Con las manos.', then: () => { c.memory.ham = 1; c.cheer(0.6); c.earn(15); c.act(0, 'flourish', 5); return '¡Tiene razón! Treinta años en esto, y me lo sé de memoria. Tenga, y venga a la segunda parte.'; } },
          { say: 'Mire en el bolsillo de Mr. Whitcombe.', then: () => { c.cheer(0.3); c.say(2, 'It was delicious paper.', 'handsup', true); return '¡Página cuatro! Con grasa, pero legible.'; } },
          { say: 'Diga que hay huelga.', then: () => { c.cheer(-0.2); return 'Eso lo dijimos en el congreso anterior.'; } },
        ] }),
        missed: (c) => c.say(0, 'Improvisaré. Como la sal: a ojo.', 'talk'),
      },
    ],
  },
];
