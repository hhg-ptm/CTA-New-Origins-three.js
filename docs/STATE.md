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
4. Funciones: vallar, dos coches con daños. Peatones y policía, adelantados.
5. Mapa real de Cáceres (OSM, IGN, Catastro).
6. Misión corta.

## Qué hay

- Zona inventada de 62 × 43 m con 3 m de desnivel (`src/world/zones/prototipo.ts`):
  placita alta, soportal, escalinata, muros de contención, circuito para el coche
  y cinco casas con interior, tres de ellas giradas. **No es ningún lugar real.**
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
- Coche generado con Blender (`tools/create_car.py`).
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
  despacio, en los dos sentidos.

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

- Diez vecinos, cada uno con su carácter (valor, genio, curiosidad, ganas de hablar, si
  trasnocha), decidido por su número (`src/game/mind.ts`). Frases en `src/game/lines.ts`.
- Rutina: pasean, se sientan, miran las vistas, usan el teléfono y charlan por turnos. De
  noche casi todos se van a casa por las bocacalles.
- Reaccionan a lo que ven u oyen: apartarse de un arma, encararse, grabar, agacharse, levantar
  las manos, huir con destino, auxiliar a un caído o devolver los golpes.
- Recuerdan un delito unos dos minutos y medio, y los empujones algo menos. `G` saluda.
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

RTX 5050 portátil, 1920 × 1080, navegador integrado de la app: 13,3 ms de media
por fotograma y 13,7 ms en el percentil 99, de día, de noche y a ras de suelo; son
75 FPS, que parece el tope de la pantalla. Disparando en ráfaga o con escopeta, igual
(máximo 14,7 ms). Entre 550 y 640 llamadas de dibujo y unos
800 mil triángulos. No se ha medido en una ventana de Chrome
normal ni en un equipo más modesto.

Con policía persiguiendo y disparando: 13,3 ms de media y 13,8 ms de máximo, con dos agentes.
No se ha medido con cuatro.

Con diez peatones huyendo de una ráfaga: 13,4 ms de mediana y 14,6 ms de máximo.

74 pruebas, tipos y build en verde. Capturas en `docs/evidence/hito-2/`,
`docs/evidence/armas/`, `docs/evidence/policia-atropellos/` y `docs/evidence/peatones/`.

## Problemas conocidos

- Pegado por detrás a un muro de contención, con la cámara al otro lado, solo se
  ve la cabeza del jugador aunque la cámara se eleve.
- Las farolas y los cipreses pueden tapar en parte al jugador.
- Faltan animaciones de salto y de arranque o frenada a pie.
- Los peatones hablan solo por escrito, no suben a plantas altas ni entran en las casas, y
  no llevan objetos aparte del teléfono.
- Una farola o un tronco puede tapar la vista de un testigo.
- Faltan sonidos de ambiente, voces y música.
- La policía solo va a pie: huir en coche es fácil, y no sube a las plantas altas.
- Los atropellados giran como un bloque; no hay física de cuerpo articulado.
- Los disparos van en horizontal: no apuntan hacia arriba ni hacia abajo.
- Todas las personas comparten la misma cara; cambian torso, pelo, barba y ropa.
- La armería conserva parte de sus muebles anteriores, más simples.
- `survivor.*` y sus herramientas antiguas ya no se usan; falta decidir si se borran.
- `Espacio` salta, pero todavía no sirve para vallar.
- El JS pesa unos 865 kB (244 kB comprimido) y Vite avisa por pasar de 500 kB.
