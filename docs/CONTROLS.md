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
| `Espacio` | Saltar. Andando, sube a lo que haya delante (coche, banco, silla, muro); corriendo, salta de largo lo estrecho |
| `Shift` | Correr (a pie). En el coche no hace nada: se acelera solo con `W` |
| Rueda del ratón | Zoom |
| Botón central (arrastrar) | Girar e inclinar la cámara |
| `O` | Cambiar de cámara: desde arriba, tercera y primera persona |
| `Q` | Sacar o guardar el móvil (flechas, `Intro` y `Retroceso` para manejarlo) |
| `E` | Levantar las manos para entregarse |
| `Ctrl` o `C` | Agacharse o ponerse de pie |

## Matices

- `F` es una sola tecla de interacción contextual: el juego decide la acción
  según lo que haya delante (coche, puerta, arma en el suelo, etc.).
- Los clics izquierdo y derecho son botones del ratón, no teclas.
- La cámara gira con el botón central. `E` solo actúa si la policía te busca.
- El esquema es para el juego en general (a pie y en vehículo), no solo para
  el coche de pruebas.

## Estado actual (22-dic-2026)

| Entrada | Hoy | Falta |
|---|---|---|
| `W` `A` `S` `D`, `Shift` | Mover y correr según el giro de cámara; conducir (`W` a fondo llega a la punta de cada coche) | — |
| `F` | Coche (en la puerta, subir; detrás de uno propio o ya robado, el maletero), tiendas, taller, concesionario, recoger armas; en los portones de una furgoneta, subir detrás o meter a quien se lleva | Abrir puertas |
| `X` | Robar al descuido, atracar, agarrar a un ladrón | — |
| `J` | Llevarse a quien se ha rendido y soltarlo; en los portones de una furgoneta, abrir la carga; en una casa propia, decorar | — |
| En un piso: `F` | Sentarse, tumbarse, ducharse, bañarse, usar el ordenador, abrir a una visita y hablar con ella (respuestas con `1` a `4`, `Esc` para dejarlo) | — |
| Decorando: `W` `A` `S` `D`, clic, clic derecho | Mover la vista; elegir, coger y soltar; dejar lo que se lleva | — |
| Decorando: `R` o `E`, `Q`, `Supr`, `Z`, `Esc` | Girar a un lado y al otro, retirar, deshacer, soltar o salir | — |
| `G`, `H`, `B` | Saludar (bocina en el coche), preguntar (en la plaza del taller, hablar con el mecánico sin bajarse), provocar (sirena en un coche patrulla o en la ambulancia) | — |
| `E` | Levantar las manos ante la policía; moverse las baja | — |
| Arrastrar, en una tienda con vista previa | Girar la vista | — |
| Click izquierdo | Pegar o disparar | — |
| Click derecho | Apuntar | Cubrirse |
| `Espacio` | Salto corto; freno en coche | Vallar obstáculos |
| Botón central, rueda | Girar, inclinar y zoom con límites | — |
| `Tab` (mantener) | Rueda de armas: se señala con el ratón y, al soltar, se saca el arma o se guarda («Manos vacías»). Es la única forma de hacerlo. Las guardadas se ven colgadas o en su funda, y la policía multa por llevar una escopeta o un subfusil a la vista | — |
| `Esc` | Menú: controles, opciones y ayuda; cierra la tienda | — |
| `R`, `T`, `P` | Recargar, adelantar 3 horas, volver al inicio | — |
| `M`, `F3` | Sonido, contador de rendimiento | — |
| `O` | Cambiar de cámara, también conduciendo | — |

Todas las teclas se pueden cambiar en el menú (`src/ui/bindings.ts`).

Un arma solo es legal si se compra en la armería; las encontradas no tienen
licencia y la policía las confisca.
