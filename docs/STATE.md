# Estado del port — 2026-12-15

## Hecho

- Proyecto Vite + TypeScript + three 0.187 en la raíz del repositorio.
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
- **Núcleo de sistemas de juego integrado en escena y HUD** (`src/game/`, `src/main.ts`, `index.html`):
  - `inventory.ts`, `economy.ts`, `crime.ts`, `npc.ts` y `npcView.ts` (población low-poly determinista por chunk, civiles y policía con persecución cuando `wantedLevel >= 2`, multa de hasta $25 y reinicio al atrapar al jugador).
  - HUD ampliado con `Carga`, `Objetos`, `Dinero` y `Búsqueda`.
  - Tecla `E` para saquear habitaciones (con reporte de robo si hay NPCs cerca) y vender botín a NPCs en la calle.
- **Diálogo de comercio**: `E` junto a un civil abre opciones explícitas de compra/venta con precios, restricciones por dinero y capacidad de carga; `Esc` cierra el panel.
- **NPCs por chunk**: cada chunk generado crea dos civiles y un policía con rutas deterministas; se simulan/renderizan solo los NPCs de la rejilla activa. Sus agentes persisten al descargar un chunk, por lo que reentrar no los duplica ni reinicia su estado.
- **Publicación web preparada, pendiente de habilitación**: Vite usa la base de GitHub Pages del repo y `.github/workflows/pages.yml` compila `dist/`. Consultado Actions: los dos runs compilaron bien, pero el despliegue falló porque GitHub Pages aún no está habilitado para el repo; el enlace publicado responde 404. Activar Settings → Pages → Build and deployment → GitHub Actions y volver a ejecutar el workflow.
- **Suite Vitest (`npm test`)**: 4 archivos, 11 pruebas pasando (`building.test.ts`,
  `chunks.test.ts`, `player.test.ts`, `game.test.ts`).
- `npm run typecheck` y `npm run build` limpios.
- Repositorio Git inicializado en `master` con commits limpios.

## Relevo para el siguiente agente

Si retomas este proyecto, aquí es exactamente donde quedó:

1. **Validación jugable de población por chunk**: comprobar rutas de los NPCs en chunks vecinos, su aparición/desaparición en el radio activo y reentrada sin duplicados. Añadir cobertura automatizada si se habilitan pruebas.
2. **Probar el flujo de comercio en navegador**, idealmente con Playwright: abrir menú cerca de civil, comprar, vender, comprobar límites y cierre con Escape.
3. **Pruebas visuales con Playwright:**
   - Instalar `@playwright/test` si se quiere automatizar el navegador usando
     `window.__cta` (`teleport`, `drive`, `bench`, `state`, `pick`) y capturar
     FPS reales con ventana enfocada.
4. **GitHub Pages:** el run 2 compiló correctamente y falló solo en `actions/deploy-pages` porque Pages está deshabilitado. Activarlo desde Settings → Pages → Build and deployment → GitHub Actions y luego volver a ejecutar el workflow; verificar que el enlace responde correctamente.

## Decisiones registradas

- [ADR-0001](ADR-0001-port-threejs.md): reglas del port Three.js.
- [ADR-0002](ADR-0002-zomboid-occlusion-and-interiors.md): oclusión Project Zomboid, muebles y puertas.
- [ADR-0003](ADR-0003-chunks-shadows-and-gameplay-core.md): sombras por texel, chunks y núcleo de juego.
