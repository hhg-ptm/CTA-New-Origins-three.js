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
| `Shift` izq./der. | Correr a pie / turbo del coche | Sí |
| Rueda del ratón | Zoom de la cámara | Sí |
| `F` | Entrar/salir del coche | Parcial: faltan puertas, armas y demás interacciones |
| Click izquierdo | Nada | No: pegar/disparar no existe aún (hoy pega `Q`, sin armas) |
| Click derecho | Nada | No: cubrirse/apuntar no existe |
| `Espacio` | Freno del coche cuando se conduce; a pie, nada | Parcial/no: falta saltar/escalar obstáculo; el freno del coche necesitará otra tecla o mapeo contextual |
| `Q` | Golpear a un NPC cercano | Provisional: debe pasar a click izquierdo |
| `E` | Saquear edificio/planta o abrir comercio junto a un civil | Provisional: debe encajar en la interacción contextual (`F`) u otra tecla, y liberarse para la cámara |
| `Q` / `E` (cámara) | Nada | Pendiente y reservado para cuando el juego esté preparado |
| `R` | Volver al punto de inicio | Extra actual fuera de la especificación; decidir si se mantiene |
| `Esc` | Cerrar el diálogo de comercio | Extra actual de interfaz; se mantiene |

## Brechas a cerrar al migrar los controles

1. Pasar pegar/disparar a **click izquierdo** y retirar el golpe de `Q`.
2. Añadir **cubrirse/apuntar** con click derecho.
3. Añadir **saltar/escalar obstáculo** con `Espacio` a pie y recolocar el freno
   del coche (p. ej. a `S`/freno contextual o tecla propia).
4. Convertir `F` en interacción contextual única (coche, puertas, armas…).
5. Liberar `Q` y `E` para la rotación de cámara en el eje X cuando el juego
   esté preparado, moviendo antes saqueo y comercio a `F` u otra entrada.
