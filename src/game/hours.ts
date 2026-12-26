type Hours = readonly (readonly [number, number])[];
const SHOP: Hours = [[9.5, 21]];
const HOURS: Record<string, Hours> = {
  burger: [[11, 25]], pizza: [[12, 25]], kebab: [[12, 26]], sandwich: [[10, 24.5]], restaurant: [[12, 24.5]], tavern: [[9, 25]], wine: [[12, 24]],
  pub: [[17, 27.5]], cafe: [[7, 22]], icecream: [[11, 24]], bakery: [[7, 21]], pastry: [[8, 21]], super: [[9, 22]], store: [[8, 25]], pharmacy: [[9, 22]],
  bank: [[8.5, 15]], post: [[8.5, 20.5]], office: [[9, 19]], clinic: [[8, 20]], dentist: [[9, 20]], hotel: [[0, 24]], cinema: [[16, 25]], bench: [[10, 22.5]], stand: [[10, 22]],
};
/** Un negocio que cierra de madrugada sigue abierto a la 1: eso es la hora 25. */
const during = (hours: Hours, hour: number): boolean => hours.some(([from, to]) => (hour >= from && hour < to) || hour + 24 < to);
export const isOpen = (kind: string, hour: number): boolean => during(HOURS[kind] ?? SHOP, hour);

/** ¿Está abierta una discoteca? Los demás comercios en los que se entra no cierran. */
export const clubOpen = (club: { hours: readonly [number, number] } | undefined, hour: number): boolean => !club || during([club.hours], hour);
/** Una hora como se lee en un cartel: 24 son las 0:00. */
export const clockText = (hour: number): string => `${Math.floor(hour) % 24}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;
