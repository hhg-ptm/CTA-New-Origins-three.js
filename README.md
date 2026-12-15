# CTA: New Origins — port a Three.js

Puerto isométrico del proyecto **CTA: New Origins** (original en Godot 4.7) a
Three.js + TypeScript + Vite. Arte y código originales; nada de assets de
terceros.

**Ubicación canónica:** `C:\Users\cerbe\Desktop\CTA-Three.js`
Decisión registrada en `docs/ADR-0001-port-threejs.pdf`.

## Arrancar

```powershell
cd C:\Users\cerbe\Desktop\CTA-Three.js
npm install        # solo la primera vez
npm run dev        # http://localhost:5173
npm run typecheck  # TypeScript estricto, sin emitir
npm run build      # build de producción en dist/
```

## Controles

| Tecla | Acción |
|---|---|
| `W` `A` `S` `D` / flechas | moverse (relativo a la pantalla) |
| `Shift` | correr |
| Rueda | zoom |
| `R` | volver al inicio |

## Qué hay implementado (segundo corte vertical)

- Cámara ortográfica con la misma proyección que el juego original: acimut 45°,
  elevación 30°, 90,51 px/m (una celda de 1 m = rombo de 128×64 px).
- **Barrio de prueba**: 5 casas jugables (dos de tres plantas) mirando a la
  cámara y 4 edificios de fondo. Aceras, farolas, bancos, contenedores y
  jardineras por código.
- Edificios genéricos (`BuildingDef`: ancho, fondo, plantas, lado de puerta y
  color): muros con puertas y ventanas, forjados con hueco de escalera, tejado
  con peto y chimenea.
- Cutaway equivalente a D12/D13/D14/D16/D17, calculado **por edificio**:
  - desde fuera la casa está **cerrada** (muros, forjados y tejado completos);
  - desde dentro solo existe hasta la planta que pisas y el tejado desaparece;
  - en esa planta se cortan los paños **del lado de la cámara** y conservan el
    25 % inferior (`WALL_KEEP_FRACTION`), que es lo que tapa la habitación
    desde este ángulo;
  - puertas y ventanas del paño cortado desaparecen con él;
  - si otra casa tapa al personaje (tanto desde dentro de otro edificio como
    caminando por detrás desde la calle/callejón), esa casa pasa a caparazón
    translúcido con su propio tinte estilo Project Zomboid, dejando ver al
    personaje real sin silueta amarilla y sin revelar su interior (ADR-0002).
- Escalera maciza transitable (rampa, no teletransporte), con hueco real en el
  forjado y paso bloqueado si el escalón queda a más de 0,40 m del pie.
- Movimiento con colisión contra muros, aceras y props; se puede pasar por
  debajo de un tramo alto de escalera.
- Texturas procedurales deterministas (canvas 2D) y HUD de estado.

## Verificación

- `npm run typecheck` sin errores; `npm run build` correcto.
- Siete capturas de evidencia en `docs/evidence/` generadas con el navegador del
  agente (ventana 1296×886).
- `renderer.render` ≈ 8 ms/fotograma en la calle con 9 edificios y sombras a 1024
  (RTX 5050, 12 muestras) — antes, con una sola casa, 1,07 ms.

## Estructura

```
src/
  config.ts            constantes (celda, planta, cámara, jugador)
  main.ts              escena, luces, bucle, HUD y API de prueba
  core/rng.ts          PRNG determinista
  render/camera.ts     cámara ortográfica isométrica
  render/textures.ts   texturas procedurales
  render/materials.ts  materiales con caché y fachadas tintadas
  world/building.ts    edificio genérico: muros, forjados, escalera, tejado,
                       cutaway y colisión
  world/world.ts       barrio: hileras de casas, aceras y props
  player/player.ts     personaje, animación, rampa de escalera y silueta
docs/
  ADR-0001-port-threejs.md/.pdf   decisión y reglas del port
  STATE.md                        estado y siguiente paso
  evidence/                       capturas de la última verificación
```
