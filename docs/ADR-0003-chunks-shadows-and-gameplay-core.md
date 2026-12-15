# ADR-0003 — Sombras por texel, mundo por chunks y núcleo de juego

- **Estado:** aceptada
- **Fecha:** 2026-12-15
- **Amplía:** [ADR-0001](ADR-0001-port-threejs.md), [ADR-0002](ADR-0002-zomboid-occlusion-and-interiors.md)

## Decisiones

### 1. Optimización de sombras (`src/main.ts`)
- `renderer.shadowMap.autoUpdate = false`: el mapa de sombras (1024×1024) solo se
  recalcula (`needsUpdate = true`) cuando cambia la posición del jugador,
  cambia el número de cortes (`cuts`) o cambia la lista de edificios atenuados.
- `shadowSpan = 14` (frustum 28×28 m) con ajuste al texel (`shadowTexel = 28 / 1024`)
  para eliminar el parpadeo de bordes al caminar.

### 2. Mundo por celdas con chunks (`src/world/chunks.ts`, `src/world/world.ts`)
- Chunks deterministas de **44×32 m** (`CHUNK_W = 44`, `CHUNK_D = 32`), con
  origen en `(-22, -25)` de modo que el chunk `(0, 0)` conserva íntegramente el
  barrio de prueba original (`FRONT`, `BACK`, `SPAWN`).
- `World.updateChunks(px, pz)` mantiene activa una rejilla **3×3** (`ACTIVE_RADIUS = 1`)
  alrededor del jugador, cacheando chunks visitados y ocultando (`visible = false`)
  los lejanos para mantener constante el coste de renderizado y colisión.

### 3. Núcleo de sistemas de juego (`src/game/`)
- `inventory.ts`: inventario por peso (`maxWeightKg`) y objetos apilables / únicos.
- `economy.ts`: `Wallet` y `Market` con multiplicador de escasez por artículo.
- `crime.ts`: `CrimeTracker` con registro de delitos, testigos, `heat` (0–100),
  `wantedLevel` (0–5) y decaimiento temporal.
- `npc.ts`: `NpcManager` con patrulla por waypoints, colisión contra `CollisionWorld`
  y huida ante alertas.

### 4. Suite de pruebas (`npm test`)
- 4 archivos, 11 pruebas en Vitest: `building.test.ts` (3), `chunks.test.ts` (2),
  `player.test.ts` (2) y `game.test.ts` (4).
