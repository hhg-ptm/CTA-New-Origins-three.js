# Estado del port — 2026-12-15

## Hecho

- Proyecto Vite + TypeScript + three 0.187 en `C:\Users\cerbe\Desktop\CTA-Three.js`.
- Cámara ortográfica isométrica (45°/30°, 90,51 px/m) con seguimiento y zoom.
- **Mundo por chunks deterministas** (`src/world/chunks.ts`, `src/world/world.ts`):
  chunks de 44×32 m en rejilla activa 3×3 (`ACTIVE_RADIUS = 1`) alrededor del
  jugador; el chunk `(0, 0)` conserva el barrio de prueba original.
- **Sombras optimizadas** (`src/main.ts`): frustum 28×28 m a 1024 px, ajuste al
  texel (`shadowTexel`) y `shadowMap.autoUpdate = false` con actualización bajo
  demanda.
- Edificio genérico por `BuildingDef`; cutaway por edificio (D13/D14/D16/D17):
  cerrado desde fuera, abierto hasta la planta pisada desde dentro, paños del
  lado de la cámara cortados al 25 %.
- **Casas atenuadas estilo Project Zomboid** (ADR-0002): sin silueta amarilla
  al caminar detrás de un edificio; cualquier edificio delante del personaje
  pasa a caparazón translúcido con su tinte de fachada, sin revelar interiores.
- Escalera transitable con hueco real en el forjado; no se puede cruzar el
  hueco andando, solo por la rampa.
- Muebles procedurales por planta (`src/world/furniture.ts`) y marcos/hojas de
  puerta entreabiertas con bisagra (`src/world/building.ts`).
- **Núcleo de sistemas de juego** (`src/game/`): `inventory.ts`, `economy.ts`,
  `crime.ts`, `npc.ts`.
- **Suite Vitest (`npm test`)**: 4 archivos, 11 pruebas pasando (`building.test.ts`,
  `chunks.test.ts`, `player.test.ts`, `game.test.ts`).
- `npm run typecheck` y `npm run build` limpios.
- Repositorio Git inicializado en `master` con commits limpios.

## Relevo para el siguiente agente

Si retomas este proyecto, aquí es exactamente donde quedó:

1. **Conectar `src/game/` a la escena 3D y al HUD (`src/main.ts`):**
   - Instanciar `Inventory`, `Wallet`, `Market`, `CrimeTracker` y `NpcManager`
     en `main.ts`.
   - Añadir mallas low-poly para NPCs callejeros sincronizadas con `NpcManager`
     en `step(dt)`.
   - Añadir interacción con tecla `E` (saquear muebles/contenedores, abrir/cerrar
     puertas, comerciar) y mostrar peso/dinero/nivel de búsqueda en el HUD.
2. **Pruebas visuales con Playwright:**
   - Instalar `@playwright/test` si se quiere automatizar el navegador usando
     `window.__cta` (`teleport`, `drive`, `bench`, `state`, `pick`) y capturar
     FPS reales con ventana enfocada.
3. **Remoto Git:**
   - El repo local está en `master` con todo commiteado, pero sin `origin`
     configurado. Cuando el usuario facilite la URL remota, ejecutar
     `git remote add origin <url>` y `git push -u origin master`.

## Decisiones registradas

- [ADR-0001](ADR-0001-port-threejs.md): reglas del port Three.js.
- [ADR-0002](ADR-0002-zomboid-occlusion-and-interiors.md): oclusión Project Zomboid, muebles y puertas.
- [ADR-0003](ADR-0003-chunks-shadows-and-gameplay-core.md): sombras por texel, chunks y núcleo de juego.
