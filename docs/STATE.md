# Estado del port — 2026-12-16

## Hecho

- Proyecto Vite + TypeScript + three 0.187 en la raíz del repositorio.
- Cámara ortográfica isométrica (45°/30°, 90,51 px/m) con seguimiento y zoom.
- **Mundo por chunks deterministas** (`src/world/chunks.ts`, `src/world/world.ts`):
  chunks de 44×32 m; el prototipo actual está limitado al chunk `(0, 0)` para
  mantener un espacio de pruebas pequeño, con límite físico en sus bordes.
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
- **Personaje superviviente Blender (rehecho por fases, pendiente de revisión del usuario)**: guion reescrito desde cero (`tools/create_survivor.py` + `tools/survivor_atlas.py`) como adulto de 1,80 m en A-pose, 28 piezas, armature de 13 huesos compatible con `Player.poseRig()`, flat shading y 2.657 triángulos; atlas 128×128 con paleta cerrada de 16 colores (comprobada en el propio guion) escrito en sRGB crudo. **Fase 0** (escena neutra `tools/render_survivor_review.py`), **Fase 1** (cabeza: cráneo facetado, parche de cara 64×64 pintado a mano, pelo como cáscara ajustada con línea de pelo, patillas y nuca, barba y bigote facetados unidos a las patillas, orejas y nariz) y **Fases 2–3** (torso trapezoidal con hombros redondeados, camiseta gris lisa bajo chaqueta abierta con solapas y bolsillos, cinturón con hebilla, manos grandes con palma, cuatro dedos y pulgar giradas 38° para que se lean de frente, pantalón con bolsillos y pliegues de rodilla, botas con caña, cordones, puntera y suela propia; texturas pixel art deliberadas sin ruido) hechas. Capturas: `docs/evidence/fase0-*.png`, `fase1-*.png` y `fase3-*.png` (8 vistas por fase: frente, lado, cabeza ×3, cuerpo ×2, piernas). Artefactos: `public/models/survivor.glb`, `public/models/survivor.fbx`, `public/models/survivor-atlas.png`. Ejecutar desde la raíz con Blender 5.2: `blender --background --python tools/create_survivor.py`; render de revisión con `SURVIVOR_REVIEW_PHASE=faseN` y `tools/render_survivor_review.py`. Three.js carga el atlas con filtro nearest y mipmaps desactivados. No verificado aún dentro del juego tras la regeneración.
- **NPCs por chunk**: los chunks generados crean dos civiles y un policía con rutas deterministas; la población se activa por chunk. El prototipo ahora restringe el movimiento al bloque inicial.
- **Parking de pruebas**: dos plazas compactas al borde este de la calle inicial con un coche estacionado y colisión. Todo queda dentro del chunk inicial para evitar edificios superpuestos.
- **Publicación web preparada, pendiente de habilitación**: Vite usa la base de GitHub Pages del repo y `.github/workflows/pages.yml` compila `dist/`. Consultado Actions: los dos runs compilaron bien, pero el despliegue falló porque GitHub Pages aún no está habilitado para el repo; el enlace publicado responde 404. Activar Settings → Pages → Build and deployment → GitHub Actions y volver a ejecutar el workflow.
- **Suite Vitest (`npm test`)**: 4 archivos, 11 pruebas pasando (`building.test.ts`,
  `chunks.test.ts`, `player.test.ts`, `game.test.ts`).
- `npm run typecheck` y `npm run build` limpios.
- Repositorio Git inicializado en `master` con commits limpios.

## Relevo para el siguiente agente

Si retomas este proyecto, aquí es exactamente donde quedó:

1. **Movilidad de vehículo**: permitir entrar y salir del coche del parking y conducirlo con aceleración, dirección, colisiones y cámara de seguimiento.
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
