# Poner en marcha las cuentas

Guía para quien no ha usado nunca Firebase. Se hace una vez y lleva unos veinte minutos. Los nombres de los botones pueden cambiar un poco: Google
retoca la consola a menudo.

**Es gratis.** Se usa el plan Spark, que no pide tarjeta: sin tarjeta no hay a quién cobrar. Si se llega a un límite, el servicio se para en vez de
cobrar. Para que siga siendo así:

- No pases nunca al plan **Blaze**, aunque la consola lo ofrezca. El juego no lo necesita.
- No vincules una **cuenta de facturación** al proyecto, tampoco desde Google Cloud: lo pasa a Blaze sin más aviso.
- No crees una segunda base de datos ni actives copias de seguridad, recuperación o TTL en Firestore: piden facturación.
- No actives la entrada por teléfono: los SMS se pagan.

## 1. Crear el proyecto

1. Entra en <https://console.firebase.google.com> con tu cuenta de Google.
2. Pulsa **Crear un proyecto** y ponle nombre, por ejemplo `cta-new-origins`. Ese nombre se ve en la ventana de Google al entrar.
3. Si ofrece **Gemini** o **Google Analytics**, desactívalos. El aviso de privacidad dice que no hay estadísticas.
4. Espera a que termine y pulsa **Continuar**. Abajo a la izquierda tiene que poner **Spark**.

## 2. Permitir entrar con Google

1. En el menú de la izquierda, **Compilación → Authentication**, y pulsa **Comenzar**.
2. En la pestaña **Método de acceso**, elige **Google** y actívalo.
3. Elige tu correo como **correo de asistencia** y guarda. Ese correo lo ve quien entra.

## 3. Autorizar la dirección del juego

1. En **Authentication**, pestaña **Configuración → Dominios autorizados**.
2. Pulsa **Agregar dominio**, escribe `hhg-ptm.github.io` y acepta. Sin `https://` y sin nada detrás.
3. Si `localhost` está en la lista, puedes quitarlo: el juego se prueba en casa con cuentas de mentira.

Sin este paso, al entrar sale «Esta dirección no está autorizada para iniciar sesión».

## 4. Crear la base de datos

1. En el menú, **Compilación → Firestore Database**, y pulsa **Crear base de datos**.
2. Si pregunta la edición, **Standard**. El nombre se queda en `(default)`: es la única gratuita.
3. **Ubicación:** `europe-southwest1 (Madrid)`; si no aparece, `eur3 (Europa)`. **No se puede cambiar después**, y el aviso de privacidad promete que está
   en la Unión Europea.
4. Elige **modo de producción**. El de prueba deja la base abierta a cualquiera.

## 5. Poner las reglas

Son lo que impide que un jugador vea o cambie la partida de otro.

1. En **Firestore Database**, pestaña **Reglas**.
2. Borra lo que haya y pega entero el archivo `tools/reglas/firestore.rules`.
3. Pulsa **Publicar**.

Si algún día cambia ese archivo, hay que repetir este paso: subirlo a GitHub no lo publica en Firebase.

## 6. Copiar los datos del proyecto al juego

1. Pulsa la rueda dentada, arriba a la izquierda, y **Configuración del proyecto**.
2. En **General**, baja hasta **Tus apps** y pulsa el icono **</>** (web).
3. Ponle un apodo, por ejemplo `juego`. **No** marques Firebase Hosting. Pulsa **Registrar app**.
4. Aparece un trozo de código con `firebaseConfig`. De ahí hacen falta cuatro líneas: `apiKey`, `authDomain`, `projectId` y `appId`.
5. Cópialas en `REAL`, dentro de `src/account/project.ts`.

Esos cuatro datos son públicos y pueden estar en el repositorio: solo dicen qué proyecto es. Lo que **nunca** se sube es lo que se descarga en
**Cuentas de servicio → Generar nueva clave privada**. El juego no la usa; no la generes.

## 7. Completar el aviso de privacidad

En `public/privacidad.html`, cambia `[[NOMBRE]]` y `[[CORREO]]` por quién responde de los datos y dónde escribirle. Es público: mejor un correo que no
sea el personal. Una prueba falla si se ponen en marcha las cuentas sin rellenarlo.

El texto es honrado con lo que hace el juego, pero no lo ha revisado un abogado.

## 8. Probarlo

Publica el juego, entra con tu cuenta, juega un minuto, cierra y vuelve a entrar en otro navegador. En la consola, **Firestore Database → Datos**, debe
aparecer `partidas` con un documento.

## Cuánto cabe

Lo gratuito, para todos los jugadores juntos: 50.000 lecturas, 20.000 escrituras y 20.000 borrados al día, y 1 GB guardado.

- Jugando se escribe unas 20 o 30 veces por hora, y nunca más de 80. Da para unas 800 horas de juego al día; en el peor caso, 250.
- Cada vez que alguien entra son una lectura y dos escrituras.
- Una partida ocupa entre 2 y 60 KB, así que caben miles.

Los límites diarios vuelven a cero hacia las nueve de la mañana, hora española. La página de planes de Firebase dice además que un servicio que pasa su
límite puede quedar parado el resto del mes; para Firestore solo está claro el diario. También hay 10 GB de descarga al mes y 3.000 jugadores con
cuenta al día.

La página en GitHub también es gratis, con un máximo orientativo de 100 GB al mes: unas 9.000 primeras visitas, a unos 11 MB cada una. Si se pasa,
GitHub puede dejar de servirla, pero no cobra. Sus normas no permiten usarla para un negocio: antes de poner anuncios hay que mudarla.

El consumo se ve en **Firestore Database → Uso**. Si se acaba, el juego avisa, sigue guardando en el navegador y lo sube cuando se puede.

## Para quien programa

- Probar las reglas: `npm install` y `npm test` en `tools/reglas`. Necesita Java 25 o posterior.
- Jugar con cuentas de mentira: `npm run emuladores` en `tools/reglas`, `npm run dev` aquí, y abrir el juego con `?emuladores`.
- Recorrerlo entero en Chrome, con dos ordenadores y sin conexión: con las dos cosas en marcha, `node tools/medir/cuentas.mjs`.
