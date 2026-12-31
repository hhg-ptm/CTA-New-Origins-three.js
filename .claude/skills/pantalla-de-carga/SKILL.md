---
name: pantalla-de-carga
description: Rehace o retoca la pantalla de carga de CTA New Origins (public/portada.webp), una foto de la ciudad del juego desde el mirador de la Montaña. Úsala cuando se pida mejorar o cambiar la pantalla de carga, la portada o su encuadre, luz, cielo, letras o persona, cuando los edificios de esa foto se vean mal o anticuados, o cuando haya cambiado el mapa y la foto ya no se parezca al juego.
---

# Pantalla de carga

La foto **no es una maqueta**: monta la ciudad del juego (`World` con `CACERES`) y la fotografía. Si los edificios salen mal, se arreglan en el
juego o en el encuadre, nunca con cajas hechas aparte. Es lo que había antes y por lo que hubo que rehacerla.

## Archivos

| Archivo | Para qué |
|---|---|
| `tools/portada/escena.ts` | La escena: ciudad, luz, cielo, mirador, letras, persona y cámaras |
| `tools/portada/foto.mjs` | Arranca un servidor, monta la escena y guarda la foto |
| `tools/portada/comprobar.mjs` | Captura la pantalla de carga en cuatro tamaños |
| `public/portada.webp` | El resultado. No se retoca a mano |
| `index.html` | Título, barra, `object-position` y el degradado que se ve antes de que llegue la foto |
| `docs/STATE.md` | El párrafo «Pantalla de carga» |
| `docs/evidence/pantalla-de-carga/cargando.jpg` | La captura de prueba |

No hace falta tocar `src/`. Si parece que sí, es un fallo del juego: va en su propio commit, con su prueba.

## Pasos

1. Mira `public/portada.webp` y el juego antes de tocar nada, para saber qué falla: el encuadre, la luz o la propia ciudad.
2. Prueba en una carpeta temporal, no sobre `public/`. Cada ajuste va separado por `;;` y se acumula sobre el anterior, así que
   varios encuadres salen de una sola carga (un minuto largo con cuatro):

   ```bash
   node tools/portada/foto.mjs "$TEMP/prueba.webp" ";;p.frame.tele=8;;p.frame.view=309;;p.citySun.intensity=7"
   ```

   Sale `prueba.webp` y luego `prueba-1.webp`, `prueba-2.webp`… `p` es `window.portada`.
3. Mira las fotos a tamaño completo, no solo en miniatura.
4. Pasa los valores elegidos a `escena.ts`. Los de `foto.mjs` no se guardan.
5. `node tools/portada/foto.mjs` escribe `public/portada.webp`.
6. Si ha cambiado el color general, ajusta el degradado de `#loading` en `index.html`.
7. Comprueba (abajo), actualiza `docs/STATE.md` y la captura de prueba, y haz un commit. No subas nada sin permiso.

### Lo que se puede ajustar

| Ajuste | Qué hace |
|---|---|
| `frame.view` | Rumbo en grados. 305 centra el casco antiguo |
| `frame.tele` | Ángulo del teleobjetivo: menos acerca más |
| `frame.horizon`, `frame.sky` | A qué altura caen el horizonte de la ciudad y el del cielo, de −1 a 1 |
| `air.far` | Calima sobre la ciudad |
| `citySun`, `cityFill`, `cityHemi`, `sunFrom(rumbo, altura)` | Luz de la ciudad |
| `HORIZON`, `ZENITH` | Colores del cielo |
| `TOWN` (en el archivo) | Centro y número de trozos con fachadas de verdad |

La foto se dibuja en tres pasadas, de atrás adelante: cielo, ciudad y mirador. Cada una lleva su cámara; entre ellas se borra la profundidad.

## Errores ya cometidos

- **Ciudad de mentira.** La foto antigua usaba huellas de edificios con ventanas repetidas y se quedó vieja al acabar el mapa.
- **Todo naranja y a contraluz.** Con el sol de frente, las fachadas que se ven quedan en sombra. El sol va de lado y hay una luz suave a la espalda.
- **Calima de más.** Con `air.far` en 0,0003 se comía los edificios. Va en 0,00015.
- **Ciudad pequeña.** Con el teleobjetivo a 17° era una franja estrecha. Va a 9°, con la hierba más baja y las letras más abajo.
- **Raya en el cielo.** El campo lejano, ya del color de la calima, se recortaba contra las nubes. El cielo tiene que empezar (`frame.sky`) por
  encima de donde acaba el campo, y `tele.far` corta en 3700 m.
- **Árboles como rombos.** El fondo del juego usa copas de ocho caras, que de cerca se notan. La escena las cambia por copas redondas.
- **Murete con la textura estirada.** Parecía un fallo del material y era del juego: `clone()` de Three.js comparte `userData`, y marcar una copia
  marcaba todas. Está arreglado en `bakeMetricUv`. Si vuelve a pasar, busca datos compartidos antes de cambiar el material.
- **Dar por mala una prueba lenta.** Con el equipo cargado, `navigate`, `middle` y `warm` agotan el tiempo. Repítelas con
  `--testTimeout 60000`: si pasan, dilo así. Si fallan por otra cosa, es un fallo de verdad.
- **Perder los errores de Vitest.** Salen por la salida de errores: no la mandes a `/dev/null` al buscar un fallo.

## Comprobar

1. `node tools/portada/comprobar.mjs "$TEMP/carga"` y mira las cuatro capturas:
   - edificios con ventanas y tejas, sin huecos ni cajas lisas en primer término;
   - sin rayas en el cielo ni texturas estiradas en el murete y el suelo;
   - título y barra legibles, y la persona dentro en el móvil.
2. `public/portada.webp` mide 1920 × 1080 y no pasa de unos 250 KB: se descarga antes que el juego.
3. `npm run typecheck`, `npm test` y `npm run build`, nunca mientras corre `paridad.mjs`: deja copias pasajeras en el repositorio. `tsc` no revisa `tools/`: los errores de la escena los enseña `foto.mjs`. Su 404 es el icono de la pestaña.
4. Si se ha tocado `src/`, además `node tools/medir/paridad.mjs HEAD .`, y mira cada imagen que cambie.
5. `cp "$TEMP/carga/ordenador.jpg" docs/evidence/pantalla-de-carga/cargando.jpg`
