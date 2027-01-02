# Optimización — 30 de diciembre de 2026

El juego arranca en la mitad de tiempo y casi han desaparecido los parones de medio segundo. No cambia
nada de lo que se ve ni de cómo se juega. Quedan tirones al teletransportarse, y la gráfica integrada
no llega a 60 imágenes por segundo en tercera persona.

Hay una [segunda parte](#segunda-parte--30-de-diciembre-de-2026), más abajo, con la gráfica integrada pasada a pasada y los parones que quedaban.

## Cómo se ha medido

- Ryzen AI 7 350 a 1920 × 1080, en Chrome, con el juego compilado y servido desde el propio ordenador.
- **Equipo potente:** NVIDIA RTX 5050 de portátil, tres vueltas por versión. **Equipo modesto:** la AMD Radeon 860M
  integrada del mismo portátil, dos vueltas. Las vueltas se alternan (original, nueva) sin nada más en marcha.
- «Antes» es el commit `e4f2500`. La pantalla va a 60 Hz: un fotograma perfecto dura 16,7 ms.
- `p95` es la mediana de las vueltas; «peor», el más lento de cada una. Los datos en bruto están en `docs/evidence/optimizacion/`.

## Resultado

| | Antes | Ahora |
|---|---|---|
| Arranque, RTX | 15,4 s | 7,9 s (−49 %) |
| Arranque, integrada | 15,4 s | 8,0 s (−48 %) |
| Tamaño de `dist/` | 19.516.890 bytes | 19.231.887 bytes (−1,5 %) |

El arranque no incluye la descarga por internet: solo la lectura local.

### RTX 5050

| Escenario | p95 (ms) | Peor (ms), por vuelta | Fotogramas de más de 50 ms, en total | CPU por fotograma (ms) |
|---|---|---|---|---|
| Plaza Mayor, día | 16,8 → 16,8 | 17/17/17 → 17/17/18 | 0 → 0 | 7,1 → 6,1 |
| Plaza Mayor, noche | 16,8 → 16,8 | 17/17/18 → 18/17/18 | 0 → 0 | 8,0 → 6,8 |
| Plaza, tercera persona | 16,8 → 16,8 | 34/33/67 → 50/50/50 | 1 → 0 | 13,3 → 12,4 |
| Cánovas, tercera persona | 16,8 → 16,8 | 34/500/517 → 17/33/17 | 2 → 0 | 11,4 → 11,4 |
| Lluvia, tercera persona | 16,8 → 16,8 | 567/567/567 → 17/17/17 | 3 → 0 | 11,3 → 11,2 |
| Corriendo | 16,9 → 16,8 | 533/550/550 → 18/17/18 | 5 → 0 | 7,5 → 8,0 |
| Cruzar las isletas a toda velocidad | 16,8 → 16,8 | 517/517/517 → 100/100/50 | 4 → 2 | 13,1 → 11,0 |
| En coche | 16,8 → 16,8 | 83/517/83 → 67/33/50 | 10 → 1 | 11,7 → 9,5 |
| En coche, tercera persona | 33,3 → 16,8 | 1217/567/1233 → 34/34/50 | 7 → 0 | 16,5 → 14,7 |
| Teletransportes | 16,8 → 16,8 | 533/350/533 → 183/200/233 | 5 → 8 | 10,2 → 9,0 |
| Discoteca | 16,8 → 16,8 | 17/33/18 → 17/18/17 | 0 → 0 | 9,2 → 8,4 |
| Tiroteo | 16,9 → 16,8 | 17/50/18 → 17/18/17 | 0 → 0 | 10,1 → 8,8 |
| Menú de pausa | 16,9 → 17,3 | 17/18/17 → 50/67/50 | 0 → 1 | 3,5 → 0,7 |

### Radeon 860M integrada

| Escenario | p95 (ms) | Peor (ms), por vuelta | Fotogramas de más de 50 ms | CPU (ms) | GPU de la escena (ms) |
|---|---|---|---|---|---|
| Plaza Mayor, día | 33,3 → 33,2 | 34/34 → 34/34 | 0 → 0 | 8,4 → 7,3 | 13,8 → 12,6 |
| Plaza, tercera persona | 33,5 → 33,5 | 50/50 → 67/67 | 0 → 2 | 14,9 → 13,6 | 17,8 → 16,4 |
| Cánovas, tercera persona | 33,8 → 33,8 | 50/50 → 50/67 | 0 → 1 | 12,2 → 11,9 | 23,0 → 24,0 |
| Corriendo | 33,5 → 33,5 | 817/617 → 100/100 | 10 → 3 | 10,7 → 9,6 | – |
| En coche | 33,4 → 33,4 | 550/550 → 83/83 | 8 → 3 | 15,1 → 11,6 | – |

### Lo que no mejora o empeora

- **Teletransportes:** el parón dura menos de la mitad, pero hay más fotogramas de más de 50 ms (de 5 a 8 en tres vueltas).
- **Plaza en tercera persona:** el peor fotograma, justo al cambiar de cámara, sube de 33–67 a 50 ms en la RTX y de 50 a 67 en la integrada.
- **Cánovas en la integrada:** no mejora. En el mismo tiempo ya hay más ciudad montada (360 llamadas de dibujo en vez de 298).
- **Menú de pausa:** el juego gasta ahí 1 ms como mucho. Los fotogramas largos son saltos del navegador con la imagen quieta.
- **Discoteca y tiroteo:** el 5 % de fotogramas más cargados gasta unos 2 ms más de CPU (10,7 → 12,8 y 11,8 → 13,9), sin perder fotogramas.
- **Memoria:** parecida en general, entre 1,2 y 1,8 GB. Sube con lluvia en tercera persona (1.387 → 1.692 MB) y en la plaza en tercera
  persona de la integrada (1.073 → 1.463 MB). Hay 123 sombreadores guardados desde el principio en vez de 82–104.

### Metas

| Meta | ¿Cumplida? |
|---|---|
| Ningún fotograma de más de 50 ms | No del todo: quedan al teletransportarse, al cruzar las isletas a toda velocidad y alguno en coche |
| p95 de 16,7 ms o menos | En la RTX, 16,8 (el límite de la pantalla, con el margen de la medida). En la integrada, no |
| Arranque un 30 % más corto | Sí: 48–49 % |

## Que el juego no cambia

- 873 pruebas, tipos y compilación, correctos en cada commit. No se ha tocado ninguna prueba.
- Una partida guionizada de 49 paradas (plaza, lluvia, coche, casas, tiendas, nave, discoteca, tiros, móvil) se compara con el original.
  - **Estado:** igual. En una parada, un vecino sale 1 cm movido por el redondeo: son 2 mm, y el original comparado consigo mismo da
    también los dos valores.
  - **Imagen:** como mucho 12 canales de color de 8,3 millones difieren en más de 8 niveles de 255, igual que el original contra sí mismo.
    La excepción es la pausa: la calle ya no se dibuja debajo del menú, que la tapa entera (comprobado en 11 tamaños de ventana).
- Los datos que cambian de forma se han comparado enteros: las 58 partes del mapa salen iguales; las mallas de 24 trozos de ciudad,
  byte a byte; y las cotas del relieve, al centímetro.

## Cambios

Cada uno va en su commit y se deshace con `git revert <commit>`. Si se deshacen varios, del más nuevo al más viejo.

| Commit | Qué hace | Ganancia medida | Riesgo |
|---|---|---|---|
| `f323fbc` | Las farolas se calculan en un bucle y no copiadas una a una en cada sombreador | Compilar deja de parar el juego tanto tiempo; parte del arranque | Bajo |
| `38e206a`, `a7fbfb5` | Isletas, muros, verjas, setos y mobiliario se buscan por cuadros | Quita gran parte del parón de las isletas | Muy bajo |
| `76c9f9a`, `16e60c6`, `6aea25d`, `92ce7df` | Pasos de cebra, puentes, farolas y bancos: solo los cercanos | Menos CPU por fotograma | Muy bajo |
| `23bbb6e`, `a5c2284` | Descarta antes lo que no puede tapar al jugador | Menos CPU por fotograma | Muy bajo |
| `4512972`, `572af32` | Compila en ratos libres los sombreadores que se estrenaban a media partida | Los parones de 500 a 1.200 ms desaparecen | Bajo: al arrancar se compilan más |
| `6fd60bd` | No dibuja la calle bajo el menú de pausa | CPU de 3,5 a 0,7 ms; la gráfica descansa | Bajo |
| `53b552a`, `3948f46` | Las fotos de las tiendas se hacen sin parar el juego | Tras cargar, peor fotograma de 83 a 33 ms | Muy bajo |
| `d708f1e` | Funde las mallas escribiendo cada dato en su sitio | Cuatro veces más rápido | Bajo |
| `2ed2ae2` | Reparte entre fotogramas el montaje de edificios y tiendas grandes | Quita pasos de hasta 40 ms | Bajo |
| `f3bfa64` | Dibuja la máscara del suelo por filas | No se ha medido por separado | Muy bajo |
| `e38924a` | Ordena una sola vez los edificios lejanos por montar | La mayor parte de la mejora final del arranque | Muy bajo |
| `c958765`, `9061a84`, `6513715` | Menos recorridos al preparar el mapa | Décimas de segundo de arranque | Muy bajo |
| `ec6e386` | Guarda el relieve con mejor predicción | 292 kB menos de descarga; unos 17 ms más al abrirlo | Bajo |
| `c85f20b` | No lee las texturas del suelo que no pesan | Escena un 5–14 % más rápida en la integrada | Bajo |

## Probado y descartado

- **Saltar sombras y nubes en las caras de espaldas al sol:** sin ganancia medible.
- **Dibujar de cerca a lejos:** 8 % mejor en la vista de siempre, peor en tercera persona.
- **Predecir los vértices de los modelos con sus vecinos:** solo un 3,5 % menos de esos datos y más trabajo al abrirlos.
- **Ordenar árboles y matas para que ocupen menos:** los números de los árboles dependen de su orden; las matas ya van ordenadas.
- **Repartir el refresco de las sombras quietas:** cuesta 1 ms de CPU y menos de 1 ms de gráfica. No hace falta.
- **Abrir el mapa en otro hilo:** abrirlo cuesta unos 130 ms de los 8 s.
- **Acortar el suavizado de las sombras a lo lejos:** toda esa pasada cuesta 0,35 ms en la integrada; no se ha probado.

## Propuestas, si se aprueban

1. **Comprimir mejor al publicar** con `zopfli`, una herramienta de desarrollo: un 6 % menos en un coche y un 2 % en el personaje, con los
   mismos datos al abrirlos. Compilar pasaría de segundos a uno o varios minutos.
2. **Fundido a negro al teletransportarse,** para tapar el parón de unos 200 ms. Cambia lo que se ve.
3. **Una opción de calidad para gráficas integradas.** Las sombras, el suavizado y la resolución son lo que falta para los 60, y no se han tocado.
   No se ha medido cuánto daría cada una.
4. **`docs/evidence` ocupa 177 MB** en el repositorio. No afecta al juego publicado. Se podría sacar o reducir.

Brotli comprimiría más, pero GitHub Pages no lo ofrece y no todos los navegadores lo abren desde el código. No se ha medido.

## Sin verificar

- Un ordenador modesto de verdad: la integrada se ha medido con el procesador del portátil potente.
- Firefox, Safari y móviles.
- El arranque con una conexión real.
- Los tiempos con la rueda de armas, una tienda, el móvil, la nave y el cambio de planta: solo se ha comprobado que se ven y funcionan igual.
- El paseo en coche recorre 250–450 m y choca a veces: no es una travesía larga a fondo.

# Segunda parte — 30 de diciembre de 2026

«Antes» es ahora el commit `54fd39b`, lo último publicado. Las herramientas y cómo repetirlo están en
[tools/medir/LEEME.md](../tools/medir/LEEME.md); los datos, en `docs/evidence/optimizacion/segunda/`.

**Corriente:** según el registro de Windows, el portátil estuvo enchufado hasta las 16:24 del día 30. Todas las tablas de tiempos de esta parte
se midieron antes o se han repetido enchufado. Con batería solo quedan, y señaladas, las primeras medidas de Pace.

## La Radeon 860M, pasada a pasada

Milisegundos de gráfica, mediana de dos vueltas, a mediodía y en tercera persona. La escena se dibuja a 2880 × 1620 con MSAA 4×.

| Pasada | Plaza antes | Plaza ahora | Cánovas antes | Cánovas ahora |
|---|---|---|---|---|
| Sombra móvil | 0,6 | 0,6 | 0,5 | 0,5 |
| Sombra quieta (solo al rehacerse) | 0,0 | 0,0 | 0,0 | 0,0 |
| Escena opaca | 15,0 | 13,0 | 23,0 | 20,0 |
| Nubes y transparente | 0,2 | 0,2 | 0,2 | 0,2 |
| Resolver el MSAA | 1,8 | 1,8 | 1,8 | 1,8 |
| SSAO | 1,5 | 1,4 | 2,2 | 2,2 |
| Suavizado del SSAO | 0,35 | 0,35 | 0,35 | 0,35 |
| Bloom | 0,15 | 0,15 | 0,15 | 0,15 |
| Composición | 0,5 | 0,5 | 0,5 | 0,5 |
| **Total** | **20,0** | **18,0** | **28,7** | **25,6** |
| **Falta para 16,7** | 3,3 | **1,3** | 12,0 | **8,9** |

De noche, la plaza pasa de 20,05 a 19,7. Para que además el 5 % peor entre en 16,7 faltan unos 2 ms en la plaza y 11 en Cánovas.

La mejora viene de una sola cosa: de día cada píxel preguntaba por 22 farolas apagadas.

### Por qué no baja más sin cambiar la imagen

Se quitó cada pieza por completo para ver su techo (total en Cánovas / plaza; la base de esta tabla es 27,3 / 19,5, sin la mejora de las farolas):

| Prueba | Cánovas | Plaza |
|---|---|---|
| Todo de un color liso, sin luz ni texturas | 11,3 | 6,5 |
| Hojas de un color liso | 23,3 | 18,5 |
| Muros de un color liso | 24,3 | 14,8 |
| Suelo de un color liso | 27,1 | 17,1 |
| Manchas de los muros con lectura más barata | 27,3 | 19,3 |

- Con las farolas ya arregladas (base 24,2 / 17,4), afinar las sombras da 24,2 / 17,6: nada. **Todas** las cuentas equivalentes juntas
  dan 23,7 / 16,9: medio milisegundo, y mueven un nivel de color en el 0,1 % de los píxeles. Se ha descartado.
- Dibujar antes solo la profundidad, o de cerca a lejos: sin ganancia.
- No mandar lo que queda fuera de cámara: de 1,6 a 0,5 millones de triángulos, y el mismo tiempo.
- SSAO: 2 de sus 2,2 ms son las 12 muestras. Con menos, la sombra cambia.

El gasto es sombrear 4,7 millones de píxeles. En Cánovas, ni quitando el SSAO, el bloom y la sombra móvil enteros (unos 3 ms) se llega.
Para los 60 hace falta dibujar menos píxeles o menos muestras, y eso cambia la imagen.

## Fotogramas que habían empeorado

- **Cambio a tercera persona:** al mirar por primera vez al horizonte se subían a la gráfica 1.045 mallas (unos 100 MB) en un fotograma.
  Ahora se suben antes, poco a poco y sin pintar nada. Además, durante la carga se daban por subidos trozos que aún no se habían dibujado.
- **Teletransportes:** lo medido no era lo que vive el jugador. La orden de las pruebas salta de golpe; el viaje del mapa funde a negro
  mientras monta el destino. Medido con ese viaje, el peor fotograma es de 50 ms.

## Parones

Peor fotograma de cada vuelta, en milisegundos. En la columna final, los de más de 50 ms en total.

| Escenario | Antes | Ahora | Más de 50 ms |
|---|---|---|---|
| RTX, cambio de cámara | 150/150/134 | 50/50/33 | 3 → 0 |
| RTX, en coche | 50/50/67 | 50/33/33 | 1 → 0 |
| RTX, en coche, tercera persona | 50/200/184 | 34/67/50 | 6 → 1 |
| RTX, isletas en frío | 33/50/33 | 17/50/50 | 0 → 0 |
| RTX, isletas en frío, procesador a la mitad | 183/183/184 | 67/67/67 | 20 → 5 |
| 860M, cambio de cámara | 133/150/133 | 33/34/34 | 3 → 0 |
| 860M, en coche | 100/84/250 | 67/67/83 | 6 → 3 |
| 860M, isletas en frío | 200/17/18 | 33/17/52 | 1 → 1 |
| 860M, en coche nada más cargar | 83/67/84 | 67/83/217 | 19 → 5 |

Las filas de la 860M se repitieron el 31 de diciembre, enchufado y a 60 Hz, con el último arreglo de los muros ya puesto.

- **Isletas:** los trozos cercanos se montaban de golpe al llegar, y si estaban a medias se empezaban de nuevo. Los 100 ms solo salen
  con el equipo algo cargado: por eso se mide también con el procesador a la mitad. Ahí el trabajo se reparte, y a cambio hay más
  fotogramas sueltos de 33 ms (de unos 86 a unos 140 en seis segundos).
- **Sombreadores que faltaban por ensayar:** el parabrisas de moto que se agrieta (350 ms) y los muros de ladrillo y sillería de los
  edificios grandes (200 ms en la integrada, siempre junto a las isletas). Ya no se
  estrena nada ahí.
- **Lo que queda:** alguna vez, un fotograma de 80–100 ms que gasta Chrome en dibujar la página, no el juego. Sale también en la versión
  publicada y es de primera vez: con el mismo perfil de Chrome, en la segunda partida no apareció (una sola prueba).
- **Nada más cargar:** arreglado después; está en [su apartado](#parones-nada-más-cargar).
- **Memoria:** la gráfica usa unos 270 MB más desde el principio, porque la ciudad del fondo ya está subida.

## Opciones de calidad para integradas: medidas, no hechas

Total de gráfica en la 860M, con el 5 % peor entre paréntesis. La base osciló entre 25,2 y 28,7 en Cánovas y entre 17,6 y 18,4 en la plaza.

| Opción | Cánovas | Ahorra | Plaza | Ahorra |
|---|---|---|---|---|
| Resolución ×1,25 (hoy ×1,5) | 19,8 (21,3) | 5,9 | 15,0 (23,2) | 3,1 |
| Resolución ×1 | 15,4 (16,7) | 11,5 | 11,6 (12,5) | 6,8 |
| Resolución ×0,8 | 12,8 (13,9) | 14,8 | 10,1 (12,9) | 8,5 |
| MSAA 2× | 22,3 (23,9) | 5,2 | 17,1 (22,8) | 1,5 |
| Sin MSAA | 17,7 (19,3) | 10,1 | 13,8 (14,8) | 4,6 |
| Sin SSAO | 25,5 (27,5) | 2,8 | 16,4 (18,1) | 2,0 |
| Sin bloom | 27,5 (29,3) | 0,6 | 18,5 (20,5) | 0,2 |
| Sin sombra móvil | 27,9 (29,4) | 0 | 18,4 (19,0) | 0,3 |
| Mapas de sombra a la mitad | 27,8 (28,8) | 0,2 | 18,1 (19,0) | 0,3 |
| Sin copas de árboles (techo) | 18,3 (19,0) | 9,6 | 17,5 (18,0) | 0,8 |
| Vista a 400 m | 24,6 (25,8) | 1,9 | 17,1 (17,7) | 1,2 |
| ×1,25 + MSAA 2× | 18,1 (18,7) | 9,7 | 13,5 (15,0) | 5,1 |
| ×1,25 + MSAA 2× + sin SSAO | 16,5 (18,4) | 11,2 | 12,2 (13,0) | 5,6 |
| ×1 + MSAA 2× | 13,8 (15,5) | 13,5 | 11,2 (12,2) | 6,9 |
| ×1 + MSAA 2× + sin SSAO | 13,1 (14,7) | 14,6 | 10,7 (11,9) | 8,1 |

En otra tanda, con base 25,0 / 17,4: sin leer las sombras ahorra 1,2 / 0,7; sin ruido en la niebla, 2,0 / 1,4; sin reflejos del cielo,
0,6 / 0,6; sin manchas en los muros, 0,2 / 1,1.

**Decidido:** no se añade ninguna opción. «Máxima nitidez», desactivada, ya dibuja a ×1.

## Que el juego no cambia

- 910 pruebas correctas, tipos y compilación. Las 49 paradas: 0 estados distintos; 547 huellas de mallas y mapa, 0 distintas.
- Imagen: el juego, dentro de la tolerancia descrita en las instrucciones. `movil-ui.png`, una captura con la interfaz encima, la supera a veces: Chrome
  cambia el tramado del degradado que hay detrás del dinero. La misma parada sin interfaz es idéntica byte a byte.

## Cambios de esta parte

| Commit | Qué hace |
|---|---|
| `7a1aea6`, `46e8f59` | Herramientas de medida y comparación, con instrucciones |
| `c6d453a` | Pruebas de la fusión de mallas y los índices |
| `c1ca189`, `33b791f` | Las farolas apagadas no cuestan |
| `ff89a13` y el de los muros | Tres materiales más se compilan al cargar |
| `cbe7f7d` | Los muebles se montan de uno en uno |
| `a114600` | Al cruzar de trozo se repasa solo lo que cambia |
| `5fd7ef4` y el del trozo a medias | Las isletas |
| `8af1537` | La ciudad del fondo se sube antes de verse |

## El ajuste automático de resolución (Pace)

Radeon 860M, enchufado, «Mejor rendimiento», 1920 × 1080 y vsync. 20 s en la calle de inicio y 20 s en el sitio; las cifras son de los diez
últimos, en media. «Procesador» es la parte del tiempo que trabaja. Las versiones se alternaron. Se repite con
`node tools/medir/ritmo.mjs <compilado> integrada canovas-3p si` (`no`: sin máxima nitidez). Datos en `docs/evidence/optimizacion/pace/`.

### Pantalla a 144 Hz (3 vueltas por sitio; 6 en la calle)

| | Ahora: escala | FPS | Procesador | Candidato: escala | FPS | Procesador |
|---|---|---|---|---|---|---|
| Calle, máxima nitidez | ×1,5 | 55,8 | 56 % | ×1,23 | 64,1 | 55 % |
| Plaza, máxima nitidez | ×1,5 | 48,0 | 84 % | ×1,23 | 53,8 | 94 % |
| Cánovas, máxima nitidez | ×1,5 / ×1,23 / ×1,23 | 36,5 | 84 % | ×0,99 / ×0,99 / ×1,23 | 42,6 | 94 % |
| Calle, sin ella | ×1 | 99,1 | 88 % | ×1 | 96,9 | 84 % |
| Plaza, sin ella | ×1 | 54,5 | 93 % | ×1 | 56,9 | 93 % |
| Cánovas, sin ella | ×1 | 42,0 | 94 % | ×0,82 | 44,3 | 94 % |

### Pantalla a 60 Hz (2 vueltas por sitio; 4 en la calle), con máxima nitidez

| | Ahora: escala | FPS | Procesador | Candidato: escala | FPS | Procesador |
|---|---|---|---|---|---|---|
| Calle | ×1,5 | 53,3 | 41 % | ×1,23 | 59,9 | 45 % |
| Plaza | ×1,5 | 49,8 | 69 % | ×1,23 | 60,0 | 74 % |
| Cánovas | ×1,23 | 42,2 | 69 % | ×0,75 / ×0,99 | 53,2 | 93 % |

### Cuál es el freno

Con la escala fija, a 144 Hz (milisegundos por fotograma):

| | ×1,5: gráfica / procesador | ×1: gráfica / procesador | Freno |
|---|---|---|---|
| Calle | 13–16 / 7–8 | 7 / 8 | La gráfica a ×1,5 |
| Plaza | 17–18 / 13–18 | 12 / 10–17 | La gráfica a ×1,5, por poco; el procesador a ×1 |
| Cánovas | 27–32 / 16–20 | 18–19 / 22–24 | La gráfica a ×1,5; el procesador desde ×1,23 |

En Cánovas, bajar de ×1,23 a ×0,75 ya casi no da FPS: de 36–43 a 40–45. Para los 60 habría que aligerar también el procesador.

### Conclusiones

- Enchufado, Pace **no se rindió ninguna vez** tras el primer escalón. El fallo es que no baja: acepta 50 FPS como bueno, mide con la
  mediana, que con vsync no ve los fotogramas perdidos, y se para si el procesador pasa del 60 %.
- Rendirse por comparar la calle con otro sitio tras viajar se vio una vez, con batería.
- El candidato gana en todos los sitios con máxima nitidez. Su defecto: en Cánovas baja de ×1 y emborrona por unos 2 FPS.
- Se ha aplicado con un tope; está en el apartado siguiente.
- La escala no vuelve a subir sola, ni ahora ni con el candidato.

### Con batería

El procesador iba más lento y era el freno en Cánovas y la plaza: 23–28 y 28–36 FPS, sin mejora ni a ×0,75. La conclusión anterior, que el
freno era sobre todo el procesador, **solo vale con batería**.

## Pace con tope de ×1 (commit `4b239b6`)

Se distingue del candidato en tres cosas: por debajo de ×1 solo baja si el procesador ocupa menos del 60 % del fotograma; tienen que ir mal dos
ventanas de 90 fotogramas seguidas; y no cuenta los fotogramas de la carga, los viajes, el montaje de calles ni la compilación.

Radeon 860M, enchufado, 60 Hz, tres vueltas con máxima nitidez y dos sin ella:

| | Pace anterior | FPS | Pace con tope | FPS |
|---|---|---|---|---|
| Calle, máxima nitidez | ×1,5 | 57 | ×1,5 (una de seis, ×1,23) | 57 |
| Plaza, máxima nitidez | ×1,5 | 50 | ×1,23 | 60 |
| Cánovas, máxima nitidez | ×1,23 | 41–44 | ×1 | 50–53 |
| Calle y plaza, sin ella | ×1 | 60 | ×1 | 60 |
| Cánovas, sin ella | ×1 | 51 | ×1 | 53 |

Nunca bajó de ×1.

A 144 Hz, con la pantalla del portátil como principal y las mismas vueltas:

| | Pace anterior | FPS | Pace con tope | FPS |
|---|---|---|---|---|
| Calle, máxima nitidez | ×1,5 (una de seis, ×1,23) | 57–64 | ×1,5 | 57–58 |
| Plaza, máxima nitidez | ×1,5 | 50–51 | ×1,23 | 59–60 |
| Cánovas, máxima nitidez | ×1,23 | 39–44 | ×1 | 47–51 |
| Calle, sin ella | ×1 | 60–109 | ×1 | 60–108 |
| Plaza, sin ella | ×1 | 60–76 | ×1 | 60–76 |
| Cánovas, sin ella | ×1 | 49–55 | ×1 | 53–54 |

Tampoco bajó de ×1. Sin máxima nitidez, casi todas las vueltas de la calle se quedaron en unos 60 FPS y una llegó a 108, en las dos versiones por
igual; no se sabe qué las frena. Imitar los 144 Hz sin pantalla no vale: el procesador salía al 98 % cuando de verdad era el 56 %.

**RTX 5050, a 60 Hz.** En la calle, la plaza y Cánovas la resolución es la de antes (×1,5; ×1 sin máxima nitidez), a 60 FPS. En nueve partidas con
viajes, cambios de cámara y coche nada más cargar, tampoco cambió nunca; en cinco se metieron a propósito fotogramas de 45 ms durante la carga y los viajes.
El candidato, sin estos filtros, bajó con ellos las tres veces y se quedó a ×0,99 o ×1,23 yendo a 60 FPS. Se repite con `node tools/medir/tirones.mjs`.

**RTX 5050, a 144 Hz.** La resolución también es la de antes en los tres sitios, y no cambió en cuatro partidas con viajes (tres con fotogramas de 45 ms
metidos a propósito). Los FPS, con la misma resolución y el procesador al 96–97 %, varían entre vueltas. Con máxima nitidez, Pace anterior → con tope:
calle 140–143 → 143–144, plaza 124/118 → 110/118, Cánovas 81/77 → 71/75. Sin ella, Cánovas 66 → 83 y plaza 114 → 114. Parece ruido, pero son
pocas vueltas: la repetición se cortó tras una sola medida (Cánovas, Pace anterior, 47 FPS), que confirma lo mucho que varía.

## Parones nada más cargar

(commit `099022a`) Tras cargar se compilan en segundo plano los materiales que aún no han salido. Había tres fallos:

- **Una regresión de esta optimización:** los muros de ladrillo y sillería se pusieron en la cola delante de los coches. Las dos lunas llegaban tarde
  y se compilaban al usarlas: unos 230 ms cada una, seguidas. La publicada también podía caer, pero menos.
- **La espera entre piezas** era un rato libre del navegador, o un segundo. A 144 Hz la 860M casi no deja ratos libres, así que el ensayo se alargaba
  mucho. Es la explicación más probable de la tanda de 243–736 ms: a los 8 s iba por 90 materiales, y a 60 Hz por 123.
- **Las motos** se compilaban las últimas, y las hay en la calle desde el principio.

Ahora los coches se compilan con la pantalla de carga, las motos van primero y el resto de cuatro en cuatro. El ensayo acaba a los 3 s en vez de a los
13, y la carga dura lo mismo (8,3 s frente a 8,2–8,7).

| Peor fotograma nada más cargar (ms) | Publicada | Ahora |
|---|---|---|
| 860M, cambio de cámara | 233/167/167 | 50/50/50 |
| 860M, en coche | 67/83/250 | 83/67/67 |
| 860M, en coche, sin ratos libres (como a 144 Hz) | 517/517/500 | 67/67/67 |
| RTX, en coche (7 vueltas) | 50/67/50/50/50/83/200 | 33/67/67/50/50/67/50 |

En la fila sin ratos libres no cuentan los fotogramas del primer segundo y medio, que en las dos versiones son del salto de la propia prueba, salvo que en
la publicada uno de ellos (300 ms) es la puerta del coche. **A cambio**, en la RTX hay algún fotograma suelto más de 33 ms en esos 25 s: de 3–10 a 6–32.

## El comparador

La partida guionizada no era determinista del todo: la publicada llegaba a diferir de sí misma. La carga ocupaba un fotograma más o menos, y los
disparos gastaban azar del juego solo si su sonido ya estaba listo. Ahora empieza siempre a la misma hora y sin sonido. Con eso, 0 estados y 0
mallas distintas; en imagen, el mismo ruido que la publicada contra sí misma (23 y 21 canales por encima del límite, de 8,3 millones).

# Tercera parte — 31 de diciembre de 2026

La carga, en la RTX 5050 y sin contar la red, alternando versiones:

| Versión | Segundos |
|---|---|
| Publicada en la rama (`49ac450`) | 8,0 |
| Compilar durante la carga lo que antes esperaba (`e998701`, `86ca2d8`) | 6,9 |
| Montar la ciudad con menos memoria (`d32d08f`) | 6,4 |

- La memoria que se pide durante la carga baja de 7,7 a 5,1 GB.
- Los lotes de la ciudad se dibujan detrás de las mallas de su material (`02cafa6`): menos cambios de material por fotograma.
- **La ciudad es la misma:** `mallas.mjs 49ac450 .` compara 547 grupos de mallas y no difiere ninguno.
- **Probado y descartado:** ocultar a mano lo que queda fuera de la cámara. Ganaba del 0 al 3 %.
- **Dónde está el tope:** el dibujo lo ocupan los trozos de calle, a unos 10 µs por llamada. Bajar más pide menos llamadas o menos ciudad a la vista.
- **Nada más cargar, en coche** (dos vueltas, `49ac450` → ahora): 60 FPS en las dos, y fotogramas de más de 33 ms, 3 y 1 → 0 y 1. El peor, 50 y 50 → 33 y 67 ms.
- **La partida es la misma** entre `49ac450` y `d32d08f`: 0 estados distintos; en imagen, 29 canales por encima del límite.
- **El comparador no es del todo repetible:** a veces una parte entera de la partida (plaza, coche o interiores) sale desplazada, también al comparar
  una versión consigo misma. Si difiere una parte completa, hay que repetirla antes de buscar la causa.
- **Sin medir:** la carga en la 860M.

# Cuarta parte — 2 de enero de 2027

Tras las armas, los maleteros, las cuentas y el guardado. «Antes» es `d0f048e`, en `master`; «viejo», `8aa54f6`, anterior a esas novedades.
Mismo portátil, enchufado, a 60 Hz. Los datos en bruto no se han guardado en el repositorio.

## Qué había empeorado

| | Viejo | Antes | Diferencia |
|---|---|---|---|
| Arranque, RTX 5050 (6 vueltas) | 6,31 s | 6,44 s | +2 % |
| Arranque, Radeon 860M (6 vueltas) | 6,58 s | 6,70 s | +2 % |
| `dist/` | 19,23 MB | 19,54 MB | +1,6 % |

FPS, p95, peor fotograma y memoria, iguales dentro del ruido. Las herramientas funcionan con la versión vieja, pero las escenas nuevas no se
pueden jugar en ella.

## Cambios de esta parte

| Cambio | Antes | Ahora |
|---|---|---|
| Cambiarse de ropa, 860M, peor fotograma (5 veces) | 67–100 ms | 33–34 ms, como sin hacer nada |
| Primer golpe de un coche, procesador, 860M / RTX (una muestra) | 99 / 53 ms | 53 / 39 ms |
| 24 armas en el suelo, llamadas de dibujo de más | 221 | 141 |
| Miniaturas, 860M: bloqueos del hilo en los 25 s tras cargar (media de 3) | 2,8 s | 1,0 s |
| Lo mismo, fotogramas de más de 60 ms | 43 | 18 |
| Sirenas que se generan | 6 | 4: unos 0,2 s en segundo plano y 1,2 MB menos |

- **Ropa:** al liberar la figura vieja se destruían sus sombreadores y la nueva los compilaba iguales. Se guarda el último material de cada clase.
- **Choques:** solo se recalcula la chapa que toca el golpe. Da lo mismo, bit a bit, en 48 golpes simulados contra el código anterior.
- **Armas en el suelo:** comparten aro, material y geometría, así que al recogerlas no queda nada por liberar.
- **Miniaturas:** las 73 de las tiendas esperaban una a una a la gráfica. Ahora las lee otro hilo; donde no se pueda, se hace como antes.
  En la RTX no se nota: 1,7 y 2,3 fotogramas de más de 60 ms.
- `dist/` pasa de 19.539.892 a 19.542.460 bytes.

## Que el juego no cambia

La partida guionizada tiene una parte más, con armas soltadas, ropa y choques: 64 paradas. Frente a `d0f048e`, 0 estados y 0 mallas distintas
en las cuatro partes; en imagen, el ruido de siempre (23 canales por encima del límite en una parada, con el tope en 20). No salió en una sola
pasada: con otros programas en marcha, las partes de la plaza y del coche se desplazaban enteras. La del coche difería también al comparar
`d0f048e` consigo misma, y se dio por buena al coincidir una partida vieja con una nueva.

## Descartado

- **Guardado:** 0,2–0,6 ms por vez, también comprando veinte veces seguidas.
- **Armas a la espalda:** colgar la primera cuesta 1–3 ms. El tirón era el de la ropa.
- **Pantalla de inicio:** tras 25 s eligiendo, continuar tarda 0,14–0,27 s. Casi todo se adelanta ya.
- **Firebase:** un invitado no lo descarga. No hay nada que hacer.
- **Cánovas en la 860M (30 FPS):** el freno es la gráfica, 25,7 ms, no el procesador, 12,2 ms. Los ahorros sin cambiar la imagen ya se midieron en la
  segunda parte y suman medio milisegundo. Recortar las esquinas vacías de las hojas cambiaría los árboles lejanos; no se ha probado. Llegar a
  60 exige bajar resolución o suavizado.
- **Preparar las calles tras cargar:** ya va por tiempo limitado en cada fotograma. No se ha tocado.

## Sin resolver o sin comprobar

- Tras el primer golpe de un coche queda un fotograma de 100–117 ms en la 860M y de 50–67 en la RTX, igual que antes. Lo gasta Chrome al recibir la
  geometría nueva.
- Los 0,12 s de más del arranque: no se ha encontrado la causa.
- En la RTX, los fotogramas sueltos de 33 ms nada más cargar salían ya en la versión vieja, casi siempre con el procesador libre.
- El fotograma de 50 ms con sirenas y el de 166 ms al abrir el maletero en la 860M: salieron en una de cada dos vueltas, sin causa encontrada.
- La ropa en la RTX no se ha vuelto a medir después del cambio. Antes no perdía fotogramas.
- Firefox, Safari y móviles, también el hilo de las miniaturas.
- `middle.test.ts` y `warm.test.ts` pasan de su límite de 5 s con el ordenador cargado. Con más tiempo pasan las ocho pruebas.
- **Rótulos sin letras:** a veces, jugando varias partidas a la vez, las tiendas de la plaza salen con el rótulo liso en `plaza-noche-3p` y
  `lluvia-3p` (14.105 y 5.673 canales por encima del límite, siempre los mismos). Pasa también en `master` sin esta rama: 1 de 13 partidas, y
  5 de 14 con ella; mezcladas y con la misma carga, 0 de 6 en cada una. No se sabe la causa ni si llega a verse jugando.

## Con las propiedades ya unidas

Frente a `master` (`db2d349`): 0 estados y 0 mallas distintas en las 64 paradas. En imagen solo difirieron esas dos, por los rótulos; al repetir
esa parte, 17 canales por encima del límite como mucho.
