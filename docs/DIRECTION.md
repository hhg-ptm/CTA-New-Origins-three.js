# Dirección del juego

## Objetivo

Construir un juego isométrico de mundo abierto ambientado en una versión
reconocible de Cáceres, con exploración urbana, interiores, saqueo, economía,
NPCs y supervivencia ligera. La escala de ambición es la de un sandbox urbano;
el alcance técnico inicial debe mantenerse pequeño y jugable.

La referencia de tono y lectura visual es Project Zomboid: cámara elevada,
entornos legibles, personajes y objetos con siluetas claras, interiores que se
entienden desde fuera y una ciudad que gana detalle al acercarse. La colección
de Steam indicada por el usuario se centra en Project Viewpoint y reúne ideas
visuales como ventanas y puertas 3D, tejados volumétricos, árboles y hierba con
movimiento, hojas al viento y animaciones de personajes. La colección aparece
retirada en Steam; se usa como referencia descriptiva, no como dependencia.

## Principios visuales

- Mantener la proyección isométrica y el estilo low-poly, pero mejorar materiales,
  iluminación, sombras y siluetas antes de aumentar el número de polígonos.
- Evitar fachadas planas: marcos y jambas con profundidad, cristales, persianas,
  cortinas, bajantes, cornisas, aleros, tejas y variación controlada por edificio.
- Dar vida al exterior con árboles, arbustos y hierba de bajo coste; aplicar
  movimiento sutil de viento y hojas solo donde aporte lectura.
- Usar Cáceres como guía de arquitectura y distribución, no como una colección
  de edificios genéricos recoloreados. Documentar qué zonas y rasgos son reales
  antes de afirmar fidelidad geográfica.
- Conservar buena lectura del jugador y los interiores: oclusión, cutaway y
  sombras deben seguir funcionando en cada mejora visual.
- Mantener rendimiento estable con geometría agrupada, instancing cuando ayude,
  límites de luces/sombras y niveles de detalle por distancia.
- Crear assets originales o con licencias compatibles; no extraer assets de mods.

## Plan de trabajo

1. **Fundación visual**: fijar paleta, exposición y hora del día; mejorar el
   pavimento, fachadas, ventanas y vegetación del chunk de inicio.
2. **Lectura urbana**: crear variaciones arquitectónicas con señales visuales
   de barrio, comercio y vivienda; añadir mobiliario y señalización coherentes.
3. **Vida y supervivencia**: ampliar rutinas de NPC, ruido, alerta, saqueo,
   inventario y consecuencias, manteniendo controles comprensibles.
4. **Cáceres**: elegir una zona concreta con el usuario o con referencias
   públicas; registrar fuentes, escala y elementos que se simplifican.
5. **Calidad**: capturas comparables, revisión en navegador, rendimiento y
   pruebas de regresión para cada chunk/edificio.

## Pase visual en curso

- Se pausa la integración del toldo Blender: su orientación en escena no quedó
  bien resuelta. La prioridad inmediata pasa al personaje, su movimiento,
  atuendos y armas.
- Personaje original modelado en Blender con pivotes low-poly separados; el
  juego anima cabeza, torso, brazos y piernas desde esos pivotes. La orientación
  inicial enseña la espalda al jugador, siguiendo la referencia compartida.

## Controles

La especificación de controles la fijó el usuario el 21-dic-2026 y vive en
[CONTROLS.md](CONTROLS.md): `W` `A` `S` `D` para moverse, `F` para la interacción
contextual (subirse al coche, abrir puertas, coger armas, etc.), click izquierdo
para pegar/disparar, click derecho para cubrirse/apuntar, `Espacio` para
saltar/escalar obstáculo, `Shift` para sprint, rueda del ratón para zoom y, más
tarde y cuando el juego esté preparado, `Q`/`E` para girar la cámara en el eje X.
Cualquier cambio de controles en el código debe cumplirla o actualizarla
explícitamente; la tabla de qué hace hoy el código está en ese mismo documento.

## Decisiones pendientes

- Zona inicial: casco antiguo, ensanche u otra zona de Cáceres.
- Dirección artística más concreta: realismo estilizado o low-poly marcado.
- Estación y hora del día de la escena inicial.
- Prioridad jugable tras el escaparate actual: conducción, supervivencia o
  misiones/NPCs.

No se necesitan imágenes de apoyo para el primer pase de materiales y vegetación.
Para reproducir una zona concreta sí ayudarían fotos del usuario o referencias
de calles específicas; hasta entonces, el barrio se trata como una interpretación
original inspirada en Cáceres.
