# Controles — especificación objetivo

> **Fuente:** la especificó el usuario el 21-dic-2026. Es la referencia de
> diseño para los controles del juego: si el código actual no coincide, el
> código es lo que debe migrarse (ver «Estado actual» al final).

## Esquema objetivo

| Entrada | Acción |
|---|---|
| `W` `A` `S` `D` | Moverse |
| `F` | Interacción contextual: subirse al coche, abrir puertas, coger armas, etc. |
| Click izquierdo | Pegar / disparar |
| Click derecho | Cubrirse / apuntar |
| `Espacio` | Saltar / escalar obstáculo |
| `Shift` | Sprint |
| Rueda del ratón | Zoom |
| `O` | Cambiar vista: isométrica, tercera persona, primera persona (estilo Project Viewpoint) |
| `Q` / `E` | Girar la cámara en el eje X — **más tarde, cuando el juego esté preparado para ello** |

## Matices

- `F` es una sola tecla de interacción contextual: el juego decide la acción
  según lo que haya delante (coche, puerta, arma en el suelo, etc.).
- Los clics izquierdo y derecho son botones del ratón, no teclas.
- `Q` y `E` quedan reservadas para la rotación de cámara en el eje X y
  **no se implementan todavía**; no deben usarse para acciones que después
  choquen con esa rotación.
- El esquema es para el juego en general (a pie y en vehículo), no solo para
  el coche de pruebas.

## Estado actual en el código (21-dic-2026)

| Entrada | Qué hace hoy en `src/main.ts` | ¿Cumple el objetivo? |
|---|---|---|
| `W` `A` `S` `D` / flechas | Mover al jugador (relativo a la pantalla) o conducir el coche | Sí |
| `Shift` izq./der. | Correr a pie (anulado mientras se apunta) / turbo del coche | Sí |
| Rueda del ratón | Zoom de la cámara | Sí |
| `F` | Interacción contextual única: salir/entrar al coche, abrir la armería en el mostrador, recoger armas del suelo, saquear la casa/planta donde estás, comerciar con un civil cercano | Parcial: faltan puertas practicables y otras interacciones; el coche, la armería, las armas, el saqueo y el comercio ya pasan por `F` |
| Click izquierdo | Pegar (puño o arma cuerpo a cuerpo) o disparar hacia el cursor; mantenido repite según la cadencia del arma. Con una pistola/escopeta/subfusil sin balas avisa «Sin munición» | Sí (con arma equipada o a puños; sin armas no hay ataque a distancia) |
| Click derecho | Apuntar: mira bajo el cursor, el personaje encara el cursor, dispersión reducida y marcha al 62 % (sin sprint). Mantener el click izquierdo mientras tanto dispara | Parcial: **apuntar sí; cubrirse no existe como mecánica** (no hay cobertura ni agacharse) |
| `Espacio` | A pie: salto visual corto en el sitio (v₀ 4,4 m/s, gravedad 13,5 m/s²; la colisión 2D no cambia, no se sube a obstáculos). En coche: freno | Parcial: **salto básico sí; escalar obstáculos/vallar no está implementado**; el freno del coche sigue siendo contextual (`Espacio` solo cuando se conduce) |
| `Q` / `E` | Nada | Reservadas para girar la cámara en el eje X cuando el juego esté preparado. `Q` ya no golpea y `E` ya no saquea ni comercia |
| `1`–`4` | Equipar/guardar el arma correspondiente del inventario (pulsar la equipada la guarda) | Extra actual fuera de la especificación; útil para cambiar de arma con lo comprado |
| `0` | Guardar el arma en la mano | Extra actual |
| `R` | Volver al punto de inicio | Extra actual fuera de la especificación; decidir si se mantiene |
| `Esc` | Cerrar el diálogo de comercio/armería | Extra actual de interfaz; se mantiene |

## Brechas a cerrar al migrar los controles

1. ~~Pasar pegar/disparar a **click izquierdo** y retirar el golpe de `Q`.~~ Hecho (21-dic-2026): click izquierdo pega/dispara y `Q` queda libre.
2. **Cubrirse/apuntar con click derecho**: hecho apuntar (mira, encarar al cursor, menos dispersión); falta la parte de **cubrirse**, que no existe como mecánica.
3. **Saltar/escalar obstáculo con `Espacio` a pie**: hecho el salto básico; falta **escalar/vallar obstáculos** (hoy la colisión 2D sigue bloqueando). El freno del coche sigue mapeado a `Espacio` de forma contextual (solo mientras se conduce).
4. ~~Convertir `F` en interacción contextual única.~~ Hecho para coche, armería, armas del suelo, saqueo y comercio; faltan puertas practicables y otras interacciones futuras.
5. ~~Liberar `Q` y `E`~~: liberadas; saqueo y comercio pasan por `F`. La rotación de cámara con `Q`/`E` queda para cuando el juego esté preparado.
6. **Armas legales**: para poseer un arma legal hay que comprarla en la armería (se registra con licencia y serie `L-0001`, `L-0002`…); las que se encuentran por el mapa no tienen licencia, son ilegales y la armería no las compra. Ver `docs/STATE.md`.
