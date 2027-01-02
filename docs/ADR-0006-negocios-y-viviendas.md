# ADR-0006 — Negocios, bandas y viviendas

- **Estado:** aprobada el 2027-01-01. Fases 2, 3 y primera mitad de la 4 aprobadas. Segunda mitad de la 4, aprobada. Fase 5 (viviendas) hecha, pendiente de visto bueno.
- **Cambios al hacer la fase 3:** citas, visitas y empleados van juntos en `src/street/meetings.ts`, porque los tres son gente con un puesto; pedidos y personal, en
  `src/empire/trade.ts`. El puesto de seguridad pasa a la fase 4: sin bandas no tendría nada que hacer.
- **Cambios al hacer la primera mitad de la fase 4:** la sospecha está en `src/empire/law.ts` y no en `suspicion.ts`, con el registro entero. Las patrullas reciben un
  recado (`Patrols.errand`) en vez de tener coches propios. La multa sale solo de la caja: a deber, un registro arruinaba toda la cadena. El puesto de
  seguridad pasa a la segunda mitad, con las bandas. Hay seis encargos, no tres, porque ninguno de ellos las necesita.
- **Cambios al hacer la segunda mitad de la fase 4:** la guerra usa su propio azar, para no cambiar el resto de la economía. Lo que se pierde en un ataque tiene tope, y una
  puerta rota dura una jornada: sin esos límites, los ingresos caían a la mitad. Los rehenes vuelven solos a las dos jornadas. Los vigilantes y las bandas los lleva
  `src/street/crews.ts`; no son vecinos del censo mientras están en la calle.
- **Decidido:** Firebase se configura más adelante; barrios reales con bandas inventadas; la fase 4 se aprueba en dos mitades.
- **Fecha:** 2027-01-01
- **Auditado sobre:** `prototipo-hito-1` en `6b378fa`, y `origin/master` en `d0f048e` para el guardado.

Las cifras de precios, plazos y tamaños son de partida. Se ajustan con la simulación descrita en «Economía».

## 1. Qué hay y qué se hace con ello

| Sistema | Dónde | Sirve para | Qué le falta |
|---|---|---|---|
| Dinero | `game/economy.ts` (`Wallet`), `game/phone.ts` (`Ledger`) | Cobros, pagos y extracto | Cajas separadas por negocio |
| Inventario | `game/inventory.ts` | Armas y munición | No admite mercancía: la categoría es `weapon` o `ammo` |
| Carga | `game/cargo.ts`, `game/trunk.ts` | Llevar bultos en maletero o furgoneta | Un tipo de bulto para la mercancía |
| Identidad | `game/life.ts`, `game/persona.ts` | Censo de 640 vecinos, todos adultos, con nombre, barrio, carácter y horario | Ficha de cliente encima de cada uno |
| Trato | `Crowd` (`game/mind.ts`) | `rapport`, recuerdos y saludos | Acto de citarse, entregar y recoger |
| Gente con papel | `game/corners.ts`, `game/roles.ts` | Personajes, charlas con respuestas y encargos cortos | Citas en sitios que cambian |
| Misiones | `game/story.ts` | Modelo de misión sin Three.js, con ganchos | Solo lleva un encargo, y el coche de la misión está en `main.ts` |
| Delitos | `game/crime.ts`, `game/manhunt.ts` | Estrellas, multas y orden de busca | Delitos de tráfico de mercancía |
| Policía | `game/police.ts`, `game/patrol.ts`, `game/upstairs.ts` | Persecución, tiroteo, búsqueda y coches | Solo actúa contra el jugador; no registra locales |
| Combate | `main.ts` (`policeShot`), `police.ts` (`nook`) | Disparo con puntería y refugios | Solo dispara la policía y solo al jugador. Un vecino solo pega puñetazos |
| Naves | `world/halls.ts`, `zones/caceres-naves.ts` | 12 edificios con interior, sin viviendas según el Catastro | Tipos nuevos e interior que cambie con las mejoras |
| Viviendas | `world/building.ts`, `world/furniture.ts`, `homeRooms.ts` | 60 pisos bajos y 95 portales, con muebles y reglas de paso | Plano fijo por tipo; los portales tienen 6,4 × 7,2 m y una planta; los muebles no se mueven |
| Ropa | `Closet` (`ui/counters.ts`) | Armario y cambio de ropa | Abrirlo desde casa |
| Móvil | `ui/phone.ts`, `ui/phoneApps.ts` | Pila de pantallas, mensajes y banco | Aplicaciones nuevas. La misma pila vale para el ordenador |
| Guardado | `src/save` en `origin/master` | Partida con versión, comprobación, copia y nube | **No está en esta rama**, y solo guarda con cuenta |

No existen bandas, zonas de influencia, empleados, propiedades compradas ni citas. Son sistemas nuevos.

## 2. Lo que condiciona el orden

1. **El guardado está en otra rama.** `prototipo-hito-1` y `origin/master` se fusionan sin conflictos de texto (probado con `git merge-tree`; no se ha
   compilado el resultado). Todo esto tiene que partir de esa unión.
2. **Hoy nadie puede guardar en la web.** El guardado exige cuenta y en `origin/master` los datos de Firebase están vacíos (`src/account/project.ts`).
3. **El dinero inicial.** En esta rama se empieza con 4.000.000 €. En `origin/master` ya son 180 € y los 4.000.000 quedan para la zona de pruebas.
4. **Generar el mapa.** `caceres.json` pesa 37,5 MB y lo escribe `build_ciudad.mjs`. Dos agentes que lo regeneren a la vez chocan sin arreglo.
5. **`main.ts` tiene 7.115 líneas** y es donde más fácil es pisarse con otros agentes.

## 3. Arquitectura

Tres capas, como en `story.ts`: reglas puras, puente con el mundo y pantalla.

```
src/empire/            reglas puras: sin Three.js, sin DOM y con pruebas
  empire.ts            reúne los módulos, reparte el tiempo y emite sucesos
  clock.ts             jornadas contadas con segundos jugados
  catalog.ts           productos, tipos de negocio y mejoras, como datos
  business.ts          negocio: caja, existencias, estado, mejoras y gastos
  production.ts        lotes y topes
  clients.ts           fichas de cliente, confianza y recomendaciones
  orders.ts            pedidos, citas y recogidas
  staff.ts             empleados, sueldos y tareas
  dealers.ts           distribuidores: zona, clientes, existencias y comisión
  sectors.ts           zonas de la ciudad e influencia
  gangs.ts             bandas: recursos, relaciones, tensión y decisiones
  suspicion.ts         sospecha policial por negocio
  missions.ts          motor de misiones por pasos
  missions/*.ts        una misión o familia por archivo
src/estate/            reglas puras de propiedades
  estate.ts            lo comprado, domicilio y punto de aparición
  listings.ts          catálogo de viviendas
  decor.ts             muebles puestos, validez y operaciones
  catalog.ts           muebles, acabados y precios
src/street/            puente con el mundo: hace físico lo que deciden las reglas
  deals.ts             citas y entregas con vecinos reales
  visitors.ts          quien viene a recoger a un negocio
  crew.ts              empleados y guardias que se ven
  raiders.ts           miembros de bandas en la calle y ataques
  gunfight.ts          disparo y refugio comunes a policía y bandas
  raid.ts              redadas con las patrullas existentes
  desk.ts              enlace con main.ts
src/world/estate/      interiores
  plan.ts              plano como datos: habitaciones, puertas y ventanas
  interior.ts          monta, suelta y da las colisiones
  fittings/*.ts        equipo por tipo de negocio y nivel
  pieces/*.ts          muebles nuevos; los actuales se reutilizan
src/ui/
  decorate.ts          modo decoración
  desktop.ts           ordenador: las mismas pantallas que el móvil, en grande
  apps/*.ts            una aplicación por archivo
```

**Conexión con `main.ts`.** Una sola entrada, `street/desk.ts`, con `update(dt)`, `prompts()`, `interact()`, `save()` y `load()`. En `main.ts` solo
quedan esas llamadas, `warmUp` y los ganchos.

**Sucesos.** Los módulos no se llaman entre sí para avisar: emiten hechos (`venta`, `lote`, `ataque`, `redada`…) y los escuchan el móvil, las misiones y la
sospecha.

**Un solo dueño por dato.** El dinero del jugador es del `Wallet`; el de un negocio, de su caja, y se recoge allí. Las estrellas son de `CrimeTracker`.
El trato con alguien es el `rapport` de `Crowd`; la ficha de cliente guarda solo lo comercial.

### Tiempo

Una **jornada** son 720 segundos jugados, lo que dura un día del juego. No se usa la hora del reloj: la tecla de adelantar 3 horas, los viajes y la
detención la mueven, y servirían para fabricar sin esperar. Con el juego cerrado no se produce nada.

Las reglas avanzan cada 5 segundos, un módulo por turno. No hay nada por fotograma salvo lo físico cercano.

## 4. Negocios

La producción es abstracta: material, tiempo y unidades. No se nombran sustancias reales, salvo el cannabis, ni se explican métodos.

| Tipo | Compra | Gasto por jornada | Almacén | Producción por jornada | Neto estimado por hora | Riesgo |
|---|---|---|---|---|---|---|
| Trastero | 4.500 € | 20 € | 40 uds. | ninguna | ninguno: permite recogidas | bajo |
| Cultivo | 12.000 € | 60 € | 80 | 12 | 1.260 € | medio |
| Procesado | 30.000 € | 120 € | 150 | 15, mejora lo del cultivo | 1.575 € | medio |
| Laboratorio de «Ámbar» (ficticio) | 70.000 € | 300 € | 120 | 16 | 4.320 € | alto |
| Centro de distribución | 140.000 € | 500 € | 600 | ninguna | ninguno: más distribuidores y zonas | alto |

Una hora son cinco jornadas. El neto supone venderlo todo, sin ataques, comisiones ni el gasto fijo; es la base que ajustará la simulación.

Cada sitio multiplica el precio de compra según el barrio. El gasto se rebajó al hacer la fase 2 porque se comía el beneficio del cultivo.

- **Límite real:** los clientes. Producir más de lo que piden llena el almacén y para la producción.
- **Gestión:** ordenador dentro del local. El móvil enseña el estado; comprar material, recoger la caja y preparar pedidos se hace allí.
- **Aspecto:** tres niveles con equipo, luz y desorden distintos. La ampliación abre una sala que antes estaba tapiada.
- **Mejoras:** almacén, equipo, ampliación, seguridad, cámaras, gestión, vehículo y aspecto. Cada una cambia un número y algo visible.

### Ventas

- **En persona:** llega un mensaje, se acepta hora y sitio, y el cliente acude andando. Entregar lleva un gesto de los dos. Si se llega tarde, se va.
- **Recogida:** el pedido se prepara en el local, con existencias reservadas. El cliente entra por la puerta, espera y paga.
- **Por qué seguir vendiendo en persona:** solo así sube la confianza a partir de cierto nivel, salen las recomendaciones y los encargos grandes, y no hay
  comisión. Un distribuidor mantiene clientes, pero no los hace mejores.
- Un cliente es un vecino del censo. Se reserva mientras tiene cita para que `Crowd` no lo recicle.

### Personal

Trabajador, encargado, distribuidor, conductor y seguridad. Cada uno con sueldo por jornada, eficiencia y estado. Sin cobrar, primero rinden menos y luego
se van. El distribuidor se queda entre el 20 y el 30 %, y lo suyo va a la caja del negocio, no al bolsillo del jugador.

## 5. Zonas, bandas y guerra

- **Zonas:** 14, tantas como partes tiene el mapa, dibujadas a mano como polígonos sobre él.
- **Influencia:** reparto de 100 puntos por zona entre el jugador, las bandas y «nadie». Cambia con ventas, misiones y ataques.
- **Bandas:** cuatro, inventadas, con nombre, colores, zonas, dinero, gente y carácter. Sin etnia, nacionalidad ni parecido con grupos reales.
- **Conflicto:** calma, roce, amenaza, ataque y tregua. La tensión sube por actos concretos y baja sola. Como mucho hay un ataque a la vez, con al menos tres
  jornadas entre uno y otro, y siempre se avisa antes. Ante una amenaza se puede negociar, pagar, retirarse o pelear.
- **Lejos del jugador** se resuelve con números y deja rastro: caja vacía, puerta rota, empleado desaparecido. **Cerca**, con gente de verdad.
- **En la calle:** hasta ocho miembros rivales y cuatro guardias propios. Se descuentan de los vecinos, como ya se hace con los rincones.

## 6. Policía

No hay un sistema nuevo de policía. `suspicion.ts` guarda de 0 a 100 cuánto se sabe de cada negocio, y actúa a través de lo que existe:

1. Sube con visitas, ventas vistas, tiros cerca y tamaño. Baja con el tiempo, la seguridad y parando la actividad.
2. Con sospecha media, un coche vigila la calle. Se ve, y se puede actuar.
3. Con sospecha alta hay orden de registro: llegan las patrullas de `Patrols`. Si el jugador está dentro, se le imputa un delito nuevo de
   `crime.ts` y sigue la persecución de siempre.
4. Consecuencias: se pierde la mercancía, hay multa, algún empleado queda detenido y el local se precinta unas jornadas. No se pierde para siempre.

## 7. Viviendas

| Gama | Precio | Tamaño | Dónde |
|---|---|---|---|
| Económica | 16.000 € | 40-50 m² | pisos bajos y primeros |
| Media | 75.000 € | 70-90 m² | bloques de barrio |
| Lujo | 240.000 € | 120-150 m² | bloques altos del centro |
| Ático | 650.000 € | más de 180 m² con terraza | última planta |

Ocho viviendas al principio, dos por gama, cada una con su plano.

- **Interior dentro de su bloque, a su altura real**, con la ciudad de verdad por la ventana. Se llega en ascensor con fundido. Solo existe mientras se está
  dentro, así que no estorba a la calle ni cuesta nada.
- **Es lo más incierto de todo el plan.** Hoy no hay interiores por encima del primer piso, y hay que apartar la malla del bloque al estar dentro. Se
  prueba con una sola vivienda antes de hacer las demás. Si no sale bien, la alternativa es el interior a pie de calle con una vista pintada.

### Decoración

- Cada mueble guarda tipo, color, posición cada 5 cm y giro cada 15°. Los de pared van pegados a una.
- Para aceptar un sitio: dentro de la habitación, sin pisar puertas ni muebles, y **con camino desde la entrada a cada habitación, la cama y el armario**.
  Las reglas de `furniture.ts` cubren lo primero; el camino es nuevo.
- Se ve en verde o rojo mientras se mueve, con cámara desde arriba y suelta. Los cambios van a un borrador: confirmar cobra todo de una vez y cancelar no
  toca nada. Lo retirado va a un almacén.
- Tope de 60 muebles por vivienda.

**Hecho en la fase 5:** el interior en altura salió bien y no hizo falta la alternativa. Quedan para la fase 6 el ordenador propio y las visitas.

Uso: dormir, armario, domicilio, punto de aparición, ordenador y visitas de vecinos con buen trato.

## 8. Guardado

- Dos bloques nuevos en `save/format.ts`, `imperio` y `hogar`. Cada fase que se publique sube `VERSION` y añade su paso en `UPGRADES`, para que las
  partidas anteriores sigan abriéndose.
- **Tope de 300.000 caracteres** en las reglas de Firestore. Objetivo: que el peor caso de una partida entera no pase de 150.000. Hay una prueba para eso.
- **Cuota de subidas.** Hoy, cada cambio de dinero cuenta como momento importante y adelanta la subida. Un imperio que cobra solo gastaría la
  cuota gratuita. Por eso los cobros automáticos van a la caja, y la producción no cuenta como cambio en `sameGame`.
- Al cargar se revisa que todo cuadre: existencias bajo el tope, nadie en dos puestos, pedidos con cliente, muebles que caben. Lo que no cuadra se corrige
  sin perder la partida.
- Ataque o redada a medias: se guarda su resultado más prudente, para que recargar no sirva de escape ni castigue dos veces.

## 9. Economía

Una prueba simula 60 horas sin gráficos con tres jugadores (prudente, activo y solo automático) y comprueba:

- el primer local llega entre las 2 y las 4 horas, y el ático no antes de las 40;
- lo automático rinde como mucho la mitad que jugar activamente;
- ningún negocio se paga en menos de 6 horas, y ninguna racha de ataques deja sin salida;
- el total nunca crece sin límite.

## 10. Rendimiento

- Las reglas no recorren la ciudad: 14 zonas, unas decenas de clientes y menos de diez propiedades. Objetivo: menos de 0,1 ms por fotograma de media.
- Un interior se monta al acercarse y por trozos, y se suelta al irse, como las tiendas.
- Muebles fundidos por material al salir del modo decoración.
- Materiales nuevos en `warmUp`.
- Se mide antes y después con `tools/medir`.

## 11. Riesgos

| Riesgo | Gravedad | Qué se hace |
|---|---|---|
| Interior en altura dentro de un bloque | alta | prueba corta al empezar la fase 5 |
| Combate con bandas: hoy solo dispara la policía | alta | sacar el disparo y el refugio a `gunfight.ts` sin cambiar a la policía, y comprobarlo con la paridad |
| Choques con otros agentes en `main.ts`, STATE y el mapa | alta | rama y carpeta propias, enlace mínimo y sin regenerar `caceres.json`: los huecos nuevos van en un archivo aparte |
| Recortar el hueco de un local sin regenerar el mapa | resuelto | se recorta al cargar (`world/premises/carve.ts`), con prueba para los diez |
| Partidas ya guardadas | alta | subida de versión con prueba de una partida antigua |
| Locales en edificios donde vive gente | media | la misma comprobación del Catastro que usan las naves |
| Señalar barrios reales de Cáceres como territorio de bandas | media | bandas inventadas, sin relación con la gente del barrio; decisión del usuario |
| Anuncios: las normas de las redes suelen limitar el contenido sobre drogas | media | **sin comprobar**; conviene leerlas antes de la fase 2 |

`DIRECTION.md` ya lo recoge: entra la producción de los negocios y siguen fuera el hambre, el peso y la fabricación de objetos.

**Cambios al construir la fase 2:** el interior está en `src/world/premises` y no en `src/world/estate/fittings`; la producción va dentro de `business.ts`; el
bloque del guardado se llama `empire`; y `desk.ts` no guarda, lo hace `snapshot.ts` como con lo demás.

## 12. Orden

Cada línea es uno o varios commits que funcionan por sí solos.

**Fase 2 — Base.** Unir el guardado. Reglas de tiempo, catálogo, negocio y producción. Un trastero completo de punta a punta: comprar, entrar, ordenador,
guardar y cargar. Después, cultivo, procesado, laboratorio y centro. Mercancía en maletero y furgoneta.

**Fase 3 — Ventas.** Clientes, citas en persona, recogidas, recomendaciones, empleados y distribuidores. Simulación de economía. Aquí se puede jugar por
primera vez desde 180 € hasta el primer local.

**Fase 4 — Conflicto.** Mejoras con cambio visible. `gunfight.ts`. Zonas y bandas. Motor de misiones y tres de ellas. Ataques y treguas. Sospecha y redadas.
El resto de misiones hasta las doce pedidas. Es la fase más grande: conviene aprobarla en dos mitades, antes y después de las bandas.

**Fase 5 — Viviendas.** Prueba del interior en altura. Dos viviendas económicas con compra, domicilio y armario. Modo decoración. Media, lujo y áticos.

**Fase 6 — Unión.** Ordenador de casa, aplicaciones que falten, visitas, equilibrio final y prueba de una partida larga.

**Cambios al construir la fase 6:** los pisos conviven con las casas de [ADR-0007](ADR-0007-propiedades.md) y [ADR-0008](ADR-0008-casas-de-lujo.md): reglas separadas
(`src/flats` y `src/estate`), un solo domicilio (`src/estate/domicile.ts`) y una sola aplicación, «Propiedades». No hay aplicación de empleados, clientes o finanzas por
separado: están dentro de «Negocios» y «Tratos». El tope del ático se cumple de sobra: pide más de cien horas solo con el negocio.

Dependencias: las ventas necesitan existencias; las bandas, zonas y combate; las misiones, bandas y empleados; las redadas, ventas. Las viviendas solo
dependen del guardado y de `world/estate`, así que la fase 5 podría adelantarse.

## 13. Estado de las pruebas al auditar

- Tipos en verde.
- En `src`: 1.037 de 1.041 pruebas en verde con las dos mitades a la vez. Las otras cuatro agotaron su límite de 5 s. Repetidas sueltas pasan tres; sigue
  fallando la de `middle.test.ts`, que tarda 6 s y ya constaba en BUGS.
- `npm test` recorre también `.claude/worktrees/`, donde trabajan otros agentes: ejecuta el doble de pruebas y salen más fallos por tiempo. Se arregla
  excluyendo esa carpeta.
- No se ha lanzado `npm run build` ni la paridad, ni se ha abierto el juego: no se ha cambiado código.
