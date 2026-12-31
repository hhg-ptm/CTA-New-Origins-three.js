# CTA: New Origins

Three.js + TypeScript + Vite. Juego de navegador. Responde en español.

## Antes de programar

- Lee `docs/DIRECTION.md` y `docs/STATE.md`. STATE pasa de 1.000 líneas: lee los hitos, la sección de lo que vayas a tocar y «Problemas conocidos».
- Si el cambio toca varios sistemas, propón un plan y espera mi visto bueno.

## Comprobar (obligatorio antes de decir que está hecho)

- `npm run typecheck`, `npm test` y `npm run build`.
- Lo que no debía cambiar: `node tools/medir/paridad.mjs HEAD .`
  - Compara el último commit con la carpeta: lánzalo antes de hacer commit. Después, cambia `HEAD` por el commit anterior al cambio.
  - Termina con error ante cualquier diferencia, también las buscadas: explica cada una.
  - Necesita Chrome y `npm install` en `tools/medir`. Detalles en `tools/medir/LEEME.md`.
  - No lances `npm test` ni `typecheck` mientras corre: deja copias y pruebas pasajeras dentro del repositorio y pueden fallar por eso.
- Prueba lo nuevo en el navegador (`npm run dev`, <http://localhost:5173/CTA-New-Origins-three.js/>) y enséñame una captura.

## Reglas

- No cambies tests para que pasen.
- No bajes calidad gráfica.
- Un commit por función. Trabaja en una rama, nunca en `master`: lo que se sube ahí se publica en la web.
- El código nuevo va en su propio módulo, no en `src/main.ts`.
- Nada que se ejecute cada fotograma recorriendo toda la ciudad ni creando objetos.
- Los materiales nuevos se compilan antes de que salgan a escena. Lo que se ve al empezar se compila durante la carga (`start` en `src/main.ts`); lo que aparece a media partida se añade a `warmUp`, que lo compila en segundo plano nada más empezar.
- Di siempre lo que no has podido comprobar.
