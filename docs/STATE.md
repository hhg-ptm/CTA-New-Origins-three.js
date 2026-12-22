# Estado — 2026-12-22

Rama `prototipo-hito-1`. El detalle anterior está en [HISTORY.md](HISTORY.md);
parte de lo que describe (saqueo, peso, comercio con civiles, cámara
ortográfica) ya no existe.

## Hitos

1. **Base jugable en gris: hecho.**
2. **Muestra con gráfico final: hecha, pendiente de que el usuario apruebe el
   estilo.** No seguir con el hito 3 sin su visto bueno.
3. Resto del prototipo con ese estilo: clima, muebles, viento.
4. Funciones: vallar, impactos, dos coches con daños, peatones y policía.
5. Mapa real de Cáceres (OSM, IGN, Catastro).
6. Misión corta.

## Qué hay

- Zona inventada de 62 × 43 m con 3 m de desnivel (`src/world/zones/prototipo.ts`):
  placita alta, soportal, escalinata, muros de contención, circuito para el coche
  y cinco casas con interior, tres de ellas giradas. **No es ningún lugar real.**
- Cámara en perspectiva con giro, inclinación y zoom suaves; corte de muros a
  cualquier ángulo ([ADR-0004](ADR-0004-camara-terreno-y-zonas.md)).
- Personaje, peatones y coche siguen el relieve.
- Armas, armería, dinero (€) y policía se conservan. Sin supervivencia.
- `O` (primera y tercera persona) está desactivada con `GROUND_VIEWS` en
  `src/config.ts`; volverá con el detalle a ras de suelo.
- Contador de FPS, llamadas de dibujo y triángulos (incluye el pase de sombras).

### Aspecto (hito 2)

- Texturas pintadas por código, con relieve, en `src/render/textures.ts`; los
  materiales y sus UV en metros, en `src/render/materials.ts`.
- Suelo por mezcla: losas, acera, adoquín, bordillo y tierra, con una máscara por
  trozo de mapa (`src/world/chunks.ts`).
- Casas con muros gruesos, huecos hondos, cortinas, rejas, balcones y tejado de
  teja en volumen (`building.ts`, `roof.ts`); muebles en `furniture.ts`.
- Naranjos, cipreses y hierba con viento (`vegetation.ts`).
- Coche y personaje generados con Blender: `tools/create_car.py` y
  `tools/create_character.py`. La ropa se hornea en gris y el juego la tiñe
  (`src/render/outfit.ts`), así jugador, peatones y policía comparten modelo.
- El conductor va sentado dentro del coche.

## Medido

RTX 5050 portátil, 1920 × 1080, navegador integrado de la app: 13,3 ms de media
por fotograma y 14,2 ms en el percentil 99, también corriendo; son 75 FPS, que
parece el tope de la pantalla. Un fotograma con la GPU sincronizada cuesta entre 5
y 6 ms. Entre 420 y 800 llamadas de dibujo y 550–850 mil triángulos. Al girar a una
vista nueva hubo un tirón aislado de 36 ms. No se ha medido en una ventana de Chrome
normal ni en un equipo más modesto.

46 pruebas, tipos y build en verde. Capturas en `docs/evidence/hito-2/`.

## Problemas conocidos

- Pegado por detrás a un muro de contención, con la cámara al otro lado, solo se
  ve la cabeza del jugador aunque la cámara se eleve.
- Las farolas y los cipreses pueden tapar en parte al jugador.
- Al apuntar, los brazos quedan bajos; las animaciones se rehacen en el hito 4.
- Peatones y policía comparten cuerpo y ropa; solo cambian color, talla, pelo y
  complementos.
- La armería conserva parte de sus muebles anteriores, más simples.
- `survivor.*` y sus herramientas antiguas ya no se usan; falta decidir si se borran.
- `Espacio` salta, pero todavía no sirve para vallar.
- El JS pesa 794 kB (216 kB comprimido) y Vite avisa por pasar de 500 kB.
