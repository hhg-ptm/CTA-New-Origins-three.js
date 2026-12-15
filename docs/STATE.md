# Estado del port — 2026-12-15

## Hecho

- Proyecto Vite + TypeScript + three 0.187 en `C:\Users\cerbe\Desktop\CTA-Three.js`.
- Cámara ortográfica isométrica (45°/30°, 90,51 px/m) con seguimiento y zoom.
- Barrio de prueba: 5 casas jugables (2 y 3 plantas) + 4 edificios de fondo,
  aceras, farolas, bancos, contenedores y jardineras.
- Edificio genérico por `BuildingDef`; cutaway por edificio (D13/D14/D16/D17):
  cerrado desde fuera, abierto hasta la planta pisada desde dentro, paños del
  lado de la cámara cortados al 25 %.
- Casas atenuadas estilo Project Zomboid: sin silueta amarilla al caminar
  detrás de un edificio; cualquier edificio delante del personaje (tanto desde la
  calle/callejón como desde otra casa) pasa a caparazón translúcido con su propio
  tinte de fachada, sin revelar interiores (ADR-0002).
- Escalera transitable con hueco real en el forjado; no se puede cruzar el
  hueco andando, solo por la rampa.
- Personaje original low-poly con animación de caminar.
- HUD (FPS, celda, edificio, planta, corte, altura) y API de prueba `window.__cta`:
  `teleport`, `advance`, `drive`, `state`, `project`, `bench`, `setZoom`, `pick`.
- Muebles procedurales por planta (`src/world/furniture.ts`: salón, cocina-comedor,
  estudio y dormitorio) con colisión integrada y zonas reservadas para puertas y
  escaleras.
- Marcos de puerta y hojas interiores entreabiertas con bisagra (D14).
- Suite inicial de Vitest (`npm test`, 3 pruebas en `src/world/building.test.ts`).
- `npm run typecheck`, `npm test` y `npm run build` limpios; verificación visual en
  navegador (`http://localhost:5199/`, calle + interior amueblado de la casa 3).

## Siguiente paso propuesto

1. Optimizar sombras (mapa por zona o 1024) y medir con ventana enfocada.
2. Mundo por celdas con chunks en vez de la lista fija de edificios.
3. Ampliar la suite de Vitest (runners de movimiento/escaleras) + Playwright (visual).
4. Recién después: NPC, inventario, economía y crimen.

## Pendiente de decisión del usuario

- Confirmar el look de esta segunda puerta visual (5 preguntas en el informe).
- Decidir si el proyecto Godot recibe un puntero a este ADR.

## No verificado

- Entrada real de teclado y ratón (las pruebas usan `window.__cta.drive`).
- FPS con la ventana enfocada: el navegador del agente limita rAF a ~1 Hz.
- Suavizado de cámara y sensación de juego.
- Rendimiento con una ciudad llena (ahora 8 ms/fotograma con 9 edificios).
