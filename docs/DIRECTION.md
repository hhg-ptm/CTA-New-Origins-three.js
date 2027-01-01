# Dirección del juego

## Objetivo

Juego de acción en mundo abierto ambientado en Cáceres: a pie y en coche, armas,
peatones, policía, dinero y misiones. **No es de supervivencia**: sin saqueo de
casas, hambre, fatiga, peso, trueque ni fabricación de objetos. Los negocios del
jugador sí producen mercancía, de forma abstracta: material, tiempo y unidades,
sin explicar ningún método ([ADR-0006](ADR-0006-negocios-y-viviendas.md)).

Todo es original. De Project Zomboid solo se toma la lectura gráfica y la cámara;
de otros juegos, ni nombres, ni personajes, ni assets.

## Principios visuales

- Estilo de las capturas de [referencias](referencias/README.md): texturas pintadas
  y suaves con desgaste, volumen real, luz cálida y sombras nítidas. **Ni low-poly
  ni pixel art.** Lo que no cumpla se rehace, incluido el personaje.
- Volumen en fachadas: huecos profundos, carpinterías, cortinas, aleros y tejados
  a dos aguas.
- Los interiores se leen bien con la cámara en cualquier ángulo.
- 60 FPS a 1080p en una ventana real: instancias, mallas fundidas y LOD.

## Orden de trabajo

Primero una zona pequeña de prototipo para fijar gráfico, funciones y assets;
después el mapa real y las misiones. Hitos en [STATE.md](STATE.md).

## Mapa de Cáceres (después del prototipo)

- Plaza Mayor, Torre de Bujaco, Arco de la Estrella y Plaza de Santa María, con un
  circuito para el coche. Máximo aproximado: 200 × 150 m.
- Huellas de OpenStreetMap (ODbL), relieve del IGN/CNIG y plantas del Catastro, con
  su atribución. Un guion en `tools/` descarga y convierte; el juego no usa la red.
- Google Maps y Street View no se usan como fuente.
- `docs/CACERES.md` dirá qué es fiel, qué se simplifica y de dónde sale.

## Más adelante

Primera y tercera persona con la tecla `O`, junto con el detalle a ras de suelo
que necesitan.

## Controles

La especificación vive en [CONTROLS.md](CONTROLS.md).
