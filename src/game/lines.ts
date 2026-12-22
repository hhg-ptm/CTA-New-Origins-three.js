/** Frases de la calle. Cortas, para leerlas al pasar. */
export const LINES = {
  greet: ['Buenas.', 'Hola, ¿qué tal?', 'Muy buenas.', 'Hasta luego.'],
  greetMorning: ['Buenos días.', 'Buen día tenga.'],
  greetEvening: ['Buenas tardes.', 'Qué tarde se ha quedado.'],
  greetNight: ['Buenas noches.', 'Ya es hora de recogerse.'],
  friend: ['¡Hombre, otra vez tú!', '¿Qué hay de nuevo?', '¡Dichosos los ojos!'],
  bump: ['¡Eh, mira por dónde vas!', 'Un poco de cuidado, ¿no?', '¡Que hay sitio de sobra!', 'Perdona tú, ¿eh?'],
  annoyed: ['¿Otra vez tú?', '¿Qué quieres?', 'Déjame en paz.', 'Tú y yo vamos a acabar mal.'],
  challenge: ['¿Quieres problemas?', '¡Ven aquí si te atreves!', '¡A mí no me toca nadie!'],
  winFight: ['¡Y no vuelvas!', 'Eso, lárgate.'],
  seeWeapon: ['¿Eso es de verdad?', 'Lleva un arma…', 'Mejor me voy por otro lado.', 'No quiero líos.'],
  confrontWeapon: ['Guarda eso, hombre.', '¿Adónde vas con eso?', 'Aquí hay niños, ¡guárdalo!'],
  aimed: ['¡No dispares!', '¡Por favor, no!', '¡Tranquilo, tranquilo!'],
  shots: ['¡Tiros!', '¡Al suelo!', '¡Corred!', '¡Está disparando!'],
  panic: ['¡Socorro!', '¡Ayuda!', '¡Que nos mata!'],
  violence: ['¡Oye, déjalo!', '¡Pero qué haces!', '¡Lo va a matar!'],
  call: ['Policía, por favor…', '¡Oiga, vengan rápido!', 'Sí, en la plaza, dense prisa.'],
  called: ['Ya vienen.', 'He avisado a la policía.'],
  film: ['Esto lo grabo.', 'No me lo creo.', 'Lo estoy grabando todo.'],
  body: ['¡Dios mío!', '¿Me oye? ¡Aguante!', '¡Una ambulancia!'],
  recognise: ['¡Es ese!', 'Ese es el de antes…', 'Otra vez él, vámonos.'],
  car: ['¡Animal!', '¡Que hay gente!', '¡Aprende a conducir!', '¡Casi me matas!'],
  phone: ['¿Dónde andas?', 'Sí, sí, ahora voy.', 'Luego te cuento.'],
  shopping: ['¿Cuánto es?', 'Venía a por un recambio.', 'Póngame lo de siempre.'],
  selling: ['Aquí tiene.', 'Se lo envuelvo.', '¿Algo más?'],
  provoked: ['¿Cómo has dicho?', '¿Eso me lo dices a la cara?', 'Repítelo si tienes valor.'],
  hurt: ['Qué falta de respeto…', 'No me hable así.', 'Déjeme tranquilo, por favor.'],
  robbed: ['¡Toma, toma, no me hagas nada!', '¡Es todo lo que llevo!', '¡Coge el dinero y vete!'],
  refuse: ['A mí no me robas tú.', '¡Ni un céntimo!', '¡Inténtalo!'],
  empty: ['¡Ya no me queda nada!'],
  traffic: ['¡Venga, hombre!', '¡Que tengo prisa!', '¿Pasas o no pasas?', '¡Apártate de ahí!', '¡Vaya atasco!'],
  carjacked: ['¡Mi coche!', '¡Ladrón! ¡Que me roban el coche!', '¡Ni se te ocurra!', '¡Toma, llévatelo, pero no me hagas nada!'],
  horn: ['¡Ya va, ya va!', '¡Menos pitar!', '¡Que no estoy sordo!'],
  bye: ['Bueno, me voy.', 'Luego nos vemos.', 'Venga, hasta luego.'],
  stormOff: ['¡Contigo no se puede hablar!', '¡Pues ahí te quedas!', '¡Se acabó!'],
  jog: ['Uf… uf…', 'Una vuelta más.'],
  warn: ['Anda con ojo, te está buscando la policía.', 'Yo que tú me quitaba de en medio.'],
  noIdea: ['Pues no sabría decirle.', 'No soy de aquí.'],
  // Lo que dice el jugador.
  playerGreet: ['Buenas.', '¿Qué tal?', 'Hola.'],
  playerAsk: ['Perdone, una pregunta.', 'Oiga, ¿me ayuda?'],
  playerProvoke: ['¿Y tú qué miras?', '¡Quita de en medio!', 'Vaya pinta que llevas.'],
  playerRob: ['¡La cartera, rápido!', '¡Dame lo que lleves!'],
  shop: ['Buenas. Usted dirá.', 'Mire sin compromiso.', '¿En qué puedo ayudarle?'],
} as const satisfies Record<string, readonly string[]>;

export type LineKind = keyof typeof LINES;

/** Conversaciones: cada una alterna quién habla. */
export const TALKS: readonly (readonly string[])[] = [
  ['¿Has visto cómo está el pan?', 'Por las nubes, hija.', 'Pues a mí me lo suben cada mes.', 'Habrá que amasarlo en casa.'],
  ['¿Viste el partido?', 'Ni me hables.', 'El árbitro, un desastre.', 'Siempre es el árbitro contigo.'],
  ['Mi hijo se va a estudiar fuera.', '¡Qué pena! ¿Y adónde?', 'A Salamanca, que está cerca.', 'Volverá los fines de semana, ya verás.'],
  ['Este calor no es normal.', 'Pues espera a agosto.', 'En esta piedra se fríe un huevo.', 'A la sombra, y con agua.'],
  ['¿Sabes quién ha vuelto al pueblo?', 'No me digas…', 'Pues sí, y con coche nuevo.', '¡Lo que faltaba!'],
  ['Han vuelto a cortar la calle.', '¿Otra obra?', 'La tercera este año.', 'Encontrarán otra vez algo romano.'],
  ['Dicen que van a abrir un bar aquí.', 'Ya era hora.', 'Con terraza y todo.', 'Pues ahí nos vemos.'],
  ['¿Te has fijado en las cigüeñas?', 'Este año han venido antes.', 'Y qué ruido hacen.', 'Peor es tu vecino, y no te quejas.'],
  ['He empezado a hacer pan.', '¿Y sale bueno?', 'Sale duro.', 'Entonces ya tienes piedra para la muralla.'],
  ['¿Vas a la feria?', 'Si no llueve.', 'Pues lleva paraguas.', 'Siempre tan alegre.'],
  ['Me han subido el alquiler.', '¿Otra vez?', 'Cien euros más.', 'Ni que viviéramos en un palacio.'],
  ['¿Qué lees ahora?', 'Una de crímenes.', '¿Y quién ha sido?', 'Voy por la mitad, ¡no me tientes!'],
  ['Anoche no pegué ojo.', '¿El calor?', 'El gato.', 'Pero si no tienes gato.', 'Pues eso es lo raro.'],
  ['¿Tú crees que esto lo hicieron a mano?', 'A mano y sin prisa.', 'Ahora tardan igual.', 'Pero sale peor.'],
  ['Mi hermana se ha apuntado al coro.', '¿Y canta bien?', 'Canta fuerte.', 'Algo es algo.'],
  ['¿Qué tal tu madre?', 'Mejor, ya sale a andar.', 'Dale un beso de mi parte.', 'Se lo doy, descuida.'],
];

export const TALKS_AFTER: readonly (readonly string[])[] = [
  ['¿Has oído los tiros?', '¡Cómo no los voy a oír!', 'Yo me he metido en el portal.', 'Esto antes no pasaba.'],
  ['¿Tú has visto lo que ha pasado?', 'Todo. Estoy temblando.', '¿Le has visto la cara?', 'Sí, y no se me olvida.'],
];

/** Discusiones: se dicen a voces y acaban mal. */
export const QUARRELS: readonly (readonly string[])[] = [
  ['¡Me debes veinte euros!', '¿Yo? ¡Ni hablar!', '¡Desde Navidad!', '¡Eso ya te lo pagué!'],
  ['¡Has vuelto a aparcar en mi puerta!', '¡La calle es de todos!', '¡Pues llamo a la grúa!', '¡Llama, llama!'],
  ['¡Tu perro no me deja dormir!', '¡Si no tengo perro!', '¿Y quién ladra?', '¡Tú, ahora mismo!'],
];

/** Respuestas a «¿qué hora es?» y rumores para quien pregunta más de una vez. */
export const RUMOURS: readonly string[] = [
  'Dicen que en la casa de abajo guardan algo que no deberían.',
  'La policía hace la ronda por la calle de arriba.',
  'Por la noche esto se queda vacío.',
  'El armero solo vende con licencia, no lo intente.',
];
