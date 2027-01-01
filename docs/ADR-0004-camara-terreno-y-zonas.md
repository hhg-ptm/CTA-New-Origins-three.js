# ADR-0004 — Cámara en perspectiva, terreno con altura y zonas

- **Estado:** aceptada
- **Fecha:** 2026-12-22
- **Sustituye:** la cámara ortográfica fija de [ADR-0001](ADR-0001-port-threejs.md),
  el corte por lado fijo de [ADR-0002](ADR-0002-zomboid-occlusion-and-interiors.md) y
  los chunks y el inventario por peso de [ADR-0003](ADR-0003-chunks-shadows-and-gameplay-core.md).

## Decisiones

1. **Perspectiva con campo de visión estrecho (32°).** Las verticales de las
   referencias convergen: no es una proyección ortográfica. Se gira arrastrando
   con el botón central. Inclinación de 30° a 68°, distancia de 9 a 62 m.
2. **Corte según la posición de la cámara.** Cada paño conoce su normal. Se cortan
   las fachadas que miran a la cámara y los tabiques entre ella y el jugador. Los
   volúmenes que tapan al jugador o a su habitación se atenúan.
3. **La cámara se eleva si el terreno tapa al jugador.** Un muro de contención no
   se puede cortar: detrás hay tierra.
4. **Terreno por rejilla de alturas** (`src/world/terrain.ts`) más escalinatas y
   solerías. Es el formato al que se convertirán los datos del IGN.
5. **Zonas como datos** (`src/world/zone.ts`). Una zona declara terreno, calles,
   edificios con posición, cota y giro, muros y personajes. Se reparte en chunks
   de 32 m. El mapa de Cáceres será otra zona, no otro motor.
6. **Casa cerrada fundida en una sola malla por material.** Las piezas sueltas solo
   se dibujan al entrar. Bajó de 1.401 a 504 llamadas de dibujo en la vista inicial.
