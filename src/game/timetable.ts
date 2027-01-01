/** Precio del billete, en euros. */
export const FARE = 1;
/** Horas entre las que circulan los autobuses. */
export const FIRST_BUS = 6.5;
export const LAST_BUS = 23;

/** Un minuto de los de la gente: el reloj del juego corre mucho más. */
export const MINUTE_S = 12;

/** Minutos entre un autobús y el siguiente. L3, LC y RM, según sus folletos; del resto no se ha encontrado y van como la L3. */
const EVERY_MIN: Readonly<Record<string, number>> = { LC: 7, L3: 20, RM: 30, L40: 60 };

export const headwayOf = (ref: string): number => (EVERY_MIN[ref] ?? 20) * MINUTE_S;

/** El refuerzo de Mejostilla va por la mañana por un camino y por la tarde por otro. */
const RM_HOURS = [[7.5, 10.2], [13.5, 16.5]] as const;

/** ¿Circula ese recorrido a esa hora? */
export function runsAt(ref: string, path: number, hour: number): boolean {
  if (ref !== 'RM') return inService(hour);
  const [start, end] = RM_HOURS[path] ?? RM_HOURS[0];
  return hour >= start && hour < end;
}

export const inService = (hour: number): boolean => hour >= FIRST_BUS && hour < LAST_BUS;
