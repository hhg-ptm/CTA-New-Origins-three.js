/** Portadas de las webs del móvil: lo que se lee antes de entrar. Todo inventado. */

export interface Cover {
  /** Marca, partida en dos para darle dos colores; el espacio va en la primera. */
  brand: readonly [string, string];
  /** Lema bajo la marca. */
  claim: string;
  /** Titular de la ilustración y su botón. */
  headline: string;
  lead: string;
  cta: string;
  /** Nombre de la sección principal en el menú. */
  main: string;
  /** Otras pestañas: cada una abre una página corta. */
  tabs: readonly { name: string; title: string; lines: readonly string[] }[];
  /** Tres razones, cada una con su cifra o su palabra. */
  boasts: readonly (readonly [string, string])[];
  reviews: readonly { text: string; who: string; stars: number }[];
  small: string;
}

export const COVERS: Readonly<Record<string, Cover>> = {
  travel: {
    brand: ['Vuela Barato ', 'y Mal'], claim: 'Tu equipaje llega. Tú, ya veremos.', headline: '¡Escápate antes de que lo piensen dos veces!', lead: 'Ida, vuelta y un disgusto desde 22 €', cta: 'Ver destinos', main: 'Destinos',
    tabs: [
      { name: 'Equipaje', title: 'Política de equipaje', lines: ['Se admite un bolso, siempre que quepa dentro de otro bolso.', 'El abrigo cuenta como maleta. El bigote, según el comandante.', 'Los bocadillos viajan gratis si se comparten con la tripulación.'] },
      { name: 'Nuestra flota', title: 'Nuestra flota', lines: ['Tenemos un avión. Se llama Paquita.', 'Paquita pasó la revisión. No diremos cuál, ni cuándo.', 'Los martes Paquita descansa y el viaje se hace en furgoneta.'] },
      { name: 'Reclamar', title: 'Atención al viajero', lines: ['Todos nuestros operadores están ocupados. Es uno, y está comiendo.', 'Tiempo de espera aproximado: dos veranos.'] },
    ],
    boasts: [['1', 'avión, casi entero'], ['0', 'maletas perdidas esta mañana'], ['98 %', 'de aterrizajes en el sitio']],
    reviews: [{ text: 'Pagué por Lisboa y vi Badajoz. Muy bonito, oye.', who: 'Chema, 41', stars: 3 }, { text: 'El asiento se reclinaba. Todos a la vez.', who: 'Una de la fila 12', stars: 2 }],
    small: 'Vuela Barato y Mal no se hace responsable de Vuela Barato y Mal.',
  },
  dates: {
    brand: ['arrejunta', 'os'], claim: 'Porque la cama es grande y el invierno, largo.', headline: 'Alguien te espera. Sentado, por si acaso.', lead: '3 de cada 10 parejas siguen hablándose', cta: 'Empezar a mirar', main: 'Conocer gente',
    tabs: [
      { name: 'Parejas felices', title: 'Se conocieron aquí', lines: ['Loli y Fermín. Primera cita: la cola del pan. Llevan dos años y todavía no les ha tocado.', 'Rosa y Rosa. Se escribieron por error. No lo han corregido.', 'Paco. Está encantado consigo mismo.'] },
      { name: 'Consejos', title: 'Consejos para la primera cita', lines: ['No lleves a tu madre. Si la llevas, que pague ella.', 'Pregunta cosas. «¿Te vas a comer eso?» también vale.', 'Si dice que es muy de campo, pregunta de qué campo.'] },
      { name: 'Oro', title: 'Arrejuntaos Oro', lines: ['Con la cuenta Oro sabrás quién te ha dicho que no. Y por qué. Con ejemplos.', 'No la recomendamos.'] },
    ],
    boasts: [['214', 'solteros a la redonda'], ['3', 'con coche'], ['1', 'con aparcamiento']],
    reviews: [{ text: 'Buscaba el amor y encontré fontanero. Salí ganando.', who: 'Mari Cruz, 52', stars: 5 }, { text: 'Me salió mi ex. Dos veces.', who: 'Toni, 29', stars: 1 }],
    small: 'Solo para mayores de 18. Las fotos son de antes de la mudanza.',
  },
  cheeky: {
    brand: ['PICARDÍAS ', '+18'], claim: 'Lo verás todo. Todo tapado.', headline: 'Esta noche, en bata y sin prisa', lead: 'Radiadores a tope. Ventanas empañadas.', cta: 'Entrar, que tengo edad', main: 'Lo más caliente',
    tabs: [
      { name: 'Categorías', title: 'Categorías', lines: ['Fontaneros que sí vienen (3)', 'Calefacción central (128)', 'Vecinas que riegan las plantas (41)', 'Señores en camiseta interior (906)', 'Croquetas recién hechas (vetado por exceso de visitas)'] },
      { name: 'En directo', title: 'Cámaras en directo', lines: ['Cámara 1: una olla a punto de hervir.', 'Cámara 2: Candela, buscando las gafas. Las lleva puestas.', 'Cámara 3: sin señal, pero con mucha tensión.'] },
      { name: 'Borrar huellas', title: 'Borrar el historial', lines: ['Hecho. Nadie sabrá que has estado aquí.', 'Se lo hemos contado solo a tu operadora, a tu banco y a tu cuñado.'] },
    ],
    boasts: [['37°', 'de media en la portada'], ['0', 'piel a la vista'], ['24 h', 'de sofoco']],
    reviews: [{ text: 'Entré por las fotos y me quedé por la receta de lentejas.', who: 'anónimo_de_Trujillo', stars: 5 }, { text: 'Mi mujer dice que quién es Candela.', who: 'Ya no tan anónimo', stars: 4 }],
    small: 'Todas las personas de esta web son adultas y están muy abrigadas.',
  },
  jokes: {
    brand: ['LA ', 'GUASA'], claim: 'Humor de proximidad, sin gluten y sin gracia.', headline: '¡Pasen y suspiren!', lead: 'Más de 12 chistes. Bueno, 12.', cta: 'Cuéntame uno', main: 'Chistes',
    tabs: [
      { name: 'Cartelera', title: 'Esta semana en el Teatrillo', lines: ['Jueves: «Mi suegra y otros fenómenos meteorológicos».', 'Viernes: el mismo, pero con luz.', 'Sábado: micrófono abierto. Y bar también.'] },
      { name: 'Envía el tuyo', title: 'Envía tu chiste', lines: ['Los leemos todos en la oficina, en silencio.', 'Si alguien se ríe, lo despedimos por favoritismo.'] },
      { name: 'Devoluciones', title: 'Devoluciones', lines: ['Las risas no se devuelven. Las lágrimas tampoco.'] },
    ],
    boasts: [['12', 'chistes'], ['4', 'con final'], ['1', 'bueno (escondido)']],
    reviews: [{ text: 'Me reí tanto que casi sonrío.', who: 'Encarna, crítica teatral', stars: 3 }, { text: 'Se lo conté a mi jefe. Busco trabajo.', who: 'Víctor', stars: 5 }],
    small: 'Ningún cuñado ha sufrido daños durante la redacción de estos chistes.',
  },
  videos: {
    brand: ['mira ', 'ESTO'], claim: 'Solo uno más y a dormir.', headline: 'Lo que está viendo todo el mundo en el trabajo', lead: 'Recomendado para ti, porque nos lo ha dicho tu micrófono', cta: 'Seguir mirando', main: 'Vídeos',
    tabs: [
      { name: 'Tendencias', title: 'Tendencias', lines: ['1. Señor discute con una paloma (parte 9)', '2. Probando sillas del bar hasta que me echen', '3. Abro una lata de sardinas en cámara lenta', '4. Mi abuela reacciona a mi peinado'] },
      { name: 'Canales', title: 'Canales que quizá te suenen', lines: ['NidoTV: pájaros, silencio y más silencio.', 'Tomasa cocina: remover como forma de vida.', 'Retos Absurdos: ya le hemos avisado.'] },
      { name: 'Subir', title: 'Sube tu vídeo', lines: ['Formatos admitidos: torcido, vertical y con el dedo delante.', 'Si tu vídeo se ve bien, revísalo. Algo has hecho mal.'] },
    ],
    boasts: [['8 h', 'de media por visita'], ['1', 'reunión perdida'], ['3', 'gatos por minuto']],
    reviews: [{ text: 'Entré a ver cómo se cambia un enchufe. Eso fue en marzo.', who: 'A oscuras', stars: 5 }, { text: 'El anuncio era lo mejor.', who: 'saltar_en_5', stars: 4 }],
    small: '¿Sigues ahí? Nosotros sí.',
  },
  news: {
    brand: ['El Adarve ', 'Digital'], claim: 'Decano de la prensa recién fundada', headline: '', lead: '', cta: 'Leer la edición completa', main: 'Portada',
    tabs: [
      { name: 'Opinión', title: 'Opinión: «Antes se aparcaba»', lines: ['Hubo un tiempo en que uno llegaba, paraba el coche y se bajaba. Los jóvenes no lo creerán.', 'Hoy se dan vueltas. Se conoce gente. Se forman familias enteras buscando un hueco.', 'Firma: Un señor desde su coche.'] },
      { name: 'Esquelas', title: 'Esquelas', lines: ['La zona azul gratuita, tras larga enfermedad.', 'El bar de la esquina, que ahora es otro bar.'] },
      { name: 'Pasatiempos', title: 'Pasatiempos', lines: ['Encuentre las siete diferencias entre el pleno de ayer y el de 1998.', 'Solución: las corbatas.'] },
    ],
    boasts: [['3', 'periodistas'], ['2', 'sillas'], ['1', 'exclusiva al mes']],
    reviews: [{ text: 'Lo leo para saber qué ha hecho mi hijo.', who: 'Una madre', stars: 4 }, { text: 'Antes envolvía mejor el pescado.', who: 'Pescadería Loli', stars: 2 }],
    small: 'Rectificación: ayer dijimos que hoy llovería. Hoy decimos que ayer nos equivocamos.',
  },
  used: {
    brand: ['EL ', 'RASTRILLO'], claim: 'Un solo dueño. Muchos conductores.', headline: 'Compramos tu coche como esté y donde esté', lead: 'Sin preguntas. En serio, mejor no preguntes.', cta: 'Tasar mi coche', main: 'Vender',
    tabs: [
      { name: 'Chollos', title: 'Chollos de la semana', lines: ['Furgoneta con carácter. No arranca con gente que no le gusta.', 'Moto de reparto, 40 000 km. Huele a pizza de verdad.', 'Medio coche. La otra mitad se negocia aparte.', '(Lo de comprar es en los concesionarios. Aquí solo compramos nosotros.)'] },
      { name: 'Cómo va', title: 'Cómo funciona', lines: ['Uno: dices qué coche tienes.', 'Dos: decimos un precio y te ofendes.', 'Tres: aceptas y vamos a por él.'] },
      { name: 'Garantía', title: 'Garantía', lines: ['Todos nuestros coches tienen garantía de haber sido coches.'] },
    ],
    boasts: [['5 min', 'de tasación'], ['0', 'preguntas'], ['¿?', 'kilómetros reales']],
    reviews: [{ text: 'Me dieron menos de lo que valía y más de lo que esperaba.', who: 'Julián', stars: 4 }, { text: 'Lo he visto pasar por mi calle. Me ha pitado.', who: 'El antiguo dueño', stars: 3 }],
    small: 'Si el coche no es tuyo, nosotros tampoco somos nosotros.',
  },
  council: {
    brand: ['Ayuntamiento ', 'Sede electrónica'], claim: 'Más cerca de usted, a partir de las 9:00', headline: 'Ahora puede hacer la misma cola desde casa', lead: 'Su turno: C-418. Atendemos: A-003.', cta: 'Mi carpeta ciudadana', main: 'Mi carpeta',
    tabs: [
      { name: 'Trámites', title: 'Trámites más solicitados', lines: ['Solicitud de solicitud (modelo 1-A).', 'Certificado de haber pedido un certificado.', 'Queja por ruido, por falta de ruido y por el tono de esta página.', 'Permiso para mover una maceta en el casco histórico: de 6 a 14 meses.'] },
      { name: 'Avisos', title: 'Tablón de avisos', lines: ['La página estará en mantenimiento mientras esté abierta.', 'Se ha encontrado un paraguas en el pleno. Se admite a trámite.'] },
      { name: 'Accesibilidad', title: 'Accesibilidad', lines: ['Esta web se puede consultar de pie, sentado o resignado.'] },
    ],
    boasts: [['415', 'personas delante'], ['1', 'ventanilla abierta'], ['11:00', 'hora del café']],
    reviews: [{ text: 'Fui a por un papel y salí con otro.', who: 'Expediente 2231', stars: 3 }, { text: 'Muy amables. Me dijeron que no con mucho cariño.', who: 'Expediente 2232', stars: 4 }],
    small: 'Para firmar este pie de página necesita un certificado que se pide en este pie de página.',
  },
  history: {
    brand: ['Piedra ', 'Vieja'], claim: 'Dos mil años de historia y ni un ascensor', headline: 'Aquí ya había atasco con los romanos', lead: 'Almohades, linajes, torres y mucha cuesta', cta: 'Empezar el paseo', main: 'La historia',
    tabs: [
      { name: 'Personajes', title: 'Gente de piedra', lines: ['Alfonso IX tomó la ciudad en 1229. Tiene rotonda propia, que hoy es más difícil.', 'El Brocense enseñaba gramática y discutía con todo el mundo. Un adelantado.', 'Leoncia voceó periódicos durante décadas. En bronce, sigue sin rebajar el precio.'] },
      { name: 'Leyendas', title: 'Leyendas', lines: ['Cuentan que una princesa abrió la muralla por amor y acabó convertida en gallina con sus polluelos de oro.', 'Salen una noche al año. Si las ves, no digas nada: hay cola.'] },
      { name: 'La visita', title: 'Preparar la visita', lines: ['Calzado plano. Agua. Más agua.', 'El plano sirve de abanico; para orientarse, menos.'] },
    ],
    boasts: [['1986', 'Patrimonio de la Humanidad'], ['s. XII', 'la muralla'], ['∞', 'adoquines']],
    reviews: [{ text: 'Me perdí tres veces y las tres mereció la pena.', who: 'Turista de Burgos', stars: 5 }, { text: 'Mucha piedra.', who: 'Turista de otro sitio', stars: 4 }],
    small: 'Las piedras de esta web son originales. No las toque.',
  },
  recipes: {
    brand: ['La Olla ', 'de Tomasa'], claim: 'Se echa lo que admita', headline: 'Hoy toca cuchara. Mañana también.', lead: 'Recetas de siempre, sin espuma y sin tonterías', cta: 'A la cocina', main: 'Recetas',
    tabs: [
      { name: 'Medidas', title: 'Tabla de medidas de Tomasa', lines: ['Un chorrito: hasta que te mire mal el médico.', 'Una pizca: lo que coge una mano generosa.', 'A fuego lento: el tiempo de llamar a tu hermana.', 'Está hecho: cuando huele a que está hecho.'] },
      { name: 'Consultorio', title: 'Pregúntale a Tomasa', lines: ['—¿Puedo cambiar el aceite por mantequilla?', '—Puedes cambiar de receta.', '—¿Y si no tengo pimentón?', '—Pues sal a la calle y grita.'] },
      { name: 'La tienda', title: 'Delantales y cazuelas', lines: ['Agotado. Se lo llevó todo el cuñado de Tomasa.'] },
    ],
    boasts: [['4', 'generaciones'], ['1', 'cazuela'], ['0', 'balanzas']],
    reviews: [{ text: 'Repetí. Repetí. Repetí.', who: 'Uno de Casar', stars: 5 }, { text: 'Puse media cabeza de ajos y Tomasa me escribió para regañarme.', who: 'Nuria', stars: 5 }],
    small: 'No nos hacemos responsables del pantalón.',
  },
  weather: {
    brand: ['¿Qué tiempo ', 'hace?'], claim: 'Hemos mirado nosotros', headline: '', lead: '', cta: 'Ver las próximas horas', main: 'Previsión',
    tabs: [
      { name: 'Alertas', title: 'Alertas activas', lines: ['Aviso naranja por asientos de coche al sol.', 'Aviso amarillo por señoras con abanico a gran velocidad.'] },
      { name: 'Polen', title: 'Nivel de polen', lines: ['Olivo: sí. Encina: también. Todo lo demás: también.', 'Consejo del día: no respire.'] },
      { name: 'Refranes', title: 'Previsión tradicional', lines: ['«Cielo empedrado, suelo mojado.» Fiabilidad: 51 %.', '«A Tomasa le duele la rodilla.» Fiabilidad: 97 %.'] },
    ],
    boasts: [['97 %', 'la rodilla de Tomasa'], ['12', 'nubes en plantilla'], ['1', 'ventana']],
    reviews: [{ text: 'Dijo que haría calor y lo hizo. Brujería.', who: 'Un guiri', stars: 5 }],
    small: 'Fuente: un señor asomado al balcón.',
  },
  storks: {
    brand: ['Cigüeñas ', 'en directo'], claim: 'Naturaleza a la velocidad de la naturaleza', headline: 'EN DIRECTO · Torre de las cigüeñas', lead: 'Audio: crotoreo y una moto', cta: 'Abrir la cámara grande', main: 'La cámara',
    tabs: [
      { name: 'Los inquilinos', title: 'Conoce a la familia', lines: ['Bartola: lleva las reformas del nido. Nunca está contenta.', 'Zancas: trae palos. No los que le piden.', 'El pequeño: opina de todo desde ayer.'] },
      { name: 'Diario', title: 'Diario del nido', lines: ['Lunes: nada. Martes: un palo. Miércoles: han quitado el palo.', 'Jueves: visita de una paloma. Tensión.', 'Viernes: el palo ha vuelto.'] },
      { name: 'Apadrina', title: 'Apadrina un palo', lines: ['Con tu ayuda, el nido llegará a los 500 kilos y habrá que llamar a alguien.'] },
    ],
    boasts: [['340 kg', 'de nido'], ['2', 'cigüeñas'], ['0', 'alquiler']],
    reviews: [{ text: 'Se movió una pata. Lloré.', who: 'paciencia_infinita', stars: 5 }, { text: 'Me gustaba más la temporada pasada.', who: 'tejados_y_mas', stars: 3 }],
    small: 'Ninguna cigüeña ha firmado nada.',
  },
  stars: {
    brand: ['Astros ', 'de Barrio'], claim: 'Los planetas, vistos desde el tendedero', headline: 'Tu destino está escrito. Con mala letra.', lead: 'Maestra Purificación, vidente y modista', cta: 'Consultar mi signo', main: 'Horóscopo',
    tabs: [
      { name: 'Cartas', title: 'Tirada de cartas', lines: ['Ha salido el Siete de Bastos: alguien te va a pedir un favor con una mudanza.', 'Ha salido la Sota de Oros: es la vecina, que qué hay de lo suyo.', 'Ha salido el dos de copas. Vaya. Hay que barajar mejor.'] },
      { name: 'Compatibilidad', title: 'Compatibilidad de signos', lines: ['Aries y Libra: bien, si no hacen la compra juntos.', 'Tauro y Tauro: hace falta un sofá más grande.', 'Géminis: compatible consigo mismo, a ratos.'] },
      { name: 'Amuletos', title: 'Amuletos', lines: ['Ristra de ajos bendecida: agotada, la usamos para cenar.', 'Piedra de la suerte: es una piedra.'] },
    ],
    boasts: [['82 %', 'de aciertos, a posteriori'], ['12', 'signos'], ['1', 'bola, algo rayada']],
    reviews: [{ text: 'Me dijo que perdería algo y perdí 20 €. Los que cobra.', who: 'Escorpio, 33', stars: 4 }, { text: 'Me arregló el futuro y el bajo del pantalón.', who: 'Piscis, 60', stars: 5 }],
    small: 'El futuro puede variar sin previo aviso.',
  },
  quiz: {
    brand: ['¿Cuánto ', 'sabes?'], claim: 'El concurso que se juega en zapatillas', headline: 'Seis preguntas te separan de la nada', lead: 'Hoy en juego: el orgullo', cta: '¡Jugar!', main: 'El concurso',
    tabs: [
      { name: 'Récords', title: 'Tabla de récords', lines: ['1. Doña Manuela · 6/6 · en un minuto', '2. El camarero de la plaza · 6/6 · sirviendo', '3. Un concejal · 2/6 · con ayuda', '4. Tú · pendiente'] },
      { name: 'Reglas', title: 'Reglas', lines: ['No vale preguntar a la señora del banco. Lo sabe todo.', 'No vale mirar el mapa. Bueno, un poco.'] },
      { name: 'Premios', title: 'Premios', lines: ['Primer premio: la satisfacción.', 'Segundo premio: un imán de nevera, si queda.'] },
    ],
    boasts: [['6', 'preguntas'], ['0 €', 'en premios'], ['1', 'presentador, cansado']],
    reviews: [{ text: 'Fallé la de mi propia calle.', who: 'Vecino de toda la vida', stars: 4 }],
    small: 'El presentador es un cartón.',
  },
  forum: {
    brand: ['Foro ', 'del Barrio'], claim: 'Donde todo el mundo tiene razón', headline: 'Únete a la discusión. Ya había empezado.', lead: '1 usuario conectado con 14 cuentas', cta: 'Entrar al barro', main: 'Hilos',
    tabs: [
      { name: 'Normas', title: 'Normas del foro', lines: ['1. Respeto.', '2. En serio, respeto.', '3. Laura, lo digo por ti.', '4. No se habla de la tortilla.'] },
      { name: 'Miembros', title: 'Miembros destacados', lines: ['laPuri: 18 402 mensajes, 3 con signos de puntuación.', 'veterano74: contesta siempre «En Plasencia».', 'moderador: está cansado.'] },
      { name: 'Mercadillo', title: 'Mercadillo', lines: ['Cambio trompeta por tapones para los oídos. Razón: el del tercero.'] },
    ],
    boasts: [['11', 'cierres de hilo hoy'], ['4', 'temas'], ['0', 'acuerdos']],
    reviews: [{ text: 'No estoy de acuerdo con la reseña de abajo.', who: 'cebollista', stars: 5 }, { text: 'No estoy de acuerdo con la reseña de arriba.', who: 'purista', stars: 1 }],
    small: 'Las opiniones son de sus autores. Ellos sabrán.',
  },
};

/** Anuncios que se cuelan entre medias. Cada uno lleva a otra web. */
export const ADS: readonly { to: string; big: string; small: string; hue: number }[] = [
  { to: 'travel', big: '¡LISBOA POR 38 €!', small: 'La vuelta se negocia allí', hue: 198 },
  { to: 'dates', big: 'Fermín está a 400 m', small: 'Y tiene tupper de croquetas', hue: 345 },
  { to: 'cheeky', big: 'NO MIRES AQUÍ', small: 'Has mirado. Bienvenido.', hue: 322 },
  { to: 'used', big: 'TU COCHE = DINERO', small: 'Poco, pero dinero', hue: 128 },
  { to: 'stars', big: 'VEO… VEO…', small: 'Una factura de la luz', hue: 262 },
  { to: 'recipes', big: '¿CENAS UN YOGUR?', small: 'Tomasa está decepcionada', hue: 24 },
  { to: 'quiz', big: '¿ERES DE AQUÍ?', small: 'Demuéstralo en 6 preguntas', hue: 88 },
  { to: 'storks', big: '¡SE HA MOVIDO!', small: 'Falsa alarma. Pero entra', hue: 208 },
];

/** Anuncio que toca en la visita `n` a una web, que nunca es de sí misma. */
export function adFor(site: string, n: number): (typeof ADS)[number] {
  const others = ADS.filter((a) => a.to !== site);
  return others[((n % others.length) + others.length) % others.length]!;
}

/** Lo que la gente ha buscado hoy, para la portada del navegador. */
export const SEARCHES: readonly string[] = ['viajes baratos', 'aparcar', 'chistes', 'migas', 'horóscopo', 'vender coche'];
