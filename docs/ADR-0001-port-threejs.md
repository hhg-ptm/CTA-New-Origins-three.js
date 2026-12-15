# ADR-0001 — El port a Three.js vive en `C:\Users\cerbe\Desktop\CTA-Three.js`

- **Estado:** aceptada
- **Fecha:** 2026-12-15
- **Sustituye a:** nada
- **Afecta a:** todos los agentes que trabajen en CTA: New Origins

## Contexto

El proyecto original (CTA: New Origins) está en Godot 4.7.2, en
`C:\Users\cerbe\.gemini\antigravity\scratch\CTA-New-Origins`, con 28 runners de
prueba, módulos K1.3–K2.1 y seis iteraciones de cutaway (D11–D17).

Se decide explorar un port a **Three.js** para poder publicar en navegador y
trabajar el cutaway con geometría 3D real en vez de con máscaras 2D.

## Decisión

1. El proyecto nuevo se crea **solo** en `C:\Users\cerbe\Desktop\CTA-Three.js`.
   Ningún agente del port escribe fuera de esa carpeta.
2. El proyecto Godot queda **congelado como referencia**: su arte aprobado, sus
   decisiones de diseño (D1–D17) y sus pruebas siguen siendo la verdad de
   referencia hasta que el port las iguale.
3. El stack es **Vite + TypeScript estricto + three 0.187** (`npm run dev`,
   `npm run typecheck`, `npm run build`).
4. Esta decisión queda registrada en este PDF y en `README.md`, para que
   cualquier agente posterior sepa dónde vive el proyecto y qué reglas hereda.

## Reglas heredadas (obligatorias en el port)

| Regla | Origen | Cómo se aplica en Three.js |
|---|---|---|
| El interior no se ve desde fuera | D17 | Muros, forjado y tejado completos cuando el jugador está fuera |
| Corte duro, sin fundidos | D12 | Se oculta geometría, no se atenúa opacidad |
| Se conserva el 25 % inferior del muro | D13 | `WALL_KEEP_FRACTION = 0.25` por paño |
| Puertas y ventanas caen con su paño | D14 | La carpintería se registra como pieza cortable del muro |
| El corte es por planta, no por edificio | D16 | Grupos por planta; solo existen hasta la planta pisada |
| El corte es por edificio | D17 | `updateCutaway` se evalúa casa a casa; las demás siguen cerradas |
| Escaleras se recorren andando | K1.5 | Rampa continua, sin teletransporte |
| Arte y código originales, PEGI 18, CC BY 4.0 / CC0 | Proyecto | Texturas procedurales con PRNG determinista; sin marcas ni personas reales |
| Una puerta visual = 3–5 preguntas sí/no | Método | Se para y se pregunta antes de seguir |

### Matiz del port: qué paños se cortan

En Godot el disparador era un rayo ojo→cámara, que dejaba el interior casi
tapado por el propio muro cercano (a 30° de elevación, un muro de 2,45 m esconde
más de 4 m de suelo). En el port se corta, dentro de la planta activa, **todo
paño que quede del lado de la cámara respecto al personaje**
(`dot(centroPaño − ojo, haciaCámara) > 0,25`), con banda muerta de ±0,25 m. Es la
vista de casa de muñecas: los dos paños cercanos bajan al 25 %, los dos del fondo
se quedan enteros para que la casa siga teniendo interior. Desde fuera no cambia
nada: sin jugador dentro, la casa está cerrada.

### Matiz del port: casas fantasma delante

Con dos hileras, la casa de delante tapaba al personaje y la habitación de la de
atrás. Un único rayo ojo→cámara no bastaba: a 30° de elevación el alero de
delante esconde el suelo de detrás aunque el rayo pase por encima. Por eso, al
estar dentro de una casa, se lanzan **rayos desde varias alturas del cuerpo**
(pies, cintura, pecho y cabeza) hacia la cámara: todo edificio que corte alguno
se sustituye por su **contorno dorado** (caparazón translúcido al 5 % + aristas,
sin muros interiores ni forjados). Se ve al personaje y la habitación; no se
enseña el interior de la casa fantasma, así que D17 sigue intacto. Fuera de una
casa no se fantasma nada: ahí manda la silueta del jugador.

## Consecuencias

**A favor**

- El cutaway deja de ser un truco de shaders: es ocultar el techo y cortar el
  muro que tapa, con geometría real.
- La lógica de juego (rejilla, economía, crimen, estado) es traducible casi 1:1.

**En contra**

- Three.js no trae tilemap, Y-sort, física, escenas, audio ni pruebas headless:
  hay que montar esa parte a mano.
- El look aprobado en Godot hay que volver a ganarlo en WebGL.

## Convenciones técnicas del port

- 1 celda = 1 m; 1 planta = 2,45 m; `PX_PER_M = 90,50966799187809`.
- Cámara ortográfica: acimut 45°, elevación 30°, distancia 40, zoom 0,85 por
  defecto (0,4–2,6).
- El canvas manda sobre el tamaño de la frustum (se recalcula cada fotograma).
- API de prueba en `window.__cta`: `teleport(x, z, planta)`, `advance(pasos)`,
  `drive(x, z, pasos)`, `state()`, `project(x, y, z)`, `bench(fotogramas)`,
  `setZoom(z)`, `pick(px, py)`. Permite verificar sin depender del teclado ni del
  reloj del navegador.

## Estado verificado el 2026-12-15

- `npm run typecheck`: 0 errores. `npm run build`: correcto.
- Las siete capturas de `docs/evidence/` muestran: la calle con las casas
  cerradas; planta baja, primera y segunda de una casa de tres plantas abiertas
  hasta su forjado; el personaje a media escalera; la silueta dorada cuando la
  hilera de fondo lo tapa desde fuera; y una casa de la hilera de atrás con las
  de delante convertidas en contorno.
- Subida medida andando en la casa 2: `y` 0,53 → 1,00 → 1,59 → 2,19 → 2,45 →
  2,49 y planta 0 → 1, sin teletransporte.
- El hueco del forjado no se cruza andando (solo por la rampa) y se puede pasar
  por debajo del tramo alto de la escalera.
- `renderer.render` ≈ 8 ms/fotograma en la calle (9 edificios, sombras 1024 px).

## No verificado

- Entrada real de teclado y ratón (las pruebas usan `window.__cta.drive`).
- Suavizado de cámara y sensación de juego.
- Edificios de 3+ plantas, varias casas y rendimiento con ciudad llena.
- Móvil y navegadores sin WebGL2.

## Siguiente paso

Mundo por celdas con chunks, muebles de interior y sombras más baratas; después
portar los runners del proyecto Godot a Vitest + Playwright. Detalle vivo en
`docs/STATE.md`.
