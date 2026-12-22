# Estado — 2026-12-22

Rama `prototipo-hito-1`. El detalle anterior está en [HISTORY.md](HISTORY.md);
parte de lo que describe (saqueo, peso, comercio con civiles, cámara
ortográfica) ya no existe.

## Hitos

1. **Base jugable en gris: hecho.**
2. Muestra con gráfico final (esquina, casa abierta, personaje, coche y
   vegetación): **siguiente**. Se para ahí para que el usuario la apruebe.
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

## Medido

RTX 5050 portátil, 1920 × 1080, navegador integrado de la app: 75 FPS estables
(parece el tope de la pantalla), 380–550 llamadas de dibujo y 100–190 mil
triángulos. No se ha medido en una ventana de Chrome normal.

46 pruebas, tipos y build en verde. Capturas en `docs/evidence/hito-1/`.

## Problemas conocidos

- Todo el aspecto es provisional: colores lisos, casas y personaje low-poly.
- Pegado por detrás a un muro de contención, con la cámara al otro lado, solo se
  ve la cabeza del jugador aunque la cámara se eleve.
- El conductor se oculta: no hay pose sentada.
- Los tejados son planos con un borde de tejas.
- `Espacio` salta, pero todavía no sirve para vallar.
- El JS pesa 757 kB (202 kB comprimido) y Vite avisa por pasar de 500 kB.
