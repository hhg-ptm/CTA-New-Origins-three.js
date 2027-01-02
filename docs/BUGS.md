# Informe de fallos — 2026-12-28

Revisión del código de juego e interfaz, más pruebas en el navegador (compra y venta de coches,
persecuciones, detención, robo del patrulla, interiores y partidas largas aceleradas).

**Cómo se ha comprobado cada uno:** *prueba* = hay una prueba automática que fallaba antes y ahora pasa;
*jugando* = reproducido en el juego y repetido después del arreglo; *código* = visto al leer el código y
corregido, sin reproducirlo.

## Ropa, negocios en el mapa y empleados, 2 de enero

Corregido:

- *prueba* y *jugando* Uno se duchaba y se bañaba vestido. Ahora se quita la ropa prenda a prenda y sale pixelado hasta que vuelve a estar vestido.
- *prueba* y *jugando* En la piscina la ropa salía seca. Ahora se moja, gotea y se seca sola.
- *prueba* y *jugando* Los negocios no salían en el mapa. Ahora salen, distintos los comprados y los que se venden.
- *prueba* y *jugando* Las casas y los garajes comprados salían en amarillo y en azul, y los que se venden no salían. Ahora, en verde y en gris, como los negocios.
- *jugando* Al abrir el mapa nada más empezar faltaban las listas de lo que se vende, y recién comprada una propiedad seguía en venta. Ahora se ponen al día al abrirlo.
- *prueba* y *jugando* Los empleados se asustaban del arma de su jefe. Ya no, y llevan ropa de trabajo.
- *prueba* y *jugando* Los transportes no se veían en ningún sitio. Ahora salen en el mapa.

## Parones en los tiroteos, 2 de enero

Medido con `tools/medir/tiroteo.mjs`: 24 s de tiroteo en la Avenida de España con alerta máxima. Corregido:

- *jugando* Cada bala que daba en una pared buscaba el punto exacto triángulo a triángulo en toda la ciudad cargada: de 10 a 43 ms por disparo. Ahora descarta
  por cercanía (`src/core/raycast.ts`) y da el mismo impacto. También al apuntar a un coche y al darle.
- *jugando* Vestir a cada agente que llegaba costaba de 15 a 22 ms. Se copian los datos de una vez (`src/render/plainData.ts`), con el mismo resultado.
- *jugando* La ciudad del fondo se seguía montando en plena pelea, en pasos de hasta 20 ms. A pie espera a que pasen 3 s sin disparos; lo de alrededor no espera.
- *prueba* Las miradas y los tiros repasaban todos los coches en cada punto de la línea; ahora, solo los que puede tocar.
- *prueba* Cada patrulla que cambiaba de rumbo recorría todas las calles de la ciudad, y cada paso de una persona, todos los forjados. Ahora, los cercanos.

## Guardado de los negocios y encargos de bandas, 2 de enero

Corregido:

- *jugando* Al cerrar la página, la última subida a la nube se cortaba: en otro ordenador faltaban los últimos segundos. Ahora llega aunque se cierre
  (`src/account/parting.ts`), si la partida ocupa menos de 60 KB; con 10 locales y 42 empleados son 22 KB.
- *prueba* Si esa subida llegaba sin que la página lo supiera, al volver se habría preguntado entre dos partidas que son la misma.
- *prueba* Con un piso propio se guardaba y se subía aunque no pasara nada: contaba la espera hasta la próxima visita.
- *jugando* y *prueba* En «Un envío con compañía», quien lleva el envío huía del jugador al reconocerlo por el tiroteo con el que lo había defendido, y a veces se acababa el
  tiempo. Quien ha quedado con el jugador ya no huye de él por eso ni lo denuncia, salvo que le haga daño.
- *prueba* Si algo ocupa el punto exacto de una cita, quien viene espera al lado en vez de dar vueltas.
- *jugando* El coche pedido desde un piso se dejaba a 43-80 m; ahora, en la plaza libre más cercana al portal (18 m en Hernán Cortés).

## Negocios y viviendas, fase 6, 2 de enero

Sin fallos abiertos conocidos. Corregido:

- *prueba* Un taller de procesado podía pararse para siempre: el conductor ocupaba el hueco del lote que estaba en las máquinas. Ese hueco ya no se da, y un taller guardado
  así vuelve a arrancar.
- *prueba* Si detenían o secuestraban a un distribuidor y luego no volvía a su puesto, sus clientes dejaban de pedir hasta recargar. Ahora vuelven al jugador al llevárselo.
- *prueba* Los áticos pedían más de trescientas horas de negocio. Precios de los pisos de gama media para arriba, a menos de la mitad.
- *jugando* Al decorar, el aviso rojo seguía a la vista después de colocar bien el mueble.

Paridad de las visitas, el ordenador y el equilibrio contra `86f4610`: ninguna parada de estado distinta y ninguna de las 551 huellas de mallas. En 28 imágenes cambian unos
píxeles sueltos (210 canales la peor), dentro del ruido de la gráfica que mide `tools/medir/LEEME.md`. Las 1.408 pruebas pasan con 60 s de margen.

## Negocios, segunda mitad de la fase 4, 2 de enero

Sin fallos abiertos conocidos. Corregido antes de subirlo, todo en código de esta fase:

- *prueba* Recargar la partida arreglaba gratis una puerta reventada: no se leía lo guardado.
- *prueba* Echar a una banda de su esquina daba 21 puntos y no los 20 que promete.
- *prueba* Un secuestro dejaba un local parado durante jornadas. Al encargado no se lo llevan y al rehén lo sueltan a las dos jornadas.
- *jugando* Mataban en diez segundos a quien pasaba desarmado por delante. Ahora solo le tiran si se pone en medio.
- *jugando* La primera figura armada se compilaba en pleno ataque y costaba un fotograma de 33 ms. Se compila al empezar.
- *jugando* En el mapa, los iconos tapaban quién manda en cada zona.

Paridad contra `f9dcde5`: 30 paradas cambian de estado, y ninguna de las 547 huellas de mallas. La causa son las bandas que paran en su esquina, que es lo buscado: se
descuentan de los vecinos y eso mueve a los demás. Repetida quitando solo esas esquinas, la policía, los tiros y los vecinos dan un estado idéntico; quedan cinco
paradas en las que solo cambia el tamaño de la página, por la aplicación «Zonas» y el botón del mapa, y una imagen de la tienda que difiere en 5 niveles como mucho, sin
causa identificada. Las 1.239 pruebas pasan con 60 s de margen.

## Negocios, primera mitad de la fase 4, 2 de enero

Sin fallos abiertos conocidos. Corregido antes de subirlo, todo en código de esta fase:

- *prueba* La multa de un registro dejaba deuda y arruinaba toda la cadena. Sale solo de la caja.
- *prueba* El encargado gastaba en la abogada hasta vaciar la caja. Ahora guarda para sueldos, gasto y material.
- *jugando* Las patrullas no llegaban a parar cerca del local si iban por la otra calzada, y el registro pasaba sin que se viera a nadie. Paran al pasar por delante.
- *jugando* Paneles y cámaras quedaban flotando cuando la vista recorta un muro. Se ocultan con él.
- *jugando* La alfombra de la sala de espera quedaba bajo el suelo y la pintura, dentro del zócalo.

Visto y sin cambiar: quien espera al jugador puede distraerse unos segundos con algo de la calle y luego vuelve a su sitio. Mientras, no se le puede hablar.

Paridad contra `65f7d8a`: ninguna de las 49 paradas cambia de estado, ninguna de las 547 huellas es distinta y la imagen queda dentro de lo admitido. Las
1.200 pruebas pasan con 60 s de margen.

## Negocios, fase 3, 2 de enero

Sin fallos abiertos conocidos. Corregido antes de subirlo, todo en código de esta fase:

- *prueba* Entregar dos veces un pedido ya cerrado lo cobraba otra vez.
- *jugando* El mayorista aparecía a 400 m de la cita: un corrillo se lo llevaba. Quien tiene un puesto queda fuera de corrillos y reciclado.
- *jugando* Algunas citas caían en la calzada. De las 204 paradas solo «Recinto Ferial» no tiene acera cerca, y ya no se cita a nadie allí.
- *código* Quien se asustaba al salir de un local se quedaba citado para siempre.

Paridad contra `e529e04`: cambian la portada del móvil y el tamaño de la página en dos paradas, por la aplicación «Tratos». Otras 26 imágenes difieren
por ruido: `e529e04` contra sí mismo da 31. Las mallas no cambian. Las pruebas pasan todas con 60 s de margen; con 20 s, `navigate.test.ts` sigue
fallando por tiempo.

## Negocios, fase 2, 1 de enero

Sin fallos abiertos en lo nuevo. Visto al comprobarlo:

- `npm test` falla por tiempo en tres pruebas: `navigate.test.ts` (límite de 20 s), `middle.test.ts` y `warm.test.ts` (5 s). En el commit anterior
  (`207a43d`) fallan las mismas y tardan lo mismo; con más margen pasan. No se han tocado.
- El comparador de paridad de esta rama no se repite: la misma partida sale distinta cada vez. Lo arregla `50ece2b`, aún en otra rama; las cifras
  de los negocios se han sacado con esa versión. El estado es idéntico salvo el tamaño de la página, por la aplicación nueva del móvil, y las
  mallas de los 24 trozos no cambian. En imagen difieren la portada del móvil y, por poco, el horizonte en dos paradas, donde se ven de lejos
  los locales.

## Registrar un coche robado, 1 de enero

Evidencias en `docs/evidence/papeles`. Hecho en el juego, conduciendo hasta el taller y pagando con Intro.

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Se podía registrar un furgón con una persona encerrada detrás | se rechaza: «Hay alguien dentro» | con una persona dentro no cambia nada; al soltarla, se registra |
| Con el coche ardiendo o destrozado, el mecánico no decía nada | dice por qué no | ardiendo, en el juego; destrozado, solo leyendo el código |
| Estrellar un coche caro abarataba el registro más de lo que costaba repararlo | el descuento es como mucho lo que cuesta la reparación | prueba automática con cinco modelos |
| Las condiciones solo se miraban al abrir la lista, no al pagar | se miran otra vez al cobrar | dos pagos seguidos: se cobra una vez y queda un solo coche |

Comparador de partidas, con el arreglo de `50ece2b` (rama `claude/heuristic-mclaren-1c1c44`): las 49 paradas tienen el mismo estado antes y después de este
cambio, y las mallas y el mapa son idénticos. Sin ese arreglo el comparador no se repetía ni con la misma versión y no servía para decidir.

## Repaso de lo pendiente, 1 de enero

Choques probados en el juego a 50, 100, 130 y 170 km/h: de frente, por detrás y de lado, dando y recibiendo, con coche y con moto, con y
sin casco. Contra muros, con el coche de verdad en diez ángulos y doce posiciones. Cuerpos: 120 caídas en escaleras de seis casas, 112 en
umbrales e interiores de casas y tiendas, 48 en la calle y 48 en escalinatas. Imágenes en `docs/evidence/accidentes-y-cuerpos`.

| Fallo | Arreglo | Comprobado |
|---|---|---|
| El mismo choque hacía mucho o poco según el fotograma: contra un muro en diagonal a 100 km/h, de 14 a 99 de daño; de frente entre dos coches a 50, 34 u 88 | Todos los golpes de un accidente se suman como uno solo (`Accidents`, en `src/game/impact.ts`): ahora, de 67 a 100, y 23 siempre | prueba y jugando |
| Conductores y acompañantes salían ilesos de cualquier choque | Sufren lo mismo que el jugador, también quien va escondido detrás en un furgón | jugando |
| En moto, chocar contra un coche a 50 km/h dolía la mitad de lo debido | Cuenta toda la velocidad que se llevaba: 50 de daño, 35 con casco. Por su poco peso, la moto apenas hace daño a los del coche | jugando |
| Se salía por el parabrisas al recibir el golpe por detrás o de lado | Solo se sale hacia delante | prueba y jugando |
| Quien moría en una escalera de casa salía volando o se quedaba flotando (44 de 80 caídas en una escalera de prueba) | Se tomaba como suelo un forjado inexistente por encima del tejado, y el cuerpo subía peldaños de golpe (`Building.restAt`, `Ragdoll`). En 168 caídas más, de vecinos y del jugador, ninguno flota | prueba y jugando |
| El cuerpo atravesaba la barandilla y colgaba por fuera | La barandilla lo para (`Building.railBlocks`) | prueba y jugando |
| Con más de doce muertos a la vez en una escalera, los demás quedaban tiesos en el aire | En las escaleras siempre se cae suelto | jugando |
| Un cuerpo en una escalera cerraba el paso | Si se insiste medio segundo sin poder rodearlo, se le pasa por encima despacio (`StepOver`). Antes no se subía en 11 de 27 casos; ahora, en ninguno | prueba y jugando |

Contra una farola, de frente, con la esquina o marcha atrás, el daño también crece con la velocidad: 11, 88, 150 y 259 de frente.

Los demás peatones no se paran ante un cuerpo: lo atraviesan. No los bloquea, pero se ve.

**Pendiente:**

- Unos 3 de cada 168 cuerpos quedan en la escalera en una postura forzada: apoyados, pero con la cadera a medio metro o algo más.
- El error visual de la foto del segundo reporte. La imagen nunca llegó y nada en el código ni en las capturas guardadas dice cuál es: **hace
  falta la foto original**. La única foto de un reporte que sí se tiene, la del 28 de diciembre, es de la marca «Cabeza» separada de quien
  está agachado, y eso ya está corregido más abajo.
- En los puentes de carretera la acera dibujada está 14 cm por encima del suelo del juego: vivos y muertos se ven hundidos hasta el tobillo.
  Es del suelo del puente, no de los cuerpos.
- En el autobús sigue sin haber daño por choque, a propósito.

## El comparador no se repetía, 1 de enero

`tools/medir/paridad.mjs` daba diferencias al comparar una versión consigo misma: 37 de 49 paradas. Era de la herramienta, no del juego.

- **Causa:** durante la carga, el reloj simulado seguía corriendo mientras el navegador descargaba y montaba el juego, y la partida empezaba
  cada vez a una hora: 1.117, 3.000 y 3.350 ms en tres arranques seguidos. El azar gastado y el estado al empezar eran idénticos. Pero cada paso
  se mide restando dos horas, y su redondeo depende de lo grandes que sean: ese último decimal bastaba para separar a los vecinos y al tráfico.
- **Cómo se sabe:** cambiando solo la hora de inicio (3.000, 10.000 o 20.000 ms), la partida cambia. Con un paso de 1/64 s, que no se redondea,
  empezar a los 3.000 o a los 20.000 ms da el mismo estado.
- **Arreglo:** en `reloj.js`, el reloj espera a los hilos y a los mensajes del montaje, y la partida empieza siempre a los 10.000 ms. La
  tolerancia del comparador no ha cambiado.
- **Comprobado:** cinco partidas de la misma compilación, con las 49 paradas idénticas byte a byte en el estado, y `HEAD` contra `HEAD` sin error. En la
  imagen queda el ruido de la gráfica, que no viene de aquí: hasta 17 canales por encima de 8 niveles, con el límite en 20.

## Cámaras en interiores, 30 de diciembre

Medido en 22 interiores (casas, portales, tiendas, naves y centro comercial), lanzando rayos entre el personaje y la cámara contra
lo que se dibuja: 26.208 vistas en tercera persona, 19.656 en primera y 756 desde arriba.

| Fallo | Arreglo | Comprobado |
|---|---|---|
| En tercera persona, al entrar, la cámara se quedaba en la calle, detrás del muro | Cruza la puerta con el personaje (`World.shelterAt`) | prueba y jugando |
| Se metía en el techo y pasaba por encima de dinteles, por la escalera y por las puertas abiertas | Todo eso la para (`Building.blocksLens`) y se queda bajo el techo sin perder al personaje. Vistas tapadas: del 24 % al 2,6 %; en lo que queda hay sobre todo barandillas, que dejan ver | prueba y jugando |
| Con una jamba al lado se pegaba a la nuca y luego saltaba de golpe | Cambia de hombro y se aleja poco a poco | prueba y jugando |
| En primera persona, pegado a una pared, se veía lo del otro lado | Los ojos no la cruzan: de 484 vistas a 114, casi todas barandillas y objetos muy cerca al mirar al suelo | prueba |
| Desde arriba, en un bajo de una parcela en cuesta o en un entrante del centro comercial, solo se veía la silueta | El bloque se corta a la altura del personaje, y se abren todos los muros que cruza la mirada | jugando |
| **Pendiente:** la prueba del fondo lejano (`middle.test.ts`) tarda 6 s en este ordenador y su límite es de 5 | Ya pasaba antes; con más límite sale bien | prueba |

## Parones, 30 de diciembre

Medidas en [OPTIMIZACION.md](OPTIMIZACION.md).

| Fallo | Arreglo | Comprobado |
|---|---|---|
| El juego se paraba de 0,5 a 1,2 s al cambiar de cámara, con lluvia o al coger un coche | Los sombreadores se compilan antes, en ratos libres | jugando |
| Tirones de más de 80 ms nada más cargar | Las fotos de las tiendas ya no paran el juego | jugando |
| Al teletransportarse se paraba unos 200 ms | Era la orden de las pruebas; el viaje del mapa va con fundido a negro y no pasa de 50 ms | medido |
| Parón de 150 ms al pasar a tercera persona | La ciudad del fondo se sube a la gráfica antes de verse | medido |
| Parones al cruzar las isletas y el de la primera moto con parabrisas golpeada | Lo que está a medias se acaba en vez de empezarlo de nuevo; faltaban tres materiales por compilar al cargar | medido |
| Parones de hasta 500 ms al coger un coche nada más cargar | Los coches se compilan durante la carga y el resto, más deprisa | medido |
| En la 860M la resolución no bajaba sola y se perdían FPS | `Pace` mira la media, con tope en los píxeles de la pantalla, a 60 y a 144 Hz | medido |

## Lista de fallos, 31 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Las ambulancias daban vueltas a la manzana del hospital | Se pasaban la parada a toda velocidad; ahora frenan para quedarse en ella (`TrafficCar.berth`). Antes no llegaban 3 de 5 viajes a San Francisco; ahora llegan 20 de 20 | prueba |
| Disparar por detrás de un coche no daba a quien conduce | La chapa y los asientos gastan la bala, no la paran; el motor y las ruedas, sí (`pierces`). Por detrás alcanza en los 8 modelos probados | prueba y jugando |
| ESC al comprar pausaba el juego | El ratón se vuelve a capturar al soltar la tecla, no antes | jugando, sin ventana |
| Se entraba en las tiendas con estrellas | `Doorman` no deja pasar, salvo con un arma en la mano, que es ir a atracar | prueba y jugando |
| Se entraba a pie en el mecánico | El portón solo se abre a quien llega en un vehículo | prueba |
| Se atravesaban los cuerpos | Se rodean o se saltan (`roundBody`) | prueba y jugando |
| Muertos flotando en las escaleras | El cuerpo tomaba como suelo la planta entera, no el peldaño (`World.restAt`) | en la calle, bien; dentro de casas seguía fallando: ver «Repaso de lo pendiente, 1 de enero» |
| Un accidente apenas hacía daño si no era de frente contra un muro | Cuenta lo que frena el coche y, contra otro, la velocidad a la que se juntan (`src/game/impact.ts`) | prueba y jugando |
| Los coches se deformaban como plastilina | Pliegues, arañazos y parachoques que cuelgan y se caen (`src/render/carWear.ts`) | prueba y jugando |
| **Pendiente:** el error visual de la foto del segundo reporte | La foto no venía en el mensaje; hace falta la original | — |

## Texturas estiradas, 31 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Mostradores y muebles de casas y tiendas con la textura a rayas (121 de 3.937 piezas en 24 trozos) | `bakeMetricUv` da a cada pieza su propia marca: las copias de una caja la compartían y solo se medía la primera | comparado, en `docs/evidence/texturas-estiradas` |

## Policía y agacharse, 28 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Pulsar agacharse mientras se corre no hacía nada | Se agacha y sigue así hasta soltar la tecla de correr | prueba y jugando |
| En primera persona, agachado y sin arma, los puños tapaban la calle | Los brazos ya no se adelantan en esa cámara | prueba y jugando |
| Un coche tapaba al jugador de pie igual que si no asomara | Se mira también la cabeza, por encima del techo | jugando |
| Buscar refugio gastaba hasta 9 ms en un solo fotograma | Se reparte en varios | prueba y jugando |
| Cada mirada o bala hacía cuentas con todos los coches de la calle | Los lejanos se descartan antes (`Vehicle.collides`) | prueba y jugando |

## Muertos dentro del coche, 28 de diciembre

Capturas en `docs/evidence/muertos-en-el-coche/`.

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Los policías y sanitarios muertos dentro del coche se bajaban y caían fuera | Solo bajan los vivos (`Traffic.unload`); el muerto se queda en su asiento | prueba y jugando |
| Al que mataban justo al empezar a bajarse terminaba de salir antes de caer | Si aún no se ha levantado, vuelve a quedar sentado (`Traffic.felled`) | prueba y jugando |
| El muerto quedaba vencido hacia atrás | Cae hacia delante, sobre el volante o el salpicadero | jugando |
| Un agente muerto en su coche seguía contando como patrulla que acude y ve al jugador | Solo cuentan los vivos | prueba |
| Al sacar a un muerto del coche fallaba un fotograma | Corregido en `npcView.ts` | jugando |
| Recién empezada la partida, el coche de policía podía llegar invisible | Los de servicio se descargan primero | jugando |

## Pelo con gorra y cielo, 28 de diciembre

Capturas en `docs/evidence/cielo-y-gorras/`.

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Entre la gorra y el pelo quedaba una franja calva y dentada: el pelo se apretaba por debajo del borde y se hundía en el cráneo | Solo se recoge lo que no cabe en el hueco de cada gorra, gorro o sombrero (`coverHair`) | prueba y jugando |
| La coleta colgaba suelta, a varios centímetros de la nuca | Nace pegada a ella (`lowerTail`) | jugando |
| Nubes de bloques | Nubes con volumen, iluminadas por el sol | jugando |
| El sol no bajaba al horizonte: a las 21:00 saltaba y aparecía la luna | Los dos salen y se ponen | prueba y jugando |

## Policía, hospitales, sirenas y autobuses, 28 de diciembre

Capturas en `docs/evidence/hospitales-camilla-autobuses/`.

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Yendo a pie, la policía solo venía a pie; en coche, solo en coche | Vienen patrullas y agentes a pie en los dos casos | prueba y jugando |
| Muy rápido, no aparecían ni tráfico ni personas | Aparecen por delante, en el sentido de la marcha | jugando |
| Los coches no se apartaban de las sirenas | Se arriman y paran, también los autobuses | prueba y jugando |
| Los hospitales no se parecían a los de verdad | Rehechos por cuerpos, con urgencias y ambulancias en su plaza | jugando |
| Los sanitarios curaban en el sitio | Camilla, traslado y entrada por urgencias | prueba y jugando |
| La ambulancia cargada pasaba de largo la rampa de urgencias | Al volver a subirse conserva el permiso para los carriles reservados | jugando |
| Un trabajador caído desaparecía antes de que llegara la ambulancia | El relevo no toca a quien tiene ayuda en camino | jugando |
| Al cargar la partida había gente sentada en el aire | No se dibuja a quien va en un coche que aún se está descargando | jugando |
| La L4 y la L8 se cortaban en una glorieta | Se recorre la glorieta entera | prueba |
| La L6 solo paraba en una parada, y varias se llamaban «Avenida de España» sin estarlo | Para en todas las de su recorrido, y el nombre es el de la calle | prueba |
| Un autocar La Coruña–Algeciras circulaba como línea urbana | Fuera de la red | prueba |
| Paradas con marcas reales en el nombre | Sin marcas | prueba |
| Los autobuses aparecían al azar y desaparecían a la vista a 120 m | Horario de toda la red; siguen su viaje al perderlos de vista | prueba y jugando |
| Un tirón de unos 40 ms cada 0,8 s con mucho tráfico: por cada coche que faltaba se miraban las 22 000 plazas de la ciudad | Se apartan una vez las de alrededor: 2 ms de media | jugando |
| Al salir del hospital se aparecía pegado a la calzada, y a veces lo atropellaban | Se busca una acera sin calzada a un paso | jugando |

## Velocidad y ambulancia, 28 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Los coches no pasaban de 50 km/h y había que pisar `Shift` | Solo `W`: el utilitario llega a unos 125 km/h y cada modelo a su punta. Con el volante a tope, el coche se modera solo | prueba y jugando |
| A mucha velocidad un coche podía atravesar un muro fino entre dos fotogramas | El avance se parte en pasos cortos | prueba |
| Un coche parado seguía apartando a quien le rozaba el morro | Parado no empuja | prueba y jugando |
| La policía, al retirarse, se llevaba a cualquiera que estuviera de servicio | Solo retira a los suyos | prueba y jugando |
| Dos bancos estaban en medio de calles por las que pasa el autobús | Quitados, y el generador del mapa ya no los pone | jugando |

## Tres sitios irreconocibles, niebla y tráfico, 28 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| La iglesia de San Juan era un bloque con el campanario en la punta contraria | Levantada por cuerpos, con su torre en su sitio | jugando |
| En la avenida de la Universidad había una nave en vez de una gasolinera | Marquesina, tienda y poste de precios | jugando |
| En La Madrila las discotecas y los bares estaban en otras calles, y la plaza de Albatros era un jardín | Locales por dirección y plaza de solería | jugando |
| La niebla lo borraba todo a cien metros y la ciudad se acababa enseguida | Se ve hasta 820 m, con la ciudad lejana en pocas piezas | jugando |
| Muy poco tráfico, y tras viajar por el mapa tardaba en aparecer | Más coches, sorteados entre las calles de alrededor, y tráfico al fondo | jugando |

## Motos y saltos, 28 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Una moto tirada cerraba el paso: chocaba como un círculo del largo de la moto | Choca su silueta, de pie o tumbada, y por encima se pasa andando | prueba y jugando |
| El casco aparecía puesto | Se coge del asiento o del suelo, se pone y se abrocha; al bajar se deja en la moto | jugando |
| El casco de un vecino que se bajaba no quedaba en su moto | Se devuelve aunque la bajada acabe antes que el gesto | jugando |
| Todo se saltaba con la misma zancada | Un movimiento por tipo de obstáculo, con las manos en el borde | prueba y jugando |
| Se trepaba por el tronco de los árboles | Hace falta canto para las dos manos | prueba |
| En primera persona, al rodar se veía el cuerpo por dentro | El cuerpo no se dibuja mientras rueda | código |

## Puertas, robo y vista al volante, 28 de diciembre

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Al robar un coche aparcado se entraba sin que se abriera la puerta: esos coches no movían sus piezas estando parados | Se actualizan como los demás, y además hay que forzarlos | jugando |
| En primera persona el volante tapaba la calle | Los ojos suben por encima del aro y se adelantan, sin tocar el techo | jugando, 25 modelos |
| La carga de la furgoneta se abría sin tocar los portones | El personaje va, los abre, y los cierra al terminar | jugando |
| La puerta giraba a velocidad fija y la mano no llegaba al tirador | Hoja con inercia y mano que la sigue | prueba |
| Con coches pegados a los lados se entraba por detrás, a través de la chapa | Se pasa de lado o se avisa de que no hay sitio | código |

## Mapa con partes en negro, 28 de diciembre

El mapa solo tenía datos de los barrios: entre ellos y alrededor no había nada, y se veía negro. Ahora todo el rectángulo es terreno real que se
recorre y, fuera de él, el mapa pinta la comarca. Al llenarlo salieron estos fallos, ya corregidos en el generador:

| Fallo | Arreglo | Comprobado |
|---|---|---|
| Escalones de hasta 6 m al entrar en los puentes nuevos: lo hondo se comía el estribo | Lo hondo acaba en el talud, el estribo entra bajo el tablero y ninguno pasa del 5 % de pendiente | prueba |
| Encinas en mitad de los caminos | 756 troncos apartados a la orilla | jugando |
| Una vivienda en mitad del campo a la que no se llegaba andando | En el campo no se abren viviendas | prueba |
| El asfalto bajo un puente contaba como isleta | Se descarta lo que cae bajo un tablero | prueba |
| Acera, bordillo y farolas de ciudad en la autovía y las carreteras | Cuneta de tierra; luz solo junto a casas y glorietas | jugando |
| Losa de plaza alrededor de las casetas de la sierra | En el campo solo tienen explanada los edificios grandes | jugando |

## Lista del usuario, 27 de diciembre

| Pendiente | Qué se ha hecho | Estado |
|---|---|---|
| Relieve de la calle San José | Las jorobas de la calzada se reparten a lo largo de cada calle (`tools/calzada.mjs`): de 1706 a 274 en todo el mapa | hecho |
| Gente hablando en mitad de la calle | Los corrillos se forman en la acera | hecho |
| La pared del taller tapa el coche al girar la cámara | Se corta la pared que queda entre la cámara y el coche | hecho |
| Subir, bajar y echar a alguien del coche | Animaciones por fases: tirador, puerta, asiento y tirón (`src/core/ride.ts`) | hecho |
| Faltaba la tecla de la cámara en los controles | Sale en la lista y se puede cambiar | hecho |
| Paraguas torcidos | El palo va recto sobre la mano | hecho |
| Vallas: parque de la calle Londres, aparcamientos de Economía y Veterinaria | Dibujadas en `tools/cercas.mjs` con fotos a pie de calle | hecho |
| Marquesinas del campus sin soportes | Postes, vigas y cubierta de chapa | hecho |
| Santuario de la Montaña | La malla de 4 m convertía los muros de contención en rampas enlosadas. La cumbre tiene ahora su propia malla de medio metro (`caceres-cumbre.ts`), con muros de mampostería, pretil encalado, rampa de adoquín, paseo con pasamanos y peñas; el edificio, encalado y con teja | hecho |
| Ladera de la Montaña | El reparto de barrios por la foto tomaba la roca y la sombra por suelo gris y enlosaba el monte. En `MONTE.WILD` (`tools/monte.mjs`) solo hay suelo hecho junto a las casas. La explanada cae a levante en talud y el camino sube a su esquina sin jorobas | hecho |
| Mapa en primera persona | No se podía mover: con el mapa abierto no se dibuja la calle, y era al dibujarla cuando se soltaba el ratón | hecho |
| Estatua del Brocense | Pedestal de sillares sobre césped, maceteros y plátanos en su isleta (`tools/brocense.mjs`) | hecho |
| Cochera de autobuses | Patio llano, autobuses en sus plazas, garita, marquesina y tapia pintada | hecho |
| Letras de la Plaza Mayor en negro | El tamaño del monumento llegaba como color. Vuelven a ser amarillas | hecho |
| Pelo por el techo de los coches bajos | Cada ocupante se ajusta al techo de su coche | hecho |
| Coches y uniformes de la policía | Tres modelos nuevos y rotulación como la de las fotos; hombres y mujeres con cara, pelo y equipo propios | hecho |
| Montículos en la calle Fray Bartolomé de las Casas | La nave de Talleres Rosillo subía el suelo a la cota de su puerta también por detrás, donde la calle va 4 m más baja. Las doce naves del mapa solo igualan ya su frente | hecho |
| No se podía saltar encima de nada | `Espacio` sube a coches, bancos, sillas, muros y letras de hasta 2,35 m; corriendo, lo estrecho se salta de largo (`src/core/leap.ts`) | hecho, jugando |
| No se podía pegar a quien está sentado o en moto | El golpe llega a los moteros, que caen; a quien está sentado se le alcanza desde algo más lejos y se levanta | hecho, jugando |
| Locales saturados | Menos baldas, género en grupos con huecos, colores más apagados y unos 40 muebles y cuadros menos | hecho |
| El subfusil tapaba la mira en primera persona | El arma larga va más baja y a un lado; todas dispersan menos | hecho, jugando |
| Las balas chocaban por encima del capó | El alto de cada coche se mide en su modelo, casilla a casilla (`src/game/carShape.ts`) | hecho, prueba y jugando |
| Objetos de eventos que se quedaban | Si nadie los atiende en 14 s van desapareciendo, también cuando los del evento huyen y no se atreven a volver | hecho, prueba y jugando |
| Palacio de Congresos y El Perú | Cuerpos y fachadas nuevos (`tools/emblemas.mjs`, `src/world/landmarks.ts`) | hecho |

Límites que quedan:

- Al Palacio de Congresos se entra por la fachada norte; la puerta de la esquina, que es la de verdad, solo es decorado.
- Quedan esquinas de vallas abiertas que no se pudieron comprobar con fotos; no se han cerrado para no inventar.

## Centro comercial y vallas, 26 de diciembre

| Fallo | Qué pasaba | Cómo se vio |
|---|---|---|
| Ruta de la Plata sin interior | Era una nave ciega con dos rótulos. Rehecho por fuera y por dentro | aviso del usuario, Catastro, foto aérea y a pie de calle |
| Entrada del aparcamiento cortada | El ramal tenía un solo carril y acababa en un bordillo, a un lado de la boca | jugando |
| Ruta de la Plata poco parecida | Fachadas lisas, techo plano en las galerías, plaza sin terraza y aparcamiento a medias. Rehecho con fotos delante | aviso del usuario y fotos a pie de calle |
| Boca del aparcamiento fuera de sitio | Estaba doce metros al este; llevada a la esquina, con su paso de peatones | a pie de calle y foto aérea |
| Cubierta que tapaba las bóvedas | Desde dentro se veía un forjado pardo, y un conducto atravesaba la de la plaza | jugando |
| Faltaban vallas | Pistas, piscinas, parques, bloques, naves y fincas estaban abiertos | aviso del usuario y fotos |

## Monumentos y webs, 26 de diciembre

| Fallo | Qué pasaba | Cómo se vio |
|---|---|---|
| Rotonda de Alfonso IX vacía | Solo había árboles: faltaban casi todas las estatuas de los barrios. Ahora hay 25 piezas más | aviso del usuario, OSM y fotos |
| Monumentos irreconocibles | Hernán Cortés, Gabriel y Galán, Muñoz Chaves, los cofrades, San Jorge y otros eran bultos. Rehechos con fotos delante | jugando |
| Copas que tapaban estatuas | Se quitan los árboles pegados a Gabriel y Galán, Muñoz Chaves y San Pedro de Alcántara | jugando |
| Webs sin portada | Se entraba directo al contenido, y siete eran solo texto | aviso del usuario |

## Policía, 26 de diciembre

| Fallo | Qué pasaba | Comprobado |
|---|---|---|
| «No hay delitos» | El modo creativo se guarda de una partida a otra y traía «Sin policía» puesto: borraba la búsqueda en cada fotograma | prueba y jugando |
| Los coches patrulla no llegaban | A los 6 s sin verlo lo daban por perdido, antes de llegar, y daban vueltas a 80 m | prueba y jugando |
| Nadie acudía a la Plaza Mayor ni a la ciudad vieja | La calzada más cercana está a 200 m y los refuerzos solo sabían venir en coche | prueba y jugando |
| Agente parado en la Plaza Mayor | No alcanzaba el extremo de su ronda. Ahora va por el camino, y si está ocupado sigue por el otro | prueba y jugando |
| Agentes quietos junto al coche del jugador | Otro coche en medio les tapaba la vista | jugando |
| Más patrullas de la cuenta, y en atasco | Se contaban mal las que ya estaban en la calle; las de atrás se quedaban en la cola sin bajar a los agentes | jugando |

## Repaso del 25 de diciembre: calles, tiempo y viviendas

| Fallo | Qué pasaba | Comprobado |
|---|---|---|
| Ninguna casa abierta en Cáceres | Forzar cerraduras y robar en casas solo servía en la zona de pruebas: el mapa real no tenía ninguna | prueba y jugando |
| Coches sin luces de noche | Faros y pilotos apagados siempre | jugando |
| Línea de detención sobre el paso de cebra | En cruces apretados se pintaba encima de las bandas | prueba |
| README desfasado | Hablaba de una zona inventada | código |
| Pasos de peatones torcidos o a medias | 374 de 2697 iban al sesgo en la boca de un cruce, 141 se quedaban en mitad de la avenida y 4 se pisaban; unos 170 acababan en la hierba | prueba y jugando |
| Pintura y parches encima de las bandas | Cebreados, líneas y remiendos de asfalto cruzaban los pasos | prueba y jugando |

**Después, el mismo día:** los faros alumbran a personas y paredes, el agarre baja en mojado y las casas tienen algo que robar. Probado
jugando: forzar la cerradura (tres pernos), aviso del testigo y los cuatro muebles. El espejo del baño, que quedaba en el aire al
cortarse el tabique, ahora se quita con él.

**Último repaso:** a un vecino se lo podía tomar por un mecánico o un vendedor (compartían número) y salía «Hablar con el mecánico» dentro
de una casa; corregido, y además un tabique por medio ya no deja hablar con el del taller. Las terrazas se vacían cuando llueve, los
faros se cortan en lo que tienen delante y en las casas puede haber alguien. Todo probado jugando.

**Casas de dos plantas:** al probarlas salieron cuatro fallos que ya estaban.

| Fallo | Qué pasaba | Comprobado |
|---|---|---|
| La policía no entraba en muchas casas | La cuadrícula de caminos no pasa por una puerta estrecha en un muro girado: en 6 de las 16 casas probadas se quedaban fuera | prueba y jugando |
| La patrulla paraba en la calle de atrás | Iba a la calzada más cercana en línea recta y los agentes se quedaban plantados sin camino. Si te perdía de vista dentro de una casa, seguía de largo | prueba y jugando |
| Los caminos a pie se calculaban varias veces | Por redondeo, cada celda ya mirada parecía mejorar y se repetía. Ahora se miran un 25 % menos y se encuentran más caminos; afecta a todo el que anda | medido |
| Cuatro casas con la puerta a un patio cerrado | No se podía llegar a ellas desde la calle | prueba |

## Repaso del 26 de diciembre: fallos y límites

| Fallo | Qué pasaba | Comprobado |
|---|---|---|
| Los disparos no cruzaban los cristales | Ventanas, escaparates y lunas paraban la bala; en los autobuses las lunas contaban como chapa y ni se podía apuntar al conductor | prueba y jugando |
| San Francisco Javier no se reconocía | Llevaba la fachada corriente de las iglesias, sin portada ni escalera, y San Jorge estaba suelto en la plaza | prueba y jugando |
| Tejados abiertos por los hastiales | El canto y la cara de abajo del alero iban rectos de esquina a esquina, sin subir a la cumbrera, en todos los tejados a dos aguas | jugando |
| Ventanas enterradas en el tejado de al lado | En casas viejas arrimadas a otra más baja | prueba |
| Peatones que cruzaban por cualquier sitio | La búsqueda se rendía antes de dar con el paso. Fuera del paso, en rutas calculadas: del 10,5, 30, 11,3, 13,8 y 3,7 % al 7,7, 7,4, 6,3, 1,6 y 0,4 % | medido |
| Coche parado tras otro que no se mueve | A los 6 s da marcha atrás y lo rodea | prueba |
| Roces leves entre coches | Cada uno miraba solo su carril. Ahora frena si, siguiendo los dos igual, llegaría a tocar a otro | medido: ninguno en tres sitios |
| Cuerpos que se atravesaban | No chocaban entre sí ni con los coches | prueba |
| Peatones que se deslizaban ante un coche | Se movían de lado a velocidad fija, sin arrancar ni animación, y el roce lento los empujaba a tirones. Ahora corren, saltan o dan unos pasos | prueba y jugando |
| Atropellados dentro de una pared | Quien tocaba un coche quedaba libre de todo choque, también con las paredes, y el cuerpo suelto solo miraba siete de sus trece puntos | prueba y jugando |
| A la gente sentada no se la atropellaba | El banco paraba el coche y el golpe se calculaba después, ya a cero. Ahora cuenta la velocidad que traía y alcanza a quien está sentado en lo que se ha golpeado | prueba y jugando |
| Peatones que seguían andando por la calzada | Una vez en ella, cualquier atajo recto les valía. Ahora salen, y quien pasea descarta los sitios sin paso | prueba y medido |
| Pasos «torcidos» que quedaban (32) | Revisados los seis más señalados: van a escuadra con la calle. La medida contaba la isleta redonda como desvío | jugando |
| Coronilla y pelo que asomaban por el casco | El casco era justo para la cabeza media, y las hay más altas | jugando |
| Ermita de los Mártires irreconocible | Llevaba la fachada corriente de las iglesias y el tejado a lo largo, no hacia la explanada | jugando |
| Árbol en medio del mercadillo | Los rincones no apartaban los árboles que les cayeran dentro | prueba |
| Bandas cortas en pasos oblicuos | Quedaba un hueco triangular hasta el bordillo | prueba |

## Corregidos

### Graves

| Fallo | Qué pasaba | Comprobado |
|---|---|---|
| Caída de FPS | 21 luces de farola calculadas en cada píxel, también apagadas, y demasiadas mallas por casa, coche y persona. Cifras en [STATE.md](STATE.md#medido) | jugando |
| Memoria que no se liberaba | Se acumulaba lo de cada vecino y conductor que se marchaba | jugando |
| Atascos sin fin | Un coche encajonado retrocedía 16 cm y repetía para siempre; detrás se paraba toda la calle. Ahora retrocede cada vez más y, si lleva 25 s bloqueado y nadie lo ve, se retira | prueba y jugando |
| Enganchado en una señal o una farola | Recular contaba como haber avanzado, olvidaba los intentos y repetía lo mismo. Ahora recuerda el enganche, cede de ancho en cada intento y al tercero pasa. Si queda de espaldas al carril, maniobra en vez de dar vueltas. De 27 cruces con atasco a ninguno, en 21.236 | prueba |
| La camilla atravesaba los coches | Se sacaba sin mirar si había sitio y giraba sobre lo que hubiera. Ahora se comprueba dónde cabe, el tráfico deja hueco detrás y, si no lo hay, un paramédico adelanta la ambulancia | prueba y jugando |
| La ambulancia volvía a por un herido ya ingresado | Al bajarlo en el hospital se le tomaba por otro caído | prueba |
| Nadie rodeaba al jugador parado en la calzada | Cola infinita detrás. Ahora esperan 12 s, se echan atrás y lo rodean | prueba |
| Detención con una tienda abierta | El jugador aparecía en el inicio con la tienda aún en pantalla | jugando |
| Salir del coche dentro de otro | Con un coche al lado, el jugador bajaba dentro de él. Ahora busca otra puerta o avisa de que no hay sitio | jugando |
| Policías plantados | Al acabar la búsqueda, el agente iba al último sitio de la persecución y no volvía a su ronda | prueba |
| Explosión sin daño al conductor | El vecino que iba dentro de un coche que explotaba salía ileso | código |

### Medios

| Fallo | Qué pasaba | Comprobado |
|---|---|---|
| Cuadros, carteles y espejos en el aire | Seguían a la vista al recortarse su pared | prueba y jugando |
| Cuadros encima de las ventanas | En el bar y en las casas | prueba y jugando |
| Carteles del revés | Se veía un rectángulo negro: el dibujo miraba a la pared | jugando |
| Trato con la calle desde un piso | Se podía saludar, robar o atracar a quien pasaba por debajo | prueba |
| Denuncia repetida por el arma ilegal | Abrir y cerrar la rueda junto a un agente sumaba el delito otra vez | jugando |
| El botín, para quien no era | Si otro coche atropellaba al ladrón, contaba como captura del jugador | prueba |
| Bala gastada sin disparar | El agente con alguien en medio contaba el tiro igualmente | prueba |
| Puertas de emergencia mal calculadas | Con el coche en diagonal y los lados tapados, no se podía salir | prueba |
| Coche nuevo encima de otro | Si la plaza propia estaba ocupada, quedaban los dos trabados | código |
| Coches de exposición de piedra | Los disparos no los dañaban. Ahora sí, es delito y se reparan al abrir la tienda | jugando |
| Memoria del taller y de las ventas | Cada alerón o neón probado y cada coche vendido dejaban restos | jugando |
| Volver a robar el mismo coche | Bajarse y subirse contaba como otro robo | código |
| La policía no subía a las plantas altas | Arriba no te detenían. Ahora suben por la escalera | prueba y jugando |
| Agentes subiendo y bajando sin parar | El repaso de la población los devolvía a la calle en cada fotograma | jugando |

### Leves

- Bocadillo vacío al saludar a quien solo te conocía de invitarle en el bar (*prueba*).
- El saludo de la tienda seguía en rojo tras una compra rechazada (*jugando*).
- «Son las 1:30» (*prueba*) y «confiscada(s)».
- «Guardas el arma» sin llevar ninguna (*código*).
- «Devolver» podía ofrecerse a otra persona si el dueño ya se había ido (*código*).
- No se podía atracar a nadie si el más cercano ya había sido atracado (*código*).
- Los bocadillos de quien se iba quedaban en la página (*código*).
- `P` devolvía al inicio estando caído (*código*).

- Desde la calle se podía intervenir en lo que pasaba dentro de un local, a través del muro (*juego*).
- El menú se maneja con flechas, `Intro` y `Esc` (*juego*).
- Con una tienda o el menú abiertos vuelven a funcionar F5, F12 y los atajos con Ctrl (*juego*).
- `F` junto a alguien con un arma en la mano ya no atraca: solo `X` (*código*).
- El arma ilegal que confisca la policía vuelve a su escondite (*código*).
- La policía dejaba de reconocer un coche robado a los pocos segundos: lo apuntaba por su puesto en una lista que cambia con el tráfico (*juego*).
- Las manos eran planas y sin dedos, la ropa iba pintada sobre el cuerpo y el pelo parecía un casco (*juego*).
- En la vista a ras de suelo, las nubes de noche salían casi blancas (*juego*).
- El zócalo de la casa y algún hueco cruzaban el paso de los soportales de la Plaza Mayor, por ejemplo en la calle Paneras (*juego*).
- En primera persona el arma tapaba media pantalla y, mirando arriba o abajo, el brazo se doblaba y la mano la soltaba (*juego*).
- Las furgonetas eran una caja con las lunas hasta el techo (*juego*).
- Al bajar del coche en el aparcamiento del centro comercial, o bajo un puente, se aparecía en la planta de encima (*juego*).

## Reporte del 28 de diciembre

Todo corregido; capturas en `docs/evidence/reporte-28-dic/`.

| Fallo | Causa | Arreglo |
|---|---|---|
| La mano atravesaba el subfusil | Las manos eran las de la figura, dobladas a ojo sobre un arma sin empuñadura de verdad | Manos y armas modeladas la una para la otra (`gripHands.ts`) |
| Sin apuntar, el arma cruzada en la barriga y los codos hacia fuera | La postura bajada venía de antes de cambiar las manos | Cruzada y pegada al cuerpo, con los dos codos doblados (`READY` y `ELBOWS` en `hold.ts`); la pistola, junto al muslo |
| Las manos no cogían bien el arma | La izquierda tenía la muñeca en el lado del meñique, y las dos acababan en un muñón recto que no seguía al brazo | Palma de una pieza, la izquierda cambia de forma según de dónde llegue el brazo, y una muñeca que se dobla hasta la manga (`gripHands.ts`); mismo color que el resto del cuerpo |
| Al pausar con `ESC` no salía el cursor | La mira oculta el cursor y, con el juego parado, nadie la quitaba | Se quita al abrir cualquier pantalla; a ras de suelo ya no lo oculta. Al volver se recupera el ratón o se avisa de que hace falta un clic |
| Coleta suelta en el aire tras la gorra | Se ata en la coronilla, que la gorra aplasta | Con gorra o sombrero se ata en la nuca (`lowerTail`) |
| Balas cortas y dispersas | Alcances de 11 a 18 m y mucha dispersión | Pistola 70 m, subfusil 85, escopeta 35, y cerca de la mitad de dispersión o menos |
| La cabeza no mataba | Era un multiplicador, y sin apuntar a alguien no se miraba dónde daba | Un tiro mata, y la altura de la bala decide la parte |
| Misma mira para todo | Una sola cruz | Una por arma, y marca al acertar |
| Coches y furgonetas de los ochenta | Furgonetas hechas alargando un turismo: cintura baja, lunas hasta el techo, morro largo | Furgonetas nuevas de una pieza, con lunas pequeñas y altas; ocho turismos rehechos |
| No se podía montar detrás del furgón | El de la policía no tenía caja, y en los demás había que acertar con un hueco de dos metros | Todos tienen caja y se abren desde cualquier punto de la trasera |
| La policía salía siempre del mismo sitio | Siempre se elegía el primer hueco oculto y la calle más corta | Rumbos repartidos, y se evitan las cuatro últimas salidas |
| A pie no llegaban coches | Una calle a más de 85 m, o lejos del jugador, no valía para salir | Se busca calzada a 240 m y se baja donde menos hay que andar |
| Te llevaban a una calle sin comisaría | Sitio fijo | La más cercana de las tres de verdad |
| Comisarías genéricas | Eran bloques corrientes | Rehechas con la planta de OSM, las alturas del LiDAR y fotos |
| Tirones al saltar | La altura y el avance iban por tramos, con esquinas | Una sola curva suave, carrera que se conserva y varias maneras de pasar |

### Repaso de lo que podía fallar

- Un error en un solo fotograma dejaba la imagen congelada para siempre. Ahora se salta y, si se repite, se saca al jugador a la calle (`steadyLoop.ts`).
- Con el almacén del navegador prohibido (ventana privada, o el juego dentro de otra web) no arrancaba (`storage.ts`).
- Si la tarjeta gráfica se reinicia, el juego espera, recupera la imagen y rehace los reflejos.
- Un corte de la conexión al cargar dejaba el juego sin gente o sin algún coche: se reintenta tres veces.
- Encajado dentro de un muro o entre dos coches, a los segundo y medio de empujar se sale al hueco más cercano.
- Una posición imposible del jugador o de su coche se corrige sola.
- Unos 4.000 pasos pulsando teclas al azar en ocho sitios, con y sin tráfico: ningún error.

## Movilidad, 28 de diciembre

Revisado con recorridos al azar a pie y en vehículo, primero por toda la ciudad y luego por 56 sitios con los edificios cargados.

| Fallo | Antes | Ahora |
|---|---|---|
| Empujando en oblicuo (a 30° de ir de frente) contra una pared en diagonal, el jugador se quedaba clavado | 62 de 68 paredes | 1 de 126, y avanza el 91 % de lo que debe |
| El coche que rozaba una pared en diagonal se frenaba de más o en seco | a 25° de la pared avanzaba el 65–77 % y daba golpes de 5,8 m/s | 82–87 % y 2,6 m/s |
| Coches y motos se hundían al subir cuestas deprisa y flotaban al bajarlas | 20–30 cm | 0 |
| Un coche con una rueda colgando de un muro se hundía | 1 m | 0 |
| El jugador se frenaba en seco al borde de escalones de medio metro | varios sitios del casco viejo | se deja caer, o resbala por el borde si es alto |
| Al subir a un canto en pleno salto o correr cuesta arriba, el cuerpo daba un brinco | 10 veces en 1.589 paseos por la ciudad | 4 en 1.573 |
| Quien caía entre un pilar y un muro no podía salir hasta segundo y medio después | 1 sitio | sale al empujar |
| Al subir a un coche podía elegir una puerta al otro lado de un muro y caminar hacia ella sin llegar | — | elige otra; si no hay, lo dice |
| Bajar del coche por el lado de un muro, con caída al otro lado | 5 de 1.500 | elige el lado llano |
| Al caerse de la moto bajo un puente se aparecía encima | visto en el código, sin repetir en el juego | corregido |

Sin fallos: 1.216 caídas junto a paredes, 23 escaleras de edificio, levantar la moto, entrar y salir de la caja de la furgoneta, volar y aterrizar, y subir y bajar del autobús.

Queda: al saltar entre objetos bajos, alguna vez el cuerpo sube 25–35 cm en un solo fotograma (12 en 2.064 paseos).

## Choques, saltos y puntería, 28 de diciembre

| Fallo | Antes | Ahora |
|---|---|---|
| Al apuntar a alguien agachado, la cabeza se buscaba a la altura de una persona de pie | fallaba de rodillas, en cuclillas o encogido | se usa la cabeza que se ve; comprobado en siete posturas |
| Un coche ardía con unos cuatro golpes, fueran como fueran | a partir de 34 km/h, todos dañaban igual | a 50 km/h pierde un 10 %; a 120 km/h, un 65 % |
| Quien conducía no notaba los choques | — | daño desde 32 km/h y sale despedido desde 83 km/h |
| Los coches seguían pegados al suelo al pasar un cambio de rasante | — | despegan, caen y se hunde la suspensión |
| Coches invisibles con los que se chocaba | el tráfico sacaba coches sin su modelo descargado; los aparcados tapados por otro no se dibujaban pero estorbaban | ninguno en 94 comprobaciones por la ciudad |
| Quien moría de un golpe no salía lanzado | caía en el sitio | sale despedido |

Los coches invisibles no se llegaron a repetir antes del arreglo: las dos causas se encontraron leyendo el código.

## Agua, 28 de diciembre

| Fallo | Antes | Ahora |
|---|---|---|
| El agua de los arroyos era una tabla plana | opaca, de 3 m de ancho y 45 cm por encima del lecho | llena el cauce, corre y deja ver el fondo |
| El agua no hacía nada | se atravesaba como el aire | frena, salpica, suena y abre ondas |
| Crecían matas dentro del cauce | — | solo en la orilla |

## Distancia de dibujo, 29 de diciembre

| Límite | Antes | Ahora |
|---|---|---|
| Distancia a la que se ve la ciudad | unos 820 m | 3,2 km, la ciudad entera |
| Trozos con fachadas completas, a ras de suelo | 7 × 7 | 13 × 13 |
| Árboles de bola a partir de unos 110 m | sí | a partir de unos 200 m |

## Coches y tiendas, 29 de diciembre

| Fallo | Antes | Ahora |
|---|---|---|
| En ropa y peluquería, un murete podía tapar al personaje | la cámara se quedaba donde estuviera | busca un ángulo despejado |
| Al elegir un coche cuyo modelo aún no había llegado, no se veía nada | hasta volver a elegirlo | se pide al momento y aparece solo |
| Los coches nuevos no se encontraban en la tienda del móvil | mezclados al final de «Lujo», y las fotos salían rotas hasta volver a entrar | sección «Novedades» la primera, las mismas secciones que en el concesionario, y las fotos aparecen solas |
| Coche muy bajo en primera persona: la vista quedaba dentro del techo | solo en el Vendaval, nuevo | los ojos bajan (`brow` en `carModels.ts`) |

## Abiertos

| Fallo o límite | Importancia |
|---|---|
| El juego ocupa unos 2,7 GB de memoria, y no se sabe en qué se va la mayor parte | Media |
| Algunos peatones cruzan por fuera del paso (del 0 al 6 % según el sitio) | Baja |

Los demás límites conocidos están en [STATE.md](STATE.md#problemas-conocidos).

## Sin comprobar

- FPS **con batería**: las medidas de ahora son con el portátil enchufado, y la caída se vio con batería.
- Equipos más modestos y otros navegadores.
- Un atasco de seis coches en la calle alta (`docs/evidence/revision/atasco-antes.jpg`) se deshizo antes de
  saber qué coche lo empezó. No se ha repetido en siete persecuciones seguidas, y el arreglo general lo cubre.
- El sonido no se ha revisado; quedó aparte.
