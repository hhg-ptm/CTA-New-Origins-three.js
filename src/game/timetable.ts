/** Precio del billete, en euros. */
export const FARE = 1;
/** Horas entre las que circulan los autobuses. */
export const FIRST_BUS = 6.5;
export const LAST_BUS = 23;

export const inService = (hour: number): boolean => hour >= FIRST_BUS && hour < LAST_BUS;
