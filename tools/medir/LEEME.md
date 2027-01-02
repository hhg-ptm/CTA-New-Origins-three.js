# Medir y comprobar que nada cambia

Herramientas para optimizar sin romper: juegan la misma partida con dos versiones del juego y comparan estado, imagen y mallas, y miden dónde se va el tiempo de la gráfica y del procesador.

## Preparar

Hace falta Google Chrome. Las dependencias son de esta carpeta, no del juego:

```bash
cd tools/medir
npm install
cd ../..
```

Los compilados y las capturas quedan en `tools/cache/medir`, que no se sube al repositorio. Las órdenes siguientes se lanzan desde la raíz. Una versión es una referencia de git (`master`, `HEAD`, `54fd39b`) o un punto, que es la carpeta tal como está.

## ¿Ha cambiado algo?

```bash
node tools/medir/paridad.mjs HEAD .
```

Compila las dos versiones, juega 64 paradas en cada una y compara. Tarda minuto y medio por versión; una referencia de git ya jugada se reutiliza mientras no cambie el guion ni `reloj.js`, y `--repetir` la vuelve a jugar. Termina con error si algo difiere.

| Qué compara | Cómo | Qué se admite |
| --- | --- | --- |
| Estado | Lo que cuenta el juego en cada parada: jugador, cámara, vecinos, coches, dinero, policía, llamadas de dibujo | Nada, salvo vecinos movidos menos de 5 cm |
| Imagen | Cada captura, canal a canal | Hasta 1.000 canales distintos, o los que sean si ninguno pasa de 3 niveles de 255; y no más de 20 canales por encima de 8 |
| Mallas y mapa | 547 huellas de 24 trozos de ciudad y de las partes del mapa | Nada |

El estado se repite exacto: la misma versión jugada dos veces da los mismos JSON, byte a byte. Una diferencia de estado es del cambio, no del azar. En la imagen queda un ruido de la gráfica: entre cinco partidas iguales, casi siempre menos de 300 canales, y hasta 17 por encima de 8 niveles, cerca del límite de 20. Si falla solo una imagen y por poco, mírala con `ver.mjs`.

Para comprobar el propio comparador, sobre todo si se toca `reloj.js`: `node tools/medir/paridad.mjs HEAD HEAD --repetir` tiene que acabar sin error.

En `movil-ui.png` Chrome cambia a veces el tramado del degradado que hay detrás del dinero: si `movil.png`, que es la misma parada sin interfaz, coincide, no es del juego. Un «Page crashed» al medir suele ser el límite de tiempo de la orden, que mata a Chrome antes que a node.

El guion está en `guion.mjs`, repartido en cuatro partes que se juegan a la vez:

- **a** (12 paradas): Plaza Mayor a tres horas, lluvia, tercera persona, a pie por Cánovas, mapa y pausa.
- **b** (20): subir al coche, conducir en tres sitios, bajar, teletransportes e isletas con las tres cámaras.
- **c** (17): casa, tienda, nave, discoteca, tiroteo, rueda de armas y móvil.

`reloj.js` hace que se repita: sustituye el reloj, el azar y los temporizadores del navegador por otros que avanzan fotograma a fotograma. Dos reglas lo sostienen:

- **El reloj espera al trabajo de verdad**: descargas, imágenes, WebAssembly, hilos de texturas y del mapa, y mensajes entre tandas del montaje. Si el juego estrena otra espera (un hilo con otros mensajes, por ejemplo), hay que añadirla ahí.
- **La partida empieza siempre a la misma hora**, dure lo que dure la carga. La duración de cada paso es la resta de dos horas, y su redondeo depende de lo grandes que sean: empezar en otro momento cambia el último decimal, y en unos segundos hay vecinos haciendo otra cosa.

También avisa de los sombreadores que no enlazan, que de otro modo solo se notan en que algo deja de pintarse.

Piezas sueltas:

```bash
node tools/medir/comparar.mjs <carpeta de antes> <carpeta de ahora>
node tools/medir/mallas.mjs HEAD .
node tools/medir/ver.mjs <antes.png> <ahora.png> <salida.png>
node tools/medir/mosaico.mjs <salida.png> <imagen> <imagen>
```

`ver.mjs` pinta en naranja lo que cambia y en rojo lo que cambia de forma visible. Es lo primero que hay que mirar cuando falla la imagen.

## ¿Dónde se va el tiempo?

Primero hay que tener un compilado:

```bash
node -e "import('./tools/medir/compilar.mjs').then((m) => console.log(m.build('.')))"
```

Tiempo de la gráfica en cada pasada, en la integrada o en la dedicada:

```bash
node tools/medir/pasadas.mjs tools/cache/medir/web-ahora integrada plaza-3p,canovas-3p
```

Fotogramas, procesador y parones en cada recorrido:

```bash
node tools/medir/rendimiento.mjs tools/cache/medir/web-ahora dedicada isletas,coche --perfil
node tools/medir/tiroteo.mjs tools/cache/medir/web-ahora dedicada third --perfil   # 24 s de tiroteo con alerta máxima; también iso, first, --noche y --calma
node tools/medir/ritmo.mjs tools/cache/medir/web-ahora integrada canovas-3p si   # qué hace el ajuste automático de resolución
node tools/medir/tirones.mjs tools/cache/medir/web-ahora dedicada --meter   # la carga y los viajes no deben bajar la resolución
```

Armas, maletero, sirenas y choques son escenas de `rendimiento.mjs` (están en `novedades.mjs`): `maletero`, `rueda`, `soltar`, `suelo-armas`, `espalda`, `sirenas` y `choques`. Las versiones anteriores a las armas a la vista y al maletero no las pueden jugar.

```bash
node tools/medir/rendimiento.mjs tools/cache/medir/web-ahora dedicada suelo-armas,choques
```

Guardar y continuar se miden con un compilado de pruebas, igual que el publicado pero con las cuentas de mentira abiertas y los nombres sin comprimir. Con `--emuladores` hay que tener en marcha `npm run emuladores` en `tools/reglas`.

```bash
node --input-type=module -e "import { build } from './tools/medir/compilar.mjs'; console.log(build('HEAD', { trial: true }))"
node tools/medir/guardado.mjs tools/cache/medir/prueba-<commit> dedicada
```

En `guardado.mjs`, el peor fotograma incluye el arranque del perfilador: valen los milisegundos por guardado. En `choques`, el coche no siempre recibe el mismo golpe; la línea de la salud dice cuáles han dañado.

La carga, el gasto por función y lo que cuesta dibujar:

```bash
node tools/medir/arranque.mjs tools/cache/medir/web-ahora dedicada --perfil
node tools/medir/gasto.mjs tools/cache/medir/web-ahora dedicada plaza-3p
node tools/medir/dibujo.mjs dedicada 1 <compilado> <compilado>   # alternando dos versiones
```

Las medidas con batería no valen para comparar: `ritmo.mjs` apunta si el equipo estaba enchufado. `rendimiento.mjs` espera a que acaben de compilarse los materiales; con `--ya` se juega nada más cargar.

`--perfil` reparte los tres fotogramas más lentos entre las funciones que los ocupan; sus tiempos salen algo inflados por el propio perfilador. `--json <archivo>` guarda las cifras. Los nombres de las escenas están en cada guion y los sitios en `sitios.json`.

Para que las cifras valgan:

- Nada más usando la gráfica: ni otra medida, ni otro juego. Las partidas de paridad sí pueden ir a la vez, porque no miden tiempo.
- La resolución queda fijada a 1920×1080 ×1,5. En una partida normal el juego la baja solo si no llega.
- Entre dos medidas iguales hay hasta un 4 % de diferencia. Para comparar versiones, altérnalas y repite.
- Los parones dependen de lo que ya esté preparado: compara siempre la misma lista de escenas en el mismo orden.

## Cuentas

`cuentas.mjs` no mide: entra, juega, cambia de ordenador, pierde la conexión, sale y borra la cuenta contra los emuladores. Tarda unos dos minutos,
porque espera lo mismo que el juego entre una subida y otra. Cómo se lanza: `docs/CUENTAS.md`.
