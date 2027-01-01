# CTA: New Origins

Juego de acción en mundo abierto con vista isométrica, ambientado en Cáceres.
Three.js + TypeScript + Vite. Arte y código originales; nada de assets de
terceros. El mapa es la ciudad real, hecha con datos abiertos de OpenStreetMap
(ODbL), el IGN y el Catastro; comercios, interiores y fachadas son inventados. Fuentes y licencias en
[public/creditos.html](public/creditos.html). Estado y plan en [docs/STATE.md](docs/STATE.md).

## Arrancar

```powershell
npm install        # solo la primera vez
npm run dev        # http://localhost:5173
npm run typecheck  # TypeScript estricto, sin emitir
npm run build      # build de producción en dist/
```

## Probar el juego

**[Jugar CTA: New Origins en el navegador](https://hhg-ptm.github.io/CTA-New-Origins-three.js/)** — versión web publicada desde `master`.

**Descargar para jugar localmente:** clona o descarga el ZIP desde
[GitHub](https://github.com/hhg-ptm/CTA-New-Origins-three.js), instala Node.js
LTS. En una terminal, entra en la carpeta descargada y ejecuta los comandos de
esta página. Para una copia lista para servir, `npm run build` genera `dist/`;
`npm run preview` permite comprobarla localmente. La publicación del navegador
se construye automáticamente desde `master` con GitHub Actions.

## Controles

| Tecla | Acción |
|---|---|
| `W` `A` `S` `D` / flechas | moverse o conducir |
| `Shift` | correr a pie |
| `F` | coche, tiendas, recoger armas |
| `X` | robar, atracar, agarrar a un ladrón |
| `G`, `H`, `B` | saludar o tocar la bocina, preguntar, provocar |
| Click izquierdo / derecho | pegar o disparar / apuntar |
| `Tab` (mantener), `1`–`4`, `0` | rueda de armas, elegir, guardar |
| `Espacio` | saltar, y subirse a coches, bancos, sillas y muros / frenar |
| Botón central (arrastrar) | girar e inclinar la cámara |
| Rueda | zoom |
| `O` | cambiar de cámara: desde arriba, tercera persona o primera persona |
| Ratón, a ras de suelo | mirar (un clic lo captura y `Esc` lo suelta) |
| `T` | adelantar 3 horas |
| `R` | recargar |
| `P` | volver al inicio |
| `M` | mapa: marcar destino y elegir ruta |
| `N` | sonido |
| `V` | volar, en modo creativo (`Espacio` sube, `C` baja) |
| `Esc` | menú: cambiar teclas, opciones y ayuda |

## Verificar

```powershell
npm test
npm run typecheck
npm run build
```

## Estructura

```
src/
  config.ts         constantes (cámara, jugador, plantas)
  main.ts           escena, luces, bucle, HUD y API de prueba (__cta)
  core/             geometría 2D y PRNG
  render/           cámara, materiales, texturas, día/noche, fusión de mallas
  world/            terreno, zonas, chunks, edificios y estructuras
  world/zones/      datos de cada zona
  player/           personaje y movimiento
  game/             armas, economía, delitos, peatones y coche
tools/              generadores de assets (Blender)
docs/               estado, decisiones, controles, referencias y evidencias
```
