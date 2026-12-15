# ADR-0002 — Oclusión estilo Project Zomboid, interiores amueblados y pruebas en Vitest

- **Estado:** aceptada
- **Fecha:** 2026-12-15
- **Amplía:** [ADR-0001](ADR-0001-port-threejs.md)
- **Afecta a:** todos los agentes que trabajen en CTA: New Origins (Three.js)

## Contexto y objetivos propuestos

1. **Eliminar la silueta amarilla detrás de edificios:** hasta ahora, cuando el
   personaje caminaba por el callejón trasero (fuera de cualquier casa) y quedaba
   tapado por la hilera delantera, se dibujaba una silueta amarilla por encima
   de la escena (`depthTest: false`). El usuario pide sustituir este enfoque por
   el comportamiento de **Project Zomboid**.
2. **Interiores con vida y puertas practicables:** poblar las habitaciones con
   mobiliario procedural y marcos/hojas de puertas interiores que respeten el
   cutaway (D14/D17) y las rutas de paso/escaleras.
3. **Control de versiones y trazabilidad:** mantener el proyecto bajo Git con
   toda la documentación de decisiones y objetivos actualizada.

## Decisión: oclusión estilo Project Zomboid

En Project Zomboid, cuando el personaje queda oculto tras una estructura desde
la cámara isométrica, **no** se muestra ninguna silueta de rayos X sobre el
personaje; en su lugar, el edificio que obstruye la línea de vista hacia la
cámara se atenúa/vuelve translúcido para dejar ver al personaje real detrás.

### Reglas aplicadas en Three.js

1. **Sin silueta amarilla:** `player.setSilhouette(false)` en todo momento. El
   personaje se renderiza siempre con su modelo y colores reales.
2. **Atenuación del edificio oclusor (dentro y fuera):** `World.updateCutaway`
   lanza rayos desde cinco alturas del cuerpo (`BODY_SAMPLES`: 0,08 m a 1,78 m)
   hacia la cámara, tanto si el jugador está dentro de otra casa como si está
   en la calle o en el callejón trasero.
3. **Caparazón translúcido con tinte propio (`Materials.fadeShell`):** todo
   edificio (distinto del ocupado por el jugador) que intercepte algún rayo
   oculta sus plantas interiores y tejado (preservando **D17**: no se revela el
   interior de una casa en la que no estás) y muestra su caparazón exterior
   translúcido con el tinte de su propia fachada (`opacity: 0.16`,
   `depthWrite: false`) y aristas oscuras sutiles (`0x22262b`, `opacity: 0.35`).
   Al ser transparente sin escritura de profundidad, el jugador opaco detrás
   se dibuja íntegramente a través del edificio atenuado.

## Decisión: mobiliario y puertas interiores

- **Mobiliario determinista (`src/world/furniture.ts`):** usa `mulberry32` por
  edificio y planta para generar salón, cocina-comedor, estudio y dormitorio,
  reservando márgenes obligatorios para puertas y arranques/desembarcos de
  escalera, e integrando los colliders sólidos en `Building`.
- **Puertas interiores con bisagra:** las puertas interiores se construyen con
  marco (jambas y dintel) y hoja entreabierta (~75°) hacia la habitación este,
  registradas como piezas cortables del paño (D14).

## Consecuencias

- Se elimina el aspecto "rayos X dorado" al caminar detrás de edificios y se
  gana una lectura espacial natural fiel a Project Zomboid sin romper D17.
- La suite de Vitest (`npm test`) cubre colisiones en puertas/escaleras, cutaway
  interior y oclusión en callejón trasero.
