# ADR-0007 — Propiedades: garajes, casas y negocios

- **Estado:** plan aprobado e implementado el 2027-01-02, en la rama `propiedades`. Visto bueno del usuario el 2027-01-02.
- **Parte de:** la rama `negocios` ([ADR-0006](ADR-0006-negocios-y-viviendas.md)). No se puede publicar sin publicar también los negocios.

## Qué se ha decidido

### 1. Cada clase guarda lo suyo y un registro las enseña juntas

Los negocios ya tenían dueño, estado, caja y guardado en `src/empire`. No se han movido: se habría roto la partida versión 3 para ganar solo orden.

| Clase | Reglas | Lo propio |
|---|---|---|
| Garaje (`lockup`) | `src/estate/estate.ts` | plazas |
| Casa (`home`) | `src/estate/estate.ts` | domicilio, decoración |
| Negocio (`premises`) | `src/empire/empire.ts` | caja, existencias, personal, estado |

`holdings()` (`src/estate/registry.ts`) da de todas la misma ficha: identificador único, clase, tipo, nombre, precio, propietario y estado. El móvil lee solo
esa ficha. Otra clase de propiedad se añade ahí y en su propio módulo. Empleados, ingresos, gastos y gestión desde el local ya existen en los negocios;
beneficios por periodo y mejoras tienen su sitio en `Empire`, y siguen siendo la fase que les toca en el ADR-0006.

### 2. Un coche guardado sigue siendo el mismo coche

El plan decía sacarlo del mundo y apuntarlo en una lista. Se ha hecho de otra forma: el coche se queda en la lista de coches del jugador, aparcado de verdad en
una plaza, con el nombre de su garaje en `OwnCar.lockup`. Así:

- No puede perderse ni duplicarse: nunca hay dos copias ni un momento en que no esté en ninguna.
- Daños, ruedas, pintura, mejoras, matrícula y maletero se guardan con el código que ya había.
- Se ve aparcado al entrar, y se puede salir conduciendo.

Cada medio segundo, `Keys.update` mira los coches del jugador y borra la marca del que ya no está en su plaza: porque ha salido con él, porque se lo ha
llevado la grúa o porque ha ardido. Los guardados no cuentan para el límite de coches en la calle.

### 3. Los garajes son naves recortadas, y las casas son las que ya había

Los garajes se recortan al cargar de edificios sin viviendas según el Catastro, como los locales. Las seis casas eran viviendas del mapa; al venderse llevan
acabado propio, y los estudios, además, otra distribución. Una prueba exige que de cada portón se llegue a la calzada en línea recta con el ancho de un
coche. La primera nave elegida, junto a la Ribera, no lo cumplía: tenía delante un árbol, una valla y una farola.

### 4. Se compra en la puerta

El cartel de la puerta es el único sitio donde se compra. El móvil enseña, guía y cambia el domicilio. En una casa en venta se sigue pudiendo forzar la
cerradura desde el mismo cartel. En la casa propia no hay allanamiento, no se registran cajones y no entran vecinos.

### 5. Partida versión 4

Se añade el bloque `estate` y el campo `lockup` de cada coche. Las partidas anteriores se abren sin propiedades. Al cargar se descartan las propiedades
repetidas o que ya no existen, y un coche cuyo garaje falta o está lleno aparece en la plaza de calle más cercana.

Si la fase 4 de los negocios sube también a la versión 4, la que se una después tiene que renumerarse.

## Preparado para más adelante

- **Muebles y decoración:** cada casa guarda `decor: { version, pieces }`, hoy vacío. Falta el editor.
- **Más garajes y casas:** una línea en `src/world/zones/caceres-propiedades.ts`. Las pruebas comprueban el sitio.
- **Vender propiedades:** no se ha pedido y no está hecho. El precio pagado queda guardado en la escritura.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Precios, tipos y plazas | `src/estate/catalog.ts` |
| Qué plaza toca y recolocación al cargar | `src/estate/stalls.ts` |
| Tamaño, plazas e interior de un garaje | `src/world/lockups.ts` |
| Sitios del mapa y acabados | `src/world/zones/caceres-propiedades.ts` |
| Enlace con el juego | `src/street/keys.ts` |
| Pantallas | `src/ui/estateScreen.ts`, `src/ui/apps/estate.ts` |
