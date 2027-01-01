# ADR-0005 — La cabeza de los vecinos, en cuatro pilares

- **Estado:** aceptada
- **Fecha:** 2026-12-27

## Contexto

`src/game/mind.ts` decidía a la vez el horario, lo que se veía y oía, el carácter y las charlas. Cada
reacción nueva obligaba a tocar varios sitios y el miedo era un contador igual para todos.

## Decisión

Cuatro módulos en `src/game/npc-mind/`, con funciones puras y sin saber nada del motor. `Crowd` (`mind.ts`)
los consulta y ejecuta lo que decidan con los actos que ya existían.

| Pilar | Módulo | Qué responde |
| --- | --- | --- |
| Rutina diaria | `schedule.ts` | En qué fase del día está cada uno y cuánto tira de él |
| Percepción y memoria | `perception.ts` | Si se entera de algo, cómo, y si reconoce al jugador |
| Personalidad y emoción | `temperament.ts` | Qué hace ante eso con su valentía, agresividad, curiosidad y estrés |
| Interacción social | `social.ts` | Qué opina de la ropa y del coche, y de qué se habla en un corro |

El recorrido es siempre el mismo: **estímulo → percepción → recuerdo y emoción → decisión → acto**.

- **Fases con transición.** Dormir, casa, trabajo, comida, recados, compañía y ocio. En los cambios las dos fases
  se mezclan durante unos 40 minutos de juego; nadie suelta lo que hace al dar la hora.
- **Un solo canal de estímulos** (`Crowd.sense`): disparo, explosión, choque, pelea, grito, arma, cuerpo y
  reconocimiento. Cada uno tiene su alcance de vista y de oído, que baja de noche, con lluvia, dormido o con el móvil.
- **Se recuerda un aspecto, no una identidad.** Un recuerdo guarda la ropa y el coche de entonces. Cambiarse
  sirve de lejos; de cerca, o ante la víctima, no. De oídas se sabe el hecho, no la cara.
- **Decisión por puntuación.** `decide` puntúa huir, agacharse, gritar, grabar, mirar, encararse, apartarse,
  ayudar o nada, y gana la más alta. El estrés resta valor; ir acompañado lo suma.
- **Los grupos espontáneos reutilizan `Party`.** Son corros sin sitio fijo: se crean, hablan y se borran.

## Cómo ampliarlo

- Un estímulo nuevo es una fila de `STIMULI` y una llamada a `sense`.
- Un oficio con otro horario es una fila de `SHIFTS`.
- Una opinión nueva sobre ropa o coches es una entrada en `social.ts`.

## Consecuencias

- En horas de trabajo hay menos vecinos conocidos en la calle; su sitio lo ocupa quien está libre a esa hora.
- Los recuerdos no pasaban de una partida a otra; desde que hay partida guardada, van en ella.
- Para ver qué piensa alguien: `__cta.psyche(id)`.
