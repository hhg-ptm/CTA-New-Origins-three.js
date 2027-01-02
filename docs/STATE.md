# Estado — 2026-12-31

Rama `prototipo-hito-1`. El detalle anterior está en [HISTORY.md](HISTORY.md);
parte de lo que describe (saqueo, peso, comercio con civiles, cámara
ortográfica) ya no existe.

## Hitos

1. **Base jugable en gris: hecho.**
2. **Muestra con gráfico final: hecha.** El usuario dio por bueno el estilo y pidió
   pulir cabeza, animaciones y niebla (hecho).
   Después pidió las armas y corregir la conducción: **hecho.**
   Luego, policía armada, atropellos y sonido: **hecho; el sonido, pendiente de que
   lo escuche.** Comportamiento de los peatones: **hecho, pendiente de su visto bueno.**
3. Resto del prototipo con ese estilo: clima, muebles, viento. **Hecho, pendiente de su visto bueno.**
4. Funciones: saltar vallas, hecho. Peatones, policía, daños del coche, tráfico, dueños de coches, grupos,
   atracos, interfaz, coches patrulla y tiendas, adelantados.
   **Ambulancia: hecha, pendiente de su visto bueno.** Quien encuentra un cuerpo (o un agente, por radio) pide una;
   sale una del hospital más cercano con sirena, bajan dos paramédicos, lo estabilizan, lo suben a la camilla y se lo llevan a
   urgencias (`src/game/medics.ts`). Por dónde cabe la camilla lo dice `src/game/bedPath.ts`. Los coches corren a su punta real solo con `W`.
5. Mapa real de Cáceres (OSM, IGN, Catastro). **Cánovas: hecho. Semáforos y autobuses: hechos,
   pendientes de su visto bueno.** El resto va por partes, cada una con su visto bueno:
   1. San Antón, San Juan, Pintores, Plaza Mayor y muralla de poniente: **hecha y aprobada.**
   2. Ciudad Monumental, intramuros: **hecha, pendiente de su visto bueno.**
   3. Norte (Las Delicias, plaza de Argel, Barrio Nuevo, Margallo, Audiencia, Santiago, San Blas y plaza de toros): **hecho, pendiente de su visto
      bueno.**
   4. Oeste (La Madrila, Virgen de Guadalupe, Argentina, El Perú, parque del Príncipe y campo hasta la Ronda Norte): **hecho, pendiente de su
      visto bueno.**
   5. Sur (Antonio Hurtado, Alemania, El Rodeo, Ciudad Deportiva, hospital San Pedro, estación, Palacio de Congresos y avenida de la
      Hispanidad): **hecho, pendiente de su visto bueno.**
   6. Este (San Marquino, Tenerías, Vadillo, Fuente Concejo, San Francisco, Huerta del Conde, Espíritu Santo, Ribera del Marco y Ronda
      Sureste): **hecho, pendiente de su visto bueno.**
   7. Sur profundo (estación de autobuses, Nuevo Cáceres, Las Trescientas, Llopis Ivorra, Maltravieso y Vistahermosa): **hecho, pendiente
      de su visto bueno.**
   8. Norte alto (Aguas Vivas, cementerio, Montesol y parque comercial de la Ronda Norte): **hecho, pendiente de su visto bueno.**
   9. Poniente (Cabezarrubia, La Sierrilla, Los Castellanos, El Vivero, Macondo, Los Arenales y El Junquillo): **hecho, pendiente de su
      visto bueno.**
   10. Tres brazos: Mejostilla y Gredos, Aldea Moret y Las Capellanías: **hecho, pendiente de su visto bueno.**
   11. Campus de la Universidad y polígono Mejostilla, con el viaducto de la Ronda Sur: **hecho, pendiente de su visto bueno.**
   12. La Montaña (carretera, santuario, mirador, Sagrado Corazón y casa de ejercicios) y las cocheras de los autobuses: **hecho, pendiente
      de su visto bueno.**
   13. Recinto ferial, con el hípico y la ITV, y polígono Ganadero: **hecho, pendiente de su visto bueno.**
   14. Campo de entre los barrios, con la A-66, la carretera de Torrejón, el Guadiloba y la sierra: **hecho, pendiente de su visto bueno.**
6. Misión corta: **hecha, pendiente de su visto bueno.**
7. Negocios, bandas y viviendas, por fases y cada una con su visto bueno ([ADR-0006](ADR-0006-negocios-y-viviendas.md)), en la rama `negocios`.
   Fases 2 a 5 (locales, ventas y personal, mejoras, sospecha, bandas y pisos): **hechas y aprobadas.** La 6, que lo une todo (ordenador de casa,
   finanzas, vida en los pisos, visitas y equilibrio): **hecha, aprobada y publicada (2 de enero).**
8. Propiedades: garajes, casas y registro común con los negocios ([ADR-0007](ADR-0007-propiedades.md)). **Hecha, con su visto bueno (2 de enero).**
9. Casas de lujo y vida en casa ([ADR-0008](ADR-0008-casas-de-lujo.md)). **Hechas las seis fases y publicadas.**
10. Más adelante, cuando lo pida el usuario: anuncios. El juego es de navegador.

## Qué hay

- Optimización del 30 de diciembre, con medidas, descartes y el ajuste de resolución: [OPTIMIZACION.md](OPTIMIZACION.md). Se mide y se
  comprueba que nada cambia con [tools/medir](../tools/medir/LEEME.md). Al añadir un material que aparezca a
  media partida hay que ensayarlo en `warmUp` (`src/main.ts`), o su primer dibujo para el juego hasta medio segundo.
- Coches humildes de Almena, la marca inventada: Hurdes, Coria y Plasencia, y los furgones Arroyo y Tajo. Salen en el tráfico y aparcados, y se
  venden en el concesionario popular. Se generan con `tools/create_car.py`.
- Otras tres marcas inventadas, cada una con su escudo (`make` en `tools/create_car.py`): **Hinode**, japonesa (Sora, utilitario; Nami, híbrido;
  Tora, cupé de los ochenta; Yama, todoterreno grande), y las españolas **Dehesa** (Encina, todoterreno de finca) y **Cigüeña** (Romera,
  furgoneta de los sesenta con caja; Centella, cupé de los cincuenta). Capturas en `docs/evidence/marcas-y-manos/`.
- Nueve coches de gama alta con marcas inventadas, hechos por perfiles con `tools/create_premium.py` (formas en `tools/premium.py`, piel y
  recortes en `tools/carroceria.py`): Brennau Umbra, Auerbach Albor (Gran Coupé, Cabrio y Coupé), Karrer Pimienta, Cavalcanti Novanta,
  Bravante Vendaval, Kaltenbach Bastión y Harlan Halcón R. Salen poco en el tráfico y se venden en Automóviles Silva. **Pendientes del visto
  bueno del usuario.** El Vendaval es un diseño propio: la foto de referencia era un coche de otro juego.
- Comprar (`src/ui/shop.ts`): el rótulo de la tienda y, debajo, su tarifa. Con varias secciones se empieza por la lista de ellas. Lo que se
  prueba se ve en la escena, con la cámara en la parte del coche que toca; lo demás, en una etiqueta con su foto.
- Taller (`src/game/tuning.ts`): pintura brillante, metalizada, mate, satinada, perlada y cromados; pinzas de freno, seis escapes
  (`src/render/exhaust.ts`), petardeo con llama, alerones y humo de rueda de color. `W` con el freno echado quema rueda.
  Capturas en `docs/evidence/coches-y-taller/`.
- Las furgonetas actuales (la de siempre, Arroyo, Tajo y el furgón de la Central) tienen frontal propio (`face: 'van'`), cintura alta (`belt`), lunas
  pequeñas (`door_glass`) y costado de una pieza. Los turismos corrientes comparten la cara `hatch` con distinto `style`. Siguen siendo antiguos
  a propósito el clásico, el Tora, la Romera, el Encina, el Yama y el todoterreno.
- En primera persona, sin apuntar, las dos manos cogen el arma, y hombros y codos giran con la mirada (`LOW` en `src/game/hold.ts`).
- Caja de las furgonetas (`src/game/cargo.ts`; la de siempre, Arroyo, Tajo, Romera y el furgón de la Central): portones que se abren, sitio para ir sentado detrás aunque conduzca
  un vecino, carga (armas, munición, dinero y botín) y gente secuestrada, de dos a cuatro personas según el modelo. El secuestro es un delito
  propio y, con la furgoneta a más de 40 m durante 75 s, quienes van dentro se escapan y avisan. Capturas en `docs/evidence/furgones/`.
- El juego arranca en la Plaza Mayor, unida a Cánovas en un solo mapa. La zona inventada sigue en el menú, *Opciones*, o con `?zona=pruebas`.
- Zona inventada (`src/world/zones/prototipo.ts`) con 3 m de desnivel: placita alta, soportal,
  escalinata, muros de contención y, al sur, una plaza baja con bar, terraza, ultramarinos y
  pista de petanca. Tres calles en circuito, con plazas de aparcamiento. **No es ningún lugar real.**
- Cámara en perspectiva con giro, inclinación y zoom suaves; corte de muros a
  cualquier ángulo ([ADR-0004](ADR-0004-camara-terreno-y-zonas.md)).
- Personaje, peatones y coche siguen el relieve.
- Armas, armería, dinero (€) y policía se conservan. Sin supervivencia.
- Tres cámaras con `O` o desde el menú: desde arriba, tercera y primera persona (`src/render/viewpoint.ts`). Se recuerda la
  elegida (`cta-camara`). A ras de suelo el ratón gira la vista, la mira va al centro y la bala sale hacia lo que señala, también
  arriba y abajo. En primera persona se ve el cuerpo de verdad, sin la cabeza, y el arma sigue a la mirada (`src/game/hold.ts`).
  En tercera, la cámara se acerca si topa con una pared, un techo, un dintel o una escalera, y entra en los edificios con el personaje; conduciendo se queda detrás. La gente y los coches aparecen tras una
  casa o a más de 95 m. El edificio en el que se está se monta entero, con techo. Capturas en `docs/evidence/camaras`.
- Se puede subir a coches, bancos, sillas y muros, y andar por encima. El alto de la carrocería se mide en cada modelo y vale también
  para las balas (`src/game/carShape.ts`). Capturas en `docs/evidence/saltos-y-locales`.
- Saltos según el obstáculo (`moveOf` en `src/core/leap.ts`): andando o corriendo contra algo se pasa al otro lado (brinco, paso de lado con la mano,
  salto con las dos manos, deslizarse por el capó o trepar); parado delante, se sube encima. Al caer corriendo desde lo alto se rueda.
- Motos: tirada en el suelo choca solo su silueta y se pasa por encima; se levanta, y el casco se coge, se pone y se deja en ella, también los
  vecinos (`src/core/ride.ts`, `src/game/bike.ts`). Con la policía detrás no se lo pone. Capturas en `docs/evidence/motos-y-parkour`.
- Los bancos y las sillas de las terrazas tienen respaldo (y el banco, reposabrazos) también para las colisiones. Encima de algo, cada pie busca
  su apoyo; a lo bajo se sube de un paso, con la rodilla doblada, y parado delante se apoya un pie. Capturas en `docs/evidence/apoyo-de-pies`.
- Marca inventada Almena (escudo con una almena): el Jerte sustituye al utilitario de antes y el Monfragüe, nuevo, ocupa en la calle
  huecos de la berlina, el familiar y el todocamino. Salen de `tools/create_car.py` (`face: 'hatch'`). Capturas en `docs/evidence/coches-almena`.
- A ras de suelo se ve hasta 820 m. La calima deja limpia la calle, empieza a notarse a unos 200 m y cierra el fondo; sigue siendo más espesa al
  amanecer y con lluvia (`src/render/mist.ts`).
- **Iglesia de San Juan, por cuerpos** (`src/world/zones/caceres-sanjuan.ts` y `src/world/sanjuan.ts`): nave con contrafuertes, cuerpo del reloj,
  capilla, torre de campanas, ábside con rosetón y sacristía. **Estimado:** los altos. La lámina de la portada y el interior no están.
- **Gasolinera de la avenida de la Universidad**, donde el Catastro daba una nave: marquesina negra, tienda y poste de precios (nombre inventado,
  «Repsal»). Va, con las fincas corregidas de la plaza de Albatros, en `tools/rehechos.mjs`.
- **La Madrila:** la plaza de Albatros es de solería, con La Luciérnaga y Sala Penumbra en sus soportales; la Sala Niza y los bares de copas, en
  Doctor Fleming, Niza y Bruselas. Los bloques llevan las franjas de sus forjados (`src/world/zones/caceres-madrila.ts`). **Inventado:** los nombres.
- Lista del usuario del 27 de diciembre (detalle en [BUGS.md](BUGS.md)). Lo que se hizo a mano está en `tools/`: `calzada.mjs` (reparte las
  jorobas de las calles), `cercas.mjs` (vallas), `brocense.mjs` (isleta de la estatua) y `emblemas.mjs` (cuerpos del Palacio de Congresos y
  de El Perú, vestidos en `src/world/landmarks.ts`). `src/core/ride.ts` lleva las fases de subir, bajar y echar a alguien del coche.
- **Pantalla de inicio** (`src/ui/home.ts`, conversación en `src/save/greet.ts`): va sobre la de carga y pregunta con quién se juega mientras la ciudad
  se monta detrás; el juego no echa a andar hasta que se elige. Sin cuenta se empieza siempre de cero y solo se conservan los ajustes. La zona de
  pruebas no pregunta. Medido en este equipo: 6,4 s hasta jugar, lo mismo que antes.
- **Partida guardada** (`src/save`), solo con cuenta. `format.ts` dice qué se escribe y comprueba lo que se lee; al cambiarlo hay que subir `VERSION` y
  añadir el paso en `UPGRADES`. `snapshot.ts` la recoge y la repone, `resume.ts` rehace los coches, `keeper.ts` decide cuándo: cada 15 s en el navegador y
  en el acto al comprar, cobrar, guardar en un maletero, avanzar la historia o subir de estrellas. Recoger y escribir cuesta menos de 0,3 ms.
  - **Recargar no libra de nada:** la búsqueda sigue con sus estrellas y cargos y el cerco vuelve a empezar entero; malherido, se acaba en el hospital;
    detenido, en comisaría. Si iba en coche, aparece a pie junto a él, aparcado cerca.
  - **Se guarda también a medio viaje** (taxi, viaje, entrar o salir de casa): cerrar entonces perdía lo hecho desde el guardado anterior.
  - **Si la nube no admite la partida** (reglas mal puestas, permiso denegado) se dice el motivo y se puede jugar guardando solo en ese navegador;
    sube sola cuando la nube vuelve. Solo se para de guardar si de verdad hay otra sesión más nueva.
  - **No se guarda:** peatones, tráfico, patrullas, secuestrados, puertas forzadas, fotos y llamadas del móvil, ni las abolladuras.
  - **Modo creativo:** se guarda al entrar y se deja de guardar; al salir se vuelve a esa partida. Un cartel fijo arriba (`src/ui/creativeNote.ts`) y su
    página del menú lo recuerdan. La zona de pruebas no guarda nada.
  - Para probarlo sin cuenta al desarrollar: `?cuenta=nombre`.
- **Cuentas** (`src/account`): Google y Firestore, en el plan gratuito. Cómo se ponen en marcha: `docs/CUENTAS.md`; mientras `project.ts` esté vacío solo se
  puede jugar sin cuenta. Firebase se descarga al ir a entrar o si ya había sesión. `talk.ts` es la conversación, `vault.ts` junta la nube con lo que este
  navegador no llegó a subir y `src/save/uplink.ts` decide cuándo se sube: cada 3 min si hay cambios, 60 s tras algo importante, 5 s al irse, 15 s al subir de
  estrellas, y nunca más de 80 veces por hora.
  - Cada escritura lleva el número siguiente al que hay, y las reglas (`tools/reglas`) rechazan las demás: guarda el último sitio donde se pulsó
    «Continuar», y el otro avisa y deja de guardar.
  - Quien modifique su propia partida a mano puede hacer trampas: sin servidor no hay forma de impedirlo. Solo le afecta a él.
- Pantalla de carga en `index.html`: se ve antes de descargar el juego. `src/boot.ts` lo trae y, si falla o no hay WebGL,
  lo dice con un botón para reintentar. Se quita cuando la calle ya está montada (`start` en `src/main.ts`).
  La foto, `public/portada.webp`, es la ciudad del juego vista desde el mirador de la Montaña, con sus fachadas, tejados y árboles; delante, las
  letras y alguien sentado. La ciudad va con teleobjetivo, así que se ve más cerca de lo que está. Para rehacerla cuando cambie el mapa:
  `node tools/portada/foto.mjs` (tarda un minuto).
- **Descarga y arranque (26 de diciembre).** La versión publicada baja de 20,5 a 10,4 MB y, sin contar la red, tarda en arrancar 5 s en vez
  de 10,4 (en una pestaña de fondo de este equipo). El mapa se empaqueta al compilar por columnas (`src/core/pack.ts`) y pesa 5,9 MB en vez
  de 9,7; antes se allana el terreno al que no llega la vista (`src/world/zones/lean.ts`). Los modelos se guardan en enteros
  (`src/core/packGlb.ts`): un coche son 0,1 MB en vez de 0,35. En desarrollo y en las pruebas se usan los archivos de siempre.
  Se espera solo a los coches que se ven al empezar; los demás y las miniaturas de las tiendas llegan jugando (`catchUp` en `src/main.ts`).
  Las texturas se pintan en otro hilo desde el primer momento (`src/render/paintAhead.ts`). El suelo lejano se hace por losas al acercarse, y
  la ciudad de fondo se monta hasta 480 m, no hasta 1400. En Cánovas a 1080p el cálculo de un fotograma pasa de 9,8 a 6 ms, y los picos de 19 a 10.
- **Memoria (26 de diciembre).** En Cánovas baja de unos 1450 a unos 850 MB. Los edificios grandes se levantan a 150 m y se sueltan a 240
  (`lower` en `src/world/world.ts`); más lejos se ve su volumen liso, que ahora también sale del fondo. El fondo se suelta a 700 m. Las normales
  y los colores de lo fundido van en enteros (`src/render/merge.ts`). Los resplandores de las farolas se reutilizan: había 15.178 objetos.
  Al recorrer la ciudad el navegador puede tardar en recoger lo soltado y pasar de 1,2 GB un rato.
- Contador de FPS, llamadas de dibujo y triángulos (incluye el pase de sombras).
- **Personas e imagen (26 de diciembre).** `tools/create_character.py` rehace `person.glb`: manos con cinco dedos, ropa suelta con pliegues y
  puños, brazos y piernas de piel bajo la manga corta y el pantalón corto, capuchas y nueve peinados modelados por mechones. Bajo un gorro, el
  pelo corto pasa a rapado. Qué malla lleva cada uno se decide en `dressFigure` (`src/render/outfit.ts`).
  Parados descansan en una pierna y al rato en la otra, y se estiran, se peinan, bostezan, se frotan la nuca, se tiran de la ropa, se colocan
  el puño o piensan (`src/core/gesture.ts`). El jugador lo hace a los 5 s de estar quieto y con las manos libres.
  La escena se dibuja con una vez y media los píxeles de la pantalla y `src/render/finish.ts` la reduce, la enfoca, oscurece los rincones y da
  resplandor a las luces; si la gráfica no llega, `Pace` baja la resolución por pasos. En el menú: *Máxima nitidez* y *Efectos de luz*. Además,
  sombras de nubes que cruzan la calle, luna más clara y farolas que llegan más lejos.
  A 1920 × 1080 en la Plaza Mayor: 60 FPS de mediana de día y de noche; dibujar un fotograma cuesta unos 6 ms, frente a 3,5 sin los píxeles de más.
  Al cambiar catorce veces de sitio ningún fotograma pasó de 50 ms. **Sin comprobar:** gráficas modestas. Capturas en `docs/evidence/personas/` y `docs/evidence/ambiente/`.

### Ciudad

- De Cánovas a la Plaza Mayor, la ciudad vieja, el norte hasta San Blas y la plaza de toros, el oeste hasta la avenida de París, el sur hasta la Hispanidad
  y el este hasta la Ronda Sureste, sin cortes; y al sur de la Hispanidad, hasta Maltravieso; al norte, hasta Montesol, y a
  poniente de la Ronda, hasta El Junquillo. Desde ahí salen tres brazos: Mejostilla y Gredos, Aldea Moret y Las Capellanías.
  A levante llega al campus, y al norte, al polígono Mejostilla. Las facultades llevan su fachada, su entrada y su rótulo
  (`src/world/faculties.ts` y `zones/caceres-campus.ts`), vistos en fotografías; de la Biblioteca, Usos Múltiples y los
  Institutos de Investigación **no se encontró foto de la fachada**: planta y cubierta salen de la ortofoto y el resto es aproximado.
  En total, 14 445 edificios y 14 013 tramos de carril.
- **Repaso de fidelidad de toda la ciudad (25 de diciembre).** El constructor mira dos veces la foto aérea del PNOA: 250 000 m² de jardín y
  279 000 m² de tierra que estaban en losa ya son lo que son, y las cubiertas planas llevan su color real. La plaza Erasmus, entre Letras y la
  Biblioteca, está solada y con sus dos filas de cipreses. En los cruces hay 1437 postes con las placas de sus calles
  (`src/world/plates.ts`), y en el campus, tótems verdes. Los rótulos de tienda varían de color, dibujo y texto según el negocio.
  `tools/publicos.mjs` da fachada, entrada y nombre a 89 edificios públicos (252 cuerpos) y se pasa **después** de `build_ciudad.mjs`.
  **Aproximado:** solo hay foto libre del Auditorio, Servicios Múltiples, Hacienda, García de Paredes, Norba Caesarina, Gran Teatro y Bomberos;
  los demás llevan la fachada típica de su clase. Los números de los tótems y el sitio exacto de placas y rótulos son inventados.
  A 1920 × 1080: 16,6 ms de mediana (60 FPS) en ocho sitios; p99 entre 21 y 43 ms, recién llegado al sitio. Capturas en `docs/evidence/fidelidad/`.
- **Miedo, balas y mapa (25 de diciembre).** El miedo al jugador no caduca mientras lo tengan a la vista a menos de 22 m, y se huye hasta sacarle
  17 m; al volver a verlo, corren (`DREAD_S` en `src/game/mind.ts`), y a quien se le hizo daño se aparta siempre salvo que se le compense.
  Balas y miradas tienen altura (`shotLine` en `src/game/weapons.ts`): pasan por encima de muretes, piscinas, bancos y muebles bajos. Los coches
  siguen parando la bala a cualquier altura.
  El plano se dibuja por teselas y niveles en otro hilo (`src/ui/mapTiles.ts`, `mapPainter.ts`, `mapWorker.ts`): abrir el mapa costaba 3,9 s la
  primera vez y ahora ningún fotograma pasa de 18 ms a 1920 × 1080.
- Este en `tools/este.mjs`: campo y barrios, el arroyo de la Ribera (`streams`, se vadea), sus pasarelas, los berrocales de la ladera, el
  desmonte de la Ronda Sureste y la pasarela que la cruza. **Aproximado:** la cota de ese desmonte es estimada, porque el terreno del IGN es
  anterior a la obra; y la calle La Bula cruza el arroyo a ras, sin viaducto, porque no hay medida abierta del puente.
- Este a 1920 × 1080 (24 de diciembre): 16,7 ms de mediana (60 FPS) y p99 por debajo de 23,5 en seis sitios. **Pendiente:** en ocho zonas de
  tráfico salieron dos toques leves, sin atasco: en la curva de la calle Concordia (956, −480) y en la cola del borde del mapa, fuera de
  lo pisable (1237, −173). En otra pasada, uno en el cruce del Espíritu Santo (957, 1057). Capturas en `docs/evidence/este/`.
- Sur profundo en `tools/hondo.mjs`. Calles, huellas y parques comparados con la foto aérea del PNOA en toda la zona nueva. Las manzanas con
  patio lo tienen abierto en todo el mapa (45 lo tenían macizo), y los bajos siguen el uso del Catastro: ni las naves ni las casas de una o
  dos viviendas llevan ya escaparates inventados (2127), solo los negocios que da OSM. **Aproximado:** la altura de las marquesinas y de unos
  pocos cuerpos bajos que se ven en la foto y no están en el Catastro. La estación de autobuses se entra; su interior es inventado.
- Sur profundo a 1920 × 1080 (24 de diciembre): 16,7 ms de mediana (60 FPS) y p99 por debajo de 21,5 en cinco sitios. En seis zonas de
  tráfico salió un toque leve, sin atasco, en (−37, 1309). Capturas en `docs/evidence/hondo/`.
- Norte alto en `tools/alto.mjs` y poniente en `tools/poniente.mjs`: barrios, campo, marquesinas, puentes y pistas que no trae el mapa
  abierto, comparados con la foto aérea del PNOA. La vía cruza dos avenidas sobre tableros propios (`kind: 'rail'` en `src/world/decks.ts`).
  Las calles de coexistencia de poniente se tratan como residenciales: en la foto tienen calzada y aceras. **Aproximado:** en la dehesa
  hay menos encinas que en la foto, y los fustes y cantos de los puentes están estimados sobre el modelo de superficies del IGN.
  A 1920 × 1080 (24 de diciembre): 16,7 ms de mediana (60 FPS) en ocho sitios; p99 entre 25 y 37 ms, medido segundo y medio después de
  aparecer en el sitio, con la zona aún montándose. En doce cruces, un roce leve sin atasco en (−1485, 191). El mapa pesa 17 MB (4,7 MB comprimido). Capturas en `docs/evidence/alto/` y `docs/evidence/poniente/`.
- Los tres brazos, en `tools/brazos.mjs`: calles, medianas, jardines, árboles y aparcamientos comparados con la foto aérea del PNOA, y puentes
  de la Ronda Norte con la cota medida en el relieve y el modelo de superficies del IGN. El mapa ya no es un rectángulo: `reach`
  (`src/world/reach.ts`) dice hasta dónde se puede ir.
- La Montaña, en `tools/monte.mjs`: huellas de OpenStreetMap, alturas del modelo de edificios del IGN y aparcamiento y canchos de la foto
  aérea; portada, templete, letras azules y Sagrado Corazón, a mano en `src/world/monuments.ts`. La cumbre lleva una malla de medio metro
  (`src/world/zones/caceres-cumbre.ts`, `patches` en `TerrainGrid`): muros, rampa, paseo y peñas, con las cotas del IGN en la carretera y la
  explanada. **Aproximado:** el alto de las peñas, los tejados y la parte de atrás del santuario, y la casa de ejercicios.
- **Mapa sin huecos (28 de diciembre).** Los 7,8 × 10 km se recorren enteros (`tools/rectangulo.mjs`). El campo de entre los barrios lleva las
  casas del Catastro, los caminos, cercas y charcas de OpenStreetMap, el relieve del IGN y el arbolado de la foto aérea
  (`tools/campo.mjs`, que se pasa antes de `build_ciudad.mjs`). Los quince puentes de la autovía, las carreteras y el tren salen de
  `tools/puentes.mjs`. Las carreteras van con cuneta de tierra, sin acera ni bordillo, y solo hay farolas junto a las casas y en las glorietas.
  Los vecinos siguen saliendo solo en los barrios (`settled`).
  Alrededor, el mapa de la tecla M y el pequeño pintan la comarca de verdad: carreteras, ríos, embalses y pueblos (`tools/comarca.mjs`,
  `caceres-comarca.json`). Esa parte no se pisa. Los colores del mapa son más claros. Capturas en `docs/evidence/mapa-completo/`.
  La autovía y las carreteras llevan arcén y rayas. A 1920 × 1080, 60 FPS de mediana en Cánovas, la A-66, la sierra y el Guadiloba, con p99 de
  17 ms en el campo y 50 ms en Cánovas recién llegado. De la descarga al juego, 9 s (antes, 8 s), y unos 980 MB de memoria tras un rato.
  **Aproximado:** la altura libre, los pilares y la pendiente de los puentes, y el matorral.
- El ferial y el Ganadero, en `tools/ferial.mjs`: explanadas, pistas del hípico y linderos de las fincas, calcados de la foto aérea del PNOA con
  unos dos metros de error (el Catastro no divide las fincas del Ganadero). Las naves de la ITV salen de
  OpenStreetMap, porque el Catastro no las trae. Calles sin acera, tapias de bloque, postes de la luz y caballos.
  **Inventado:** dónde está cada portón y cuál está abierto, el color de las casetas, los postes y los caballos. Las casetas y la noria de mayo
  no están: el recinto se ve como el resto del año. A 1920 × 1080,
  60 FPS en tres sitios, con p99 de 17 ms. Capturas en `docs/evidence/ferial-y-ganadero/`.
- **Repaso a pie de calle (25 de diciembre).** Cada barrio se ha mirado con la cámara a la altura de una persona (`tools/gira.js` monta una
  lámina de seis vistas) junto a la misma vista de la calle real, solo como referencia visual: ni geometría, ni texturas, ni capturas salen de
  ahí. Es una muestra de calles por barrio, no todas las de la ciudad. Lo que cambió:
  - Bajos: hay tienda solo donde el Catastro da comercio o el mapa abierto sitúa uno (`tools/bajos.mjs`, `fronts` en `FlatsDef`).
  - Colores (`tools/color_fachada.mjs`, `tools/colores.mjs`): de la foto de fachada del Catastro en 3703 parcelas de unas 11 000, porque el
    servicio limita las descargas; los demás, vistos desde la calle, tomados de los vecinos o los habituales de su época y clase.
  - Alturas contrastadas con el láser del IGN. Patios y jardines con tapia, verja o malla (`tools/lindes.mjs`, `src/world/fences.ts`).
  - Contenedores, buzones, fuentes, badenes y señales de paso (`tools/mobiliario.mjs`, `src/world/fixtures.ts`).
  - Coches aparcados a los dos lados, en batería (`tools/baterias.json`) y en filas centrales, donde caben; dibujados por lotes
    (`src/game/parkedCars.ts`). Las calles se centran entre fachadas en cuatro pasadas para que quepan.
  - Las medianas anchas de toda la ciudad van con jardín o tierra según la foto aérea.
  - Vallas que faltaban (`tools/cercas.mjs`): las que trae OpenStreetMap, jaulas de pistas, piscinas de comunidad, parques de perros,
    subestaciones y fincas de bloques, colegios, naves y campo. Lo que está cerrado se decidió mirando 685 fotos de fachada y unos 45
    puntos a pie de calle. **Sin comprobar:** la vía del tren (27 km), los solares vacíos y la mitad de los parques infantiles, que
    siguen como estaban. A una reja o malla se le ve y se le dispara a través. Láminas en `docs/evidence/vallas/`.
  - Centro comercial Ruta de la Plata (`src/world/mall.ts`, `src/world/mallPlan.ts` y `src/world/zones/caceres-ruta.ts`): contorno del
    Catastro, cubierta según la foto aérea y las cuatro fachadas y las galerías rehechas mirando fotos a pie de calle: bloque partido,
    pilares verdes, pórtico de cinco marcos, boca del aparcamiento en la esquina de poniente, torretas y escaleras rojas a la avenida.
    Dentro, galerías con bóveda y lucernario, plaza con terraza y rampa mecánica. Abajo, aparcamiento bajo toda la planta, con 770
    plazas (el de verdad ronda las mil) y entrada y salida para coches. Hay 58 locales con nombres inventados y gente; en cinco se
    entra y se compra. **Aproximado:** el reparto de los locales sale del plano del directorio, ajustado a las medidas del Catastro;
    los fondos y el dibujo del aparcamiento son supuestos. La rampa mecánica no se mueve. Láminas en `docs/evidence/ruta-de-la-plata/`.
  - Los edificios grandes, que se levantan al acercarse, no paraban a nadie: arreglado (`boxesOf` en `src/world/world.ts`).
  - Segunda ronda (25 de diciembre): unas 90 calles más, repartidas por norte, oeste, sur, este, casco viejo, centro y polígonos. Corrige para
    toda la ciudad el arbolado de calle (antes salían encinas y olivos junto a la acera), pone cintas de losa a los lados del empedrado, zócalos
    pintados en las casas viejas y un asfalto más claro. Calle a calle: 65 indicaciones de color más, palmeras en las medianas de Miliarios,
    Constitución y Antonio Silva, coches en batería en la Ronda de la Pizarra y Narciso Puig, y caminos de tierra en Mar Báltico y Olivar de
    Fuente Bárbara. A 1920 × 1080: 60 FPS de mediana en seis sitios y p99 de 22 a 34 ms.
  - Pendientes de esa ronda, ya hechos: batería a los dos lados de las dos calzadas de Atahualpa y junto a Clavel (Amapola); tapia de ladrillo en
    Zurbarán; muro de contención de San Roque; adelfas y quitamiedos en la avenida del Ferrocarril, junto al centro comercial; bordillo rojo y
    blanco en Las Arenas y quitamiedos en la N-521, sin acera; San Blas con solado ocre, calzada de adoquín gris a ras (`pavers`) y terrazas;
    pretil y barandilla en Fuente Rocha y Concepción Arenal; valla en toda la mediana de Alemania. Se declaran en `tools/repaso.mjs`
    (`BORDES`, `MUROS`, `LADRILLO`, `ALBERO`, `ADELFAS`, `QUITAMIEDOS`, `SIN_ACERA`, `UN_CARRIL`). A 1920 × 1080: 60 FPS de mediana en
    seis sitios y p99 de 24 a 32 ms.
  - Bolardos del mirador de Concepción Arenal y paneles de curva de Fuente Rocha (`BOLARDOS` y `PANELES` en `tools/repaso.mjs`): vistos desde
    la calle, con la posición sacada a ojo de esa vista. Las pérgolas apuntadas en Amapola no están: ni la foto aérea ni las vistas de Amapola
    y Dalia las enseñan. Lo que hay entre los bloques son cuatro suelos de goma con juegos
    (`GOMAS`), medidos en la foto aérea. **Sin comprobar:** qué juego tiene cada uno.
  - Juegos en los 63 parques infantiles de OpenStreetMap (`playgrounds` en `tools/mobiliario.mjs`). El recinto es real; qué juegos hay y cómo
    están puestos **no consta**: se reparten según el tamaño.
  - Comprobado: 86 edificios, con los 40 mayores, paran al jugador. A 1920 × 1080, con el servidor de desarrollo: 60 FPS de mediana en siete
    sitios y p99 de 22 a 31 ms. Capturas en `docs/evidence/pie-de-calle/`.
- Las pruebas leen `caceres.json` del disco (`readMap` en `vite.config.ts`): pasado por el empaquetador, Vitest no puede con su tamaño.
- La Universidad Laboral, en `tools/laboral.mjs`: cada casa de la residencia y cada pabellón por separado, con sus galerías cubiertas y su
  jardín, según el Catastro y la foto aérea. **Sin comprobar:** el color y las ventanas de las fachadas, que desde el aire no se ven.
- Los edificios que el Catastro da como servicio público no llevan tiendas, aunque el mapa abierto sitúe allí una empresa; tampoco los bloques
  sin un comercio conocido a menos de 70 m. En los barrios nuevos, la tierra que se ve en la foto entre edificios ya no se pinta de losa,
  y la acera llega hasta el bordillo.
- La carretera de Badajoz consta cortada por obras y aquí se dibuja abierta, como en la foto. El carril bici que salva la Ronda Sur va a ras.
- Brazos a 1920 × 1080 (24 de diciembre): 16,6 ms de mediana (60 FPS) y p98 por debajo de 31 en seis sitios; sin toques entre coches en
  esos seis. Capturas en `docs/evidence/brazos/`.
- Repaso de todo el mapa (25 de diciembre), por cuadros y contra el mapa abierto, la foto aérea y las cotas del IGN. Sentidos, rotondas y pasos
  cuadraban. Corregido, en `tools/repaso.mjs`: 122 edificios que se ven en la foto y el Catastro no trae; las calles, que en las laderas se
  inclinaban de lado, van ya llanas y el talud queda detrás de la acera; la Ronda Sureste, que iba 17 m por encima del terreno, a su cota; la
  carretera de Badajoz, sobre las vías por un puente, y los arranques de cinco puentes, sin escalón; y 58 pistas de deporte por las que asomaba el terreno, ya llanas, a su cota y con muro
  de contención (`y` en `CourtDef`). **Aproximado:** la zanja de la Ronda Sureste, estimada entre las cotas de sus puntas. A 1920 × 1080: 16,7 ms de mediana
  (60 FPS) y p99 de 17 en cinco sitios; sin toques entre coches en ocho zonas. Capturas en `docs/evidence/repaso/`.
- Medianas estrechas (25 de diciembre): 11,7 km en `MEDIANS` de `tools/repaso.mjs`, clasificadas a ojo sobre la foto aérea: con seto, enlosadas
  o de doble raya, cortadas en pasos y cruces. **Aproximado:** el ancho es el mismo para cada clase, y las cebreadas van con doble raya. Las
  piscinas mandan sobre el talud de la calle y quedan a ras; las paradas se corren hasta donde la acera está libre. A 1920 × 1080: 16,7 ms de
  mediana (60 FPS) en cuatro sitios, con p99 de 24 a 29 recién llegado. Sin toques entre coches con el jugador en la acera; si se planta en
  medio de la avenida de la Constitución, a veces se alcanzan dos.
- La carga depende mucho menos del tamaño del mapa: los edificios enormes se levantan al acercarse (`World.raise`), el fondo lejano hasta 1400 m,
  y los pavimentos, los edificios, los semáforos y las plazas de aparcamiento se buscan por cuadros. De abrir la página a poder jugar,
  con la versión compilada en local: de 30 s a 9 s.
- La pintura de la calle se apoya en el suelo tal como se dibuja (`drawnHeightAt`): antes el asfalto tapaba trozos de paso en cuestas torcidas.
- Regenerar el mapa entero tarda unos 5 minutos y necesita `node --max-old-space-size=12000 tools/build_ciudad.mjs`.
- Sur en `tools/sur.mjs`: lo que se ve en la foto aérea y no trae el mapa abierto (aparcamientos en batería, marquesinas, pasos de cebra,
  descampados). Puentes en `src/world/decks.ts`: se pasa por encima y por debajo, a pie y en coche; cada cual pregunta por su suelo con
  `from` (`src/core/level.ts`). Vías, andenes, tren parado y gasolinera en `src/world/railway.ts`; el regional que llega, para y se va, en `src/game/train.ts`.
  Las alturas de tableros, marquesinas y bloques están contrastadas con el modelo de superficies del IGN (láser desde avión, malla de 2,5 y
  5 m, CC BY 4.0). La estación y el Palacio de Congresos tienen interior (`src/world/hallRooms.ts`).
  74 bloques cambian de altura porque el Catastro se iba más de planta y media de lo medido. El vuelo es el de la primera cobertura: lo
  construido después sigue con las plantas del Catastro. Los tejados viejos no se suben, porque la cumbrera mide de más.
- Sur a 1920 × 1080 (24 de diciembre): 16,7 ms de mediana (60 FPS) y p99 por debajo de 21,2 en estación, los dos puentes, Alemania y Palacio.
- Pistas de deporte, piscinas, fuentes y estanques en `src/world/leisure.ts`, donde los da OSM y con el terreno llano debajo. En el oeste los
  árboles se ponen donde se ven copas en la foto aérea del PNOA; el tipo de árbol es estimado. La Ronda Norte se ve y se conduce, pero no
  tiene tráfico: en este trozo de mapa no enlaza con ninguna calle. Los pabellones del parque son bloques sencillos, sin su forma real.
- Los colegios, centros de salud y polideportivos ya no llevan tiendas en los bajos.
- Jardines y árboles de toda la ciudad (no solo del oeste) salen de la foto aérea: `build_ciudad.mjs` mira qué es verde, hace jardín lo que tiene
  cinco metros de ancho y planta donde ve copas (187 jardines, 8.786 árboles). OSM llama «parque» a los jardines entre bloques y antes se enlosaban.
  Solo se ha comparado con la foto aérea: no hay fotos libres a pie de calle de La Madrila, así que fachadas y especies son estimadas.
- Se aparca a los dos lados donde cabe, lejos de las esquinas; en curvas cerradas no hay plazas. Los caminos y escaleras van por encima del jardín.
- Revisión de todo el mapa contra la foto aérea del PNOA (25 cm por píxel): isletas, cebreados, aparcamiento del parque del Príncipe y pistas que OSM
  no trae o da mal están calcados a mano en `tools/calco.mjs`. Las calles se centran entre fachadas y las plazas se arriman al bordillo; donde no hay
  bordillo al lado, no hay plaza. Lo que tapan árboles o sombras, y las aceras a ras de suelo, no se ha podido comprobar.
- `tools/aerea.mjs` recorta la foto aérea en coordenadas del juego; `tools/roces.js` cuenta los golpes del tráfico.
- Tres discotecas en La Madrila en las que se entra: Sala Niza, La Luciérnaga y Sala Penumbra. **Inventado:** los nombres, la gente, el interior y el
  local exacto; el barrio sí es la zona de copas. Detalle en «Discotecas».
- Plaza de toros en `src/world/bullring.ts`, hecha con fotos delante: se entra al ruedo por la puerta grande y los arcos que tapan se apartan.
- Ante cada casa que pisaría la calzada se deja un palmo de acera, y las escaleras acaban en el bordillo. Donde el mapa corta una avenida, los
  coches dan media vuelta fuera de la vista: sin eso los barrios del borde se quedaban sin tráfico.
- `node tools/build_ciudad.mjs` genera `src/world/zones/caceres.json` (unos 5 min, con las fuentes ya descargadas).
- Casco antiguo en `src/world/oldtown.ts`: casas encaladas, casas fuertes, iglesias, campanarios, torres y murallas. El
  umbral de cada puerta sigue la cuesta de su calle.
- **Real:** trazado, huellas, plantas, relieve, línea de las murallas y sitio de los monumentos. **Inventado:** fachadas
  corrientes, colores, rótulos, terrazas y parte de los árboles, bancos y farolas.
- Hechos con fotos delante, simplificados: Ayuntamiento, Bujaco, ermita de la Paz, letras de la Plaza Mayor, Gran Teatro, Arco de la Estrella,
  Arco del Cristo, San Pedro de Alcántara, San Jorge, campanarios, Golfines de Abajo, Veletas y Torre de Sande. San Jorge
  va en su hornacina del muro. Genio, Leoncia y Nazareno siguen sin contrastar.
- San Francisco Javier (`src/world/zones/caceres-compania.ts` y `compania` en `monuments.ts`), con fotos libres delante: torres encaladas con
  esquinas de sillar, portada de dos cuerpos, frontón con cruz, terraza y escalera doble por la que se sube. La planta es la de OpenStreetMap.
  **Aproximado:** el relieve alisa el desnivel y cada tramo tiene menos peldaños que los 24 reales; la portada va sin su talla fina.
- En los tejados a dos aguas el alero sube con el hastial, y en las casas viejas no se abren ventanas por debajo del tejado del vecino.
- Dos quioscos, en el parque Gloria Fuertes y en la avenida de España. **Inventado:** su aspecto.
- Intramuros el empedrado es de paso compartido: los vecinos pasean por la calle.

### Calles gastadas

- `src/world/streetwear.ts` reparte por trozo tapas de registro, sumideros junto al bordillo, zanjas y baches remendados, tapas de
  acera y las franjas de botones de los pasos. El sitio de cada pieza es inventado (ningún dato abierto lo dice) y siempre el mismo.
- El asfalto lleva manchas, grietas y aceite, y la acera, chicles, en el shader del terreno (`src/render/materials.ts`). La pintura
  vial está desgastada y el bordillo tiene juntas.
- La línea de detención se retira si cae sobre un paso (`clearOf` en `src/world/marking.ts`).

### Tiempo

- `src/game/weather.ts`: raso, nublado o lluvia, con cambios graduales y un suelo que tarda en secarse. `__cta.sky('rain')` lo fija y
  `__cta.sky(null)` lo suelta; en el modo creativo hay botones.
- `src/render/wetness.ts` guarda los valores que comparten los materiales: suelo mojado, charcos con el cielo, ondas de las gotas y
  tejas y muros oscurecidos. La lluvia (`src/render/rain.ts`) y las hojas sueltas son dos llamadas de dibujo.
- Con lluvia, tres de cada cuatro peatones con las manos libres abren paraguas, y todos van más deprisa. Las terrazas, los corros y los
  bancos se vacían en unos segundos y nadie vuelve hasta que escampa; solo siguen las visitas guiadas.
- `src/render/headlights.ts`: haz de los faros, una sola llamada para todos los coches y ninguna luz real. `shineOn` pasa los
  seis coches más cercanos al material de todo lo que está de pie: personas, coches y paredes se iluminan delante del morro. Faros y pilotos se
  encienden de noche o lloviendo si alguien conduce; al frenar, los pilotos se avivan. La luz se corta en el coche o la pared que tenga
  delante (`BeamStops`), con su sombra detrás; un poste no la corta.
- En mojado (`road.wet`, en `vehicle.ts`) todos los vehículos pierden un 30 % de agarre y de freno, y un 12 % de tracción; el tráfico
  baja un 15 % la velocidad. Medido en el juego a 25 km/h: 2,7 m de frenada en seco y 3,8 m en mojado.

### Lo que cuelga de las fachadas

- `src/world/facadeWear.ts`: cables grapados a la altura del primer forjado, cajas de la luz y del gas, número y buzón junto al portal,
  canalones y placas de vado. En las azoteas, placas solares, depósitos y parabólicas (`src/world/rooftop.ts`).

### Aceras y tejados

- La calzada se funde en una sola pieza en `tools/build_ciudad.mjs`: esquinas redondeadas y cortada en cuadros de 32 m. Cada triángulo entre
  carriles se miró en la ortofoto del PNOA (IGN) y es jardincillo, isleta, cebreado o solo asfalto. Las dos isletas de palmeras junto a la fuente
  luminosa están dibujadas sobre ella.
- Bordillo con relieve en `src/world/kerbs.ts`, rebajado en los pasos y a franjas rojas y blancas en las isletas de Cánovas.
- Tejados con hiladas de teja en volumen, cumbrera, alero y chimenea (`reliefRoof` en `src/world/oldtown.ts`); a lo lejos son lisos. La ortofoto
  decide qué bloques modernos llevan teja (881) y cuáles azotea, y si la teja es vieja o nueva.

### Rendimiento

- **Carga (31 de diciembre).** En la RTX, de 8,0 a 6,4 s sin contar la red, y pide 5,1 GB de memoria en vez de 7,7. Ver la tercera parte de [OPTIMIZACION.md](OPTIMIZACION.md).
- **Vista larga (29 de diciembre).** Se ve la ciudad entera, hasta 3,2 km (`MIST_END_M`; antes, unos 820 m). A ras de suelo hay tres capas:
  - **De cerca,** 5 × 5 trozos con todo (`ACTIVE_RADIUS`; antes, 7 × 7).
  - **A media distancia,** hasta 13 × 13 trozos (`MIDDLE_RADIUS`, `src/world/middle.ts`): fachadas, aceras, farolas y árboles de verdad, sin
    lo que no llena un píxel (`src/render/thinner.ts`) y en lotes (`src/render/batch.ts`). Desde arriba no hace falta y no se monta.
  - **El resto de la ciudad** (`backdrop.ts`, `farGround.ts`, `distance.ts`), en lotes. Se monta entera en la pantalla de carga, mientras
    la gráfica compila (`World.survey`).
- **Copas de los árboles** (`src/render/canopy.ts`): una llamada por especie y una pasada previa solo de profundidad. En Cánovas bajó
  el fotograma de 14,8 a 10,4 ms. Las farolas apagadas o fuera de alcance ya no se calculan (`skipDarkLamps`).
- **Medido a 1920 × 1080, enchufado, alternando con la versión anterior.** Dos pasadas de cada una; mediana del fotograma. Quieto, dibujo y
  gráfica: 12,2 ms (antes, 13,2). Recorridos a 14 m/s: 16,3 ms (antes, 17,0) y 18,6 (antes, 18,1). Es un empate: entre pasadas
  iguales hay hasta 3 ms de diferencia. **Límites:** parado, el anillo de media distancia tarda unos 40 s en completarse; corriendo por calles nuevas
  no llega a montarse y se ve el fondo sencillo. Quedan tirones sueltos al entrar en zonas nuevas (el peor, de medio segundo o más, en las dos
  versiones). La noche se ha mirado, pero no se ha medido.
- **Memoria:** unos 2,7 GB tras dos recorridos, igual que antes. Las mallas son menos de 0,4 GB; falta saber qué ocupa el resto.
- **Última medida (24 de diciembre), 1920 × 1080, 36 s a 16 m/s.** De día: 13,3 ms de mediana, 99 % por debajo de 19,6 y ningún fotograma de más de
  50 ms. De noche: 13,3 de mediana, 99 % por debajo de 19,4 y el peor de 32 ms (antes, 104 ms y tres de más de 50).
- El fondo lejano y los edificios enormes solo se recorren si entran en cámara (`World.cull`), y el fondo se monta por trozos: de 2,9 s a 0,06 s.
- La descarga baja de 7,4 a 3,6 MB: el mapa va comprimido a saltos, y los modelos se publican en `.bin` (gzip) y se abren en `src/render/model.ts`. (Cifras de entonces; las de ahora, arriba.)
- Medido a 1920 × 1080 en el equipo de desarrollo: 13,3 ms por fotograma (75 FPS). En cuatro recorridos que cruzan el mapa a 22 m/s, el
  99 % de los fotogramas baja de 20 ms; en la última pasada, de unos 100 s, hubo un solo tirón de más de 33 ms (61 ms).
- En el norte, 25 s a 16 m/s: 13,2 ms de mediana, 99 % por debajo de 20 ms y cinco fotogramas de entre 24 y 33 ms (`tools/recorrido.js`).
- Los trozos se montan por pasos y se suben a la gráfica poco a poco antes de verse (`World.warmUp`). Se guardan 120; los
  más lejanos se sueltan (`World.forget`), así que la memoria no crece al recorrer la ciudad.
- Los peatones piden camino y se calcula entre fotogramas (`PathGrid.ask` y `work`, con `lazy`). Antes una sola búsqueda
  podía parar el juego 190 ms. En las pruebas `lazy` está apagado.
- **Lejos del jugador no hay nadie de verdad.** Los vecinos y trabajadores a más de 78 m se borran o se mudan cerca (`Crowd.clearFar`); el tráfico
  se retira a 172 m y los coches con dueño, igual, los autobuses entre 135 y 290 según se vean, y las patrullas a 130. El coche propio se queda donde se dejó, sin
  dibujarse a más de 135 m. Si alguien vuelve a salir, recuerda lo que vivió.
- Three.js rehacía cada fotograma las matrices de los 14 000 objetos de la escena: 4 de los 6 ms de dibujo. La ciudad y las farolas ya
  no se recorren (`settled`) y los coches retirados tampoco (`restful`), en `src/render/idle.ts`. Quien mueva algo dentro de la ciudad
  tiene que llamar a `updateMatrixWorld(true)` en esa pieza.
- Montar barrio, caminos, interiores y figuras se reparten lo que sobra del fotograma (`spare`, 10 ms en total).
- El teletransporte del mapa monta antes el destino (`updateJourney`), cosa de un segundo, en vez de parar la imagen entre 150 y 490 ms.
- Si la gráfica no llega a 57 FPS, baja la resolución de dibujo hasta la mitad; si no sirve de nada, la devuelve (`Pace`). No baja de los
  píxeles de la pantalla si el freno es el procesador. Medido en la Radeon 860M y la RTX; a 60 y a 144 Hz.
- `tools/recorrido.js` recorre 700 m de calles a 16 m/s y dice qué alarga cada fotograma lento. A 1920 × 1080, fotogramas de más de
  24 ms: 32 de 2400 antes y 4 de 2100 después; el peor, de 32 a 27 ms. Dibujo en CPU: Plaza Mayor 5,5 → 2,3 ms, Cánovas 5,3 → 2,7.

### Cánovas

- De Clara Campoamor y el Edificio Múltiples a la Cruz de los Caídos, a escala real.
- Fuentes (se descargan a `tools/cache/`):
  calles, jardines, pasos y filas de árboles de OpenStreetMap (© colaboradores, ODbL); huellas y alturas del Catastro;
  relieve MDT05 del IGN (CC BY 4.0). La atribución está en el menú, *Cómo se juega*. Encaja con la ortofoto del IGN.
- **Real:** trazado y sentidos de las calles, jardines, huellas, número de plantas, relieve y sitio de los monumentos.
  **Inventado:** fachadas, colores, comercios (cinco en los que se entra) y rótulos. Los bancos, las farolas, los
  aparcamientos y buena parte de los árboles del paseo los reparte el script: OSM no los tiene uno a uno.
- Modelados a mano con fotos de dominio público (`src/world/monuments.ts`): templete, tres fuentes y
  quiosco de flores. Son versiones simplificadas.
- **Estatuas** (`src/world/statues.ts`, con el taller de piezas en `src/world/sculpture.ts`; prueba de vértices, altura y coste en
  `statues.test.ts`): 31 modelos con la postura, la ropa y el pedestal de cada una. Se colocan en `STATUES_AROUND` (`caceres.ts`), que quita
  árboles, farolas y bancos de su sitio y las rotula en el mapa. **Sitio comprobado** (OSM, foto aérea o a pie de calle): Alfonso IX,
  Nezahualcóyotl, el Minero, la Enfermera, el Redoble, el Brocense, la Danza, las manos de Maltravieso, las cruces de Santa Clara, San Blas y
  Espíritu Santo, la diosa Ceres, la mujer embarazada y dos bustos sin identificar. **Se sabe la calle o el parque, no el punto:** la
  Lavandera, la Azafata, las Ninfas, el Pensador, los títeres de Cánovas, el busto de la calle Colombia, el emblema de la rotonda de la
  Laboral y las tres piezas del Parque del Príncipe (allí hay más de veinte). Hacia dónde mira cada una es, en general, supuesto. La mujer
  embarazada y los bustos sin identificar no se han podido ver en foto de cerca. A mano, en `monuments.ts`: el memorial del cementerio, la
  Fuente Barba, las letras verdes del Paseo Alto y la fachada de la ermita de los Mártires. **Faltan,** por no haber foto con la que
  hacerlas: la Virgen del cementerio y la fuente del Paseo Alto. Capturas: `docs/evidence/monumentos/`.
- Bloques de pisos en `src/world/flats.ts`. El que tapa al jugador se corta y deja el arranque de los muros.
- Los trozos de 32 m se preparan poco a poco antes de llegar (`World.prefetch`); más allá se ven volúmenes lisos
  (`src/world/backdrop.ts`). Solo alumbran las 19 farolas más cercanas.
- El tráfico, los vecinos y las patrullas existen solo alrededor del jugador.

### Semáforos y autobuses

- Todo sale de los datos: `tools/build_ciudad.mjs` saca de OSM los semáforos, las paradas y las líneas, y sirve igual
  para el resto del mapa. En total hay 121 semáforos, 204 paradas y 11 líneas reales.
- `src/core/signals.ts` reparte las fases de cada cruce (verde, ámbar, todo rojo). Los coches paran en su línea y hacen
  cola; los peatones esperan al muñeco verde y aprietan el paso si parpadea. Los tiempos son inventados.
- La gente cruza por los pasos: se mueve por aceras unidas entre sí (`PathGrid.wards`) y solo a veces por donde no debe.
- Autobuses (`src/game/buses.ts`, `src/render/busModel.ts`): recorren su línea, paran, abren, suben y bajan viajeros. El
  servicio acaba a las 23:00 (`src/game/timetable.ts`): los que quedan dejan al pasaje en la siguiente parada y se retiran. Librea y rótulos propios, sin marca de la empresa real.
- Toda la red circula por horario (`src/game/schedule.ts`), se vea o no: a la calle salen, hasta cuatro a la vez, los que pasan cerca, y al
  perderlos de vista siguen su viaje. El panel de la marquesina (`src/render/stopScreen.ts`) y el móvil dicen lo que falta para cada línea.
- Los recorridos vienen de OSM. L3, LC y el refuerzo RM están cotejados parada a parada con sus folletos oficiales de 2019, que también dicen
  qué otras líneas paran en los mismos postes. De las demás no se ha encontrado folleto: la frecuencia (cada 20 minutos) es supuesta.
  Un minuto de los del horario son 12 segundos (`MINUTE_S`).
- El jugador sube con `F` en una parada (1 €), pide parada con `F` y baja en la siguiente. Donde se acaba el mapa,
  se acaba la línea.
- También se roban: `X` en la parada, o `F` si está parado en la calle. Se saca al conductor, y el pasaje se asusta, avisa a la
  policía y escapa por las puertas (`B` las abre y las cierra; rodando se cierran solas). Quien queda dentro sigue gritando.
- En la parada se habla de lo que pasa de verdad (`src/game/stopTalk.ts`): cuánto falta para el próximo, el que se acaba
  de escapar y la hora del último. Con `H` se pregunta.
- A las 23:00, en cuanto se quedan vacíos, ponen «FS» (fuera de servicio) y se van por el camino más corto a las cocheras de la avenida de
  la Hispanidad (`tools/cocheras.mjs`, `pathFor` en `src/core/roads.ts`). La entrada es solo para ellos. Si el jugador los pierde de
  vista, se retiran antes de llegar. Dentro hay autobuses aparcados (`src/world/depot.ts`), que no se conducen.
- Los pasos de peatones van de bordillo a bordillo, sin repetirse ni pisar plazas; las paradas llevan su dársena amarilla.
- Quien lleva mochila se la quita antes de sentarse, la deja junto a los pies y se la pone al levantarse
  (`src/core/packing.ts`, `src/game/rucksack.ts`). En el autobús la lleva en el regazo.
- Uniforme solo de servicio (`SERVICES` en `src/game/persona.ts`): barrendero, cartero, obrero, camarero y conductor
  trabajan en su horario y no pasean ni se sientan. Fuera de él, visten de calle.

### Aspecto (hito 2)

- Texturas pintadas por código, con relieve, en `src/render/textures.ts`; los
  materiales y sus UV en metros, en `src/render/materials.ts`.
- Suelo por mezcla: losas, acera, adoquín, bordillo y tierra, con una máscara por
  trozo de mapa (`src/world/chunks.ts`).
- Casas con muros gruesos, huecos hondos, cortinas, rejas, balcones y tejado de
  teja en volumen (`building.ts`, `roof.ts`); muebles en `furniture.ts`.
- Doce especies de árbol con viento (`flora.ts`, `vegetation.ts`): palmera canaria y de abanico, plátano, naranjo, ciprés, olivo, encina,
  pino, cedro, sófora, ciruelo rojo y aligustre. Arbustos, setos, parterres, trepadoras, macetas y hojarasca en `garden.ts`.
- `tools/jardines.mjs`, al final de `build_ciudad.mjs`, reparte especies, setos y farolas según el sitio, mirando fotos libres de la ciudad
  (avenida de España, Ruta de la Plata, Parque del Príncipe, casco antiguo). La especie de cada árbol y los setos que OSM no trae son inventados.
- Cada árbol y mata tira a un tono propio y ningún árbol tiene las proporciones del de al lado. En los de acera hay hojas caídas de su
  especie, naranjas bajo los naranjos y hierbajos en uno de cada dos alcorques, siempre en el mismo sitio. Mojadas, las hojas oscurecen.
- Seis farolas (`lamps.ts`): farol, doble (Cánovas), de pared (casco antiguo), globo (parques), moderna (barrios) y de avenida.
- Dieciocho coches de calle (`tools/create_car.py`) y ocho motos (`tools/create_bike.py`) hechos con Blender, cada uno con sus medidas, su
  aguante y su velocidad (`src/game/carModels.ts`). Los hay de diario, de lujo y clásicos; recuerdan a coches reales solo por la silueta,
  sin marcas ni escudos. El taxi es la berlina en blanco con su letrero.
- Motos (`src/game/bike.ts`): se tumban en las curvas, paradas se apoya el pie, y con un golpe fuerte (4,2 m/s) el conductor sale despedido.
  Al volver a subir se levanta del suelo. Todos llevan casco. Las posturas las calcula `tools/motos.js`.
- Personas (`tools/create_character.py`): malla sencilla de anillos, unos 6 500
  triángulos con todo el vestuario, y pliegues, costuras y cara pintados en una
  textura de 1024, sin relieve. Hay torso masculino y femenino. La ropa va en gris y
  el juego elige y tiñe las prendas (`src/render/outfit.ts`).
- Andar y correr (`src/core/gait.ts`): trayectoria del pie en metros y cinemática
  inversa, con talón, planta y despegue; pelvis y hombros en contra, respiración en
  reposo y paso lateral al apuntar. Lo comparten jugador, peatones y policía. Andar
  bajó de 3,1 a 2 m/s: antes era un trote. Al correr, la pierna en el aire pasa por posturas
  clave (talón atrás, rodilla al frente, pierna que se abre); en los peldaños el paso se recoge.
- En las escaleras cada pie busca su huella (`src/core/footing.ts`), sin hundirse. Ahí se
  anda más despacio y con pasos cortos; las escaleras interiores tienen 13 peldaños.
- Niebla ligera con distancia, bancos bajos y halo hacia el sol (`src/render/mist.ts`), con
  color según la hora. Alrededor de la zona hay campo y encinas de fondo, no
  jugables (`src/world/horizon.ts`).
- Cielo (`src/render/sky.ts`): nubes con volumen que se calculan en un mapa de toda la bóveda, un trozo por fotograma, y se mezclan con el
  anterior; velos altos, sol que sale y se pone por el horizonte, luna y estrellas. En este equipo cuesta unos 0,2 ms por fotograma. Desde la vista
  isométrica no se calcula. La foto de la pantalla de carga está rehecha con él. Capturas en `docs/evidence/cielo-y-gorras/`.
- Revelado de color sin pase extra (`src/render/grade.ts`) y cielo
  con nubes (`src/render/sky.ts`), visible solo en las vistas a ras de suelo.
- El conductor va sentado dentro del coche.
- Un coche ajeno aparcado está cerrado: se rompe la luna con dos golpes, se mete la mano y se quita el pestillo (etapa `break` del viaje,
  `breakWork` en `src/core/ride.ts`). Parte de los modelos lleva alarma (`NO_ALARM` y `SURE_ALARM` en `src/main.ts`; el resto, algo más de la
  mitad): suena y destella 60 s, también en marcha. **Sin comprobar de oído:** el sonido de la alarma.
- Las puertas tienen inercia (`swung` en `src/render/carDoor.ts`): rebotan en el tope y se cierran de un portazo, que suena cuando de verdad
  cierra. La mano sigue al tirador (`Hold.touch`). Entre dos coches juntos se sale de lado; sin sitio para la puerta no se puede subir.
- Los portones de las furgonetas se abren a mano antes de guardar, subirse detrás o meter a alguien, y se cierran al acabar. Hace falta
  sitio libre detrás. Al volante, los ojos van por encima del aro (`Vehicle.overWheel`). Capturas en `docs/evidence/puertas-y-robo/`.
- Con `F` el personaje anda hasta la puerta, la abre, sube y cierra; al bajar, al revés. Moverse mientras va
  hacia la puerta lo cancela. Las puertas delanteras se recortan del modelo por shader
  (`src/render/carDoor.ts`), también en coches abollados. Los vecinos y la policía suben y bajan igual.

### Armas y conducción

- `Espacio` salta. Delante de una valla baja, un banco o un pretil, lo pasa por encima apoyando la mano (`src/core/leap.ts`). El cuerpo se
  inclina al arrancar y al frenar, y las rodillas ceden al caer.
- Seis armas modeladas por código (`src/game/weaponView.ts`), con piezas móviles.
- El arma se coloca primero y las manos van a ella por cinemática inversa
  (`src/game/hold.ts`): bajada, apuntar, retroceso, recarga y golpes.
- Mira propia (`src/ui/reticle.ts`): un anillo partido que se cierra al quedarse quieto y se abre al moverse o
  disparar, según la dispersión real. El color indica la probabilidad de acertar; sale una cruz si hay un muro.
- Encima caben dos armas cortas (pistolas, cuchillo), dos largas (escopeta, subfusil, bate), 144 balas de 9 mm y 48 cartuchos, sin contar
  lo cargado (`src/game/loadout.ts`). Sin hueco se elige cuál soltar o se cancela, y se cobra después; la soltada queda en el suelo con sus
  balas y su licencia (`src/game/groundWeapons.ts`). Una caja que no cabe entera no se vende.
- La rueda (`Tab`, `src/ui/wheel.ts`) tiene cinco huecos fijos: manos abajo, cortas a la izquierda y largas a la derecha. Los libres se ven y
  no se eligen. Ya no hay teclas de número para las armas.
- Las guardadas se ven (`src/player/slings.ts`; sitios y gestos en `src/game/slingPose.ts`): la primera larga cuelga del hombro derecho, la
  segunda del izquierdo y las cortas van en funda a la cadera. Con mochila, las largas pasan a sus lados; con bandolera, la funda derecha va
  delante. En coche se apoyan en el asiento de al lado (`src/game/seatGuns.ts`), y en moto siguen a la espalda. Sacar o guardar una larga lleva
  0,74 s y una corta 0,38 s, sin poder disparar: el hombro y la cabeza acompañan y la mano libre se coge la correa al pecho. Una larga nueva
  se cuelga si se va con las manos vacías; si no, se empuña.
- Las armas con licencia se llevan colgadas o enfundadas sin más: ni la policía ni los vecinos reaccionan (`src/game/openCarry.ts`). Sin licencia,
  la larga colgada o cualquiera en la mano es delito en cuanto la ve un agente, y los vecinos se apartan de la colgada. Hoy en Cáceres no hay
  ninguna que recoger: los escondites de armas solo están en el mapa de pruebas. Empuñar un arma asusta, tenga o no licencia, pero
  solo a quien la ve: a la espalda no se nota ni pegado a él, ni encañonado, y que otro la vea no avisa a quien mira a otro lado. Un disparo o
  un grito sí se oyen.
- Maletero (`src/game/trunk.ts`, `src/ui/trunkScreen.ts`): con `F`, parado detrás de un coche propio o ya robado. Armas, balas de 9 mm y
  cartuchos: 2/144/48 en deportivos y urbanos, 4/288/96 en berlinas, 6/432/144 en familiares, todoterrenos y camionetas, y 12/864/288 en la
  caja de las furgonetas, que sigue en `J`. Ni las motos ni el autobús tienen.
- El portón se recorta de la chapa de cada modelo en el sombreador, con medidas de `src/game/trunkShape.ts` (38 modelos), y se mueve
  una copia (`src/render/trunkLid.ts`). Un modelo nuevo necesita su fila ahí: hay una prueba que lo exige.
- Las manos abren el cierre, acompañan el portón y se meten en el hueco a dejar o coger la pieza (`src/core/trunkWork.ts` las posturas,
  `src/player/rummage.ts` quien las mueve). El contenido cambia cuando la mano llega al fondo, no al pulsar.
- Lo guardado se queda en ese coche. Si arde, se pierde, con aviso. Si detienen al jugador dentro, se llevan las armas sin licencia y lo
  robado. No se puede vender sin vaciarlo. Un coche ajeno con cosas dentro no desaparece; con más de seis, la grúa avisa por el móvil del que
  lleva más tiempo sin abrirse y lo retira a los 4 minutos, cuando no se ve. Los coches no se hunden ni los confisca nadie. Va en
  la partida guardada.
- Cargador por arma; `R` recarga (la escopeta, cartucho a cartucho) y `P` vuelve al
  inicio. Solo el subfusil dispara seguido con el botón pulsado.
- Fogonazo, humo, vainas, trazas, polvo o chispas según el material, agujeros y
  sangre (`src/render/gunfx.ts`), con reservas fijas. El golpe se calcula en planta y
  el punto exacto se busca en la malla.
- Quien recibe un impacto se sacude y, si muere, cae en la dirección del golpe.
- Coche con modelo de bicicleta (`src/game/vehicle.ts`): giran las ruedas delanteras,
  el eje trasero las sigue y el ángulo baja con la velocidad. Pasa por la escalinata
  despacio, en los dos sentidos. Gira hasta 42° y resbala por la pared si la roza.
- Interior completo: salpicadero, asientos, puertas, pedales y un volante que gira con las
  manos del conductor.
- Daños del coche: agujeros, lunas que se agrietan y caen, faros, ruedas que se pinchan (corre
  menos y tira hacia ese lado) y chapa que se abolla por pliegues (`crumple.ts`), se araña y pierde
  los parachoques (`bumper.ts`), que se quedan 90 s en la calle; todo en `src/render/carWear.ts`. Las balas
  cruzan la chapa si van hacia alguien de dentro. Unas
  nueve balas de pistola en el motor lo incendian; a los 6 s explota y hiere a quien esté a
  menos de 6 m. Sale otro coche al alejarse 26 m pasados 40 s, o con `P`.

### Tráfico

- En Cáceres circulan hasta 24 coches a menos de 172 m (antes, 9 a menos de 115), más los que tienen dueño, y otros 70 por las calles del fondo, sin
  física: al acercarse, el que cabe pasa a ser de verdad por el mismo carril (`Traffic.adopt`). En la zona inventada son cuatro. De noche, menos
  (`src/game/traffic.ts`). Las calles son una
  red de tramos de sentido único en la zona (`roads`, `src/core/roads.ts`): el mapa real solo
  tendrá que rellenarla. En el prototipo es un circuito, porque en 5 m no caben dos carriles.
- Usan el mismo coche y la misma física que el jugador: chapa, lunas, ruedas, fuego y explosión.
- Qué modelos circulan cambia en cada partida. Nadie entra en un callejón sin salida si no va a aparcar allí (`blindAlley`).
- Frenan ante personas y coches, pitan si alguien no se aparta, rodean lo que está parado (a una persona,
  tras 7–12 s según su paciencia) y dan marcha atrás si se enganchan. Si varios se esperan unos a otros, pasa quien solo
  cedía el paso o recula el que tiene más sitio detrás (`untie`, `backOut`). Tras 25 s bloqueado y sin que se vea, el coche se retira. Con tiros cerca huyen; encañonados o sin salida, dejan el coche.
- Si el jugador sigue quieto delante, el conductor avisa y lo rodea. El de mal genio, o el que no cabe o ya lo
  ha intentado dos veces, embiste: quita vida y tira al jugador al suelo, que se levanta solo. La policía no embiste.
- `F` saca al conductor a tirones y roba el coche. El conductor cae, se levanta y huye; el valiente se queda
  aporreando el coche. Es un robo con testigos.
- Un coche abandonado o quemado vuelve a circular, con otra persona, cuando nadie lo ve.
- Los golpes entre coches dañan a los dos. Los atropellos ajenos no cuentan como delito del jugador.
- Solo atropella el morro (o la trasera, marcha atrás); el costado empuja hacia fuera.
- Los vecinos ya no se paran a charlar ni a mirar el móvil en la calzada.

### Coches con dueño

- Cinco vecinos tienen coche. Van hasta él, se suben, dan una vuelta, aparcan marcha atrás en una
  plaza libre y se bajan. Cuanto más tiempo lleva parado, más les apetece cogerlo.
- Lo cuidan: lo rodean, lo limpian y se quejan si está abollado. Tras un golpe se bajan a mirar, y si
  alguien lo roba o le dispara, huyen, llaman a la policía o persiguen al ladrón, según su carácter.
- Las esquinas se trazan redondeadas y en los cruces cede el paso quien llega más tarde.
- Un coche intacto se dibuja en siete mallas (`src/render/liteCar.ts`); al primer golpe pasa al
  detallado, de casi cincuenta, que es el que se abolla y se rompe.

### Grupos, robos y atracos

- Siete actividades en grupo (`src/world/gatherings.ts`, `src/game/gather.ts`): terraza, partida de
  dominó, músico con público, clase de gimnasia, petanca, pachanga y visita guiada. Se montan
  solas, se cansan y rotan. Una nueva es una entrada en `PLANS` y su método en `Party`.
- `X` roba: meter mano al bolsillo por la espalda (se nota o no) o, con un arma, atracar a
  alguien o vaciar la caja de una tienda. La caja tarda, salta la alarma y luego no te atienden.
- Hay ladrones que dan tirones, también al jugador. La víctima, los vecinos valientes y la policía
  los persiguen. Si los alcanza el jugador, puede quedarse el botín o devolverlo.

### Interfaz

- En `src/ui/`: marcador, avisos y teclas según lo que haya delante, tienda con género e imágenes,
  rueda de armas (`Tab`, a cámara lenta) y menú (`Esc`) con controles que se pueden cambiar,
  opciones y ayuda. `F3` enseña el rendimiento.
- El bar y el ultramarinos venden comida que cura; en el bar se puede invitar a una ronda.

### El primer encargo

- `src/game/story.ts`, sin pantalla ni Three.js: qué toca, qué se dice y cuándo se acaba. `main.ts` pone el coche, el mapa, el móvil y el dinero.
- Casimiro escribe al minuto de empezar y espera en la plaza de la Concepción. Hay que llevarse un clásico verde menta de la avenida de San
  Blas y perder a la policía. La dueña, Rosario, llama por el camino. **Dos finales:** Talleres Rosillo (900 € y hasta 600 más según llegue el
  coche) o la ermita de San Marquino (400 € y la vida al máximo). Casimiro paga después lo robado mejor (70 %) o peor (45 %).
- Si el coche revienta, o detienen o tumban al jugador, se pierde; se vuelve a pedir llamando a Casimiro. El final se guarda con la
  partida; una misión a medias no: al seguir, Casimiro vuelve a citarlo sin contarlo como fallo. En la zona inventada no hay encargo.
- Casimiro y Rosario son rincones con `cue`: sin horario, solo vienen cuando la misión los llama.

### Caídas y puntería

- Quien cae (atropello, disparo, explosión o empujón al sacarlo del coche) lo hace con el cuerpo suelto: trece puntos unidos por distancias en
  `src/core/ragdoll.ts`, sin librería de física. Rodillas y codos solo doblan hacia su lado, y se levanta desde como haya quedado, boca arriba o
  boca abajo. Vale para peatones, policías y jugador. Hasta 12 a la vez; los demás usan el desplome de antes,
  salvo en escaleras, donde caen siempre sueltos. El suelo bajo cada punto lo da `World.restAt`, peldaño a peldaño.
- Con arma de fuego se apunta a lo que hay bajo el cursor: cabeza (mata de un tiro, más difícil), tronco o piernas (× 0,55, tira al suelo y deja cojo
  45 s). La mira lo escribe. Los factores están en `PART_HARM`, en `src/game/weapons.ts`.
- Los cuerpos que caen chocan entre sí, con los coches y con las paredes, punto a punto. Quien sale despedido no cruza una fachada ni pegado a
  un coche.
- Ante un coche que ya no puede parar, la gente corre hacia el lado libre o, si no le da tiempo, da un brinco (`evade` en `src/game/npc.ts`);
  alguno acaba rodando por el suelo. Quien está sentado no se aparta, y si el coche choca con su banco sale despedido. A paso de persona, el coche les hace dar unos pasos.
- Las balas atraviesan ventanas, escaparates y lunas de coches y autobuses, y dan a quien va sentado. Con el conductor muerto el vehículo frena y
  los demás lo rodean; en un autobús, los pasajeros huyen. A través de un cristal se dispara, pero no se pasa.

### Tiendas, taller y concesionario

- Con estrellas no se entra en tiendas ni concesionarios, ni atienden, salvo con un arma en la mano. En los talleres solo se entra en un
  vehículo (`src/game/doorman.ts`).
- Cáceres tiene 65 locales en los que se entra, de hasta unos 140 m², cada uno con su medida, distribución, fachada, colores y saludo
  según el barrio: están en `src/world/zones/caceres-tiendas.ts`. La planta sale de `src/world/shopPlan.ts`, los
  muebles de `shopPieces.ts` y la fachada de `shopFront.ts`. Si cambian la medida o el sitio de una, hay que
  volver a ejecutar `node tools/build_ciudad.mjs`.
- Dos concesionarios (Automóviles Silva, calle Diana; Motor Andalucía, calle Roma) y tres talleres (Gil Cordero, Lucio Cornelio Balbo y San
  José), todos dentro de edificios reales **sin viviendas según el Catastro**: `build_ciudad.mjs` se para si en alguno vive gente. Son pocos a
  propósito: más adelante los coches se comprarán también desde el móvil. Los nombres y los negocios son inventados.
- El sitio y las medidas están en `caceres-naves.ts`; colores, coches y dependientes, en `caceres-campas.ts`; la nave, en `src/world/halls.ts`. Solo se iguala el
  suelo de su frente; por detrás los muros bajan hasta la calle.
  En el taller el portón sube al llegar en coche, baja al parar dentro y se abre la lista sola; al cerrarla vuelve a subir. Los coches
  comprados se entregan en la plaza de aparcamiento más cercana. `tools/naves.js` hace la visita entera en coche y saca láminas.
- `tools/tiendas.js` saca láminas de cualquiera de ellas, por dentro o por fuera.
- En la zona de pruebas, calle comercial al sur de la plaza baja. Se elige viendo el resultado puesto; al salir sin pagar vuelve a
  estar como antes. Los artículos son listas en `src/game/style.ts` y `src/game/tuning.ts`; un artículo
  nuevo es una línea. Las pantallas están en `src/ui/counters.ts`.
- **Discotecas.** Son un bar con `club` en su ficha (horario, pista, colores y bola de espejos). Abren a las 23:00, 23:30 y 0:00 y
  cierran a las 5:30, 6:00 y 6:30; de día la puerta está cerrada y el aviso dice hasta cuándo. Quien esté dentro al cerrar puede salir.
  Su gente (DJ, pista, sofás y portero) está en `src/world/zones/caceres-discotecas.ts` y funciona como un rincón; las luces, en
  `src/render/clubShow.ts`. En la pista se baila con `B` y otra pulsación cambia el paso. Con un disparo la pista se vacía.
- Ropa: lo comprado queda en el armario y cambiarse es gratis. Peluquería: peinado, tinte y barba.
- **Hacer tuyo un coche robado** (`src/game/papers.ts`): al llevarlo a un taller se ofrece matricularlo por el 30 % de su valor. Si está dañado
  se descuenta lo que costará repararlo, hasta la mitad: romperlo antes no sale a cuenta. Desde entonces está en la lista de propios y la policía no lo
  reconoce. No vale para patrullas, ambulancias, taxis ni autobuses, ni destrozado o ardiendo, con alguien dentro, con estrellas o sin sitio
  (`refusal`). Esas condiciones y el dinero se miran al abrir la lista y otra vez al pagar; si algo falla, no cambia nada. En esta rama no se conserva
  al recargar; con la rama `cuentas-y-partidas` unida en una copia, sí: coche, matrícula y dinero.
- Taller: pintura, acabado, vinilos, llantas, lunas, alerón, neón, motor, frenos, neumáticos, blindaje y
  reparación. Solo admite coches propios.
- Concesionario: 30 vehículos entre los dos. Silva expone la gama alta y Motor Andalucía, los clásicos y las motos; lo que no está expuesto
  se ve al elegirlo. El tráfico no aparca en las plazas de entrega. Caben seis además del primero, y se revenden por
  la mitad más algo por las mejoras. Un coche propio siniestrado vuelve reparado a su plaza.
- **Concesionario y móvil** (`src/game/carOrders.ts`): en Al Volante se compra o se reserva con un 5 % de señal, que se descuenta. Lo reservado espera en el
  concesionario que vende ese modelo. Allí cualquier coche se puede probar 2 minutos y medio; si no se devuelve, lo denuncian.
- **Dinero:** una partida nueva empieza con 180 € (`FIRST_MONEY` en `src/config.ts`). La zona de pruebas, con 4.000.000 € (`START_MONEY`), que da para
  comprar todo lo que hay en las tiendas.

- Rótulos pintados por código (`src/render/signs.ts`): uno en la fachada y otro en banderola; de noche se
  iluminan. El interior se ve por el escaparate.
- Cada local tiene su propia planta: puerta, mostrador, tabiques y escalera en sitios distintos (`SHOP_PLAN` en
  `src/world/shops.ts`), con sus muebles (`src/world/shopfit.ts`) y almacén arriba. Una
  prueba comprueba que todo cabe y que se llega al mostrador, a la escalera y al fondo.

### Interiores

- Viviendas: 60 pisos bajos en los que se entra forzando la cerradura, donde el Catastro da vivienda en planta baja y ningún comercio.
  Los busca `tools/build_ciudad.mjs` (`homes`) y los amuebla `furnishFlat`: salón, cocina, baño y dormitorio (`src/world/homeRooms.ts`).
  En armario, mesilla, escritorio y cocina se puede registrar con `F` (`src/game/loot.ts`): 2,6 s quieto, a veces no hay nada, y cada
  mueble se rellena al cabo de un día de juego. Llevarse algo es un delito si alguien lo ve.
  Cuatro de cada diez hallazgos son objetos (reloj, joyero, cubertería…): los compra Casimiro, en la agenda del móvil, por el 60 % de su
  valor. Si te detienen, te los quitan.
- A veces hay alguien en casa (`someoneHome`): casi siempre de noche, menos por la mañana. Al ponerse con la cerradura se oye si hay
  gente. El vecino está en el sofá o en la cocina (acto `lodge` en `mind.ts`); si ve al intruso, el de carácter lo echa y puede llegar a las
  manos, y el resto huye y llama a la policía. De madrugada duerme tumbado en su cama: solo lo despiertan las carreras, acercarse
  demasiado o el ruido de revolver cajones.
- Donde el edificio tiene dos plantas, la casa también: abajo salón, cocina, baño y despacho con la escalera; arriba, los dormitorios. La
  fachada del bloque no cambia. A quien se despierta arriba se lo ve bajar la escalera y salir a la calle.
- Las puertas dan siempre a una calle a la que se llega andando. Una fachada a un patio de manzana cerrado va a `SHUT`, en el generador.
- Por dentro son inventadas: no retratan la casa de nadie.

- El interior de una casa se construye al abrirse la puerta al jugador; el de una tienda, a menos de 5 m. Se
  borra a 40 m. Con todo cerrado hay un 65 % menos de vértices en los edificios. Montarlo cuesta un fotograma
  de unos 80–150 ms, medido con teletransporte.
- La escalera va separada de la pared, con barandilla y rellano (`StairSpec` en `src/world/building.ts`).

### Sucesos de día y de noche

- `src/game/scenes.ts`. De noche: borracho, pelea con mirones y merodeador que tantea una puerta. De día: vendedor
  de lotería, turista perdido y reparto a domicilio. Uno nuevo es una entrada en `SCENES` y su método.
- `__cta.event('pelea')` empieza uno al momento, para probar.

### Rincones: gente que solo está en su sitio

- Al principio diecinueve, con 79 personas con nombre, horario propio y decorado: manifestación que recorre Cánovas, estudiantes y Erasmus (Balbos),
  turistas (Santa María), los Salazar y su flamenco (Caldereros), mercadillo con regateo (Antonio Canales), obra con jubilados (San Blas),
  rodaje (San Jorge), peregrinos (Santiago), tuna y estatua viviente (Plaza Mayor), quedada nocturna (Albatros), vecinas al fresco
  (Judería Vieja), periodistas (Audiencia), voluntarios (Conquistadores), la noche de
  La Madrila (plaza de Bruselas), yoga, pedida de mano y observadores de aves (parque del Príncipe) y arroz vecinal (Unión Europea). Salen en el mapa, en *Gente y sucesos*, con sus horas.
- Se habla con `F` y se contesta con `1`–`4` o el ratón. Hay encargos con marca en el suelo, preguntas sobre Cáceres, regalos que se
  llevan de un rincón a otro (manta, queso) y 33 incidentes en los que se puede intervenir. Lo que se hace se comenta luego en la calle.
- Motor en `src/game/corners.ts`; contenido en `src/world/zones/caceres-rincones.ts` `caceres-rincones-oeste.ts`, `-sur.ts`, `-este.ts`, `-campus.ts`, `-monte.ts` y `-golfos.ts` (lo gamberro: botellón, grafiti, trileros, salud sexual…; todos adultos y nada explícito); decorado en `src/world/setPieces.ts`; tarjeta en
  `src/ui/talkCard.ts`. Uno nuevo es una entrada en la lista: las pruebas recorren todas sus respuestas y comprueban que cabe en el sitio.
- No están siempre: cada turno se sortea, y si no salen es más probable que salgan al día siguiente. Tampoco pasa algo en cada visita,
  y un incidente ya visto tarda días en repetirse. Al irse se agachan, recogen y se llevan sus cosas.
- Recuerdan lo que se hizo (`src/game/cornerMemory.ts`, frases en `caceres-recuerdos.ts`): saludan por ello, cambian de trato, hacen
  regalos o echan al jugador. Se guarda con la partida.
- Esa gente se descuenta de los vecinos. No cuesta fotogramas: 13,2 ms de mediana a 1080p y p99 de 19,9 ms en recorrido.
- `__cta.corner('obra', 'hallazgo')` empieza un incidente; sin segundo dato, los lista.

### Perros

- `src/game/dogs.ts`: el perro solo elige sitios donde le cabe el cuerpo entero, contando bancos, paredes y pies de la gente. Nadie lo
  empuja dentro de un banco. Hay una prueba con gente de pie delante del banco, que el código anterior no pasa.

### Puertas de las casas

- Las casas están cerradas con llave; las tiendas, abiertas. Con `F` se fuerza la cerradura
  (`src/game/lock.ts`): hay que pulsar cuando la aguja pasa por la muesca, tres veces (cuatro en casas de tres
  plantas). Al tercer fallo se parte la ganzúa y hay que esperar 3 s. Moverse, `Esc` o recibir daño lo cancela.
- Es delito si alguien lo ve; cada fallo hace ruido. Entrar en casa ajena con testigos también cuenta.
- Los vecinos abren con su llave y la puerta se cierra detrás. Desde dentro siempre se puede salir, y a
  40 m la casa vuelve a quedar cerrada.
- También se entra en 95 portales de bloques de cuatro plantas o más, repartidos por la ciudad: zaguán con buzones y ascensor, y un piso encima.
  El hueco de un local, una casa o un portal cae entero en su bloque y en ninguno más (`hollow` en `build_ciudad.mjs`, vigilado por
  `caceres-huecos.test.ts`); el bloque que no tiene un tramo así se queda sin él, y los demás conservan su número.
  **Inventado:** el interior. El ascensor es decorado y no se sube más arriba. Las balas no atraviesan una puerta cerrada.

### Coches patrulla

- A quien matan dentro de un coche se queda en su asiento. Con el conductor muerto, el compañero vivo se baja y el coche ya no lo mueve nadie; para
  llevárselo hay que sacar el cuerpo. La ambulancia no atiende a los que siguen dentro de un coche.

- `src/game/patrol.ts`: patrulla de dos agentes que circula, acude al aviso, se baja y vuelve a subir. Por orden de
  salida: dos coches de la Ronda Local y, desde tres estrellas, todocamino, compacto y furgón de la Central (`unitKind`). Con una estrella van con destellos y sin sirena. Se roban.
- Persiguen por carretera, siguen el rastro del que huye aunque vaya en dirección contraria y, de cerca, lo cierran.
  Desde tres estrellas lo tocan por detrás y, tras unos segundos de huida, le cortan la calle con un coche
  atravesado y una tira de pinchos (`src/render/spikes.ts`). Los que quedan lejos y sin verse salen más cerca.
- Modelos `patrol` (lo comparten los dos cuerpos), `zeta` y `furgon` en `tools/create_car.py`, los dos primeros con frontal `modern`: puente de luces, destellos,
  foco, mampara, portátil y antenas. Son propios y sin marca: no copian un vehículo concreto.
- La decoración (`src/render/livery.ts`) es de cuerpos inventados, sin nombres, escudos ni banderas de los de verdad: la Ronda Local,
  blanca con damero azul, barrido amarillo y un farol por escudo; la Policía Central, azul con techo blanco y bandas celeste y plata. La ambulancia es del
  Servicio Urbano de Ambulancias (SUA). Todos llevan el 112.
- Agentes (`src/render/officers.ts`): `officerLook` da a cada uno, por su número, sexo, cara, pelo y talla fijos; un 42 % son mujeres (más que en la
  realidad). `equip` cose rótulos, parches, gorra, cinturón, funda, grilletes, defensa y emisora sobre la ropa, ya con su complexión, y se funde con la
  figura. `__cta.squad(x, z, n, nacional)` los pone en fila.
- En los coches bajos los ocupantes se hunden en el asiento y encogen lo justo (`src/game/seating.ts`): antes el pelo salía por el techo.

### Expresiones

- Ojos, cejas y boca se pintan en el sombreador (`FACE_PAINT` en `src/render/outfit.ts`) y ya no van en la textura
  del modelo. No añade llamadas de dibujo. Al abrir la boca baja la barbilla, con la barba.
- `src/core/expression.ts`: parpadeo, ojos que se mueven, labios que siguen las letras del bocadillo y trece ánimos.
  Uno nuevo es una línea en `MOODS`. El carácter de cada uno marca su cara en reposo.
- `src/game/moods.ts` decide el ánimo por la frase, lo que está haciendo o el gesto. Dolor y muerte mandan.
- La cámara se acerca hasta 4,5 m (antes 9) para ver las caras; a la distancia normal apenas se distinguen.
- `__cta.mood('angry')` pone la misma cara a todos; sin nada, vuelve cada uno a la suya.

### Moverse: paredes, cuestas y bordes

- A pie y en coche se resbala por lo que se roza esté orientado como esté (`src/core/slide.ts`): se busca el desvío más corto por el
  que se cabe y solo queda la parte del paso que va por ahí. De frente se para; en coche, además, el golpe se lleva la velocidad que
  iba contra la pared.
- Las cuestas se siguen al paso y solo se suavizan los escalones: corriendo o a toda velocidad, ni pies ni ruedas se hunden o flotan.
- Andando se sube hasta 45 cm y se baja, dejándose caer, hasta 95 cm. Lo más alto hay que saltarlo.
- La rueda que cuelga de un muro no tira del coche hacia abajo.
- Al subir a un coche o una moto se elige una puerta a la que se llegue andando (`doorway` con `handy`); al bajar, un lado a su altura.

### Choques, saltos y postura al apuntar

- El daño del choque crece con el cuadrado de la velocidad (`CRASH_HARM` en `src/main.ts`): a 50 km/h un coche normal pierde
  un 10 %, a 120 km/h un 65 %.
- Quien conduce se hace daño desde 32 km/h (`src/game/impact.ts`): a 60 pierde un cuarto de la vida, a 80 la mitad y desde unos 105 muere.
  Desde 83 km/h atraviesa el parabrisas. Cuenta lo que frena el coche y, contra otro, la velocidad a la que se juntan; a quien le dan le llega
  el 60 %, o el 15 % si le da una moto. Los golpes de 0,6 s seguidos son un solo accidente (`Accidents`). Vale también para los demás conductores y
  sus acompañantes. Por el parabrisas solo se sale hacia delante. En moto hace daño antes: mata desde unos 75 km/h, o 95 con casco. En autobús no hay daño.
- Los cuerpos en el suelo estorban: se rodean o se saltan (`src/game/fallen.ts`). Si no hay por dónde, insistiendo medio segundo se pasa por encima (`StepOver`).
- Coches y motos tienen velocidad vertical (`soar` en `src/game/vehicle.ts`): desde 22 km/h despegan si el suelo se va más
  deprisa de lo que caen. En el aire no hay motor, freno ni volante. Al caer se hunde la suspensión y, si es fuerte, hay daño (`landCar`).
  El del jugador se lanza por desniveles de hasta 2,3 m; el tráfico no.
- Para apuntar cuenta la cabeza de la figura tal como se ve (`bodyUnder` y `tallOf`), en cualquier postura.
- Ningún coche del tráfico sale sin su modelo descargado (`ready` en `TrafficHooks`), y un aparcado que no se dibuja tampoco estorba.

### Agua

- Los arroyos (`src/world/streams.ts`) son una lámina que llena su cauce, a unos 20 cm sobre el lecho: la orilla la corta el terreno. El trazado
  y la caída son los de los datos; el ancho dibujado (hasta 5,4 m) lo fija la malla del terreno, de 4 m, y es mayor que el real.
- `src/render/water.ts` pinta arroyos, estanques, fuentes y piscinas: ondas, corriente, espuma donde cae deprisa, reflejo del cielo, lluvia y anillos (`ripple`).
- `world.waterAt` da la hondura. A pie se anda más despacio, con chapoteo y salpicaduras; el coche se frena (`DRAG_WET`) y levanta agua
  (`wadeCar` en `src/main.ts`); las balas salpican. En estanques, fuentes y piscinas ajenas no se entra; se nada en la de la casa propia.

### Agacharse

- `C` agacha y levanta (volando, baja). Correr o saltar pone de pie; pulsada a la carrera, agacha hasta soltar la tecla de correr. Se anda un 42 % más despacio y casi sin ruido.
- La postura es `ducked` (`src/core/gait.ts`): baja la cadera y recalcula cada pierna para que el pie no se mueva de su sitio. El arma
  baja con el cuerpo en las tres cámaras (`low` en `src/game/hold.ts`).
- De pie, la cabeza asoma por encima de un coche y la policía la ve y le dispara, con peor puntería. Agachado, el coche tapa del todo.

### Táctica de la policía

- **Tiroteo:** se turnan para asomarse, se cubren desde ángulos distintos, se meten si se les apunta y, si el jugador lleva 3 s
  atrincherado y no lo tienen ya entre dos, uno lo rodea mientras los demás lo entretienen. El que está solo pide refuerzos.
- **Búsqueda:** calculan por dónde seguía huyendo (`hunch`, también para los coches patrulla), miran primero los rincones que no se veían
  y no repiten los que ya ha registrado otro. Oyen más lejos a quien corre y casi nada a quien va agachado.
- **Detención:** el primero detiene y los demás cierran la salida.
- Diez agentes en un tiroteo cuestan unos 0,9 ms por fotograma. Las búsquedas de refugio se reparten entre fotogramas (`NOOK_LOOKS`).
- Capturas en `docs/evidence/agacharse-y-policia/`.

### Policía, heridas y atropellos

- **Llegada (26-dic).** Los coches salen de la calle desde la que antes se llega (`costsTo`), van hasta donde los han llamado y solo peinan los alrededores cuando
  alguno ha llegado (`PoliceForce.arrived`). Se busca calzada a 240 m; donde no hay, los refuerzos
  llegan a pie por calles que no se ven, cada uno por un lado.
  Coches por estrellas: 1, 2, 3, 4 y 5. Si nadie ve un disparo, un vecino lo oye y llama. Tras una persecución, los de a pie vuelven a su ronda por el camino.
- El modo creativo ya no trae «Sin policía» puesto: se activa en el menú y dura hasta recargar.

- El coche para en la calzada más cercana **a pie** (`src/game/landing.ts`), no en la más cercana en línea recta, que puede ser la calle de
  atrás. Los agentes cruzan las puertas de las casas de frente, porque la cuadrícula de caminos es basta para un muro girado.
- Si el jugador se encierra en una planta alta, los agentes suben por la escalera, rodean tabiques y muebles y lo detienen; después bajan
  (`src/game/upstairs.ts`). Lo dejan a los 45 s sin verlo.
- Delitos (`src/game/crime.ts`): cada uno tiene su tope de estrellas y su multa. Conducir a más de 58 km/h o saltarse
  un semáforo cuenta si lo ve un agente.
- Policía (`src/game/police.ts`): con una estrella se acerca, habla y multa; irse es desobediencia. Con dos viene a
  detener. Desde tres dispara, tras dar el alto, a quien lleva un arma en la mano o huye en coche. Corren, placan, se
  cubren, cortan el paso, se turnan al disparar y se retiran heridos. A quien levanta las manos (`E`) no le disparan.
- Búsqueda (`src/game/manhunt.ts`): zona que crece, visible en el mapa con lo que ve cada agente. Buscan la ropa o el
  coche que vio el testigo; cambiarlos sin ser visto ayuda. Escapar de tres o más deja cuatro minutos de orden de busca.
- Detenido: sale cuatro horas después a la puerta de la comisaría más cercana, con la multa desglosada en el móvil y sin las armas
  ilegales. Son tres, en `src/world/zones/caceres-policia.ts`: Policía Central (avenida Pierre de Coubertin), Ronda Local y Guardia Campera, inventadas.
  La altura de las torres de la Central está estimada por fotos.
- El jugador tiene 100 de vida, que se recupera a los 7 s sin daño. Si cae, despierta
  a la puerta del hospital más cercano y paga hasta 60 € de hospital. El coche para dos de cada tres balas.
- Atropellos: el coche golpea, pierde algo de velocidad y sigue. El daño depende de la
  velocidad: hasta 1,6 m/s solo aparta y desde unos 8 m/s mata. Quien sobrevive se
  levanta. Algunos peatones se apartan a tiempo.
- Hospitales (`src/world/hospitals.ts`, `src/world/zones/caceres-hospitales.ts`): San Pedro de Alcántara, la Montaña, San Francisco y el de la
  Ronda Norte, rehechos por cuerpos a partir de fotos, con rótulo, entrada de urgencias y ambulancias aparcadas que son las que salen. El
  Hospital Universitario queda fuera del mapa jugable.
- Traslado: camilla con ruedas que se saca, se empuja, se baja y se sube con el herido atado (`src/render/stretcher.ts`). En urgencias la
  meten por la puerta y vuelven con ella vacía. El herido no reaparece hasta pasados unos minutos. Los curiosos dejan sitio.
- Sirenas: coches y autobuses se arriman a la derecha y paran; en un cruce esperan, y si estorban en un semáforo avanzan
  (`listen` en `src/game/traffic.ts`). También con la del jugador en un coche oficial.
- La policía acude a la vez en coche y a pie, vaya el jugador como vaya (`FOOT_BY_LEVEL` en `src/game/police.ts`).
- La caída (`src/core/fall.ts`) la comparten jugador, peatones y policía.

### Peatones

- Catorce vecinos a la vez. De un número salen nombre, oficio, carácter, manías y manera de
  andar (`src/game/persona.ts`), y también el aspecto (`src/render/citizens.ts`).
- Once oficios (`JOBS`), cada uno con su ropa, sus sitios, sus gestos y sus frases: el cartero
  llama a los portales, el turista hace fotos, el barrendero barre. Un oficio nuevo es una entrada.
- Cara y cuerpo propios (`src/render/physique.ts`): se deforma una copia de la malla de cada
  uno. Ocho peinados, tres barbas, manga corta, falda, gafas, mochila, bandolera y bufanda.
- **La vida de cada uno** (`src/game/life.ts`): un censo cerrado de 640 vecinos con edad, barrio, familia,
  afición, uno de diez temperamentos, humor que cambia con lo que les pasa y lazos (pareja, familia, amigos,
  vecinos, reñidos). El mismo número es siempre la misma persona, y vuelve a su barrio a sus horas.
- **La cabeza, en cuatro pilares** (`src/game/npc-mind/`, [ADR-0005](ADR-0005-pilares-npc.md)): horario por horas según el oficio;
  vista, oído y recuerdo de los delitos ligado a la ropa y al coche; valentía, agresividad, curiosidad y estrés, que deciden si alguien
  huye, grita, graba, ayuda o se encara; y opiniones sobre el jugador, corrillos y mirones que se forman solos.
- Al saludar dos veces dice su nombre; después cuenta su historia por entregas y sale su ficha. Lo que ha vivido
  con el jugador se guarda aunque se marche, y va en la partida guardada (hasta 150 vecinos).
- Hacen recados: entran en los comercios abiertos, se les ve dentro, y salen con bolsa. El aviso de saludar dice
  qué está haciendo cada uno. Lo que ocurre en el barrio se comenta después en las charlas.
- **Van a algo** (`src/game/agenda.ts`): cinco ganas que crecen con el tiempo (comer, descansar, compañía, diversión, recados) y
  una veintena de planes de varios pasos. Eligen por necesidad, carácter y costumbres propias, con muy poco azar. Dicen por qué van, el aviso de
  saludar enseña el plan, y si algo los interrumpe lo retoman. Quedan con amigos, y a veces vuelven a casa a por lo olvidado.
- Se fijan en el jugador si los sigue, los mira fijo o les corta el paso; reaccionan según carácter y confianza.
- Los portales de los bloques son casas (`src/world/portals.ts`): abren con llave, entran y salen. Una puerta sin camino se descarta.
- Perros (`src/game/dogs.ts`, `src/render/dogFigure.ts`): 16 razas y 19 capas (`BREEDS`), con patas que pisan el suelo. Van de la
  correa al lado del dueño, lo rodean, olisquean y esperan a la puerta de las tiendas. Con el dueño sentado se echan delante o
  al lado del banco, nunca detrás. Se pueden acariciar (`F`).
- Sucesos nuevos en `scenes.ts`: la compra por el suelo, el perro que se suelta (se les puede ayudar), un mareo,
  un reencuentro, una pedida de mano y quien se deja las llaves.
- A quien queda fuera de cuadro no se le mueven los huesos (`NpcView.sync`): de 1,2 a 0,7 ms en la Plaza Mayor.
- Al llegar alguien nuevo se evita repetir nombre y oficio con quien ya está en la calle.
- **Preparado para una ciudad mayor:** `Crowd.populate` mantiene `population` vecinos alrededor
  del jugador y recicla a los que quedan a más de 62 m. Los sitios los busca `places.ts` en el
  mapa (portales, fachadas, aceras, mostradores), 1 ms por fotograma. A mano solo van bancos y vistas. Recién llegado de lejos nadie
  aparece hasta que el sitio está estudiado (de medio segundo a dos segundos), cada uno sale donde más hueco hay y no caben más
  de uno por cada cinco puntos de acera.
- Los dedos se cierran sobre lo que se lleva y el papel se coge por los bordes, siguiendo a las dos manos (`Carried.grip`). Los ángulos
  de brazos de cartel, escoba, cámara, megáfono, saco y móvil se calcularon para que la mano caiga en el objeto.
- Una actividad nueva es una línea en `ACTIVITIES` (`src/game/mind.ts`), con su gesto y su objeto
  (`src/game/props.ts`).
- Rutina: pasean solos o acompañados, se sientan, se apoyan en fachadas, leen, beben, barren la
  puerta, compran en la armería, entran en casa, usan el teléfono, charlan y discuten. De noche
  casi todos se recogen.
- Nadie atraviesa al jugador: ceden el sitio o lo rodean. No charlan con un pilar en medio.
- Los coches parados cuentan como obstáculos en las rutas (`PathGrid.obstacles`). Quien lleva 0,8 s sin
  avanzar busca un hueco libre y, a la tercera, cambia de plan.
- El jugador puede saludar (`G`), preguntar (`H`), provocar (`B`), robar (`X`) y
  tocar la bocina (`G` en el coche). La gente espera a que pase el coche antes de cruzar.
- Reaccionan a lo que ven u oyen: apartarse de un arma, encararse, grabar, agacharse, levantar
  las manos, huir con destino, auxiliar a un caído o devolver los golpes.
- El miedo a quien tienen delante dura unos dos minutos y medio. El recuerdo del delito dura más cuanto más grave es, y si vuelven a
  verlo con la misma ropa o el mismo coche lo reconocen, se apartan y algunos llaman a la policía. Se lo cuentan unos a otros.
- **La policía ya no lo sabe todo al momento:** o lo ve un agente, o un testigo tiene que
  llamar (4,5 s). Si el jugador se le acerca, cuelga; otro testigo puede relevarlo.
- Gestos en `src/core/gesture.ts`, sobre la postura de andar; bocadillos en `bubbles.ts`.

### Modo creativo

- Menú, *Modo creativo*, contraseña `NANDO` (`src/game/creative.ts`). Se recuerda hasta que se desactiva. Está en el código, que es público: no protege nada.
- Todas las armas y munición, volar (`V`; `Espacio` sube, `C` baja, `Mayús` acelera), aparecer en un sitio del mapa (`T` con el destino
  marcado), invencible, sin policía, traer el coche, dinero y hora. Si el sitio cae en un edificio, aparece en la calle más cercana.

### Doble sentido y edificios que se pisaban

- En una calle de doble sentido cada tramo guarda `side`, los metros del eje a su carril (`laneEnds` en `src/core/roads.ts`). Sin indicar en
  OSM, una calle es de doble sentido, salvo las glorietas. Donde no caben dos coches, uno espera en la boca. Para adelantar se mira si viene alguien.
- El generador recorta las piezas que se pisan en planta (catastro y monumentos puestos a mano). Se dejan los campanarios sobre su iglesia y
  las torres modernas sobre sus bajos.
- Bancos y farolas no se ponen pegados a un muro ni en un paso estrecho.

### Locales con nombre

- 192 locales en su sitio real (bancos, bares, farmacias, supermercados, hoteles…): el sitio y el tipo salen de
  OpenStreetMap y el nombre es inventado (`tools/locales.mjs`). Rótulo, colores y toldo según el negocio en
  `src/world/locals.ts`; los textos comparten unas pocas láminas (`src/render/localSigns.ts`).
- 156 tienen interior a la vista tras la luna: muebles según el negocio (`src/world/localRooms.ts`) y dependientes y clientes con
  horario (`src/game/shopLife.ts`). Se montan a 40 m y se sueltan a 56; dentro se ven como mucho 14 personas a la vez. Fuera de
  hora quedan a oscuras y vacíos. Los otros 36 siguen con la luna opaca: detrás no hay sitio o la calle tiene demasiada cuesta.
- No se entra en ellos: solo en los comercios de siempre. En el mapa se buscan por nombre.
- Solo están los negocios que constan en OpenStreetMap; el resto de bajos lleva nombres inventados de una lista (`src/world/trades.ts`), que no corresponden a ningún comercio real. Faltan dos quioscos.
- Pasos de peatones: `tools/pasos.mjs` los repasa al final, con la calzada ya terminada. Une las dos mitades de una avenida sin isleta,
  gira o corre por su calle los que caían en la boca de un cruce, quita los que se pisan y pone un trozo de acera donde acababan en la
  hierba. Se corren unos metros respecto a OpenStreetMap: la mayoría menos de 4 y alguno hasta 10. Quedan 2635. El cebreado, las líneas y los remiendos de
  asfalto se cortan al llegar a un paso, y la franja de botones sigue el bordillo.

### Ventanas y vida en los edificios

- Cada cristal dibuja en el sombreador una habitación en perspectiva (`src/render/windows.ts`): muebles, cortinas, lámpara, tele y a veces
  alguien. No hay mallas dentro; todos los cristales de un edificio son una sola. Los de la ciudad lejana usan el mismo material.
- Cada casa, comercio, oficina y bar enciende y apaga a su hora (`lightsAt`). El escaparate encendido ilumina la acera.
- Bloques de ladrillo visto; azoteas con casetón, antenas, tendederos y aparatos de aire (`src/world/rooftop.ts`); ropa tendida y flores en fachada.
- **Inventado:** todo lo que se ve dentro. Las tiendas dibujadas solo distinguen ropa, alimentación, bar, oficina y baldas.
- Medido a 1080p y de noche, de Margallo hacia el oeste: 13,7 ms de mediana y 18,8 ms en el percentil 95. Capturas en `docs/evidence/edificios/`.
- `tools/hoja.js` saca hojas de contacto de varios sitios para revisar.

### Fachadas en cuesta

- Cada puerta, escaparate y ventana mira la cota de su trozo de acera (`src/world/slope.ts`), y el zócalo sigue la cuesta. Donde no hay
  altura no se pone puerta; calle abajo aparece un entresuelo. La ermita de la Paz sigue la foto de Wikimedia Commons: tres arcos
  a nivel sobre gradas y el costado de la escalinata liso.

### Móvil

- `Q` lo saca (`src/ui/phone.ts`: marco, pila de pantallas y teclas; `phoneApps.ts`: aplicaciones; `phoneSites.ts`: webs; `src/game/phone.ts`:
  mensajes, extracto, tarifas y encargos, con pruebas). El juego no se para: se anda, pero no se corre ni se dispara. Flechas, `Intro` y
  `Retroceso`, o el ratón.
- **Llamadas**: taxi (funde a negro y aparece en el destino; no hay un taxi que venga conduciendo), mecánico que acerca los vehículos propios, abogada que quita la
  búsqueda si ningún agente te ve, 112, buses y los vecinos que se han presentado. **Al Volante** vende los 30 vehículos y los deja en la plaza libre más
  cercana o, en zona peatonal, a un lado; tope de `GARAGE_MAX` contando los del concesionario.
- Además: mensajes, navegador con webs inventadas (el periódico cuenta los delitos del jugador; en El Rastrillo se venden coches), mapa, banco, buses, red social, cámara, fotos y ajustes. Todo dura lo que la partida, salvo el fondo y el silencio.
- **Solo se compran coches y motos.** Ropa, comida y armas se compran en su tienda.
- **Webs con las que se juega** (`src/game/web.ts`, textos y cuentas con pruebas; `src/ui/phoneWeb.ts` y `.css`, pantallas): viajes (se paga, funde a
  negro y se vuelve al mismo sitio a las 11:00, con la vida llena), citas (perfiles adultos, conversación y desenlace por mensaje; la persona no aparece en
  la calle), Picardías +18 (titulares subidos de tono que acaban en nada: sin contenido sexual), chistes y monólogos, vídeos, horóscopo, test y foro.
- **Portadas**: las 15 webs abren por una portada con marca, menú, ilustración, contenido destacado, anuncio que rueda y lleva a otra web, y
  opiniones (`src/game/covers.ts`, textos; `src/ui/webArt.ts`, dibujos en SVG; `Web.cover` en `phoneWeb.ts`). El navegador abre con titular
  del día, tiempo, todas las webs y lo más buscado.
- Capturas: `docs/evidence/movil/` y `docs/evidence/policia-y-webs/` y `docs/evidence/portadas/`.

### Negocios

- **Diez locales en venta** en naves y bajos de parcelas sin viviendas según el Catastro: tres trasteros, dos cultivos, dos talleres de procesado, dos
  laboratorios y un centro de distribución (`src/world/zones/caceres-locales.ts`). El hueco se recorta del edificio al cargar
  (`src/world/premises/carve.ts`): `caceres.json` no se toca.
- **Se compran en la puerta** (`F`), y por orden: trastero, cultivo, procesado, laboratorio y centro. Sin dueño, el portón no se abre. De 4.100 a
  140.000 €.
- **Por dentro**, cada tipo tiene su equipo (`premises/gear.ts`) y se ve cómo va: cajas en las estanterías, sacos en el palé, matas que
  crecen, líquido que baja en los depósitos y lámparas que se encienden (`premises/fittings.ts`). Solo se rehace la capa que cambia de escalón.
  Muebles, obstáculos y sitios de uso salen de `premises/layout.ts`.
- **Ordenador**: parar o seguir, pedir material (llega en un minuto) y caja. **Estantería**: dejar y coger. El **móvil** tiene «Negocios», que
  enseña el estado y lleva hasta la puerta, pero no compra ni gestiona.
- **Reglas** en `src/empire`, sin Three.js: una jornada son 720 s jugados, no la hora del reloj. Cada jornada se cobra el gasto de la caja; si no hay, se
  debe (como mucho cinco jornadas) y no se trabaja hasta pagar. La producción para si falta material, hierba o sitio.
- **Mercancía**: 20 unidades encima; 40, 80 o 120 en el maletero según el coche y 300 en la caja de una furgoneta. Una detención la quita toda, la de encima y la del coche.
- **Partida**: versión 7. Las publicadas de la 5 conservan casas y armero y se abren sin pisos, mejoras ni bandas. Las de la 1 se abren sin negocios; las de la 2, sin conocer a nadie; las de la 3, sin mejoras, sospecha ni encargos; las de la 4, con las
  bandas como al principio.
- Todo se une al juego en `src/street`: `desk.ts`, `meetings.ts`, `tasks.ts`, `raid.ts`, `crews.ts` y `shots.ts`. Capturas: `docs/evidence/negocios/`.

**Ventas y personal**

- **Cómo se empieza:** a los cuatro minutos escribe un mayorista. Vende hierba a 10 € y se recoge en mano. La primera compra trae tres clientes. Todo se
  lleva desde «Tratos», en el móvil: pedidos, citas, mayorista, clientes y gente a sueldo.
- **Clientes:** vecinos del censo, con su nombre (`src/empire/clients.ts`). Cada uno tiene su gusto, su precio y su confianza, de 0 a 100. Con más confianza
  pagan y piden más, recomiendan a otros y prefieren lo mejor. Hay 6 de máximo sin locales y 5 más por cada uno, hasta 30. Plantarlos baja mucho la
  confianza y a 0 se van; no contestar enfría, pero nadie se va por eso.
- **Citas:** en la acera de una parada de autobús a entre 60 y 420 m. Se acepta ya o para cuatro minutos después. El vecino está de verdad en la calle: llega
  andando si se le vería aparecer, saluda, espera seis minutos y se marcha. La entrega (`F`) es un gesto de los dos y se corta si uno se aleja.
- **Recogidas:** con confianza 15 el cliente puede ir a un local con existencias. Lo suyo queda apartado, entra por la puerta, espera y paga un 5 % menos.
- **Personal:** se contrata en el ordenador del local, con tres candidatos por puesto y jornada (`src/empire/staff.ts`). El trabajador acelera los lotes; el encargado
  pide material y cobra las recogidas; el conductor lleva mercancía a otro local; el distribuidor vende en un barrio y atiende hasta cinco clientes por
  el 30 %. Los sueldos salen de la caja: sin cobrar rinden la mitad y luego se van. Se les ve en su puesto y se puede hablar con ellos.
- **Lo que vende el personal va a la caja**, nunca al bolsillo. A un distribuidor le compran menos que al jugador y la confianza no pasa de 45.
- **Policía:** cerrar un trato a la vista de un agente es un delito más, «Tráfico». Los vecinos no avisan.
- **Hacer daño** a alguien con quien se trata anula la cita y quita 40 puntos de confianza; un empleado se va. Quien muere no vuelve.
- **Economía:** `src/empire/economy.test.ts` juega 60 horas sin gráficos. Jugando sin parar y sin otros ingresos, el primer local llega a las 3,6-4,3 h y el
  cultivo a las 10-12 h; con calma, el primero tarda entre 8 y 16 h. Delegarlo todo rinde como mucho un 55 % de atenderlo. Con ella el cultivo ha bajado de
  12.000 a 9.000 €.

**Mejoras** (`src/empire/upgrades.ts`, dibujo en `src/world/premises/betterments.ts`)

- Se compran en el ordenador del local y se ven al momento. Más baldas: cabe un 30 % más. Equipo nuevo, dos niveles: cada uno, un 25 % más rápido.
  Altillo, con su escalera: cabe la mitad más, también de material, y hay sitio para otra persona. Seguridad, dos niveles: menos sospecha y la policía
  tarda más en entrar. Cámaras: el registro se sabe cuatro minutos antes, no uno. Gestión: un 35 % menos de gasto. Sala de espera:
  quien viene a recoger paga un 5 % más que en la calle, y no un 5 % menos. La furgoneta de empresa es una sola,
  se entrega en la calle y dobla lo que mueve cada conductor.
- El segundo nivel de equipo pide haber hecho el encargo del proveedor.

**Sospecha y registros** (`src/empire/law.ts`, `src/street/raid.ts`)

- Cada local guarda de 0 a 100 cuánto sabe de él la policía. Sube al producir, con las visitas, con ventas vistas, con tiros cerca y si detienen al
  jugador con mercancía. Baja sola con el local parado y 30 puntos con la abogada, que se paga en el ordenador. Un encargado la llama si hay dinero.
- **Desde 40**, un coche patrulla vigila la calle. **Desde 75** hay orden de registro: avisan, llegan dos patrullas de las de siempre y cuatro agentes van a la
  puerta. Como mucho hay un registro cada tres jornadas.
- **Consecuencias:** pierde mercancía y parte de la caja, queda precintado dos jornadas, con cinta en la puerta, y pueden detener a un empleado. La multa sale
  solo de la caja y nunca deja deuda. Con el local vacío no encuentran nada.
- Si pillan dentro al jugador, es un delito más, «Almacenar mercancía», y sigue la persecución normal. No hay una policía aparte.

**Encargos** (`src/empire/missions.ts` y `src/empire/missions/`, puestos en la calle por `src/street/tasks.ts`)

- Motor por pasos, con plazo, sitio, personaje, premio y consecuencia. Hasta tres a la vez. Se aceptan en «Tratos» y el objetivo sale arriba.
- Hay doce. Seis son de la policía y del negocio: un préstamo para empezar, contactos nuevos, un bulto perdido entre tres paradas, el proveedor que no cobra, sacar a un empleado de comisaría y levantar
  un precinto. Otros seis, de bandas (`missions/turf.ts`): hablar con quien amenaza, traer a un secuestrado, abrir zona, echar a una banda de su esquina, defender un
  envío y un trato definitivo con una de ellas. El préstamo, el proveedor y el trato solo salen una vez.
- Si la misión de Casimiro solo está citada, arriba se lee antes el encargo aceptado.

**Zonas y bandas** (`src/empire/sectors.ts`, `gangs.ts` y `war.ts`; en la calle, `src/street/crews.ts`)

- Catorce zonas (`barrios.ts`) con cien puntos cada una entre el jugador, las bandas y nadie. Con 40, y por delante de los demás, se manda. Suben vendiendo, teniendo un
  local y con encargos.
- Cuatro bandas inventadas: Los Cigüeños (rojo), La Persiana (verde), Los del Túnel (ámbar) y Nocturna (morado). Cada una tiene dinero, gente, carácter, forma de atacar y
  trato con las demás. Si pierden calle, pierden gente. Entre ellas también se pelean.
- El enfado sube por vender en su zona, quitarles sitio o herir a los suyos, y baja solo. Primero avisan, luego amenazan y dejan una jornada para contestar: pagar, irse de
  la zona, hablarlo en persona o plantarse. Hay un ataque a la vez, con aviso de cuatro minutos (seis con cámaras) y tres jornadas entre uno y otro.
- Lejos del jugador, el ataque se decide con números: vigilantes y puerta contra atacantes. A menos de 140 m salen personas, hasta ocho, que se cubren y disparan como la
  policía (`src/game/gunfight.ts`, compartido). Cuando queda un tercio, se van.
- Se pueden llevar como mucho 250 € y 8 unidades, romper la puerta una jornada (el cerrajero la arregla antes, desde el ordenador) o llevarse a un empleado, que vuelve a las
  dos jornadas.
- **Vigilantes**: puesto nuevo, 45 € por jornada, de uno a cuatro según el local. Están en la puerta y pelean solos. Si caen, el puesto queda libre.
- A quien no lleva un arma a la vista solo le disparan si se pone en medio. Los tiros cuentan como delito y atraen a una patrulla; herir a alguien de una banda no lo
  denuncia nadie.
- En su zona, una banda para en una esquina, con más gente cuanto más manda. Esa gente se descuenta de los vecinos.
- Móvil: aplicación «Zonas». Mapa: botón «Ver quién manda».

- **En el mapa** (`src/street/premisesMarks.ts`): los locales propios salen en verde, en el mapa grande y en el minimapa, con aviso si están precintados o los atacan. Los que se
  venden salen en gris con «€», solo en el mapa grande, y en la lista «Negocios en venta» con su precio.
- **Transportes en el mapa** (`src/street/haulage.ts`): el conductor sale en el último tramo de la jornada, sigue las calles y llega justo cuando se cobra, así que las cuentas no
  cambian. También se ven el material pedido y los distribuidores. Solo están en el mapa: no hay furgoneta en la calle.
- **Ropa de trabajo** (`src/render/staffwear.ts`): cada puesto lleva la suya. Un empleado no se asusta si su jefe saca un arma o le apunta, ni se le puede robar; sí reacciona a los
  disparos y al daño.

- **Cuentas y avisos**: el libro (`src/empire/books.ts`) guarda lo vendido y lo gastado en las últimas 16 jornadas; comprar y mejorar no cuenta como gasto.
  `src/empire/attention.ts` reúne lo que pide atención. Móvil: «Finanzas» y «Avisos» dentro de «Negocios», con globo si algo es urgente.
- **Equilibrio** (`src/empire/economy.test.ts`): con jugadores simulados que no hacen otra cosa, primer local hacia las 3 h y media, unos 51.000 € de patrimonio a las 40 h y unos
  90.000 € a las 60 h. Con los cinco tipos de local se ganan unos 2.000 € por hora, así que el ático más barato pide más de cien horas solo con el negocio.
- **Partida larga** (`src/save/longgame.test.ts`): tres partidas de 60 h que lo tocan todo sin orden, cerrando y abriendo, y revisan que no haya estados imposibles.

### Pisos

- **Ocho en venta**, dos por gama, de 14.500 € a 320.000 €, cada una con su plano (`src/flats/listings.ts`). Están en su bloque real y a su altura real: del primer piso al
  piso 14, con la ciudad por la ventana. Se pueden visitar antes de comprar y tener varias.
- Se entra por el portal con `F` y un fundido. Al entrar, `world.loft` aparta el bloque y pone otro cortado por esa planta; al salir, todo vuelve. Solo existe mientras se está
  dentro. Interior en `src/world/loft/`, puente con el mundo en `src/street/flat.ts`.
- Desde arriba se cortan los muros que tapan y solo quedan en pie los de la habitación en la que se está. En tercera y primera persona todo está entero, con techo.
- **Decorar** (`J` en una casa propia; `src/street/decorating.ts`, `src/ui/decorate.ts`): catálogo con foto, muebles cada 5 cm y cada 15°, pintura, suelo y luz por
  habitación. Verde o rojo según quepa, con camino libre a todas las habitaciones, la cama y el armario. Confirmar cobra de una vez; cancelar no toca nada. Lo retirado va al
  almacén. Tope de 60 muebles. Los cuadros se cuelgan solo en muros que se vean enteros: para los demás se gira la cámara.
- **Uso**: armario con conjuntos guardados, domicilio y aparecer en casa al seguir la partida. En las caras, garaje: traen el
  coche sin cobrar.
- **Sentarse, tumbarse y ducharse**: los sitios se calculan de los muebles que haya puestos (`src/flats/rests.ts`), también de los que se muevan. Sofá con tele, sillas, cama y
  ducha, con las posturas de las casas de lujo. En la bañera no hay mampara: se recuesta en el agua (`src/render/soaking.ts`).
  En la ducha y en la bañera se entra sin las armas colgadas. Una cama sin un lado libre avisa y no deja.
- **Ordenador de casa** (`src/ui/studyScreen.ts`): cuentas por jornada con gráfico y lo que se tiene, avisos, parar o reanudar cada local y pedir material a distancia, que paga
  la caja del local. El dinero se recoge en persona.
- **Visitas** (`src/street/visits.ts`): con el jugador en su piso, de 10 a 23 h, llama un vecino con el que hay trato o un cliente que se fía. Si se abre, entra, busca asiento
  (`src/flats/route.ts`), cuenta cosas, a veces deja un regalo en el almacén, compra lo que se lleve encima y se va. Una cada 15 a 25 minutos jugados. Es la misma persona de la
  calle. Solo en los pisos, no en las casas.
- Están en la aplicación «Propiedades» y en el mapa con lo demás. Solo se vive en un sitio, sea casa o piso (`src/estate/domicile.ts`). Los pisos también se compran y se venden desde el móvil.

### Propiedades

- **Garajes** (tres): Cochera de San Marquino, 2 plazas y 3000 €; Garaje La Estación, 4 y 9000 €; Nave de la calle Túnez, 8 y 28.000 €. Se entra
  conduciendo y, parado, la tecla de bajar guarda el coche en una plaza. Del cajetín de las llaves, junto al portón, se saca a la puerta.
- **Casas** (seis): dos estudios, dos bajos y dos casas de dos plantas, de 10.800 a 71.500 €. La primera que se compra es el domicilio; se cambia en la
  puerta de otra o desde el móvil.
- **Móvil:** «Propiedades» reúne garajes, casas y negocios. **Mapa:** lo propio sale en verde y lo que se vende, en gris con «€», cada cosa con su dibujo: casa, piso, garaje o negocio
  (`src/street/saleMarks.ts`, `src/ui/mapInk.ts`). Lo que se vende, solo en el mapa grande y en la lista con su precio. En el minimapa, lo propio que quede cerca; el domicilio no se pierde.
- Todo se une al juego en `src/street/keys.ts`. Capturas: `docs/evidence/propiedades/`.

### Casas de lujo

- **Villa Norte** (Mejostilla, 160.000 €): finca cerrada con jardín, piscina, garaje para tres coches y casa de dos plantas. Se compra en la cancela.
- **Cancelas** (`src/world/gates.ts`): la de coches corre y la de a pie gira. Abren a su dueño; a la policía, si lo persigue y está dentro.
- **Por dentro** (`src/world/estates`): se monta a trozos al acercarse y se libera al irse.
- **Armario y armero** (`src/street/homeLife.ts`): cambiarse con lo que ya es suyo y guardar hasta 10 armas y su munición. No se pierden al ser detenido.
  Las armas guardadas se ven colgadas en sus soportes (`src/street/gunRack.ts`).
- **Continuar**: se elige entre donde se dejó y la casa (`src/save/wake.ts`).
- **Sofá y tele** (`src/render/telly.ts`): cinco cadenas inventadas, dibujadas por código y solo mientras se ve. Usar cambia de canal. Sin sonido propio.
- **Cama**: se eligen las horas; pasan el reloj y los negocios, cura y guarda. **Ducha** (`src/render/washing.ts`): mampara, agua y vapor.
- **Desvestirse** (`src/core/undress.ts`, `src/render/undress.ts`): para la ducha y la bañera se quita cada prenda con su gesto, y al salir se viste. Mientras, `finish.veil`
  pixela el cuerpo en todas las cámaras. Debajo hay una figura lisa.
- Moverse deja cualquiera de las tres. Las posturas están en `src/core/repose.ts`.
- **Piscina** (`src/street/swim.ts`, `src/core/swim.ts`): desde el borde se tira; junto a la escalerilla baja por ella. Flota, nada a braza y, corriendo, a
  crol. Usar lo lleva a la escalerilla y sale; moverse lo cancela. También vale caer de un salto. El bañador está en el armario.
  Con ropa, se moja: se oscurece, brilla, gotea y se seca en dos minutos (`src/render/soaked.ts`).
- **Beber** (`src/street/glass.ts`, `src/core/tipsy.ts`): en el mueble bar de casa, en los bares y en la discoteca. El vaso queda en la mano y se bebe a sorbos, con
  usar o con el clic. Subir al coche, sacar un arma o sentarse lo deja. Bebido: cámara, andares y volante; conducir delante de una patrulla es delito.

- **Casa del Patio** (Mejostilla, 210.000 €, `courtyard.ts`), **Villa Mirador** (carretera de la Montaña, 290.000 €, `overlook.ts`: se duerme abajo y se vive
  arriba) y **Villa del Pinar** (en la Montaña, 420.000 €, `pines.ts`): cada una con finca, cancelas, piscina y garaje para tres coches.
- **Ático Avenida** (avenida de España, 340.000 €, `skyhome.ts`): salón de trece metros y terraza de veinte, con el mismo ascensor que el otro ático.
- **Ático Santa Teresa** (240.000 €, `estates/penthouse.ts`): se compra en su portal de Santa Teresa de Jesús y se sube en ascensor (`src/street/lift.ts`,
  `lifts.ts`; la cabina, en `estates/cabin.ts`). Salón con cocina, dormitorio, vestidor, baño y terraza. Moverse antes de que se cierren las puertas lo
  cancela. La policía también sube (`liftSquad.ts`).

### Mapa y rutas

- Minimapa abajo a la izquierda (`src/ui/minimap.ts`): gira con la cámara, se aleja al correr en coche y enseña ruta, comercios, coche
  propio, policía (con estrellas) y calle. `M` abre el mapa entero (`src/ui/mapScreen.ts`), que despega desde el minimapa, y para el juego.
- Un clic marca el destino. Hasta tres rutas en coche, que respetan los sentidos y no usan las calles solo de autobús, y una a pie
  (`src/core/navigate.ts`). La ruta se rehace al desviarse y al subir o bajar del coche.
- Calles, plazas, monumentos y caminos a pie salen de OSM con `tools/build_ciudad.mjs` (`caceres-mapa.json`).
- Los tiempos son estimados, sin tráfico ni semáforos.
- Al abrirlo a 1080p, lo normal son 13,4 ms por fotograma, con algunos de 35 a 50 ms durante la animación.

### Sonido

- Todo se calcula por código (`src/audio/synth.ts`) en un hilo aparte al cargar; no hay
  grabaciones. `src/audio/sound.ts` lo reproduce con distancia, izquierda y derecha, eco
  de calle o de habitación y un limitador.
- Suenan armas (disparo, recarga por piezas, vainas, impactos según el material), golpes,
  coche (arranque, motor con marchas, rodadura, derrape, choque, puertas), pisadas según
  el suelo, silbato y disparos de la policía, y el corazón con poca vida.
- Sirenas (`sirenWave.ts`, `siren.ts`, `src/game/sirenWatch.ts`): la policía aúlla y la ambulancia alterna dos notas; cerca, un toque más corto. Se oyen
  hasta tres a la vez, con distancia y efecto al pasar. Conduciendo una, la bocina cambia el toque. La de bomberos está hecha, pero no hay camión: no se genera hasta añadirla a `ON_DUTY`, en `sirenWave.ts`.
- El navegador no deja sonar nada hasta el primer clic o tecla. `N` lo apaga y lo recuerda.
- Comprobado por medición (volumen, momento y FPS), **no de oído**.

## Medido

22-dic, **enchufado**, RTX 5050 portátil, 1920 × 1080, navegador de la app (tope de 75 Hz). Milisegundos por
fotograma, antes y después de optimizar:

| Escena | Llamadas de dibujo | CPU al dibujar | GPU |
|---|---|---|---|
| Plaza de día | 742 → 211 | 7,5 → 3,4 | 6,1 → 2,8 |
| Plaza, zoom al máximo | 1230 → 357 | 10,5 → 4,1 | 11,4 → 4,4 |
| Plaza de noche | 680 → 200 | 7,2 → 3,3 | 5,7 → 2,9 |
| Tiendas de día | 581 → 160 | 6,5 → 3,2 | 4,6 → 2,1 |
| Tiendas de noche, zoom al máximo | 1099 → 321 | 9,3 → 4,1 | 10,3 → 4,3 |

Ahora las cinco escenas van a 13,3–13,4 ms (75 FPS), con el 95 % por debajo de 14,3 ms; antes, con el zoom
al máximo, llegaban a 20 ms. La lógica cuesta unos 2,5 ms y no ha cambiado.

**Falta repetirlo con batería**, que es donde se vieron 28 y 20 FPS. Tampoco se ha medido en equipos más modestos.
`__cta.profile(100)` repite la medida y `F3` enseña los FPS.

**Cánovas, 23-dic**, 1920 × 1080, mismo equipo: entre 100 y 310 llamadas de dibujo. Lógica y dibujo en CPU, avanzando fotograma a
fotograma: parado, 4,3 ms de mediana y 8,8 de máximo; conduciendo a 40 km/h por la avenida, 6,8 ms de mediana y 3 de 900
fotogramas por encima de 16 ms. El contador marcó 57–58 FPS al cargar. **Falta medir los FPS y la GPU con calma**: el navegador
frenaba la pestaña de pruebas.

Tras los interiores nuevos, la mediana sigue en 13,4 ms en la plaza de día y en las tiendas de noche. El navegador
frenó la ventana a ratos durante esa medida, así que el percentil 95 no vale y hay que repetirlo.

**Semáforos y autobuses, 23-dic:** lógica y dibujo en CPU, 2,7–2,8 ms de mediana y 4–5 en el percentil 95 en dos puntos de Cánovas.
En unos 17 minutos simulados en tres sitios, la espera más larga de un coche fuera de un semáforo fue de 28 s y la de un autobús, de 17 s.
**Faltan los FPS y la GPU en tiempo real**: la pestaña de pruebas va en segundo plano.

**Calles, tiempo y viviendas, 25-dic**, a 1920 × 1080, asentado: 16,6–16,7 ms de mediana en los cuatro sitios. GPU antes y después: Salamanca
3,58 y 3,63; Plaza Mayor 2,24 y 2,25; San Vicente de Paúl de noche 3,61 y 4,11; San Felipe de noche 3,02 y entre 2,4 y 5,5 según la
pasada. Lloviendo, 3,71 en Salamanca y 3,90 en San Vicente. La lógica sube a 8 ms mientras carga un sitio nuevo y baja a 3–4 después.

**Faros, vegetación y robos, 25-dic**, a 1920 × 1080, asentado: 16,6–16,7 ms de mediana. GPU: Salamanca 3,66; Plaza Mayor 2,35; San Vicente de
noche 3,81; San Felipe de noche 6,02 en una sola pasada. El cronómetro de la GPU da a ratos 7–16 ms sin que cambie nada; no se cuentan.

**Saltos, policía y parques, 25-dic**, a 1920 × 1080: 16,7 ms de mediana en el parque infantil de Cánovas y en el mayor de los nuevos.

**Discotecas, 25-dic**, a 1920 × 1080: 16,7 ms de mediana en las tres. GPU: Niza 3,05; Penumbra 2,48; La Luciérnaga 8,93 en una sola pasada.

**Cuerpos sueltos, 25-dic**, a 1920 × 1080 en la Plaza Mayor: con 12 cayendo a la vez, 16,7 ms de mediana y 3,1 ms de lógica, como sin ninguno.

777 pruebas, tipos y build en verde. Capturas en `docs/evidence/`. Fallos corregidos y abiertos, en
[BUGS.md](BUGS.md).

## Límites cerrados el 26 de diciembre

- Trepar (`climbAt` y `climbPose` en `src/core/leap.ts`): con la misma tecla que el salto, tapias y verjas de 1,25 a 2,35 m.
  Pegado a una tapia cuenta hacia dónde se empuja, no hacia dónde se resbala.
- Silueta del jugador detrás de lo que lo tapa (`shade` en `src/player/player.ts`): comparte los huesos de la figura y se pinta
  después de la ciudad y antes que las personas (`renderOrder` 1 y 2). No sale en coche, en autobús ni en las vistas a ras de suelo.
- La mancha de los faros se dobla por cuartos para seguir la calzada (`riseAhead` en `src/render/headlights.ts`).
- Una farola o un tronco no tapan a un testigo ni a la policía (`clearLine` en `src/main.ts`). El agente que no tiene tiro limpio se
  echa a un lado en vez de disparar al poste.
- Los disparos de la policía van al pecho, a la pierna (uno de cada cinco: cojea 4 s) o, a menos de 9 m, a la cabeza (uno de cada veinte).
- Quien duerme está tapado con una colcha. **Sin comprobar** dentro de una casa: se ha visto con un vecino tumbado en la calle.
- A 1920 × 1080: 60 FPS en tres sitios, de día y de noche, con p99 por debajo de 19 ms. Capturas en `docs/evidence/limites/`.

### Tiroteos, 2 de enero

`tools/medir/tiroteo.mjs`, tercera persona, gráfica dedicada, 1920 × 1080 × 1,5. Dos parejas alternadas, antes y después:

| | Antes | Después |
|---|---|---|
| Procesador, mediana (ms) | 18,8 y 20,9 | 14,6 y 14,5 |
| Procesador, p99 (ms) | 32,2 y 34,7 | 23,1 y 20,5 |
| Fotogramas de más de 17,5 ms | 251 y 354 | 25 y 12 |
| Fotogramas de más de 34 ms | 16 y 29 | 2 y 2 |

Otras parejas salieron con el equipo ocupado y no sirven para comparar. Desde arriba no hay diferencia clara (14 ms antes y después).
Queda un fotograma largo, de 130 a 180 ms, al empezar la medida. Sale igual en calma (`--calma`): no es de los disparos, y coincide con el
giro de golpe de la cámara que da la prueba.

## Problemas conocidos

- **Viviendas**: las visitas no vienen a las casas de lujo ni a los bajos, solo a los pisos, y de una en una. En «Planta entera en Alemania» el portal queda a 2 m del real, que
  chocaba con el bloque de al lado. Justo al entrar en la más grande hay algún fotograma largo (hasta 117 ms).
- **La economía de los negocios se ha equilibrado con jugadores simulados**, que hacen un recado cada dos minutos y medio. Falta jugarla de verdad.
- Un cliente que llega andando puede tardar medio minuto en aparecer si el jugador ya está en el sitio.
- El conductor mueve la mercancía en las cuentas: su viaje sale en el mapa, pero no se le ve conducir por la calle. Los distribuidores están siempre en su sitio, también de madrugada.
- En un registro, los coches paran donde llega la calzada, a unos 85 m de la puerta en Aldea Moret, y los agentes hacen el resto a pie.
- Un registro lejos del jugador se resuelve solo con cuentas y un mensaje.
- Un ataque empieza a tiros en cuanto los atacantes ven a los vigilantes, aunque el aviso del móvil aún marque unos segundos.
- La gente de las bandas va a pie: no llegan en coche ni persiguen al jugador si se aleja en el suyo.
- La emboscada a un distribuidor solo se ha probado con números, no en la calle.
- Con las zonas a la vista, de lejos no se pintan los iconos del mapa y algún nombre del centro se esconde hasta acercarse.
- Los precios de garajes y casas son de partida: falta jugarlos de verdad.
- En el cajetín, la foto del coche es la del modelo de serie; su color va en el cuadrito de al lado.
- Anuncios y drogas, mirado por encima el 2 de enero: Google lo trata como contenido restringido (menos anuncios, y ninguno de Google Ads) si promueve drogas o explica
  cómo hacerlas o comprarlas; no aclara qué pasa con un juego. CrazyGames pide ceñirse a PEGI 12 y Poki no admite alcohol, tabaco ni violencia gráfica. Hay que preguntarles antes.

- Un vehículo enganchado en algo fijo acaba atravesándolo al tercer intento, a los 10-15 s. Hay carriles del mapa con algo sólido en medio
  (enlaces 6991, 7278, 7281 y 2880), donde pasa siempre.
- La camilla aún entra en un vehículo, casi siempre la propia ambulancia, en 1 de cada 136 avisos simulados: cuando no encuentra camino en 22 s.
- La carga y la gente de una furgoneta se pierden al cerrar el juego, como el resto de la partida.
- Si la furgoneta la conduce un vecino, solo se puede salir cuando baja de 3 m/s.
- En la Sala Niza, con la cámara girada hacia la parte de atrás, el bloque de al lado tapa media sala: su suelo está 3,4 m más
  alto que el de la sala y el corte no baja de ahí. Con la cámara de siempre se ve entera.
- Los peatones hablan solo por escrito, y no suben a plantas altas. Dentro
  de casa desaparecen si nadie los ve.
- Solo se entra en una parte de los portales, y en ellos hasta el primer piso. Los bajos sin nombre son decorado.
- Faltan sonidos de ambiente, voces y música.
- Quien pasea descarta los sitios a los que solo se llega cruzando por mitad de la calle; tras cinco seguidos, cruza. Fuera del paso va del 0 al
  6 % de los que andan, en cuatro sitios medidos.
- Las personas no cortan la luz de los faros.
- Tras un tiroteo, los conductores que huyen dejan coches en la calle hasta que nadie los mira.
- El tronco de los cuerpos que caen no se dobla por la cintura.
- Las caras se distinguen en proporciones y rasgos pintados, pero parten de la misma malla.
- Con el volante a tope, dar la vuelta en la calle estrecha (unos 5 m) exige marcha atrás.
- Solo hay una persona por casa. Quien duerme no se cambia de ropa.
- `survivor.*`, `shop-awning.glb` y sus herramientas antiguas ya no se usan. Siguen en el repositorio, pero no se publican.
- Se salta hasta 1,25 m y se trepa hasta 2,35 m; lo más alto, no. Solo trepa el jugador: ni la policía ni los vecinos.
- Alguna azotea grande se ve muy lisa cuando el edificio se corta para no tapar al jugador.
