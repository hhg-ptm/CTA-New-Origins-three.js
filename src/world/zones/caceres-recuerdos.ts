import type { Recall } from '../../game/cornerMemory';

/**
 * Lo que la gente de cada rincón recuerda del jugador. Cada frase lleva el
 * asiento de quien la dice, según el reparto de `caceres-rincones.ts`.
 */
export const RECALLS: Readonly<Record<string, Recall>> = {
  manifestacion: {
    events: {
      voz: { good: [2, '¡Mi relevo! He recuperado la voz, pero la gente pregunta por la tuya.'], missed: [2, 'Tú estabas mirando el otro día, cuando me quedé sin voz.'] },
      mareo: { good: [6, '¡Mi salvador! Hoy he desayunado, mire: dos tostadas.'], bad: [6, 'Usted es el que me mandó a casa. Pues aquí sigo.'], missed: [6, 'El otro día casi me caigo redonda y usted pasó de largo.'] },
    },
    work: { good: [2, 'De las octavillas que repartiste vinieron veinte personas. ¡Veinte!'], lost: [2, 'Aún quedan octavillas tuyas volando por Cánovas.'] },
    friend: [[0, '¡Abrid hueco, que viene uno de los nuestros!'], [4, 'Le guardé un cartel, por si volvía.']],
    foe: [[1, 'Ese es el gracioso del otro día. Ni caso.'], [0, 'Si viene a reírse, la acera es ancha.']],
    gift: [0, 'Hemos hecho colecta para bocadillos y ha sobrado. Esto es tuyo, por lo que has ayudado.', 15],
  },
  erasmus: {
    events: {
      viento: { good: [2, '¡Aprobé! Un siete. Y el tema cuatro lo salvaste tú.'], lost: [2, 'Suspendí. Cayó el tema cuatro. El que se voló.'], bad: [2, 'El saber no ocupa lugar, ¿eh? Todavía busco la hoja nueve.'], missed: [2, 'Te vimos ver volar nuestros apuntes. Con mucha calma.'] },
      llamada: { good: [0, 'Mi madre ya tiene tres tortas del Casar. ¡Quiere conocerte!'], meh: [0, 'Mi madre aún cree que la torta es una bofetada.'], missed: [0, 'Al final le expliqué la torta con dibujos.'] },
    },
    friend: [[1, '¡Ciao, profe! Hoy no hay examen, solo hambre.'], [3, '¡El que sabe! Siéntate, que esto va para largo.']],
    foe: [[3, 'Cuidado, que viene el que da ánimos.'], [2, 'Si vienes a molestar, estamos estudiando. Más o menos.']],
    gift: [0, 'Te hemos guardado esto del bote. Por las lecciones. ¡No digas que no!', 12],
  },
  extranjeros: {
    events: {
      cartera: { good: [2, 'Der ehrliche Mann! ¡El de mi cartera! Lo he contado en Hamburgo.'], lost: [2, 'Nunca apareció. Ahora llevo el dinero en el calcetín.'], bad: [2, 'Usted preguntó cuánto llevaba dentro. No lo olvido.'], missed: [2, 'La cartera estaba en el otro bolsillo. No lo cuente.'] },
      nido: { good: [1, 'Kōnotori-san. Ya sé decirlo: ci-güe-ña. Gracias a usted.'], meh: [1, 'Pregunté en el hotel. No era una antena.'], missed: [0, '¡Era un pájaro! ¡Lo de la torre era un pájaro!'] },
    },
    friend: [[0, '¡Nuestro fotógrafo! ¿Otra? ¿Por favor?'], [3, '¡Hombre, el guía! Ya no me pierdo. Casi.']],
    foe: [[3, 'Este es el que nos mandó al otro lado. Mejor el mapa.'], [2, 'Bolsillos cerrados, por favor.']],
    gift: [1, 'En Japón, quien ayuda recibe un regalo. Muy pequeño. Acepte, por favor.', 15],
  },
  flamenco: {
    events: {
      cuerda: { good: [0, 'Esta prima es la que me trajiste. No se ha desafinado ni una vez.'], meh: [0, 'La cuerda se cambió, sí. Sola no fue.'], lost: [4, 'Aquella tarde acabamos a palo seco. Pero acabamos.'], missed: [0, 'El otro día me quedé sin prima y tú te quedaste mirando.'] },
      baile: { good: [3, '¡Mi pareja! ¿Has ensayado? Se te ve en los hombros que no.'], meh: [3, 'Hoy no te libras. El otro día saliste corriendo.'], missed: [3, 'Al final bailé con Tío Joaquín. Me pisó menos que tú, seguro.'] },
    },
    friend: [[4, '¡Ay, mi niño! ¿Has comido? Tú no has comido.'], [0, 'Dejadle sitio, que este es de casa.']],
    foe: [[4, 'A ti ya te conozco. Aquí se viene con respeto.'], [1, 'Sigue andando, que la música hoy no es para ti.']],
    gift: [4, 'Toma, y no me lo devuelvas, que me enfado. Para que te compres algo de abrigo.', 20],
  },
  mercadillo: {
    events: {
      toldo: { good: [0, '¡El del toldo! Hoy sopla, no te vayas muy lejos.'], lost: [1, 'El toldo nuevo nos costó ochenta euros. Qué mañana aquella.'], meh: [0, 'Hoy lo he atado con doble nudo. Por si no eres de este gremio.'], missed: [1, 'Lo del toldo lo arreglamos solos, gracias.'] },
      cambio: { good: [2, '¡Mi contable! La Visi no ha vuelto a discutir desde aquel día.'], meh: [4, 'Usted no sabía restar. Me acuerdo.'], missed: [2, 'Todavía me discute los cuatro euros, no se crea.'] },
    },
    friend: [[3, '¡Amigo! Para ti, precio de familia. De la que me cae bien.'], [0, '¡Reina, aparta, que viene un cliente de los buenos!']],
    foe: [[1, 'Se mira con los ojos, que de usted no me fío.'], [2, 'Hoy no me quedan muestras. Para usted.']],
    gift: [2, 'Esto es de lo que ganamos gracias a ti. Y un beso, que ese no cuesta.', 12],
  },
  obra: {
    events: {
      hallazgo: { good: [4, '¡Salimos en el periódico, por la lápida! Página doce. Recorté dos.'], meh: [5, 'Aquí falta una piedra. Y yo sé quién la tiene. Y no digo nada.'], bad: [5, 'Aquí falta una piedra. Y yo sé quién la tiene. Y no digo nada.'], missed: [0, 'La lápida está en el museo. Y nosotros, tres semanas parados.'] },
      bocadillo: { good: [3, '¡El de la tortilla! Hoy he traído dos: uno es tuyo.'], meh: [3, 'Hoy me he traído el bocadillo. Con candado.'], missed: [3, 'Aquel día comí aire. Hoy, lentejas.'] },
    },
    work: { good: [0, '¡El de los sacos! ¿Qué tal la espalda? Aquí siempre hay más.'], lost: [0, 'Los sacos aquellos los acabó Hamza. De noche.'] },
    friend: [[4, 'Este sí que entiende. Póngase aquí, que hay buena vista.'], [1, '¡Hombre, compañero! Te he guardado un casco.']],
    foe: [[0, 'Fuera de la zanja, que ya nos conocemos.'], [4, 'Ese es de los que tapan lápidas. O algo peor.']],
    gift: [0, 'Al hacer cuentas me salió de más. Será de cuando arrimaste el hombro.', 25],
  },
  rodaje: {
    events: {
      frase: { good: [2, '¡Mi apuntador! Han dejado tu frase en el montaje final.'], meh: [2, 'La toma del santo equivocado es la más vista del equipo.'], missed: [2, 'Ya me sé la frase. La sueño.'] },
      dron: { good: [4, 'Lo del rebuzno funcionó. El burro cobra más que yo.'], meh: [4, 'El burro bajó al tercer día. Con mejor cara que yo.'], missed: [4, 'Al final el burro no vino. Hizo de burro un figurante.'] },
    },
    work: { good: [0, '¡El que no hacía nada como nadie! He visto la toma: magnífico.'], lost: [0, 'El que se movía. Hoy, por favor, detrás de la cámara.'] },
    friend: [[3, '¡Colega de reparto! Silencio, que hoy ruedan mi muerte.'], [0, 'Tú, no te vayas. Tengo una idea y sale tu cogote.']],
    foe: [[4, 'Zona cerrada. Para usted, sobre todo.'], [0, 'Quitadme a ese del encuadre.']],
    gift: [4, 'Producción me ha dado esto: «por servicios al cine». Yo tampoco lo entiendo.', 20],
  },
  peregrinos: {
    events: {
      ampolla: { good: [0, 'Ya no son familia las ampollas: solo conocidas. ¡Gracias a ti!'], lost: [0, 'Todavía cojeo. Pero con estilo.'], meh: [1, 'Marisol sigue aquí. El pie manda.'], missed: [0, 'Me la cosió Jean-Luc. Con hilo. No preguntes.'] },
    },
    friend: [[2, 'Hay sopa para uno más, si ese uno es usted.'], [1, 'Mon ami! He hablado de usted a mi mujer. Por teléfono.']],
    foe: [[1, 'Usted nos manda siempre hacia atrás. No, gracias.'], [2, 'El camino es ancho. Siga usted.']],
    gift: [2, 'Alguien dejó esto para «quien haga falta». Hoy creo que es usted.', 10],
  },
  tuna: {
    events: { agua: { good: [0, '¡Nuestro estratega! El vecino del cubo ya nos pide canciones.'], meh: [2, 'Aún se me está secando la capa. Y no era mía.'], missed: [2, 'El otro día acabamos empapados. Y usted, riéndose.'] } },
    friend: [[0, '¡Paso al mecenas de esta humilde tuna!'], [1, '¡Caballero! Esta va por usted, y sin cobrar.']],
    foe: [[1, 'Bigotes, ese es el que no aprecia el arte.'], [0, 'Toquemos más fuerte, a ver si se marcha.']],
    gift: [0, 'La tuna también sabe pagar rondas. Tomad, noble señor, de la gorra a vuestra bolsa.', 10],
  },
  estatua: {
    events: { paloma: { good: [1, '¡El de la paloma! Batió el récord: tres horas y doce minutos.'], bad: [1, 'Nada de palmadas hoy, ¿eh? Que perdimos el récord.'], meh: [1, 'La paloma ha vuelto. Creo que ya es del espectáculo.'], missed: [1, 'La paloma se fue sola. A las dos horas.'] } },
    friend: [[1, '¡Hidalgo, ha venido tu favorito! …Ha movido una ceja. Lo juro.'], [1, 'A ti te habla gratis. Pero no lo digas por ahí.']],
    foe: [[1, 'Las manos quietas, que él no puede defenderse.'], [1, 'Hoy hay función para todos menos para uno.']],
    gift: [1, 'El hidalgo quiere invitarte a un café. Lo sé porque lleva tres días sin decir nada.', 8],
  },
  fiesta: {
    events: {
      patrulla: { good: [0, '¡El abogado de la quedada! Hoy la música, bajita. Bueno, media.'], meh: [0, 'Por lo de la otra noche casi me quitan el altavoz.'], missed: [1, '¡Era el camión de la basura! ¿Te acuerdas?'] },
      mareo: { good: [1, '¡Mi mejor amigo! Hoy, agua. Mira: agua.'], meh: [1, 'No me hables de llamar a mi madre.'], missed: [2, 'A Izan lo llevé yo a casa. Alguien tenía que hacerlo.'] },
    },
    work: { good: [4, 'Llegué a casa a la una. ¡A la una! Eres un héroe.'], lost: [4, 'La otra noche me dejaste a medio camino. Con estos zapatos.'] },
    friend: [[1, '¡¡Ya está aquí!! ¡Ahora empieza la fiesta!'], [3, '¡Hermano! ¿Tienes…? No, espera, que hoy invito yo.']],
    foe: [[2, 'Tú, mejor no te acerques al altavoz.'], [4, 'Genial. Y ahora viene este.']],
    gift: [3, '¿Te acuerdas de los cinco euros? Pues con intereses. ¡Y tú no te fiabas!', 10],
  },
  fresca: {
    events: { gato: { good: [0, 'Bujaquito pregunta por ti. Hoy ha dormido en tu silla.'], lost: [0, 'El gato volvió a los dos días. Más gordo. Vete a saber.'], bad: [0, 'El gato volvió. Mis hijos, no. Pero gracias por el consejo.'], missed: [2, 'El gato estaba debajo de la silla. Siempre está debajo de la silla.'] } },
    friend: [[0, '¡Hijo! Trae esa silla, que te cuento lo del dragón.'], [1, 'Siéntate, que tengo noticias. Y no son buenas para la del cuatro.']],
    foe: [[1, 'Bajad la voz, que viene ese.'], [2, 'Sus zapatos dicen que se marcha usted ya.']],
    gift: [0, 'Toma, que me sobra de la pensión. No me sobra, pero toma.', 15],
  },
  juzgado: {
    events: { directo: { good: [0, '¡El experto! Me han felicitado por ti. ¿Tienes algo que opinar hoy?'], meh: [0, 'Aún me preguntan quién era el que echó a correr.'], missed: [1, 'Aquel directo fue sobre el viento. Cuatro minutos de viento.'] } },
    friend: [[0, '¡Nuestra voz de la calle! La audiencia pregunta por usted.'], [2, 'A usted la consulta se la hago de pie, que sale gratis.']],
    foe: [[2, 'Compañera, tome nota de la hora y de la cara.'], [0, 'Txema, no le grabes. Que luego pasa lo que pasa.']],
    gift: [2, 'Gané el pleito, y fue por algo que dijo usted en la tele. Tenga, honorarios.', 20],
  },
  reparto: {
    events: { pena: { good: [2, '¡La niña ya pesa cinco kilos! Su madre quiere darle las gracias.'], meh: [2, 'En la farmacia me ayudaron. Buen consejo el tuyo.'], bad: [2, 'De la leche ya se ocupó otro. No te preocupes. Ya vi que no.'], missed: [2, 'El otro día te vi escuchar. Escuchar ya es algo.'] } },
    work: { good: [1, '¡Vuelven los brazos! Aquellos sacos dieron para once casas.'], lost: [0, 'Los sacos los acabó de llevar Samu. Él solito.'] },
    friend: [[0, 'Mirad quién viene. Hoy el día va a ir bien.'], [1, '¡Eh! Ya he contado en clase lo que haces aquí.']],
    foe: [[0, 'Las cajas están contadas. Lo digo por si acaso.'], [2, 'Ese no viene a ayudar, Inma.']],
    gift: [2, 'Mis hijos han hecho una hucha para ti. Cógela, que les hace ilusión a ellos.', 6],
  },
  madrila: {
    events: {
      tarta: { good: [0, '¡El de las velas! La foto de esa noche la tengo de fondo.'], bad: [1, 'Aún me recuerdan lo de las velas. Gracias por el apoyo.'], missed: [1, 'Soplamos una cerilla. Una. Fue triste y bonito.'] },
      vecina: { good: [0, 'La del tercero ya nos saluda. Se llama Emilia y baila mejor que Saúl.'], bad: [3, 'Llamó a mi madre. La señora llamó a MI madre.'], missed: [2, 'Nos cayó una zapatilla. Del cuarenta. La tengo en casa.'] },
    },
    work: { good: [0, 'La mesa que encontraste ya es nuestra mesa.'], lost: [1, 'Te esperamos una hora en el banco, ¿eh?'] },
    friend: [[0, '¡Este sí que sabe salir! ¡Hazle hueco, Hugo!'], [2, 'Contigo hasta los bares malos son buenos.']],
    foe: [[3, 'Chicos, vámonos ya, que viene el de siempre.'], [0, 'Hoy tenemos mesa. De cuatro.']],
    gift: [0, 'Hicimos bote de cumpleaños y sobró. Tu parte. ¡Que sí!', 15],
  },
  yoga: {
    events: {
      tiron: { good: [1, 'La espalda, perfecta. Ayer repartí un paquete, por gusto.'], bad: [1, 'Mantente lejos de mis lumbares, por favor.'], lost: [1, 'Llegué al banco solo. Tardé cuarenta minutos.'], missed: [1, 'El otro día me quedé doblado, y tú mirando el paisaje.'] },
      llave: { good: [3, '¡El de la llave! La llevo colgada al cuello, mira.'], meh: [3, 'Subí por la ventana. No se lo digas al tribunal.'], lost: [3, 'El cerrajero me cobró noventa euros. Noventa.'], missed: [3, 'La llave estaba en el zapato. Tres horas después.'] },
    },
    work: { good: [0, 'Eres de los que cuidan. Eso no se enseña.'], lost: [0, 'Empezar y no acabar también cansa, ¿sabes?'] },
    friend: [[0, 'Tu sitio está libre. Hombros abajo y sonríe.'], [2, '¡Ven, guapo! Que hoy te gano otra vez.']],
    foe: [[0, 'Aquí se viene en paz, o no se viene.'], [2, 'Este tiene mal aire. Y peor postura.']],
    gift: [2, 'Te he hecho unas perrunillas y te doy la vuelta del bote. Come, que estás tieso.', 10],
  },
  mirador: {
    events: { anillo: { good: [0, '¡Dijo que sí! Nos casamos en mayo. Tú vienes. Es que tú vienes.'], bad: [2, 'A ese lo tengo yo en la lista. En la de los que no.'], lost: [0, 'Se lo pedí con una anilla. Dijo que sí. Y que buscara el otro.'], missed: [2, 'Lo tenía en el dedo. El anillo. En el dedo, el niño.'] } },
    work: { good: [2, 'Ese anillo lleva cien años en casa, y sigue gracias a ti.'] },
    friend: [[2, '¡El padrino! Siéntate, que hay tortilla.'], [0, 'Venimos aquí cada semana. Trae suerte. O la traes tú.']],
    foe: [[2, 'Guarda la cesta, Rodrigo, que viene ese.'], [0, 'Hoy preferimos estar solos.']],
    gift: [2, 'Esto es de parte de la novia. Y el tupper me lo devuelves.', 25],
  },
  aves: {
    events: { pollo: { good: [2, '¡Mira en la libreta! Vencejo número ciento cinco: lleva tu nombre.'], bad: [2, 'Tú eres el que dijo que se buscara la vida. Pues se la buscó.'], lost: [1, 'Al pájaro lo subí yo. Con setenta y ocho años y un bastón.'], missed: [0, 'El otro día nos habría venido bien otro par de manos.'] } },
    friend: [[0, 'Pasa, que a ti ya no te tienen miedo.'], [2, '¡Ciento nueve! ¡Llevo ciento nueve!']],
    foe: [[0, 'Chsss. Y esta vez va en serio.'], [1, 'Los pájaros se acuerdan de las caras. Yo también.']],
    gift: [0, 'Ganamos el concurso de avistamientos. Una parte es tuya: tú nos guardaste el silencio.', 15],
  },
  paella: {
    events: {
      fuego: { good: [0, '¡El bombero al revés! Hoy hay leña para tres días.'], bad: [0, 'Ensalada, dijiste. Doscientas personas esperando y tú: ensalada.'], lost: [2, 'Aquel día vendí todo el pan. No hay mal que por bien no venga.'], missed: [0, 'Se me apagó el fuego delante de ti. Delante. De ti.'] },
      tique: { good: [1, 'El columpio nuevo lleva tres euros tuyos. El asiento, creo.'], meh: [3, 'Doscientos platos. Todavía tengo las manos arrugadas.'], missed: [3, 'Nunca se supo quién comió dos veces. Nunca.'] },
    },
    work: { good: [1, '¡Las sillas, que ha venido el de las sillas!'], lost: [2, 'La leña la llevé yo. Y las sillas. Y a Don Elías.'] },
    friend: [[1, '¡Este ya es del barrio! ¿Te apunto a la asociación?'], [3, 'Dile a Paquito que le falta sal. A ti te hace caso.']],
    foe: [[1, 'Se paga antes de comer. Tú, antes de mirar.'], [0, 'Para ti queda lo quemado.']],
    gift: [1, 'La asociación ha votado: catorce a uno. El uno fue Elías. Toma, por todo.', 20],
  },
  estacion: {
    events: { maleta: { good: [0, '¡El de la maleta! El señor de la gorra me mandó un queso. Medio es tuyo, pero ya no está.'], meh: [1, 'El jefe de estación preguntó quién avisó. Bien hecho.'], bad: [0, 'Usted quería abrirla. Yo no digo nada, pero lo digo.'], lost: [0, 'Los quesos acabaron en objetos perdidos. Qué lástima.'], missed: [2, 'El otro día hubo una maleta sola y usted siguió a lo suyo.'] } },
    work: { good: [0, 'Pregunta tú otra vez, que a ti te contestan.'], lost: [1, 'Aún esperamos que nos digas lo del panel.'] },
    friend: [[0, '¡Siéntate, que esto va con retraso!'], [2, 'Contigo la espera se pasa antes. El tren, no.']],
    foe: [[1, 'Vigilad las maletas.'], [0, 'A ese, ni una croqueta.']],
    gift: [0, 'Mi nieta te manda esto. Le he hablado de ti por teléfono. Mucho.', 12],
  },
  lago: {
    events: { cometa: { good: [1, 'El cuaderno ya está seco. Te he dibujado: eres el pato quince.'], meh: [2, 'Los zapatos no se recuperaron. Gracias, ¿eh?'], bad: [1, 'Tú te reíste de mi cuaderno. Lo tengo apuntado. En el cuaderno.'], missed: [1, 'Me viste perder el cuaderno y no hiciste nada.'] } },
    work: { good: [1, '¡Catorce! Desde que viniste, siempre catorce.'], lost: [1, 'Seguimos en trece por tu culpa.'] },
    friend: [[0, 'Ven, que hoy están tranquilos.'], [1, '¡Papá, el de los patos!']],
    foe: [[0, 'Aquí se viene despacio, o no se viene.'], [1, 'Ramiro dice que no te quiere ver.']],
    gift: [0, 'Me han dado un premio por los treinta años. Toma: tú también cuidas esto.', 12],
  },
  corredores: {
    events: { flato: { good: [1, '¡Mira! Tres kilómetros sin flato. Bueno, dos.'], meh: [1, 'Te debo media caña. No se me olvida. Se me aplaza.'], missed: [1, 'El otro día casi muero de flato y tú, mirando.'] } },
    work: { good: [0, 'Tu tiempo sigue en la pizarra. Nadie se atreve.'], lost: [0, 'Hoy, si quieres, con cronómetro de arena.'] },
    friend: [[0, '¡Ya estamos todos! Calienta.'], [2, 'Hola. Hoy, serie larga.']],
    foe: [[0, 'Si vienes a reírte, corre. Lejos.'], [2, 'Este cansa sin correr.']],
    gift: [0, 'Ganamos el trofeo del barrio por ser más. Tu parte, campeón.', 15],
  },
  hospital: {
    events: { chupete: { good: [0, '¡La bolsa de los patos! La niña no la suelta. Es tuya la culpa.'], bad: [1, 'Usted es el de «empezamos bien». Pues hemos empezado muy bien.'], lost: [0, 'La bolsa apareció. La llevaba mi suegra.'], missed: [1, 'El día de la bolsa pasó usted sin mirar. Yo sí le miré.'] } },
    work: { good: [0, 'Ya sé doblar el carrito. Casi. Con ayuda.'] },
    friend: [[0, '¡Tío postizo! Mira la foto. Mira esta. Y esta.'], [2, 'Me quedan dos minutos de descanso. Para ti, dos.']],
    foe: [[1, 'Chsss. Que aquí hay gente mala. Y no hablo de los enfermos.'], [2, 'Si no vienes a que te curen, no estorbes.']],
    gift: [1, 'Esto es de la familia. No me discutas, que he criado a cuatro.', 18],
  },
  gallo: {
    events: { papeles: { good: [0, 'Gané el de la linde. Con su folio seis. Gracias.'], bad: [0, 'Usted es el de la justicia divina. Cuidado, que apunto nombres.'], lost: [0, 'Aplazado hasta marzo. Por un folio.'], missed: [2, 'Los papeles volando y usted de paseo.'] } },
    work: { good: [0, 'Si se cansa de lo suyo, en el despacho hace falta gente rápida.'] },
    friend: [[1, '¡Hombre! Plácido le manda un quiquiriquí.'], [0, 'Buenos días. ¿Viene por algo o por gusto?']],
    foe: [[0, 'Sin mi presencia no diga nada. Y con ella, tampoco.'], [1, 'A este lo picaba Plácido.']],
    gift: [1, 'Huevos no, que se rompen. Tome, para que los compre usted.', 12],
  },
  congreso: {
    events: { ponencia: { good: [0, '¡Me aplaudieron de pie! Sin papeles, como usted dijo.'], bad: [0, 'Lo de la huelga no coló. Había periodistas.'], missed: [1, 'La doctora improvisó cuarenta minutos sobre la sal. Se lo perdió.'] } },
    friend: [[1, 'Pase, pase. A usted no le pido acreditación.'], [2, 'My Finnish friend! ¿Más ciencia?']],
    foe: [[1, 'Lo siento, está completo. Para usted.'], [0, 'El debate, dentro. Y con educación.']],
    gift: [0, 'Ha sobrado presupuesto de actas. No se lo diga a nadie.', 15],
  },
  lluvia: {
    events: { linterna: { good: [2, 'Las pilas siguen vivas. Yo también. Gracias.'], bad: [2, '«Detrás de ti», ¿eh? Llevo tres noches durmiendo con la luz dada.'], missed: [0, 'La otra noche nos quedamos a oscuras. Se vio de maravilla.'] } },
    friend: [[0, 'Ven, que te he guardado Saturno.'], [1, '¡Hoy hay bocadillo de los buenos!']],
    foe: [[0, 'Usted trae nubes.'], [2, 'Con ese no me quedo yo a oscuras.']],
    gift: [0, 'Vendí el telescopio viejo. Esto te toca, por el ojo.', 14],
  },
  huertas: {
    events: { gallina: { good: [0, 'La gallina te busca. Creo que le gustas.'], lost: [0, 'Media hoja se comió. La buena. Aún me acuerdo.'], bad: [0, 'Usted es el de la naturaleza sabia. Pues mire mi calabaza.'], missed: [2, 'Le tocó correr a un servidor. Con el bastón.'] } },
    work: { good: [1, 'Desde que regaste, crece hasta la de Eufemia. No sé si darte las gracias.'], lost: [0, 'El bancal se secó. Y mi confianza.'] },
    friend: [[0, '¡Ya está aquí mi jurado!'], [1, 'Pasa, pero sin pisar.']],
    foe: [[0, 'A ese, ni una lechuga.'], [2, 'Yo me voy a ver los patos.']],
    gift: [0, 'Gané la feria. Con tu riego. La mitad es tuya; la calabaza, no.', 16],
  },
  ensayo: {
    events: { partitura: { good: [2, 'La página cuatro va plastificada. En tu honor.'], bad: [0, 'Vaya, el que nos prefiere cortos.'], missed: [0, 'El otro día tocamos sin la cuatro. Nadie lo notó. Es lo triste.'] } },
    friend: [[0, 'Llegas a tiempo. Compás uno.'], [1, '¡El cuarto hombre!']],
    foe: [[0, 'Silencio, que hay público difícil.'], [1, 'A ese le dedico yo la desafinada.']],
    gift: [0, 'Nos pagaron un bolo. Somos cuatro a repartir, contándote a ti y no a Damián.', 15],
  },
  verbena: {
    events: { guirnalda: { good: [1, 'Sigue encendida. No la mires mucho, por si acaso.'], lost: [2, 'Las velas de cumpleaños dieron el apaño. Cumplimos todos ciento doce.'], bad: [1, 'El que quería un electricista. Pues aquí me tienes.'], missed: [0, 'Aquella noche cenamos a tientas. Alguien se comió una servilleta.'] } },
    work: { good: [0, 'Tu silla tiene ya tu nombre. A lápiz.'] },
    friend: [[0, '¡Abrid sitio, que viene el nuestro!'], [2, '¡Con cebolla, como a ti te gusta!']],
    foe: [[0, 'Hoy está completo. Para algunos.'], [2, 'Ese dijo que sin cebolla. Seguro.']],
    gift: [0, 'Ha sobrado del bote. No lo digas muy alto, que está el tesorero.', 15],
  },
  cueva: {
    events: { excursion: { good: [0, 'Ahora los cuento al salir, al entrar y en medio. Gracias a ti.'], lost: [1, 'El de la gorra volvió solo. Con una teoría nueva, el insensato.'], bad: [0, 'El de los mil años. Muy gracioso. La familia no se rió.'], missed: [2, 'El perdido estaba en el bar. Me fui con él.'] } },
    friend: [[0, '¡Mi ayudante! Hoy traigo grupo tranquilo.'], [1, 'Ven, que tengo una hipótesis. Y dos croquetas.']],
    foe: [[0, 'Este viene a reírse de la prehistoria.'], [2, 'Yo, con él, a la cueva no bajo.']],
    gift: [0, 'Nos han dado una ayuda para el parque. Una parte es tuya, por las vueltas.', 14],
  },
  autobuses: {
    events: { maleta: { good: [1, 'La cremallera aguanta. Le he puesto tu nombre.'], meh: [1, 'Al final viajé con dos sudaderas y el abrigo. En junio.'], bad: [1, 'El del espectáculo. Hoy no hay función.'], missed: [0, 'La maleta del chico fue con el cinturón de mi bata. Aún lo espero.'] } },
    friend: [[0, '¡Mira quién viene! Te he guardado chorizo.'], [2, '¡Buenos días! Hoy sí me despierto.']],
    foe: [[0, 'Agarrad los bultos, que viene ese.'], [1, 'El gracioso de la estación.']],
    gift: [0, 'Mi hijo te manda esto. Por cuidar de su madre y del chorizo.', 13],
  },
  fresco: {
    events: { maceta: { good: [1, 'El geranio está precioso. En su sitio. No digas cuál era.'], lost: [1, 'El rojo sigue sin aparecer. Yo ya desconfío de mí.'], bad: [0, 'Tú eres el que me acusó. Sandía, ni las pepitas.'], missed: [2, 'El geranio estaba en su ventana. Lleva una semana sin hablar.'] } },
    friend: [[0, '¡Una silla para este! La de enea.'], [2, '¡Hola! Mi abuela ya sabe dónde has estado.']],
    foe: [[1, 'Meted las macetas.'], [0, 'De ese hay mucho que contar. Y lo cuento.']],
    gift: [0, 'Nos ha tocado el reintegro a medias. Tu parte, que aquí se reparte.', 12],
  },
  junta: {
    events: { acta: { good: [0, 'El acta está aprobada. La enmarqué.'], meh: [2, 'Por su culpa fui presidente cuatro días. Los peores.'], bad: [0, 'Se levantó la sesión. Y volvió a sentarse.'], missed: [1, 'Repetimos la junta entera. ¡Entera!'] } },
    friend: [[0, '¡El testigo! Pase, que falta quorum.'], [1, 'Este sí que entiende de ascensores.']],
    foe: [[1, 'Usted no vota.'], [2, 'Que conste en acta que ha venido.']],
    gift: [0, 'Sobró de la derrama. Sí, yo tampoco me lo creo. Tenga.', 15],
  },
  correa: {
    events: { fuga: { good: [0, 'Croqueta ya no se escapa. Va detrás de ti, que es distinto.'], lost: [0, 'Volvió sola. Con un bocadillo entero en la boca.'], bad: [1, 'El que dijo que la perra tenía más criterio. Pues mira, sí.'], missed: [2, 'Croqueta estaba en mi casa. Le gusta mi sofá.'] } },
    friend: [[0, '¡Mira quién ha venido! Croqueta te ha olido desde la rotonda.'], [2, '¡Hombre! Hoy te presento al nuevo cachorro.']],
    foe: [[1, 'Atad a los perros, que viene ese.'], [0, 'Croqueta le gruñe. Y Croqueta no gruñe a nadie.']],
    gift: [0, 'Hemos vendido el calendario de los perros. Tu parte, por julio.', 13],
  },
  sofas: {
    events: { sofa: { good: [0, 'El sofá está perfecto. No cabe nadie más, pero está perfecto.'], meh: [1, 'Subió por la ventana. El vecino aplaudió.'], bad: [0, 'Al final lo subimos nosotros. Mi espalda se acuerda de ti.'], missed: [2, 'Vendieron el sofá. A mí. Me encanta.'] } },
    friend: [[0, '¡Sube cuando quieras! Ya tenemos hasta sillas.'], [1, '¡El de la mudanza! Te debemos una cena.']],
    foe: [[1, 'Ese es el que miraba.'], [2, 'Yo cobro por mirar. Él lo hizo gratis.']],
    gift: [1, 'Apareció la caja de las monedas. Coge, que pesa mucho.', 14],
  },
  cometa: {
    events: { cometa: { good: [2, 'La cometa vuela otra vez. Le he pintado tu nombre.'], lost: [2, 'La cometa sigue por ahí. Igual ya es de Portugal.'], bad: [0, 'El que decía que las cometas son cosa de críos. Tristeza de hombre.'], missed: [1, 'La cometa bajó sola. En una encina. En la más alta.'] } },
    friend: [[0, 'Siéntate, que hoy se ve hasta la sierra.'], [2, '¡Has vuelto! ¡Hoy hay viento bueno!']],
    foe: [[0, 'Aquí se viene a callar. Aprovecha.'], [1, 'Qué pena de vista, con lo despejado que estaba.']],
    gift: [0, 'Vendí un cuadro. El de la cuesta. Esto es tuyo, que sales de espaldas.', 15],
  },
  opositores: {
    events: { tema: { good: [1, 'Me cayó el tema. ¡El tuyo! Aprobé el primero.'], meh: [0, 'Al final caí en el cuarenta y dos. No me sabía ni el título.'], bad: [2, 'El que nos dijo que lo dejáramos. Cada noche estudio por ti.'], missed: [0, 'Nos lo preguntamos entre nosotros. Aprobó la pared.'] } },
    friend: [[0, '¡El tribunal bueno! Pregunta, pregunta.'], [1, '¡Hola! Ya voy por el tema treinta.']],
    foe: [[2, 'No le miréis. Baja la nota.'], [0, 'Hoy no, que tengo simulacro.']],
    gift: [1, 'Vendí los apuntes viejos. Los tuyos eran los mejores párrafos. Toma.', 12],
  },
  prismaticos: {
    events: { aguila: { good: [1, 'La imperial está en la libreta. Y tú, a pie de página.'], lost: [1, 'La libreta apareció en marzo. Dentro había anidado un escarabajo.'], bad: [0, 'El de la paloma. Una paloma de dos metros, sí.'], missed: [0, 'Sigue como «probable». No duermo.'] } },
    friend: [[0, 'Ven, ven, despacio. Te he guardado un buitre.'], [2, '¡Hombre! Hoy el bocadillo es de lomo.']],
    foe: [[0, 'Chsss. Ha llegado el ruido.'], [1, 'Con ese no se ve ni un gorrión.']],
    gift: [1, 'Me han publicado la foto del águila. Sale tu dedo. Tu parte.', 14],
  },
  cromos: {
    events: { cromo: { good: [0, 'Álbum terminado. He empezado otro. No me juzgues.'], lost: [0, 'El doce sigue por ahí. Le he puesto un cartel.'], bad: [1, 'El del «trozo de papel». Tres noches sin dormir, Fructuoso.'], missed: [2, 'Le di uno de los míos. No se lo digas a nadie, que tengo una fama.'] } },
    friend: [[1, '¡Aquí está mi socio! Hoy el brillante cotiza a seis.'], [0, 'Siéntate, que te enseño el doce.']],
    foe: [[1, 'Guardad los brillantes.'], [2, 'A ese, ni los repes.']],
    gift: [2, 'Vendí tres repes a un coleccionista. Me dio vergüenza el precio. Toma.', 13],
  },
  carros: {
    events: { carro: { good: [2, 'Gracias al golpe encontré el coche. Ahora lo reconozco: es el del golpe.'], meh: [1, 'El que silbaba. Y mal.'], missed: [0, 'El carro sigue libre. Dicen que lo han visto por la Ronda.'] } },
    friend: [[0, '¡El de la moneda! Tengo tu carro. El bueno.'], [2, '¡Hola! Hoy he aparcado junto a una farola. ¡Una farola!']],
    foe: [[1, 'Esconda la lista, que viene ese.'], [0, 'A este, el carro que chirría.']],
    gift: [1, 'Me tocó el sorteo del tique. Tu parte, por aguantar la cola.', 12],
  },
  olivar: {
    events: { firmas: { good: [2, 'Entregadas. Ciento trece. Nos han dado un número.'], lost: [2, 'Repetí el bloque siete. Tengo gemelos de ciclista.'], meh: [1, 'Me llegó el código. Lo leyó mi nieto. Caducó.'], bad: [0, 'El que decía que el autobús no iba a venir. Tenía razón, y no se lo perdono.'], missed: [2, 'Con noventa también vale. Eso me han dicho. A ver.'] } },
    friend: [[0, '¡Vecino! Porque tú ya eres de aquí.'], [1, 'Mira el olivo: ha echado una hoja. La tuya.']],
    foe: [[0, 'Ese no firma nada bueno.'], [2, 'Disimulad con las carpetas.']],
    gift: [1, 'Sacamos aceite del olivo. Un vasito. Lo vendimos caro. Toma.', 15],
  },
  almuerzo: {
    events: { pale: { good: [0, 'No faltó ni una naranja. Bueno, la de Paco.'], lost: [1, 'Aún sale zumo cuando llueve. Mérito tuyo.'], bad: [2, 'El de las dos naranjas. Contadas, eran cinco.'], missed: [1, 'El día de las naranjas faltaste. Olía de bien…'] } },
    friend: [[0, '¡Hombre, la visita buena! Paco, haz sitio.'], [1, '¡Eh! Te he guardado panceta. Media.']],
    foe: [[0, 'Se acabó el descanso, que viene ese.'], [2, 'Subid las cajas, no vaya a ser.']],
    gift: [2, 'Los cencerros los vendimos a una romería. Tu parte, sin ruido.', 14],
  },
  legion: {
    events: { estandarte: { good: [0, 'El águila desfiló el sábado. Con un ala, pero desfiló.'], lost: [2, 'Livia ha hecho otra águila. Parece una gallina. No se lo digas.'], meh: [1, 'El águila de papel de plata ganó un premio. De repostería.'], bad: [0, 'El que dijo que sin águila no había legión. Pues hay.'], missed: [2, 'El águila la tenía yo. Esto no sale de aquí.'] } },
    friend: [[0, '¡Ave! ¡Abrid filas, que es de los nuestros!'], [2, '¡Salve! ¿Me cambias el tambor?']],
    foe: [[0, 'Formación en tortuga. Que no nos hable.'], [1, 'Bárbaro a la vista.']],
    gift: [1, 'Nos pagaron por salir en las fiestas. Tu parte, en denarios de los de ahora.', 15],
  },
  mineros: {
    events: { llave: { good: [1, 'La llave va ahora con un cencerro. Idea de Emeterio.'], lost: [1, 'La llave estaba en el delantal. Que no salga de aquí.'], meh: [0, 'El colegio ha vuelto. Preguntan por mí. ¡Por mí!'], bad: [1, 'Aquí está el de «cerrad, y a casa». Pues abierto está.'], missed: [2, 'Los niños entraron. Salieron mineros los cincuenta.'] } },
    friend: [[0, 'Siéntate, compañero. Hoy toca el pozo tres.'], [1, '¡Mira quién baja! Te enseño una foto nueva. De 1951.']],
    foe: [[0, 'A ese no le cuento yo ni la hora.'], [1, 'Está cerrado. Para él.']],
    gift: [1, 'Se vendieron los calendarios de la mina. Esto te toca.', 14],
  },
  grada: {
    events: { balon: { good: [2, 'Con ese balón empatamos. ¡Empatamos! Lloró Fermín.'], lost: [2, 'El balón sigue en la calle. Dicen que lo ha fichado otro.'], meh: [1, 'Lo de la naranja fue el mejor partido del año.'], bad: [0, 'Ese es el de la tarjeta. Le quedan dos partidos.'], missed: [1, 'El de la furgoneta lleva siete goles.'] } },
    friend: [[1, '¡Ven, ven! Que hoy solo perdemos de dos.'], [0, '¡Este sí que ve el fútbol! No como el árbitro.']],
    foe: [[0, '¡Fuera! ¡Fuera del campo! ¡Y de la grada!'], [1, 'Ese trae mala suerte. Más.']],
    gift: [1, 'Te tocó la rifa. El jamón no llegó, pero esto sí.', 13],
  },
};
