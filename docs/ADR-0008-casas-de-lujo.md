# ADR-0008 — Casas de lujo y vida en casa

- **Estado:** plan aprobado el 2027-01-02. Las seis fases están hechas, en la rama `propiedades`, un commit por fase.
- **Parte de:** [ADR-0007](ADR-0007-propiedades.md), que ya trae comprar garajes y casas.

## Qué se va a hacer

| Fase | Qué | Estado |
|---|---|---|
| 1 | Casa moderna de Mejostilla, armario, armero y elegir dónde se aparece | Hecha |
| 2 | Cama, tele y ducha | Hecha |
| 3 | Piscina y nado | Hecha |
| 4 | Alcohol y borrachera | Hecha |
| 5 | Ático con ascensor | Hecha |
| 6 | El resto de propiedades | Hecha |

| Propiedad | Sitio | Precio |
|---|---|---|
| Villa Norte, casa moderna | Mejostilla, solar junto a Valeriano Gutiérrez Macías | 160.000 € |
| Casa del Patio, encalada y de una planta | Mejostilla, solar de la calle Gonzalo Mingo, cerca de José de Espronceda | 210.000 € |
| Ático Santa Teresa | Santa Teresa de Jesús | 240.000 € |
| Villa Mirador, con vistas a la ciudad | Carretera de la Montaña | 290.000 € |
| Ático Avenida, el grande | Avenida de España, bloque contiguo al portal | 340.000 € |
| Villa del Pinar, piedra y madera | Más arriba en la Montaña | 420.000 € |

Todas son inventadas y están en huecos libres o en edificios del juego. Ninguna copia la vivienda de nadie.

## Decisiones

### 1. Lista aparte, mismas reglas

Las casas de lujo no están en `zone.buildings` ni en `ESTATE`, que describen las viviendas y garajes corrientes de la ciudad (dónde caben, qué muebles
traen, a qué distancia están unas de otras). Van en `zone.villas` y `PROPERTIES`. Comprar, domicilio, llaves y guardado son los mismos de `Estate` y `Keys`.

### 2. La finca es un módulo

`src/world/estates/plot.ts` allana el terreno, cierra con tapia y coloca lo de dentro en los ejes de la finca. `src/world/zones/caceres-lujo.ts` solo dice
qué lleva cada una. El plano de la casa (`modern.ts`) es un dato que monta `Villa`, hija de `Building`: muros, puertas, escalera, corte y cámaras son los de siempre.

### 3. El interior se monta al llegar

Hasta 26 m no existe por dentro y el cristal es oscuro y opaco. Desde ahí se monta a trozos, uno por fotograma, y solo si se tiene llave. Se libera con el
resto de interiores. Sus materiales son los que ya usa el juego; el cristal transparente se compila en `warmUp`.

### 4. Cancelas

Se abren a su dueño, y desde dentro a cualquiera. Con la policía detrás y el jugador dentro, los agentes abren la de a pie. Los vecinos no entran: dentro de
una finca no hay sitios por los que pasear ni en los que pararse (`zone.estates`).

### 5. El cuerpo se coloca por la cadera

Sentarse, tumbarse y ducharse son listas de posturas (`src/core/repose.ts`): dónde va la cadera y dónde apoyan los pies. Las piernas se calculan, así que
los pies no resbalan. Solo se mueve la figura: la posición del jugador sigue siendo donde estaba de pie, y guardado, planta, policía y paredes no cambian.
Moverse lo deja en cualquier momento (`src/street/repose.ts`).

### 6. Dormir no fabrica dinero

Dormir adelanta la hora, cura, guarda y hace avanzar los negocios 30 s por hora dormida, que es lo que dura una hora de negocio. Nunca más de la mitad del
tiempo que se lleva despierto: dormir una vez tras otra no da más. No se puede con la policía detrás.

### 7. En la ducha no hay desnudos

Con la imagen en negro se pone el bañador y se cierra una mampara esmerilada a toda altura. Al salir, igual al revés.

### 8. Solo se nada en la piscina propia

El vaso es real (`src/world/estates/basin.ts`): el terreno se corta en su borde y el agua es transparente. Las demás piscinas, fuentes y estanques siguen
como estaban. Nadando se guarda el arma y no se dispara. El agua no es un refugio: la policía detiene desde el borde, y quien pasa a estar detenido acaba en la orilla.
El bañador está en el armario y no se guarda en la partida: al salir de la finca se vuelve a la ropa de antes.

### 9. La borrachera es una cifra

`src/core/tipsy.ts` cuenta copas: cada sorbo entra poco a poco y se pasa con las horas, antes durmiendo. De esa cifra salen el balanceo de la cámara, las eses, el
volante tardío y la cara. Con siete copas no se sirve más. No se guarda en la partida: al continuar se está sereno. La opción «Balanceo al beber» quita solo
el de la cámara. A quien conduce bebido lo para la patrulla que lo ve, con una estrella y 500 € de multa; los vecinos no lo denuncian.

### 10. El ático es una villa puesta en alto

Se levanta con el mismo módulo que las casas (`estates/villa.ts`), con la planta que le toca contando desde la calle (la 17) y las de debajo vacías. Así la
policía, las armas, los muebles y las cámaras lo tratan como cualquier planta alta. Está a su cota real, sobre la azotea del bloque que ya existía: lo que se ve
desde la terraza es la ciudad del juego, sin decorado. La barandilla no se salta, y desde allí las balas cuentan la altura de cada edificio.

El ascensor tiene dos cabinas iguales, una en el portal y otra arriba. Con las puertas cerradas se pasa de una a otra, girando a la vez cuerpo y mirada; no
hay pantalla de carga. El ático se monta a trozos al acercarse al portal y, si no llega a tiempo, el viaje dura lo que haga falta. Desde los ojos es continuo;
con las otras dos cámaras se ve desde dentro de la cabina. La policía que sabe dónde está quien busca sube en el mismo ascensor, de dos en dos. A la gente
de la calle no se le dispara desde la terraza: un tiro solo alcanza a quien está en la misma planta, como ya pasaba en las ventanas.

### 11. Una casa es un plano y una ficha

Cada casa es un archivo de medidas (`estates/modern.ts`, `courtyard.ts`, `overlook.ts`, `pines.ts`, `penthouse.ts`, `skyhome.ts`) y una entrada en
`zones/caceres-lujo.ts`: no hay código propio de ninguna. `plans.test.ts` comprueba en todas que los muebles no se pisan ni tapan puertas y que, andando,
se llega a cada cuarto y a cada sitio de usar. El ático grande no va en el bloque previsto en el plan, porque su azotea es demasiado quebrada para veinte metros
de casa: va en el de al lado, de doce plantas, que se sube desde el mismo portal.

### 12. Partida, versión 5

Añade `armoury`: lo que hay en el armero de cada casa. Las anteriores se abren con él vacío. Al continuar, quien tiene una casa de lujo elige si aparece
donde lo dejó o en ella, salvo que al guardar estuviera malherido, detenido o perseguido. El invitado puede comprar, pero no conserva nada.
