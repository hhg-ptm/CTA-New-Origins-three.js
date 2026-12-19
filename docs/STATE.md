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
- **Personaje superviviente Blender (rehaciendo por fases 1B → 2B → 3B → 1C para parecerse a la imagen A)**: guion `tools/create_survivor.py` + `tools/survivor_atlas.py`, adulto de 1,80 m en A-pose, 25 piezas, armature de 13 huesos compatible con `Player.poseRig()`, flat shading. Las fases 0–3 del commit `cf85381` se dieron por buenas técnicamente pero se rechazaron visualmente frente a la referencia A y se están rehaciendo en fases con OK del usuario entre ellas.
  - **Fase 1B (cabeza y cuello) aprobada con retoques pendientes para la Fase 1C**: cabeza ~12 % más grande y mandíbula ancha con frente plana entre −30° y +30° (parche de cara de 4 columnas; ojos y cejas pintados solo en la cara plana frontal, invisibles de perfil); pelo como casquete ceñido sin volumen trasero ni punta en la nuca (borde recto a la altura de las orejas); barba soldada a la mandíbula, ancha y plana en el mentón, ≤ 1/4 de la cara por debajo de la barbilla y unida a las patillas; sin bandas oscuras de contorno en pelo/barba, sin manchas rosas en los ojos, cejas finas casi horizontales caídas por fuera y fila de sombra de párpado cansado; cuello corto y grueso en trapecio, con cuello de camiseta subido por detrás; 0 perforaciones piel/pelo (diagnóstico BVH). Capturas `docs/evidence/fase1B-*.png` y comparación lado a lado `docs/evidence/fase1B-comparacion-A.png`.
  - **Fase 1C (cabeza) pendiente, tras OK a 3B**: retoques aprobados: cara más ancha y cuadrada (frente más ancha, pómulos y mandíbula más marcados); barba más corta y ancha que cubra la mejilla en vez de bajar en diagonal desde la oreja; nariz más pequeña y menos prominente; ojos más pequeños y hundidos; bigote fundido con la barba; piel algo más pálida y menos saturada; oreja con un poco más de forma. Indicaciones del usuario para 1C: a 160 px ojos y nariz son subpíxel, así que **priorizar la masa del pelo y la barba** sobre el detalle facial; **manos** (grandes y claras contra el cuerpo oscuro) son prioridad baja pero no olvidarlas. Hay 4 huecos de paleta libres (`skin_hi` ya declarado sin usar) para tonos de piel/barba; el layout del atlas puede cambiar en 1C porque los tiles de cabeza aún no se han repintado en 3B.
  - **Fase 2B (cuerpo) aprobada por el usuario** (cabeza y cuello sin tocar): chaqueta cerrada con cremallera propia (`Zipper`) casi hasta el cuello y V pequeña (12 cm, ~1/4 del torso) que deja ver la camiseta gris; cuello alto de chaqueta (`JacketCollar`) abierto en la V y subido en la nuca por fuera del cuello de la camiseta; sin solapas ni hombreras (la manga nace dentro del torso); una sola manga continua por brazo con codo ponderado (sin escalón ni costura); bolsillos como parches planos inclinados a ras; cinturón fino (2,7 cm) con hebilla pintada bajo el bajo de la chaqueta; cadera continua que se estrecha en V entre los muslos (sin faldón de entrepierna ni bloques de muslos); piernas con forma (muslo > rodilla marcada < gemela, bajo abierto sobre la bota); botas ~40 % más grandes (alto 0,235 m, ancho 0,15 m, largo 0,31 m) con puntera octogonal redondeada, cordones y suela propia visible (`Sole`). 25 piezas, 2.915 triángulos, 17 colores de 24, bloques ≥ 2×2 px en todo lo repintado, 13 huesos y sampler NEAREST intactos. Capturas `docs/evidence/fase2B-*.png` (incluye `fase2B-juego.png`: personaje entero a distancia de juego, cámara iso 45°/30° con suelo neutro), comparación `docs/evidence/fase2B-comparacion-A.png` y `docs/evidence/fase2B-personaje-completo.png`.
  - **Prueba en motor antes de pintar (Three.js r187 + GLTFLoader, `tools/skin_test.html`)**: se cargó el GLB real y se movieron codo (83°), hombro, rodillas y cadera con los rangos de `Player.poseRig()`. **Bug encontrado y corregido**: las mallas de manga y pierna se llamaban `ArmLeft/ArmRight/LegLeft/LegRight`, igual que los huesos; GLTFLoader daba el nombre plano a la malla y `Player.attachModel()` (que busca por `node.name` en todo el árbol) habría enlazado esas 4 mallas como huesos. Ahora las mallas son `SleeveLeft/Right` y `PantsLeft/Right` (sin nombres duplicados en el GLB) y los 13 nombres del rig enlazan con `Bone`. Skinning correcto: codo continuo sin escalón, hombro unido al torso en ataque (-1,05 rad) y cadera/rodilla sin huecos; solo colapso normal de low-poly en ángulos extremos. Capturas `docs/evidence/fase3B-motor-*.png` y hoja de contacto `docs/evidence/fase3B-motor-skin.png`. Para repetir: `npm run dev` y abrir `/CTA-New-Origins-three.js/tools/skin_test.html?pose=codo&view=body` (poses: `rest`, `elbow`, `elbow130`, `walk`, `armsup`, `attack`, `knees`; vistas: `body`, `shoulder`, `arm`, `hip`, `legs`; `wire=1`).
  - **Fase 3B (textura y color) hecha, pendiente de OK del usuario**: repintado solo el cuerpo (tiles de cabeza `face/hair/beard/skin/hands` idénticos píxel a píxel a 2B, comprobado contra el atlas de `8b1352a`; botas y suela tampoco cambian). Chaqueta gris carbón `#2A2C31` con jaspeado pixelado contenido en celdas de 2 px (ruido de valor estirado en vertical: `jkt_dk #1B1E22`, `jkt #2A2C31`, `jkt_lt #353940`, `jkt_hi #434850` solo en pecho alto); camiseta más oscura y lisa (`#575B5F` / `#43474B`, sin líneas claras); pantalón denim azul vaquero apagado (`den #40587A`, `den_lt #4C6789`, `den_dk #2C3F59`) con costuras, rodilla con pliegues y bajo limpio; cremallera con cinta oscura, dientes 4×2 y tirador en T metálico (`zip_metal #676D76`), hebilla de cinturón metálica con el mismo metal; bolsillos como chorrera oscura + labio `jkt_lt`. **20 colores usados de 24 (4 huecos libres para la 1C)**; 0 rayas de 1 px en todos los tiles de cuerpo (comprobación automática de runs de 1 px); 25 piezas, 2.915 triángulos, 13 huesos, sampler NEAREST sin mipmaps (el juego lo fuerza en `player.ts`, verificado en la página de prueba). Capturas `docs/evidence/fase3B-*.png`, comparación `docs/evidence/fase3B-comparacion-A.png`, `docs/evidence/fase3B-personaje-completo.png`, atlas ampliado `docs/evidence/fase3B-atlas-zoom.png`.
  - **Fases 0–3 anteriores (referencia histórica)**: escena neutra `tools/render_survivor_review.py`; torso con hombros redondeados, camiseta gris bajo chaqueta abierta con solapas y bolsillos, cinturón, manos con dedos, pantalón con bolsillos y botas con suela; capturas `docs/evidence/fase0-*.png`, `fase1-*.png`, `fase3-*.png`. Artefactos: `public/models/survivor.glb`, `public/models/survivor.fbx`, `public/models/survivor-atlas.png`. Ejecutar desde la raíz con Blender 5.2: `blender --background --python tools/create_survivor.py`; render de revisión con `SURVIVOR_REVIEW_PHASE=faseN` y `tools/render_survivor_review.py` (vistas de estudio + `faseN-cabeza-A.png` + `faseN-juego.png`). Three.js carga el atlas con filtro nearest y mipmaps desactivados. No verificado aún dentro del juego tras la regeneración.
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
