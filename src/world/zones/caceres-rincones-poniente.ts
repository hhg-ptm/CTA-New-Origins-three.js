import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones del oeste: los pajareros de La Sierrilla, los cromos del parque de las Madres, los carros del hipermercado y el huerto de El Junquillo. */
export const FARWEST: readonly CornerDef[] = [
  {
    id: 'prismaticos', name: 'Los pajareros de La Sierrilla', hint: 'En lo alto de La Sierrilla hay gente que mira al cielo y apunta.', x: -1926.5, z: -1729, angle: FACING, hours: [[7.5, 12], [18, 21]], chance: 0.75,
    cast: [
      { name: 'Evelio', title: 'lleva la cuenta de los buitres', elder: true, look: { hair: 0xc4beb2, hairStyle: 'cropped', shirt: 0x6a7048, vest: 0x4a4a32 }, at: [0, -1.3], turn: 0, does: ['watch', 'point', 'read'], lines: ['Leonado. Leonado. Ese es una bolsa.', 'Llevo cuarenta y dos libretas. En ninguna me ha sonreído un pájaro.'] },
      { name: 'Edurne', title: 'ha venido desde muy lejos por una avutarda', female: true, look: { hair: 0x8a3a24, hairStyle: 'ponytail', shirt: 0x3d6a78 }, at: [1.5, 0.4], turn: -0.9, does: ['watch', 'drink', 'phone'], lines: ['Setecientos kilómetros. Y la avutarda, de espaldas.', 'Si aplaudes, se van. Si estornudas, también.'] },
      { name: 'Pelayo', title: 'viene por el bocadillo', look: { hairStyle: 'short', hair: 0x3a2a1c, shirt: 0xb88a3a }, at: [-1.5, 0.4], turn: 0.9, does: ['drink', 'listen', 'scratch'], lines: ['Yo distingo dos: los que vuelan y los que están ricos.', 'A las siete de la mañana, dijeron. Será divertido, dijeron.'] },
    ],
    chats: [
      [[1, '¿Eso es un milano?'], [0, 'Real.'], [2, '¿Los hay falsos?']],
      [[0, 'Silencio.'], [2, 'Si no he dicho nada.'], [0, 'Has pensado muy alto.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.birds ? 'Agáchate y mira: hoy hay dos cigüeñas negras. O una y su sombra.' : any(c, ['Chsss. Despacio. ¿Ves aquella encina? Pues la de al lado.', '¿Tú qué eres, de aves o de paso?']),
      replies: [
        { say: 'Ponme a prueba.', then: (k) => quiz(k, 'Esta es de aquí: ¿qué ave anida en las torres de la ciudad vieja y crotora con el pico?', 'La cigüeña blanca.', ['El flamenco.', 'La gaviota.'], (s) => { s.memory.birds = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡Este sabe! Toma, lo que perdió Pelayo apostando.'; }, (s) => { s.cheer(0.1); return 'Apunto: «visitante, sin plumaje». Vuelve cuando crezcas.'; }) },
        { say: 'Os compro un café del termo.', cost: 2, then: () => { c.memory.birds = 1; c.cheer(0.4); return 'Está frío desde las ocho. Pero la vista lo calienta.'; } },
        no('Yo solo paseaba.', 'Pues pasea de puntillas.'),
      ],
    }),
    incidents: [
      {
        id: 'aguila', note: 'En La Sierrilla los pajareros han visto algo grande.', prompt: 'Hablar con Edurne', seconds: 34, who: 1,
        beats: [{ at: 0, who: 1, say: '¡Imperial! ¡Águila imperial! ¡Mi libreta!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'No corras. No respires. ¡No la señales!', does: 'reach' }, { at: 14, who: 2, say: 'Va hacia mi bocadillo.', does: 'point' }],
        offer: (c) => ({ text: '¡La libreta se me ha caído por el camino! ¿La ves? Sin apuntarla, no cuenta.', replies: [
          { say: 'La busco.', then: () => { c.memory.birds = 1; c.task({ steps: [{ ...c.world([4.5, -1.5]), label: 'Mira junto al camino', hold: 1.6 }, { ...c.world([-4.5, 1.5]), label: 'Mira al pie del olivo', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Edurne' }], seconds: 80, who: 1, done: (k) => { k.earn(14); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Apuntada! Diez y doce, imperial, y tú de testigo. Toma, por el rescate.'; }, fail: () => 'Ya se ha ido. La recordaré yo. Con adornos.' }); return 'Es verde. Sí, ya sé: en el campo, verde.'; } },
          { say: 'Era una paloma.', then: () => { c.cheer(-0.4); c.act(0, 'fist', 4); return 'Retira eso. Aquí se ha dejado de hablar a gente por menos.'; } },
        ] }),
        missed: (c) => c.say(0, 'Apuntada queda: «águila, probable». Me duele el «probable».', 'mourn'),
      },
    ],
  },
  {
    id: 'cromos', name: 'El cambio de cromos', hint: 'En el parque de las Madres se cambian cromos, y los mayores son los peores.', x: -1165, z: -560, angle: FACING, hours: [[11, 14], [17, 21]], chance: 0.8,
    cast: [
      { name: 'Fructuoso', title: 'le falta uno desde 1982', elder: true, look: { hair: 0xb8b2a6, hairStyle: 'short', shirt: 0x40597a }, at: [0, -1.3], turn: 0, does: ['read', 'scratch', 'talk'], lines: ['Tengo tres de este. Y ninguno de aquel. Así es la vida.', 'El álbum del ochenta y dos lo termino yo o lo terminan mis nietos.'] },
      { name: 'Belinda', title: 'negocia como en la bolsa', female: true, look: { hair: 0x2a1a14, hairStyle: 'curly', shirt: 0xc8553d }, at: [1.5, 0.4], turn: -0.9, does: ['point', 'read', 'hips'], lines: ['Uno brillante son cinco normales. No me mires así: es el mercado.', 'Los cromos son del niño. El niño está en los columpios.'] },
      { name: 'Tirso', title: 'los tiene todos y viene a que se sepa', look: { hairStyle: 'cropped', hair: 0x5a3d26, shirt: 0x5f8a4a }, at: [-1.5, 0.4], turn: 0.9, does: ['stretch', 'drink', 'watch'], lines: ['Repe. Repe. Repe. Lo mío es un problema bonito.', 'Yo vengo por el ambiente.'] },
    ],
    chats: [
      [[1, 'Te doy el portero por el escudo.'], [0, 'El portero no tiene cabeza.'], [1, 'Se le nota poco.']],
      [[2, '¿A alguien le falta el doce?'], [0, '¡A mí!'], [2, 'Era por saberlo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.cards ? '¡El del doce! Siéntate, que hoy hay brillantes.' : any(c, ['¿Traes repes? Aquí se empieza siempre por los repes.', '¿Tú cambias o miras? Mirar es gratis. Tocar, no.']),
      replies: [
        { say: 'Os compro un sobre.', cost: 3, then: () => { c.memory.cards = 1; c.cheer(0.5); c.act(null, 'clap', 4); return '¡Ábrelo aquí! ¡Despacio! ¡El doce! ¡Que ha salido el doce!'; } },
        { say: '¿Y para qué los quieres?', then: () => { c.memory.cards = 1; c.cheer(0.2); return 'Para no tener que explicarlo. Siéntate, anda.'; } },
        no('Yo colecciono coches.', 'Mira qué bien. ¿Y los pegas en un álbum?'),
      ],
    }),
    incidents: [
      {
        id: 'cromo', note: 'En el parque de las Madres ha volado el cromo que faltaba.', prompt: 'Ayudar a Fructuoso', seconds: 36, who: 0,
        beats: [{ at: 0, who: 0, say: '¡El doce! ¡Se lo ha llevado el aire!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'Que nadie se mueva. Y mirad la suela.', does: 'point' }, { at: 14, who: 2, say: 'Yo tengo tres. No es el momento, ¿verdad?', does: 'scratch' }],
        offer: (c) => ({ text: 'Cuarenta años buscándolo y me dura un minuto. ¿Me ayudas?', replies: [
          { say: 'De aquí no sale sin él.', then: () => { c.memory.cards = 1; c.task({ steps: [{ ...c.world([4, 1]), label: 'Mira en la hierba', hold: 1.6 }, { ...c.world([-4, -1.5]), label: 'Mira junto al árbol', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Fructuoso' }], seconds: 80, who: 0, done: (k) => { k.earn(15); k.cheer(0.6); k.act(null, 'clap', 5); return '¡Pegado queda! Terminado. ¿Y ahora qué hago yo los domingos? Toma, hijo.'; }, fail: () => 'Bueno. Así tengo algo que hacer los domingos.' }); return 'Es un portero con bigote. No tiene pérdida. Bueno, sí la tiene.'; } },
          { say: 'Es un trozo de papel.', then: () => { c.cheer(-0.4); c.act(1, 'hips', 4); return 'También lo es un billete, y bien que os agacháis.'; } },
        ] }),
        missed: (c) => c.say(2, 'Toma uno de los míos, Fructuoso. Pero no lo cuentes.', 'reach'),
      },
    ],
  },
  {
    id: 'carros', name: 'Los carros del hipermercado', hint: 'Junto al hipermercado, los sábados son una prueba de carácter.', x: -1485, z: 228, angle: FACING, hours: [[10, 14], [17, 21.5]], chance: 0.8,
    cast: [
      { name: 'Abelardo', title: 'su carro siempre tira a la izquierda', look: { hairStyle: 'bald', hair: 0x3a2a1c, beardStyle: 'full', shirt: 0x7a3f4a }, at: [0, -1.3], turn: 0, does: ['hips', 'scratch', 'point'], lines: ['Los he probado todos. Tiran todos. Es la rueda del destino.', 'Venía a por leche. Llevo una barca hinchable.'] },
      { name: 'Eladia', title: 'compra con lista, y con lista de la lista', female: true, elder: true, look: { hair: 0xd8d2c6, hairStyle: 'bun', shirt: 0x5a7a94, skirt: 0x34363e }, at: [1.5, 0.4], turn: -0.9, does: ['read', 'talk', 'listen'], lines: ['Pone «lo de siempre». Lo escribí yo. No sé qué es.', 'La oferta era tres por dos. Yo necesitaba uno.'] },
      { name: 'Toño', title: 'no encuentra el coche', look: { hairStyle: 'short', hair: 0x6a4426, shirt: 0x8a9a3a }, at: [-1.5, 0.4], turn: 0.9, does: ['watch', 'phone', 'point'], lines: ['Es gris. Aquí hay cuatrocientos grises.', 'Le doy al mando y contesta otro.'] },
    ],
    chats: [
      [[2, '¿Dónde aparcamos?'], [0, 'Tú y yo no hemos venido juntos.'], [2, 'Ya. Pero ¿dónde?']],
      [[1, '¿Tiene una moneda para el carro?'], [0, 'Tengo una ficha.'], [1, 'Qué hombre tan previsor.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.cart ? '¡Hombre, el del carro! Hoy he cogido uno que va recto. No se lo digas a nadie.' : any(c, ['¿Sales o entras? Si sales, dame tu carro. Si entras, huye.', 'Perdona, ¿tú has visto un coche gris?']),
      replies: [
        { say: 'Toma una moneda para el carro.', cost: 1, then: () => { c.memory.cart = 1; c.cheer(0.5); return 'Te la devolvería, pero ya sabes que el carro no la suelta.'; } },
        { say: '¿Probaste a mirar en la otra fila?', then: () => { c.memory.cart = 1; c.cheer(0.3); c.say(2, '¡Hay otra fila!'); return 'Lleva aquí desde las once. Has cambiado una vida.'; } },
        no('Vengo a por pan.', 'Eso dijimos todos.'),
      ],
    }),
    incidents: [
      {
        id: 'carro', note: 'En el hipermercado se ha escapado un carro cuesta abajo.', prompt: 'Hablar con Abelardo', seconds: 34, who: 0,
        beats: [{ at: 0, who: 0, say: '¡El carro! ¡Que va solo! ¡Y va recto!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'Lleva los huevos arriba. Yo lo he visto.', does: 'reach' }, { at: 14, who: 2, say: 'Ha encontrado mi coche. De frente.', does: 'mourn' }],
        offer: (c) => ({ text: 'Dicen que se ha dado contra uno gris. ¿Tú qué harías?', replies: [
          { say: 'Dejar una nota con tu teléfono.', then: () => { c.memory.cart = 1; c.cheer(0.5); c.earn(9); c.act(2, 'clap', 4); c.say(2, '¡Es el mío! ¡Gracias, lo he encontrado!'); return 'Pues al final va a estar contento. Toma, por la conciencia.'; } },
          { say: 'Silbar y mirar al cielo.', then: () => { c.memory.cart = 1; c.cheer(-0.1); c.act(1, 'hips', 4); return 'Lo he intentado. No sé silbar.'; } },
          { say: 'Salvar los huevos.', then: () => { c.memory.cart = 1; c.cheer(0.4); c.earn(5); return '¡Once de doce! Eso es un sobresaliente. Quédate con esto.'; } },
        ] }),
        missed: (c) => c.say(1, 'Yo compro los huevos en el barrio. Van en la mano.', 'talk'),
      },
    ],
  },
  {
    id: 'olivar', name: 'Los vecinos del bulevar', hint: 'En El Junquillo los vecinos se reúnen entre olivos a pedir cosas al Ayuntamiento.', x: -2000, z: 690, angle: FACING, hours: [[10.5, 14], [18, 22]], chance: 0.75,
    cast: [
      { name: 'Leocadia', title: 'fue la primera vecina y guarda la prueba', female: true, look: { hair: 0x8a8278, hairStyle: 'bob', shirt: 0x9a5a7a }, at: [0, -1.3], turn: 0, does: ['talk', 'point', 'hips'], lines: ['Cuando llegué, esto era un olivar. Los olivos llegaron antes, eso sí.', 'Pedimos sombra. Nos pusieron una placa.'] },
      { name: 'Basilio', title: 'riega un olivo que no es suyo', elder: true, look: { hair: 0xb4aea2, hairStyle: 'cropped', shirt: 0x5a6a3f }, at: [1.5, 0.4], turn: -0.9, does: ['reach', 'watch', 'stretch'], lines: ['Este olivo tiene doscientos años. Yo voy por la mitad y me quejo más.', 'La aceituna del parque amarga. Como la hipoteca.'] },
      { name: 'Zaira', title: 'recoge firmas para otra parada de autobús', female: true, look: { hair: 0x241814, hairStyle: 'ponytail', shirt: 0xe0a83c }, at: [-1.5, 0.4], turn: 0.9, does: ['read', 'wave', 'talk'], lines: ['¿Una firmita? Es para el autobús. El que no viene.', 'Llevo ciento doce. Ciento once son de mi bloque.'] },
    ],
    chats: [
      [[2, '¿Firma usted otra vez?'], [1, 'Ya van tres.'], [2, 'Con la otra mano.']],
      [[0, 'Aquí falta una fuente.'], [1, 'Y un banco.'], [0, '¿De sentarse o de dinero?'], [1, 'De sentarse. Del otro ya tengo.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.grove ? '¡El de la firma! Ha servido: han venido a medir. A medir otra cosa.' : any(c, ['¿Eres vecino? ¿No? ¿Quieres serlo? Hay un tercero libre.', 'Pasa, pasa, que cuantos más seamos, más parece que somos.']),
      replies: [
        { say: 'Firmo.', then: () => { c.memory.grove = 1; c.cheer(0.4); c.act(2, 'clap', 4); return 'Ciento trece. Nos falta el ciento catorce y que alguien lo lea.'; } },
        { say: 'Para la fuente, de mi parte.', cost: 5, then: () => { c.memory.grove = 1; c.cheer(0.6); c.act(null, 'clap', 4); return 'La primera gota ya la has puesto tú.'; } },
        no('Yo voy andando.', 'Todos vamos andando. De ahí la firma.'),
      ],
    }),
    incidents: [
      {
        id: 'firmas', note: 'En El Junquillo se han volado las firmas del autobús.', prompt: 'Ayudar a Zaira', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Las firmas! ¡Ciento doce firmas volando!', loud: true, does: 'handsup' }, { at: 6, who: 1, say: 'El único que llega puntual es el viento.', does: 'watch' }, { at: 14, who: 0, say: '¡La mía es la de las florecitas!', does: 'point' }],
        offer: (c) => ({ text: 'Si las pierdo, tengo que volver a subir al bloque siete. Sin ascensor.', replies: [
          { say: 'Voy a por ellas.', then: () => { c.memory.grove = 1; c.task({ steps: [{ ...c.world([4.5, 1]), label: 'Recoge los folios del paseo', hold: 1.6 }, { ...c.world([-4.5, -1.5]), label: 'Recoge los de los olivos', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Zaira' }], seconds: 80, who: 2, done: (k) => { k.earn(14); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Todas! Y una de más: «Pepe». No tenemos ningún Pepe. Toma, y gracias.'; }, fail: () => 'Faltan doce. Las del bloque siete, cómo no.' }); return 'Las que tengan huella de zapato también valen.'; } },
          { say: 'Hazlo por internet.', then: () => { c.memory.grove = 1; c.cheer(-0.1); c.say(1, '¿Y cómo firmo yo en eso?'); return 'Hay que registrarse. Con un código. Que llega por carta.'; } },
          { say: 'El autobús no va a venir.', then: () => { c.cheer(-0.4); c.act(0, 'fist', 4); return 'Eso dijeron de la acera, y mira: media acera.'; } },
        ] }),
        missed: (c) => c.say(2, 'Me quedan noventa. Digo que las otras iban en el autobús.', 'read'),
      },
    ],
  },
];
