/**
 * Desde qué altura se pregunta por el suelo. En un puente hay dos en el mismo punto, el tablero y la
 * calle de abajo: quien se mueve lo dice con `from`, y el mundo contesta con el que le toca.
 */
let asking: number | null = null;

/** Cota de quien pregunta, o `null` si nadie lo ha dicho. */
export const askedFrom = (): number | null => asking;

/** Hace una consulta desde esa altura. */
export function from<T>(y: number, ask: () => T): T {
  const before = asking;
  asking = y;
  try {
    return ask();
  } finally {
    asking = before;
  }
}

/** Dos cosas así de separadas en altura no se tocan: van a distinto nivel. */
export const STOREY_M = 2.4;

/** ¿Está algo a otro nivel que quien pregunta? */
export const apart = (y: number): boolean => asking !== null && Math.abs(y - asking) > STOREY_M;

/** ¿Queda algo un piso por debajo de quien pregunta? Quien cruza un puente no choca con el lago. */
export const under = (top: number): boolean => asking !== null && asking - top > STOREY_M;
