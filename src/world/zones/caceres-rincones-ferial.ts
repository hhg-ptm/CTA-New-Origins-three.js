import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del recinto ferial, de la ITV y del polígono Ganadero. */
export const FERIAL: readonly CornerDef[] = [
  {
    id: 'feria', name: 'Los del montaje de la feria', hint: 'En el recinto ferial hay gente montando casetas. Faltan meses, pero ya discuten.', x: 512, z: 3366, angle: FACING, hours: [[9, 14], [16.5, 22]], chance: 0.85, set: 'tertulia',
    cast: [
      { name: 'Balbina', title: 'lleva la caseta de su barrio desde que era una lona', female: true, elder: true, look: { hair: 0xb9b2a8, hairStyle: 'bun', shirt: 0x9a3a4a }, at: [0, -1.3], turn: 0, does: ['hips', 'point', 'talk'], lines: ['La caseta se monta en dos días. En discutir dónde va se tarda un mes.', 'Aquí se baila en mayo y se paga hasta octubre.'] },
      { name: 'Amancio', title: 'técnico de los coches de choque', look: { hair: 0x2a1d14, hairStyle: 'short', beardStyle: 'moustache', shirt: 0x3f5a72, vest: 0xd8772a, reflective: true }, at: [1.6, 0.4], turn: -0.9, does: ['wipe', 'scratch', 'drink'], lines: ['En mi pista han aprendido a conducir tres generaciones. Se nota en la rotonda.', 'La noria no hace ruido. La que hace ruido es la gente que sube.'] },
      { name: 'Zulema', title: 'pone las luces y las cuenta', female: true, look: { hair: 0x6a2f22, hairStyle: 'ponytail', shirt: 0x2f6a5a }, at: [-1.6, 0.4], turn: 0.9, does: ['read', 'phone', 'watch'], lines: ['Cuarenta mil bombillas. Siempre se funde la primera.', 'El arco de la entrada pesa menos que las opiniones sobre el arco de la entrada.'] },
    ],
    chats: [
      [[0, 'Este año, la caseta más cerca de la noria.'], [1, 'Más cerca hay que ponerle cinturones.']],
      [[2, '¿Probamos las luces?'], [1, 'Espera, que aviso al del transformador.'], [2, '¿Y qué dice?'], [1, 'Que está de vacaciones hasta que se vayan las luces.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.fair ? '¡El refuerzo! Tú aquí ya entras sin pagar. Cuando haya que pagar.' : any(c, ['¿Vienes a montar o a mirar? A mirar hay cola.', 'La feria es en mayo. Lo de ahora es amor.']),
      replies: [
        { say: 'Vengo de toda la vida a esta feria.', then: (k) => quiz(k, 'Eso dicen todos. ¿Cómo se llama la feria?', 'San Fernando.', ['La de abril.', 'La de las rebajas.'], (s) => { s.memory.fair = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡Este es de aquí! Toma, para fichas de los coches de choque.'; }, (s) => { s.cheer(0.1); return 'Tú has venido una vez y te dormiste en el coche.'; }) },
        { say: 'Unos refrescos para la cuadrilla.', cost: 5, then: () => { c.memory.fair = 1; c.cheer(0.6); c.act(null, 'drink', 5); return 'Primera ronda del año. Que conste en acta.'; } },
        no('No me gustan las ferias.', 'A la noria tampoco le gustas tú.'),
      ],
    }),
    incidents: [
      {
        id: 'fusible', note: 'En el recinto ferial se han quedado sin luz al probar las bombillas.', prompt: 'Ayudar con los fusibles', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Se ha ido la luz! ¡A la primera bombilla!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'A mí no me mires. Bueno, mírame, que no se ve nada.', does: 'scratch' }, { at: 14, who: 0, say: 'En mi época se bailaba a oscuras y nacían más niños.', does: 'hips' }],
        offer: (c) => ({ text: 'Hay dos cuadros sueltos por la explanada y uno ha saltado. ¿Los miras tú, que tienes piernas?', replies: [
          { say: 'Voy a mirarlos.', then: () => { c.memory.fair = 1; c.task({ steps: [{ ...c.world([3.6, 2.2]), label: 'Mira el primer cuadro', hold: 1.6 }, { ...c.world([-3.6, 2.2]), label: 'Mira el segundo', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Zulema' }], seconds: 80, who: 2, done: (k) => { k.earn(18); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Luz! Y la primera, fundida. Como siempre. Toma, te lo has ganado.'; }, fail: () => 'Ha vuelto sola. Las cosas aquí van por orgullo.' }); return 'Si zumba, es que funciona. Si no zumba, no lo toques.'; } },
          { say: 'Poned velas.', then: () => { c.memory.fair = 1; c.cheer(0.4); c.say(0, 'Con velas se ve mejor lo que interesa.'); return 'Cuarenta mil velas. Empiezo a encender y acabo en mayo.'; } },
          { say: 'Pues sin feria.', then: () => { c.cheer(-0.4); c.act(2, 'fist', 4); return 'Repite eso delante de la noria.'; } },
        ] }),
        missed: (c) => c.say(2, 'Era el alargador. Que nadie lo cuente.', 'scratch'),
      },
    ],
  },
  {
    id: 'inspeccion', name: 'La cola de la inspección', hint: 'Junto al ferial, en la inspección de vehículos, hay quien reza y quien sopla la bombilla del faro.', x: 491, z: 3743, angle: FACING, hours: [[8, 14], [16, 20]], chance: 0.85,
    cast: [
      { name: 'Onésima', title: 'inspectora; ha visto cosas en los bajos', female: true, look: { hair: 0x241a14, hairStyle: 'ponytail', shirt: 0x2f4a7a, vest: 0xd8c23a, reflective: true }, at: [0, -1.3], turn: 0, does: ['read', 'point', 'watch'], lines: ['Me dicen que el ruido es de serie. De terror, será.', 'Los frenos no son una opinión.'] },
      { name: 'Gervasio', title: 'viene con un coche de su edad', elder: true, look: { hair: 0xcfcac0, hairStyle: 'cropped', shirt: 0xb8a888 }, at: [1.6, 0.4], turn: -0.9, does: ['scratch', 'mourn', 'talk'], lines: ['Tiene treinta y un años y nunca se ha quejado. Yo le hablo.', 'El intermitente funciona. A ratos. Que es lo suyo.'] },
      { name: 'Ruth', title: 'repartidora; tiene prisa desde 2019', female: true, look: { hair: 0xa8642f, hairStyle: 'curly', shirt: 0x4a7a3f }, at: [-1.6, 0.4], turn: 0.9, does: ['phone', 'watch', 'hips'], lines: ['Tengo catorce paquetes y un testigo encendido. El testigo no paga.', 'Si pasa la furgoneta, la bautizo.'] },
    ],
    chats: [
      [[0, 'Ponga las luces largas.'], [1, 'Son esas.'], [0, 'Esas son las de dentro.']],
      [[2, '¿Tardará mucho?'], [0, 'Lo que tarde en encontrar algo.'], [2, 'Entonces, no.'], [0, 'Entonces, sí.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.check ? 'A ti te miro el coche con cariño. Y con linterna.' : any(c, ['¿Matrícula, papeles y conciencia tranquila?', 'Póngase a la cola. La cola es él.']),
      replies: [
        { say: 'Yo de coches entiendo un rato.', then: (k) => quiz(k, 'Pues a ver ese rato: ¿qué dibujo tiene que tener como poco una rueda?', '1,6 milímetros.', ['Uno bonito.', 'El del fabricante.'], (s) => { s.memory.check = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return 'Correcto. Toma: esto se lo ha dejado uno que no lo sabía.'; }, (s) => { s.cheer(0.1); return 'Desfavorable. Vuelva en un mes.'; }) },
        { say: 'Un café para la espera.', cost: 3, then: () => { c.memory.check = 1; c.cheer(0.5); c.act(null, 'drink', 5); return 'Esto sí que pasa a la primera.'; } },
        no('He venido andando.', 'Sensato. Las piernas también tienen holguras, ¿eh?'),
      ],
    }),
    incidents: [
      {
        id: 'escape', note: 'En la inspección de vehículos un coche se ha dejado una pieza por el camino.', prompt: 'Ayudar con la pieza', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Se ha caído algo! ¡Se ha caído algo gordo!', loud: true, does: 'mourn' }, { at: 6, who: 0, say: 'Eso ahora se llama «defecto grave».', does: 'read' }, { at: 14, who: 2, say: 'Pues yo lo oigo mejor sin eso.', does: 'hips' }],
        offer: (c) => ({ text: 'Era el tubo de escape o el alma del coche. Ha rodado por ahí. ¿Me lo buscas?', replies: [
          { say: 'Lo busco.', then: () => { c.memory.check = 1; c.task({ steps: [{ ...c.world([3.4, 2.4]), label: 'Busca el tubo', hold: 1.6 }, { ...c.world([-3.2, 2.2]), label: 'Busca la abrazadera', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Gervasio' }], seconds: 80, who: 1, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return '¡El tubo! Con un alambre queda como nuevo. No escuche, señora inspectora. Toma, hijo.'; }, fail: () => 'Me lo llevo así. Total, ya iba sonando desde Trujillo.' }); return 'Quema un poco. Es buena señal: aún está vivo.'; } },
          { say: 'Es momento de jubilarlo.', then: () => { c.memory.check = 1; c.cheer(0.3); c.say(2, 'Le hacemos una despedida. Yo reparto las esquelas.'); return 'Nos jubilamos juntos. Ya lo tenemos hablado.'; } },
          { say: 'Chatarra.', then: () => { c.cheer(-0.4); c.act(1, 'fist', 4); return 'Chatarra tu padre, con perdón. Este coche me llevó a mi boda.'; } },
        ] }),
        missed: (c) => c.say(1, 'Lo he guardado en el maletero. Pasa a ser equipaje.', 'scratch'),
      },
    ],
  },
  {
    id: 'ganaderos', name: 'Los tratantes del Ganadero', hint: 'En el polígono Ganadero se compran y se venden caballos sin firmar nada. Se da la mano y se discute después.', x: 1446, z: -3998, angle: FACING, hours: [[8, 13.5], [17, 21]], chance: 0.85, set: 'tertulia',
    cast: [
      { name: 'Celedonio', title: 'tratante; mira los dientes a todo el mundo', elder: true, look: { hair: 0xc8c2b6, hairStyle: 'short', shirt: 0xd8d0bc, vest: 0x4a3a2a }, at: [0, -1.3], turn: 0, does: ['talk', 'hips', 'point'], lines: ['Un caballo se vende tres veces: al dueño, a la mujer del dueño y al caballo.', 'Yo no regateo. Yo converso hacia abajo.'] },
      { name: 'Cipriana', title: 'cría gallinas y manda sobre todos', female: true, look: { hair: 0x3a241a, hairStyle: 'bun', shirt: 0x6a7a4a }, at: [1.6, 0.4], turn: -0.9, does: ['sweep', 'watch', 'clap'], lines: ['Mis gallinas ponen los días pares. Los impares, huelga.', 'Aquí hay más llaves que puertas.'] },
      { name: 'Jeremías', title: 'herrador; habla más con los caballos', look: { hair: 0x17110d, hairStyle: 'curly', beardStyle: 'full', shirt: 0x7a3f2f }, at: [-1.6, 0.4], turn: 0.9, does: ['wipe', 'kneel', 'drink'], lines: ['La yegua torda me entiende. La gente, según.', 'Cuatro zapatos por cliente. Buen negocio.'] },
    ],
    chats: [
      [[0, 'Esa yegua vale tres mil.'], [2, 'Vale mil quinientos.'], [0, 'Pues eso he dicho: tres mil a medias.']],
      [[1, '¿Quién ha dejado abierto el portón?'], [2, 'El caballo.'], [1, '¿Y quién le ha enseñado?'], [2, 'Yo. Pero para salir, no para dejarlo abierto.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.horses ? '¡El que sabe de bestias! Pasa, que hay sombra.' : any(c, ['¿Compras, vendes o te has perdido? Aquí casi todos, lo tercero.', 'No corras, que se asustan. Las gallinas y nosotros.']),
      replies: [
        { say: 'Ponedme a prueba con los caballos.', then: (k) => quiz(k, 'Venga: ¿por dónde no te acercas nunca a un caballo?', 'Por detrás.', ['Por la derecha, que es de mala educación.', 'Por la mañana.'], (s) => { s.memory.horses = 1; s.cheer(0.6); s.earn(12); s.act(null, 'clap', 4); return 'Tú has recibido alguna coz. Toma, para el linimento.'; }, (s) => { s.cheer(0.1); return 'Acércate, acércate tú. Ya nos cuentas.'; }) },
        { say: 'Una docena de huevos.', cost: 4, then: () => { c.memory.horses = 1; c.cheer(0.5); c.act(1, 'clap', 4); return 'De hoy. Bueno, de ayer. De esta semana. Pero con la conciencia limpia.'; } },
        no('Huele a campo.', 'Es que el campo somos nosotros.'),
      ],
    }),
    incidents: [
      {
        id: 'gallinas', note: 'En el polígono Ganadero se han escapado las gallinas de Cipriana.', prompt: 'Ayudar con las gallinas', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Las gallinas! ¡Que se me van las gallinas!', loud: true, does: 'handsup' }, { at: 6, who: 2, say: 'Van hacia Mejostilla. Tienen criterio.', does: 'point' }, { at: 14, who: 0, say: 'Te las compro como están. En movimiento.', does: 'hips' }],
        offer: (c) => ({ text: 'Con echar grano en dos sitios vuelven solas. Son tontas, pero puntuales. ¿Me ayudas?', replies: [
          { say: 'Trae el grano.', then: () => { c.memory.horses = 1; c.task({ steps: [{ ...c.world([3.6, 2.2]), label: 'Echa grano junto a la tapia', hold: 1.6 }, { ...c.world([-3.4, 2.4]), label: 'Echa grano en el camino', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Cipriana' }], seconds: 80, who: 1, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return 'Doce de once. Ha venido una de fuera. Toma, y no preguntes de quién es.'; }, fail: () => 'Han vuelto solas a la hora de comer. Como mis hijos.' }); return 'Sin correr y sin cantar. Una vez cantó Jeremías y estuvieron sin poner una semana.'; } },
          { say: 'Dejadlas ver mundo.', then: () => { c.memory.horses = 1; c.cheer(0.3); c.say(2, 'Una vez una llegó a Casar. Volvió con acento.'); return 'Mientras vuelvan a poner, que viajen.'; } },
          { say: 'Caldo.', then: () => { c.cheer(-0.4); c.act(1, 'hips', 4); return 'Tienen nombre. Y tú, de momento, no.'; } },
        ] }),
        missed: (c) => c.say(1, 'Ya están. Falta la Paca, pero la Paca siempre llega tarde.', 'wave'),
      },
    ],
  },
];
