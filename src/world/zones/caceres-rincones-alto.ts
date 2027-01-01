import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del norte: el parque canino y las mudanzas de Montesol, el mirador de Paseo Alto y los opositores de la avenida de Extremadura. */
export const HIGH: readonly CornerDef[] = [
  {
    id: 'correa', name: 'La tertulia de los perros', hint: 'En el parque canino de Montesol los dueños se conocen por el nombre del perro.', x: 467, z: -1650, angle: FACING, hours: [[8, 11.5], [18, 23]], chance: 0.8,
    cast: [
      { name: 'Piedad', title: 'la dueña de Croqueta', female: true, look: { hair: 0x6a3a24, hairStyle: 'ponytail', shirt: 0x3f7a6a }, at: [0, -1.3], turn: 0, does: ['wave', 'talk', 'hips'], lines: ['¡Croqueta! ¡Eso no se come! ¡Eso tampoco!', 'De ti no sé el nombre. El de tu perro lo sabría.'] },
      { name: 'Ramiro', title: 'el dueño de Bruto, que tiembla con los truenos', look: { hairStyle: 'cropped', hair: 0x2c211a, beardStyle: 'full', shirt: 0x4a4f58 }, at: [1.5, 0.4], turn: -0.9, does: ['scratch', 'point', 'phone'], lines: ['Cuarenta kilos de perro y duerme con la luz puesta.', 'No muerde. Lo digo yo, que me ha mordido.'] },
      { name: 'Candela', title: 'viene sin perro, a mirar', female: true, look: { hair: 0x1d1613, hairStyle: 'bob', shirt: 0xd8a03a }, at: [-1.5, 0.4], turn: 0.9, does: ['listen', 'clap', 'drink'], lines: ['En mi piso no dejan perros. Aquí tengo catorce.', 'Al galgo le he puesto nota. Un nueve.'] },
    ],
    chats: [
      [[0, '¿Bruto ha comido?'], [1, 'Ha comido, ha cenado y se ha comido la lista de la compra.']],
      [[2, '¿Me la dejas un fin de semana?'], [0, 'Te la dejo un lunes, y me la devuelves un martes corriendo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.leash ? '¡El amigo de Croqueta! Ella te ha visto antes que yo.' : any(c, ['¿Y el tuyo cuál es? ¿El que cava o el que ladra al buzón?', 'Pasa y cierra la puerta. La de dentro. Y la de fuera.']),
      replies: [
        { say: 'Le tiro la pelota un rato.', then: () => { c.memory.leash = 1; c.cheer(0.4); c.act(null, 'clap', 4); return 'Lánzala lejos. Te la devolverá llena de cariño. Mucho cariño. Sécate.'; } },
        { say: 'Para chucherías de perro.', cost: 3, then: () => { c.memory.leash = 1; c.cheer(0.5); c.say(1, 'Bruto ya te quiere. Es así de fácil.'); return 'Acabas de hacer catorce amigos.'; } },
        no('Soy más de gatos.', 'Baja la voz, hombre, que te oyen.'),
      ],
    }),
    incidents: [
      {
        id: 'fuga', note: 'En el parque canino de Montesol se ha escapado Croqueta.', prompt: 'Ayudar a Piedad', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: '¡La puerta! ¡Croqueta! ¡Que se ha ido Croqueta!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'Bruto estaba de guardia. Se ha dormido.', does: 'scratch' }, { at: 14, who: 2, say: 'Ha ido hacia el olor. Siempre va hacia el olor.', does: 'point' }],
        offer: (c) => ({ text: 'Tú corres más que yo. Es canela, con cara de no haber sido ella.', replies: [
          { say: 'Voy a buscarla.', then: () => { c.memory.leash = 1; c.task({ steps: [{ ...c.world([5, -2]), label: 'Mira junto a la valla', hold: 1.6 }, { ...c.world([-5, 2]), label: 'Mira detrás de los bancos', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Piedad' }], seconds: 80, who: 0, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Estaba detrás de un banco con un bocadillo! De quién, no pregunto. Toma, y gracias.'; }, fail: () => 'Ha vuelto sola. Y merendada.' }); return 'Si la llamas, no viene. Si abres una bolsa, sí.'; } },
          { say: 'Esa perra tiene más criterio que vosotros.', then: () => { c.cheer(-0.3); c.act(0, 'hips', 4); return 'Seguramente. Pero la que paga el veterinario soy yo.'; } },
        ] }),
        missed: (c) => c.say(2, 'Tranquilos: me ha escrito mi vecina. Está en mi sofá.', 'phone'),
      },
    ],
  },
  {
    id: 'sofas', name: 'Mudanza en Montesol', hint: 'En Montesol siempre hay alguien subiendo un sofá.', x: 456, z: -1929.5, angle: FACING, hours: [[9.5, 14], [16.5, 21]], chance: 0.7, set: 'mudanza',
    cast: [
      { name: 'Olaya', title: 'estrena piso y agujetas', female: true, look: { hair: 0x2a1d15, hairStyle: 'bun', shirt: 0xe6dcc4 }, at: [0, -1.3], turn: 0, does: ['point', 'hips', 'stretch'], lines: ['La caja que pone «frágil» es la de las pesas. No preguntes.', 'Treinta años de hipoteca y no encuentro el abrelatas.'] },
      { name: 'Joaco', title: 'midió el sofá a ojo', look: { hairStyle: 'short', hair: 0x7a4a28, shirt: 0x3a5f8a }, at: [1.5, 0.4], turn: -0.9, does: ['scratch', 'read', 'stretch'], lines: ['En la tienda parecía más pequeño.', 'Las instrucciones venían en sueco. Creo que era sueco.'] },
      { name: 'Herminio', title: 'cobra por horas y no tiene prisa', look: { hairStyle: 'cropped', hair: 0x9a958a, shirt: 0xc8702f }, at: [-1.5, 0.4], turn: 0.9, does: ['drink', 'watch', 'listen'], lines: ['He subido pianos. Pianos. Y nunca vi un sofá así.', 'Por la escalera no entra. Por la hora, tampoco: es la de comer.'] },
    ],
    chats: [
      [[0, '¿Mediste la puerta?'], [1, 'Medí el sofá.'], [0, '¿Y la puerta?'], [1, 'La puerta la vi.']],
      [[2, 'Eso, con dos dedos menos, entra.'], [1, '¿Dos dedos del sofá?'], [2, 'O de la puerta. Yo no me meto.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.sofa ? '¡El refuerzo! Hoy toca el frigorífico. Es broma. Bueno, no.' : any(c, ['¿Eres del portal? ¿Tienes un destornillador? ¿Y una espalda?', 'Cuidado con esa caja. O no: ya ha sonado antes.']),
      replies: [
        { say: 'Subo un par de cajas.', then: () => { c.memory.sofa = 1; c.cheer(0.4); c.earn(6); c.act(0, 'clap', 4); return 'Toma, para un refresco. Has cogido la de los libros. Se te ve en la cara.'; } },
        { say: 'Os invito a unos bocadillos.', cost: 6, then: () => { c.memory.sofa = 1; c.cheer(0.6); c.act(2, 'clap', 5); c.say(2, 'Este barrio promete.'); return '¡Bienvenido a nuestra casa! Siéntate en cualquier caja.'; } },
        no('Yo acabo de comer.', 'Eso dicen todos en cuanto ven el sofá.'),
      ],
    }),
    incidents: [
      {
        id: 'sofa', note: 'En Montesol un sofá se ha quedado atascado en un portal.', prompt: 'Ayudar con el sofá', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡No entra! ¡Ni sale! ¡Se ha quedado a vivir!', loud: true, does: 'handsup' }, { at: 6, who: 2, say: 'Esto es de los que hacen historia.', does: 'drink' }, { at: 14, who: 0, say: 'Hay una señora dentro que quiere bajar al pan.', does: 'point' }],
        offer: (c) => ({ text: 'Tú que lo ves desde fuera: ¿qué hacemos?', replies: [
          { say: 'Quitadle las patas.', then: () => { c.memory.sofa = 1; c.cheer(0.5); c.earn(12); c.act(null, 'clap', 4); return '¿Tenía patas? ¡Tenía patas! ¡Entra! Toma, lo que ahorramos en Herminio.'; } },
          { say: 'Por la ventana, con una cuerda.', then: () => { c.memory.sofa = 1; c.cheer(0.2); c.say(2, 'La cuerda va aparte.'); return 'Vale. Nadie mira hacia arriba. Tú, sobre todo, no mires.'; } },
          { say: 'Yo solo miro.', then: () => { c.cheer(-0.3); return 'Pues ponte a la cola. Ya tenemos a uno, y ese factura.'; } },
        ] }),
        missed: (c) => c.say(2, 'Pues me lo quedo yo. En mi portal cabe.', 'point'),
      },
    ],
  },
  {
    id: 'cometa', name: 'Atardecer en Paseo Alto', hint: 'En lo alto de Paseo Alto hay quien pinta la tarde y quien la vuela.', x: 61, z: -1438, angle: FACING, hours: [[10, 13], [17.5, 21.5]], chance: 0.75,
    cast: [
      { name: 'Hortensia', title: 'pinta siempre la misma cuesta', female: true, elder: true, look: { hair: 0xd0cac0, hairStyle: 'bob', shirt: 0x5a6f9a, skirt: 0x3a3a44 }, at: [0, -1.3], turn: 0, does: ['reach', 'watch', 'listen'], lines: ['La cuesta es la misma. La que cambia soy yo.', 'No es marrón: es agosto.'] },
      { name: 'Cosme', title: 'subió andando y no piensa bajar', look: { hairStyle: 'short', hair: 0x5a4a3a, shirt: 0x8a3f3a }, at: [1.5, 0.4], turn: -0.9, does: ['stretch', 'drink', 'watch'], lines: ['Lo llaman Paseo Alto. Lo de alto es verdad.', 'Desde aquí se ve mi casa. Me he dejado la luz.'] },
      { name: 'Abril', title: 'vuela una cometa hecha en casa', female: true, look: { hair: 0xc88a4a, hairStyle: 'ponytail', shirt: 0x6fb0a0 }, at: [-1.5, 0.4], turn: 0.9, does: ['wave', 'point', 'clap'], lines: ['Es una cometa. También fue una cortina.', 'Con viento del sur se va a Montesol. Sola.'] },
    ],
    chats: [
      [[1, '¿Y no pinta usted la ermita?'], [0, 'La ermita se mueve menos. No tiene mérito.']],
      [[2, '¿Me tapa el sol la cometa?'], [0, 'Me lo mejora, hija.'], [1, 'A mí me da en la cabeza.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.kite ? 'Otra vez por aquí. Te he guardado el lado de la sombra.' : any(c, ['Siéntate. La vista es gratis, y la bajada se paga con las rodillas.', '¿Has subido a pie? Entonces ya eres de los nuestros.']),
      replies: [
        { say: 'Me quedo a mirar un rato.', then: () => { c.memory.kite = 1; c.cheer(0.4); return 'Así se hace. Cinco minutos sin hablar. Empieza Cosme.'; } },
        { say: 'Quiero un dibujo de la cuesta.', cost: 8, then: () => { c.memory.kite = 1; c.cheer(0.5); c.act(0, 'reach', 6); return 'Ten. Eres ese punto. El que no se queja.'; } },
        no('Tengo prisa.', 'Ya se ve. Abajo hay mucha, si te falta.'),
      ],
    }),
    incidents: [
      {
        id: 'cometa', note: 'En Paseo Alto se ha escapado una cometa.', prompt: 'Ayudar a Abril', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡El hilo! ¡Se ha roto el hilo!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'Hacia abajo. Todo va hacia abajo.', does: 'point' }, { at: 14, who: 0, say: 'Queda preciosa. Lejos.', does: 'watch' }],
        offer: (c) => ({ text: '¿Miras tú entre los árboles? Tiene cola de lazos y dibujos de limones.', replies: [
          { say: 'La busco yo.', then: () => { c.memory.kite = 1; c.task({ steps: [{ ...c.world([4.5, -1.5]), label: 'Mira al pie de los árboles', hold: 1.6 }, { ...c.world([-4.5, 1.5]), label: 'Mira junto al camino', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Abril' }], seconds: 80, who: 2, done: (k) => { k.earn(12); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Los limones! ¡Entera! Toma, lo de la limonada, que hoy no vendo más.'; }, fail: () => 'Da igual. Haré otra. Queda media cortina.' }); return 'Si se ha enganchado, no tires. Háblale.'; } },
          { say: 'Eso es cosa de críos.', then: () => { c.cheer(-0.3); c.act(0, 'mourn', 4); return 'Y de gente contenta. Pero gracias.'; } },
        ] }),
        missed: (c) => c.say(1, 'Ya ha caído. En la encina. En la más alta, claro.', 'point'),
      },
    ],
  },
  {
    id: 'opositores', name: 'Los opositores del banco', hint: 'En la avenida de Extremadura unos opositores se preguntan los temas al sol.', x: 837, z: -1607, angle: FACING, hours: [[9.5, 13.5], [17, 22]], chance: 0.75, set: 'apuntes',
    cast: [
      { name: 'Fátima', title: 'tema cuarenta de setenta y dos', female: true, look: { hair: 0x1a1412, hairStyle: 'ponytail', shirt: 0x7a5a8a, glasses: 'clear' }, at: [0, -1.3], turn: 0, does: ['read', 'talk', 'mourn'], lines: ['Sueño con artículos. Y con sus apartados.', 'Mi madre me pregunta los temas. Ya se los sabe ella.'] },
      { name: 'Adrián', title: 'tres años diciendo que es el último', look: { hairStyle: 'short', hair: 0x4a3220, shirt: 0x4f7a4a }, at: [1.5, 0.4], turn: -0.9, does: ['scratch', 'read', 'stretch'], lines: ['Este año sí. Lo dije en 2023, con otra camiseta.', 'El tema uno me lo sé. Me lo sé mucho.'] },
      { name: 'Lourdes', title: 'subraya hasta el título', female: true, look: { hair: 0x9a5a34, hairStyle: 'bob', shirt: 0xd8d0c0 }, at: [-1.5, 0.4], turn: 0.9, does: ['read', 'drink', 'point'], lines: ['Amarillo, importante. Verde, muy importante. Todo está en verde.', 'Descanso de diez minutos. Empezó ayer.'] },
    ],
    chats: [
      [[0, 'Artículo catorce.'], [1, '¿De cuál?'], [0, 'Del que quieras.'], [2, 'Trampa. Es trampa.']],
      [[1, '¿Cuántas plazas salen?'], [2, 'Dos.'], [1, '¿Y cuántos somos?'], [2, 'No lo mires.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.exam ? '¡Tribunal! Hoy te lo recito sin mirar. Casi sin mirar.' : any(c, ['¿Tienes un minuto? Necesitamos a alguien que no se sepa nada.', 'Perdona, ¿nos preguntas? Entre nosotros ya hacemos trampas.']),
      replies: [
        { say: 'Venga, ponedme a prueba a mí.', then: (k) => quiz(k, 'Fácil, de cultura del barrio: ¿qué aves dan nombre a varias calles de Montesol?', 'Águilas, milanos y halcones.', ['Gallinas y pavos.', 'Loros.'], (s) => { s.memory.exam = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡Correcto! Toma, del bote de los cafés. Preséntate tú, que sobran nervios.'; }, (s) => { s.cheer(0.1); return 'Suspenso. Bienvenido al grupo.'; }) },
        { say: 'Os pago una ronda de café.', cost: 5, then: () => { c.memory.exam = 1; c.cheer(0.5); c.act(null, 'clap', 4); return 'Eso debería puntuar como mérito.'; } },
        no('Yo ya aprobé la vida.', 'Qué suerte. ¿Con cuántos temas?'),
      ],
    }),
    incidents: [
      {
        id: 'tema', note: 'En la avenida de Extremadura un opositor se ha quedado en blanco.', prompt: 'Hablar con Adrián', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡En blanco! ¡Me he quedado en blanco!', loud: true, does: 'handsup' }, { at: 6, who: 2, say: 'Respira. En verde, respira en verde.', does: 'reach' }, { at: 14, who: 0, say: '¡Si te lo sabías ayer!', does: 'point' }],
        offer: (c) => ({ text: 'Dime un tema. Uno. El que tú quieras. Me fío de tu cara.', replies: [
          { say: 'El tres. Y despacio.', then: () => { c.memory.exam = 1; c.cheer(0.5); c.earn(7); c.act(0, 'clap', 4); return '«Tema tres…» ¡Me sale! ¡Me sale entero! Toma, tribunal. Para que vuelvas.'; } },
          { say: 'El cuarenta y dos.', then: () => { c.memory.exam = 1; c.cheer(0.1); c.say(0, 'Ese no se lo sabe nadie. Ni el que lo escribió.'); return 'Me arrepiento de haberme fiado de tu cara.'; } },
          { say: 'Déjalo ya, hombre.', then: () => { c.cheer(-0.4); c.act(2, 'fist', 4); return 'Eso me lo dice mi cuñado. Y tampoco le hago caso.'; } },
        ] }),
        missed: (c) => c.say(1, 'Ya ha vuelto. Era el tema uno. Siempre es el tema uno.', 'stretch'),
      },
    ],
  },
];
