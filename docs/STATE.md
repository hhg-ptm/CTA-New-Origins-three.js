# Estado — 2026-12-22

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
3. Resto del prototipo con ese estilo: clima, muebles, viento.
4. Funciones: vallar. Peatones, policía, daños del coche, tráfico, dueños de coches, grupos,
   atracos, interfaz, coches patrulla y tiendas, adelantados.
5. Mapa real de Cáceres (OSM, IGN, Catastro).
6. Misión corta.

## Qué hay

- Zona inventada (`src/world/zones/prototipo.ts`) con 3 m de desnivel: placita alta, soportal,
  escalinata, muros de contención y, al sur, una plaza baja con bar, terraza, ultramarinos y
  pista de petanca. Tres calles en circuito, con plazas de aparcamiento. **No es ningún lugar real.**
- Cámara en perspectiva con giro, inclinación y zoom suaves; corte de muros a
  cualquier ángulo ([ADR-0004](ADR-0004-camara-terreno-y-zonas.md)).
- Personaje, peatones y coche siguen el relieve.
- Armas, armería, dinero (€) y policía se conservan. Sin supervivencia.
- `O` (primera y tercera persona) está desactivada con `GROUND_VIEWS` en
  `src/config.ts`; volverá con el detalle a ras de suelo.
- Contador de FPS, llamadas de dibujo y triángulos (incluye el pase de sombras).

### Aspecto (hito 2)

- Texturas pintadas por código, con relieve, en `src/render/textures.ts`; los
  materiales y sus UV en metros, en `src/render/materials.ts`.
- Suelo por mezcla: losas, acera, adoquín, bordillo y tierra, con una máscara por
  trozo de mapa (`src/world/chunks.ts`).
- Casas con muros gruesos, huecos hondos, cortinas, rejas, balcones y tejado de
  teja en volumen (`building.ts`, `roof.ts`); muebles en `furniture.ts`.
- Naranjos, cipreses y hierba con viento (`vegetation.ts`).
- Cuatro coches generados con Blender (`tools/create_car.py`): utilitario, berlina, furgoneta y
  todoterreno, cada uno con su aguante y su velocidad (`src/game/carModels.ts`).
- Personas (`tools/create_character.py`): malla sencilla de anillos, unos 6 100
  triángulos con todo el vestuario, y pliegues, costuras y cara pintados en una
  textura de 1024, sin relieve. Hay torso masculino y femenino. La ropa va en gris y
  el juego elige y tiñe las prendas (`src/render/outfit.ts`).
- Andar y correr (`src/core/gait.ts`): trayectoria del pie en metros y cinemática
  inversa, con talón, planta y despegue; pelvis y hombros en contra, respiración en
  reposo y paso lateral al apuntar. Lo comparten jugador, peatones y policía. Andar
  bajó de 3,1 a 2 m/s: antes era un trote.
- En las escaleras cada pie busca su huella (`src/core/footing.ts`), sin hundirse. Ahí se
  anda más despacio y con pasos cortos; las escaleras interiores tienen 16 peldaños.
- Niebla ligera con distancia, bancos bajos y halo hacia el sol (`src/render/mist.ts`), con
  color según la hora. Alrededor de la zona hay campo y encinas de fondo, no
  jugables (`src/world/horizon.ts`).
- Revelado de color sin pase extra (`src/render/grade.ts`) y cielo azul con nubes de
  bloques (`src/render/sky.ts`), visible solo en las vistas a ras de suelo.
- El conductor va sentado dentro del coche.

### Armas y conducción

- Seis armas modeladas por código (`src/game/weaponView.ts`), con piezas móviles.
- El arma se coloca primero y las manos van a ella por cinemática inversa
  (`src/game/hold.ts`): bajada, apuntar, retroceso, recarga y golpes.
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
  menos y tira hacia ese lado) y chapa que se abolla al chocar (`src/render/carWear.ts`). Unas
  nueve balas de pistola en el motor lo incendian; a los 6 s explota y hiere a quien esté a
  menos de 6 m. Sale otro coche al alejarse 26 m pasados 40 s, o con `P`.

### Tráfico

- Cuatro coches circulan solos (`src/game/traffic.ts`), con menos por la noche. Las calles son una
  red de tramos de sentido único en la zona (`roads`, `src/core/roads.ts`): el mapa real solo
  tendrá que rellenarla. En el prototipo es un circuito, porque en 5 m no caben dos carriles.
- Usan el mismo coche y la misma física que el jugador: chapa, lunas, ruedas, fuego y explosión.
- Frenan ante personas y coches, pitan si alguien no se aparta, rodean lo que está parado y dan
  marcha atrás si se enganchan. Con tiros cerca huyen; encañonados o sin salida, dejan el coche.
- `F` saca al conductor y roba el coche. Es un robo con testigos, y el dueño huye o se encara.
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

### Tiendas, taller y concesionario

- Calle comercial al sur de la plaza baja. Se elige viendo el resultado puesto; al salir sin pagar vuelve a
  estar como antes. Los artículos son listas en `src/game/style.ts` y `src/game/tuning.ts`; un artículo
  nuevo es una línea. Las pantallas están en `src/ui/counters.ts`.
- Ropa: lo comprado queda en el armario y cambiarse es gratis. Peluquería: peinado, tinte y barba.
- Taller: pintura, acabado, vinilos, llantas, lunas, alerón, neón, motor, frenos, neumáticos, blindaje y
  reparación. Solo admite coches propios.
- Concesionario: siete versiones de los cuatro modelos. Caben cuatro además del primero, y se revenden por
  la mitad más algo por las mejoras. Un coche propio siniestrado vuelve reparado a su plaza.
- **Dinero de pruebas:** se empieza con 1 000 000 € (`START_MONEY` en `src/config.ts`); la cifra
  normal era 180 €. No se guarda partida: al recargar se pierde lo comprado.

### Coches patrulla

- `src/game/patrol.ts`: patrulla de dos agentes que circula, acude al aviso con luces y sirena, se baja y vuelve
  a subir. Hasta tres unidades con cinco estrellas. Se pueden robar.
- La decoración (`src/render/livery.ts`) sigue el anexo VIII de la norma extremeña de policías locales. El
  modelo de coche es propio y sin marca; no copia un vehículo concreto de Cáceres.

### Policía, heridas y atropellos

- Policía (`src/game/police.ts`): con dos estrellas viene a detener. Desde tres, si
  el jugador lleva un arma en la mano o huye en coche, da el alto y a los 1,6 s
  dispara. Guardar el arma (`0`) permite que lo detengan sin tiros.
- Llegan refuerzos por las bocacalles, hasta cuatro agentes con cinco estrellas, y se
  retiran al acabar. Buscan camino con A* (`src/core/path.ts`), van al último sitio
  donde lo vieron y la búsqueda solo baja si no lo ven.
- El jugador tiene 100 de vida, que se recupera a los 7 s sin daño. Si cae, despierta
  en el punto de inicio y paga hasta 60 € de hospital. El coche para dos de cada tres balas.
- Atropellos: el coche golpea, pierde algo de velocidad y sigue. El daño depende de la
  velocidad: hasta 1,6 m/s solo aparta y desde unos 8 m/s mata. Quien sobrevive se
  levanta. Algunos peatones se apartan a tiempo.
- La caída (`src/core/fall.ts`) la comparten jugador, peatones y policía.

### Peatones

- Catorce vecinos a la vez. De un número salen nombre, oficio, carácter, manías y manera de
  andar (`src/game/persona.ts`), y también el aspecto (`src/render/citizens.ts`).
- Once oficios (`JOBS`), cada uno con su ropa, sus sitios, sus gestos y sus frases: el cartero
  llama a los portales, el turista hace fotos, el barrendero barre. Un oficio nuevo es una entrada.
- Cara y cuerpo propios (`src/render/physique.ts`): se deforma una copia de la malla de cada
  uno. Ocho peinados, tres barbas, manga corta, falda, gafas, mochila, bandolera y bufanda.
- Al saludar dos veces, el vecino dice su nombre y oficio; después cuenta sus cosas y se acuerda
  del jugador mientras siga en la zona.
- Al llegar alguien nuevo se evita repetir nombre y oficio con quien ya está en la calle.
- **Preparado para una ciudad mayor:** `Crowd.populate` mantiene `population` vecinos alrededor
  del jugador y recicla a los que quedan a más de 62 m. Los sitios los busca `places.ts` en el
  mapa (portales, fachadas, aceras, mostradores), 1 ms por fotograma. A mano solo van bancos y vistas.
- Una actividad nueva es una línea en `ACTIVITIES` (`src/game/mind.ts`), con su gesto y su objeto
  (`src/game/props.ts`).
- Rutina: pasean solos o acompañados, se sientan, se apoyan en fachadas, leen, beben, barren la
  puerta, compran en la armería, entran en casa, usan el teléfono, charlan y discuten. De noche
  casi todos se recogen.
- Los coches parados cuentan como obstáculos en las rutas (`PathGrid.obstacles`). Quien lleva 0,8 s sin
  avanzar busca un hueco libre y, a la tercera, cambia de plan.
- El jugador puede saludar (`G`), preguntar (`H`), provocar (`B`), robar (`X`) y
  tocar la bocina (`G` en el coche). La gente espera a que pase el coche antes de cruzar.
- Reaccionan a lo que ven u oyen: apartarse de un arma, encararse, grabar, agacharse, levantar
  las manos, huir con destino, auxiliar a un caído o devolver los golpes.
- Recuerdan un delito unos dos minutos y medio, y los empujones algo menos.
- **La policía ya no lo sabe todo al momento:** o lo ve un agente, o un testigo tiene que
  llamar (4,5 s). Si el jugador se le acerca, cuelga; otro testigo puede relevarlo.
- Gestos en `src/core/gesture.ts`, sobre la postura de andar; bocadillos en `bubbles.ts`.

### Sonido

- Todo se calcula por código (`src/audio/synth.ts`) en un hilo aparte al cargar; no hay
  grabaciones. `src/audio/sound.ts` lo reproduce con distancia, izquierda y derecha, eco
  de calle o de habitación y un limitador.
- Suenan armas (disparo, recarga por piezas, vainas, impactos según el material), golpes,
  coche (arranque, motor con marchas, rodadura, derrape, choque, puertas), pisadas según
  el suelo, silbato y disparos de la policía, y el corazón con poca vida.
- El navegador no deja sonar nada hasta el primer clic o tecla. `M` lo apaga y lo recuerda.
- Comprobado por medición (volumen, momento y FPS), **no de oído**.

## Medido

**22-dic, con el portátil en batería (20 %):** 28 FPS en la plaza y 20 con el zoom al máximo. La versión
anterior, en las mismas condiciones, daba 29 y 26: de cerca no cambia y de lejos se pierde en torno a un
20 %. Enchufado, antes de la policía en coche y las tiendas, eran 64–67 y 46. Falta repetirlo enchufado. Cada casa
son unas 34 mallas; fundirlas es la mejora pendiente más clara.

Medidas anteriores:

RTX 5050 portátil, 1920 × 1080, navegador integrado de la app: 13,3 ms de media
por fotograma y 13,7 ms en el percentil 99, de día, de noche y a ras de suelo; son
75 FPS, que parece el tope de la pantalla. Disparando en ráfaga o con escopeta, igual
(máximo 14,7 ms). Entre 550 y 640 llamadas de dibujo y unos
800 mil triángulos. No se ha medido en una ventana de Chrome
normal ni en un equipo más modesto.

Con policía persiguiendo y disparando: 13,3 ms de media y 13,8 ms de máximo, con dos agentes.
No se ha medido con cuatro.

Con catorce vecinos en rutina: 13,3 ms de mediana y 15,6 ms de máximo. Con diez huyendo de una ráfaga: 13,4 ms de mediana y 14,6 ms de máximo.

Con interior del coche y vecinos distintos, el portátil estaba **con batería**: 14,5 a 14,7 ms de
mediana, frente a 13,7 a 14,7 ms del commit anterior en las mismas condiciones. Falta repetirlo enchufado.

Con tráfico, otra vez **con batería** y el portátil más lento que en la medida anterior: 19,4 ms de
media con cuatro coches y 17,9 ms sin ellos, en la misma sesión. El tráfico añade alrededor de 1,5 ms
y unas 80 llamadas de dibujo. **En esas condiciones no se llega a 60 FPS, ni con tráfico ni sin él;**
falta medirlo enchufado. `__cta.traffic(false)` lo quita para comparar.

Con la plaza nueva, unos treinta vecinos y nueve coches, a 1920 × 1080 con escala de pantalla de
1,25 (se dibujan 2400 × 1350 píxeles): **64 a 67 FPS** a las distancias normales de cámara y **46 FPS con el
zoom al máximo, por debajo de los 60 pedidos.** Antes de unir las mallas de los coches y de separar
las sombras de lo quieto y de lo que se mueve (`src/render/sunShade.ts`) eran 50 y 40. Entre 450 y 790
llamadas de dibujo. En el menú, bajar la nitidez reduce los píxeles.

111 pruebas, tipos y build en verde. Capturas en `docs/evidence/hito-2/`,
`docs/evidence/armas/`, `docs/evidence/policia-atropellos/`, `docs/evidence/peatones/`,
`docs/evidence/coche/`, `docs/evidence/trafico/` y `docs/evidence/barrio-vivo/`.

## Problemas conocidos

- Pegado por detrás a un muro de contención, con la cámara al otro lado, solo se
  ve la cabeza del jugador aunque la cámara se eleve.
- Las farolas y los cipreses pueden tapar en parte al jugador.
- Faltan animaciones de salto y de arranque o frenada a pie.
- Los peatones hablan solo por escrito, y no suben a plantas altas. Dentro
  de casa desaparecen si nadie los ve.
- El reciclado de vecinos lejanos está probado con pruebas, no en un mapa grande de verdad.
- Una farola o un tronco puede tapar la vista de un testigo.
- Faltan sonidos de ambiente, voces y música.
- Los coches no llevan los faros encendidos de noche.
- Con el zoom al máximo no se llega a 60 FPS.
- Tras un tiroteo, los conductores que huyen dejan coches en la calle hasta que nadie los mira.
- La policía solo va a pie: huir en coche es fácil, y no sube a las plantas altas.
- Los atropellados giran como un bloque; no hay física de cuerpo articulado.
- Los disparos van en horizontal: no apuntan hacia arriba ni hacia abajo.
- Las caras se distinguen en proporciones y rasgos pintados, pero parten de la misma malla.
- Con el volante a tope, dar la vuelta en la calle estrecha (unos 5 m) exige marcha atrás.
- La armería conserva parte de sus muebles anteriores, más simples.
- `survivor.*` y sus herramientas antiguas ya no se usan; falta decidir si se borran.
- `Espacio` salta, pero todavía no sirve para vallar.
- El JS pesa unos 945 kB (274 kB comprimido) y Vite avisa por pasar de 500 kB.
