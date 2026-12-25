import type { CornerDef } from '../../game/corners';
import { any, FACING, no, quiz } from './rincon';

/** Rincones de la Montaña y de las cocheras: los que suben a pie, los que suben en bicicleta y el relevo de los conductores. */
export const MONTE: readonly CornerDef[] = [
  {
    id: 'cumbre', name: 'Los que suben a la Montaña', hint: 'En el mirador de la Montaña se discute qué se ve desde allí. Se ve todo, pero se discute.', x: 2269.5, z: 785.5, angle: -1.1, hours: [[9, 13.5], [18, 22.5]], chance: 0.85, set: 'mochilas',
    cast: [
      { name: 'Candelas', title: 'sube a pie cada domingo desde hace cuarenta años', female: true, elder: true, look: { hair: 0xc9c4bc, hairStyle: 'bun', shirt: 0x4a5f8a }, at: [0, -1.3], turn: 0, does: ['point', 'hips', 'stretch'], lines: ['Yo antes subía en cuarenta minutos. Ahora también, pero llego al día siguiente.', 'Desde aquí se ve mi casa. Me he dejado la luz encendida.'] },
      { name: 'Ventura', title: 'su nieto, que quería venir en coche', look: { hairStyle: 'curly', hair: 0x2a1d14, shirt: 0xd8d2c4 }, at: [1.6, 0.4], turn: -0.9, does: ['phone', 'photo', 'stretch'], lines: ['Tengo flato en sitios que no sabía que tenía.', 'Con zum se ve la plaza. Y sin zum, el infarto.'] },
      { name: 'Ingrid', title: 'peregrina sueca que se ha pasado de Santiago', female: true, look: { skin: 0xf0cdb4, hair: 0xe0c48a, hairStyle: 'ponytail', shirt: 0x8a3f3a }, at: [-1.6, 0.4], turn: 0.9, does: ['photo', 'drink', 'read'], lines: ['En mi pueblo la montaña más alta es una rotonda.', '¿Esto es Santiago? Lo pregunto en todas las cuestas.'] },
    ],
    chats: [
      [[1, '¿Y aquel edificio grande?'], [0, 'El hospital.'], [1, '¿Nos pilla de camino?']],
      [[2, '¿Cuánto falta para Santiago?'], [0, 'Seiscientos kilómetros.'], [2, 'Entonces me siento un poco.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.view ? '¡El de las vistas! Ven, que hoy está limpio y se ve hasta lo que debo.' : any(c, ['Ponte aquí, que desde aquí se ve mejor. Ahí no. Aquí.', 'Tú que tienes buena vista: ¿aquello es Bujaco o una grúa?']),
      replies: [
        { say: 'Preguntadme lo que queráis de la Montaña.', then: (k) => quiz(k, 'Pues a ver: ¿cuándo baja la Virgen a la ciudad?', 'En primavera, para el novenario.', ['En Nochebuena, a cenar.', 'Cuando hay partido.'], (s) => { s.memory.view = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return '¡De aquí de toda la vida! Toma, para una vela o para un helado. Lo que veas.'; }, (s) => { s.cheer(0.1); return 'Anda, baja y vuelve a subir. A ver si con el aire se te aclara.'; }) },
        { say: 'Agua fresca para los tres.', cost: 4, then: () => { c.memory.view = 1; c.cheer(0.6); c.act(null, 'drink', 5); return 'Dios te lo pague. Y si no te lo paga, te lo agradece mi nieto.'; } },
        no('He subido en coche.', 'Ya se nota. No jadeas y no tienes nada que contar.'),
      ],
    }),
    incidents: [
      {
        id: 'sombrero', note: 'En el mirador de la Montaña el viento se ha llevado un sombrero con historia.', prompt: 'Ayudar con el sombrero', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡Mi sombrero! ¡Vuela hacia Portugal!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'Aquí el aire no pide permiso, hija.', does: 'hips' }, { at: 14, who: 1, say: 'Lo veo. Lo veo y no pienso ir.', does: 'point' }],
        offer: (c) => ({ text: 'Lleva conmigo dos mil kilómetros y ha dado un bote por la explanada. ¿Me ayudas?', replies: [
          { say: 'Voy a por él.', then: () => { c.memory.view = 1; c.task({ steps: [{ ...c.world([3.6, 2.4]), label: 'Busca entre los coches', hold: 1.6 }, { ...c.world([-3.4, 2.6]), label: 'Mira junto a la tapia', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Ingrid' }], seconds: 80, who: 2, done: (k) => { k.earn(15); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Mi sombrero! Y con una piña dentro. La piña te la regalo, con esto.'; }, fail: () => 'Ha cruzado la frontera. Que le vaya bien.' }); return 'Es de paja y tiene una concha. La concha pesa poco.'; } },
          { say: 'Ese ya va por Badajoz.', then: () => { c.memory.view = 1; c.cheer(0.2); c.say(0, 'Mejor. Allí hace más sol.'); return 'Entonces me espera en el camino. Qué listo.'; } },
          { say: 'Era feo.', then: () => { c.cheer(-0.4); c.act(2, 'hips', 4); return 'Era de mi madre. Y era feo, sí. Pero eso lo digo yo.'; } },
        ] }),
        missed: (c) => c.say(2, 'Se ha ido. Le he dicho adiós en sueco, que es más corto.', 'wave'),
      },
    ],
  },
  {
    id: 'puerto', name: 'El puerto de la Montaña', hint: 'Arriba del todo de la Montaña hay unos ciclistas recuperando el aire. Lo van encontrando.', x: 2350.5, z: 902.5, angle: FACING, hours: [[8.5, 13], [17, 20.5]], chance: 0.75,
    cast: [
      { name: 'Saturio', title: 'jubilado con piernas de bronce', elder: true, look: { hair: 0xd8d4cc, hairStyle: 'cropped', shirt: 0xd8452a, shortSleeves: true }, at: [0, -1.3], turn: 0, does: ['stretch', 'hips', 'drink'], lines: ['Tres veces he subido hoy. La cuarta, por gusto.', 'El secreto es no mirar arriba. Ni abajo. Ni la bici.'] },
      { name: 'Marcial', title: 'estrena bicicleta y se arrepiente', look: { beardStyle: 'full', hair: 0x3a2618, hairStyle: 'short', shirt: 0x2f6fb0, shortSleeves: true }, at: [1.6, 0.4], turn: -0.9, does: ['kneel', 'mourn', 'drink'], lines: ['La bici pesa siete kilos. Yo, los demás.', 'En la horquilla he visto a mi abuela. Me decía que frenara.'] },
      { name: 'Nieves', title: 'lleva los tiempos y la mala leche', female: true, look: { hair: 0x6a3a22, hairStyle: 'ponytail', shirt: 0xe0c23a, shortSleeves: true }, at: [-1.6, 0.4], turn: 0.9, does: ['watch', 'read', 'clap'], lines: ['Nueve minutos cuarenta. Una señora con la compra ha hecho nueve treinta.', 'No es un puerto. Es una cuesta con pretensiones.'] },
    ],
    chats: [
      [[1, '¿Cuánto he tardado?'], [2, '¿Contando las fotos?'], [1, 'Sin contar las fotos.'], [2, 'Entonces no has subido.']],
      [[0, 'Bajamos y otra.'], [1, 'Bajad vosotros. Yo ya vivo aquí.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.climb ? '¡Hombre, el gregario! Hoy no hace falta que empujes. Todavía.' : any(c, ['¿Subes o bajas? Si subes, siéntate. Si bajas, frena.', 'No nos hables muy seguido, que contestar gasta.']),
      replies: [
        { say: '¿Os cronometro la siguiente?', then: (k) => quiz(k, 'Primero, lo básico: ¿qué se hace antes de una horquilla?', 'Frenar antes y soltar dentro.', ['Cerrar los ojos.', 'Tocar el timbre muy fuerte.'], (s) => { s.memory.climb = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return 'Este sabe. Toma, la prima de montaña.'; }, (s) => { s.cheer(0.1); return 'A Marcial le funcionó. Mira cómo está Marcial.'; }) },
        { say: 'Unas barritas para todos.', cost: 5, then: () => { c.memory.climb = 1; c.cheer(0.5); c.act(1, 'clap', 4); return 'Saben a cartón con azúcar. Las mejores de mi vida.'; } },
        no('Prefiero el motor.', 'Y las cuestas a ti también te prefieren así.'),
      ],
    }),
    incidents: [
      {
        id: 'cadena', note: 'En lo alto de la Montaña hay una bicicleta en huelga y un ciclista en duelo.', prompt: 'Ayudar con la cadena', seconds: 36, who: 1,
        beats: [{ at: 0, who: 1, say: '¡La cadena! ¡Se ha partido la cadena!', loud: true, does: 'mourn' }, { at: 6, who: 2, say: 'Se ha partido de risa.', does: 'hips' }, { at: 14, who: 0, say: 'Yo una vez la até con un cordón. Llegué a Trujillo.', does: 'point' }],
        offer: (c) => ({ text: 'Se me han caído dos eslabones por el aparcamiento. ¿Me los buscas? Yo no puedo agacharme.', replies: [
          { say: 'Los busco.', then: () => { c.memory.climb = 1; c.task({ steps: [{ ...c.world([3.4, 1.6]), label: 'Busca el primer eslabón', hold: 1.6 }, { ...c.world([-3.4, 1.6]), label: 'Busca el segundo', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Marcial' }], seconds: 80, who: 1, done: (k) => { k.earn(16); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Rueda! No sé si alegrarme. Toma, y gracias. Creo.'; }, fail: () => 'Bajo andando. Con la bici al hombro. Que suba ella mañana.' }); return 'Son pequeños, negros y tienen la culpa de todo.'; } },
          { say: 'Cuesta abajo no hace falta.', then: () => { c.memory.climb = 1; c.cheer(0.4); c.say(2, 'Es lo más sensato que se ha dicho hoy.'); return 'Tienes razón. Tú sí que entiendes de ciclismo.'; } },
          { say: 'Véndela.', then: () => { c.cheer(-0.4); c.act(1, 'fist', 4); return 'La estrené a las nueve. Dame hasta las doce.'; } },
        ] }),
        missed: (c) => c.say(1, 'La he enterrado con la mirada. Llamo a un taxi.', 'call'),
      },
    ],
  },
  {
    id: 'relevo', name: 'El relevo de las cocheras', hint: 'De noche, en las cocheras de la Hispanidad, se cuenta la jornada parada por parada.', x: -207.5, z: 1099, angle: FACING, hours: [[22.6, 26], [5.2, 7]], chance: 0.9, set: 'tertulia',
    cast: [
      { name: 'Quini', title: 'conductor, treinta años en la misma línea', look: { hair: 0x8a8278, hairStyle: 'short', beardStyle: 'moustache', shirt: 0xe8e6de, vest: 0x2f5f4a }, at: [0, -1.3], turn: 0, does: ['drink', 'talk', 'point'], lines: ['Hoy me han preguntado si paraba en la parada. Le he dicho que a veces.', 'Me sé la línea con los ojos cerrados. No se lo digas al jefe.'] },
      { name: 'Casimira', title: 'mecánica del turno de noche', female: true, look: { hair: 0x1f1612, hairStyle: 'bun', shirt: 0x3a4a5c, vest: 0xd8c23a, reflective: true }, at: [1.6, 0.4], turn: -0.9, does: ['wipe', 'hips', 'scratch'], lines: ['Si suena, es que anda. El que no suena es el que me preocupa.', 'Me traen los autobuses como si volvieran de la guerra. Vuelven del mercado franco.'] },
      { name: 'Fermina', title: 'limpia los autobuses y guarda lo que aparece', female: true, elder: true, look: { hair: 0xa85a32, hairStyle: 'short', shirt: 0x5a8fae }, at: [-1.6, 0.4], turn: 0.9, does: ['sweep', 'talk', 'clap'], lines: ['Hoy: tres paraguas, un zapato y una dentadura. La dentadura no es la primera.', 'La gente se deja de todo menos el asiento limpio.'] },
    ],
    chats: [
      [[2, 'Me he encontrado un loro.'], [0, '¿Vivo?'], [2, 'De peluche. Pero me miraba.']],
      [[1, '¿Quién ha roto el retrovisor?'], [0, 'La esquina de siempre.'], [1, 'Pues habrá que cambiar la esquina.']],
    ],
    talk: (c, seat) => ({
      who: seat, text: c.memory.shift ? '¡El de la casa! Hay café. Está de esta mañana, pero hay.' : any(c, ['¿Has perdido algo o has perdido el último? El último ya pasó.', 'Aquí no se puede estar. Pero ya que estás, siéntate.']),
      replies: [
        { say: 'He perdido el último autobús.', then: (k) => quiz(k, 'Como todos. A ver si aprendes: ¿a qué hora acaba el servicio?', 'A las once de la noche.', ['Cuando se cansa el conductor.', 'A medianoche, como en los cuentos.'], (s) => { s.memory.shift = 1; s.cheer(0.6); s.earn(10); s.act(null, 'clap', 4); return 'Eso es. Toma, para el taxi. Y no digas que te lo hemos dado nosotros.'; }, (s) => { s.cheer(0.1); return 'Por eso lo pierdes.'; }) },
        { say: 'Traigo churros.', cost: 5, then: () => { c.memory.shift = 1; c.cheer(0.6); c.act(null, 'clap', 4); return 'Te hacemos fijo. Con trienios.'; } },
        no('Me he confundido de puerta.', 'La gente se confunde mucho por aquí. Sobre todo de noche.'),
      ],
    }),
    incidents: [
      {
        id: 'perdido', note: 'En las cocheras buscan una maleta olvidada antes de que cierren.', prompt: 'Ayudar con la maleta', seconds: 36, who: 2,
        beats: [{ at: 0, who: 2, say: '¡La maleta! ¡El señor viene a por la maleta y no está!', loud: true, does: 'handsup' }, { at: 6, who: 0, say: 'En mi autobús no quedó nada. Bueno, el loro.', does: 'scratch' }, { at: 14, who: 1, say: 'Yo he visto una. O era una batería.', does: 'point' }],
        offer: (c) => ({ text: 'Es marrón y la dejé por el patio. Yo tengo cuatro autobuses por fregar. ¿Me la buscas?', replies: [
          { say: 'La busco.', then: () => { c.memory.shift = 1; c.task({ steps: [{ ...c.world([3.4, 2.2]), label: 'Mira entre las plazas', hold: 1.6 }, { ...c.world([-3.2, 2.4]), label: 'Mira junto al taller', hold: 1.6 }, { ...c.world([0, 2.2]), label: 'Vuelve con Fermina' }], seconds: 80, who: 2, done: (k) => { k.earn(18); k.cheer(0.5); k.act(null, 'clap', 4); return '¡Esa! Pesa como un muerto. No la abras, por si acaso. Toma, por las molestias.'; }, fail: () => 'Ha venido el señor. Le hemos dado el loro. Tan contento.' }); return 'Mira detrás de todo. Detrás de todo es donde están las cosas.'; } },
          { say: 'Dadle el loro.', then: () => { c.memory.shift = 1; c.cheer(0.4); c.say(0, 'Yo lo firmo.'); return 'Mira, no es mala idea. Con un lazo, parece un premio.'; } },
          { say: 'Haberla cuidado él.', then: () => { c.cheer(-0.4); c.act(2, 'hips', 4); return 'Setenta y nueve años tiene. A ver tú a esa edad qué pierdes.'; } },
        ] }),
        missed: (c) => c.say(2, 'Estaba debajo de mi abrigo. No digáis nada.', 'scratch'),
      },
    ],
  },
];
