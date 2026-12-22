# Estado — 2026-12-22

Rama `prototipo-hito-1`. El detalle anterior está en [HISTORY.md](HISTORY.md);
parte de lo que describe (saqueo, peso, comercio con civiles, cámara
ortográfica) ya no existe.

## Hitos

1. **Base jugable en gris: hecho.**
2. **Muestra con gráfico final: hecha.** El usuario dio por bueno el estilo y pidió
   pulir cabeza, animaciones y niebla (hecho). Lo siguiente que ha pedido: armas.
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
- Coche generado con Blender (`tools/create_car.py`).
- Personas (`tools/create_character.py`): malla sencilla de anillos, unos 6 100
  triángulos con todo el vestuario, y pliegues, costuras y cara pintados en una
  textura de 1024, sin relieve. Hay torso masculino y femenino. La ropa va en gris y
  el juego elige y tiñe las prendas (`src/render/outfit.ts`).
- Andar y correr (`src/core/gait.ts`): trayectoria del pie en metros y cinemática
  inversa, con talón, planta y despegue; pelvis y hombros en contra, respiración en
  reposo y paso lateral al apuntar. Lo comparten jugador, peatones y policía. Andar
  bajó de 3,1 a 2 m/s: antes era un trote.
- Niebla ligera con distancia, bancos bajos y halo hacia el sol (`src/render/mist.ts`), con
  color según la hora. Alrededor de la zona hay campo y encinas de fondo, no
  jugables (`src/world/horizon.ts`).
- Revelado de color sin pase extra (`src/render/grade.ts`) y cielo azul con nubes de
  bloques (`src/render/sky.ts`), visible solo en las vistas a ras de suelo.
- El conductor va sentado dentro del coche.

## Medido

RTX 5050 portátil, 1920 × 1080, navegador integrado de la app: 13,3 ms de media
por fotograma y 13,7 ms en el percentil 99, de día, de noche y a ras de suelo; son
75 FPS, que parece el tope de la pantalla. Entre 550 y 640 llamadas de dibujo y unos
800 mil triángulos. No se ha medido en una ventana de Chrome
normal ni en un equipo más modesto.

47 pruebas, tipos y build en verde. Capturas en `docs/evidence/hito-2/`.

## Problemas conocidos

- Pegado por detrás a un muro de contención, con la cámara al otro lado, solo se
  ve la cabeza del jugador aunque la cámara se eleve.
- Las farolas y los cipreses pueden tapar en parte al jugador.
- Faltan animaciones de golpe, caída, salto y arranque o frenada.
- Todas las personas comparten la misma cara; cambian torso, pelo, barba y ropa.
- La armería conserva parte de sus muebles anteriores, más simples.
- `survivor.*` y sus herramientas antiguas ya no se usan; falta decidir si se borran.
- `Espacio` salta, pero todavía no sirve para vallar.
- El JS pesa unos 806 kB (220 kB comprimido) y Vite avisa por pasar de 500 kB.
