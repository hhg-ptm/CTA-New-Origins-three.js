# Optimización — 30 de diciembre de 2026

El juego arranca en la mitad de tiempo y casi han desaparecido los parones de medio segundo. No cambia
nada de lo que se ve ni de cómo se juega. Quedan tirones al teletransportarse, y la gráfica integrada
no llega a 60 imágenes por segundo en tercera persona.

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
