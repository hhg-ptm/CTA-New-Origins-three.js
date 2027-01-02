/** Las plazas de un garaje. Un coche guardado sigue siendo el mismo coche, aparcado en una de ellas: no pasa a otra lista, y así no puede perderse ni salir dos veces. */
export interface Bay {
  x: number;
  z: number;
  heading: number;
}
interface Spot {
  x: number;
  z: number;
}

/** A menos de esto del centro de una plaza, el coche está en ella. */
const TAKEN_M = 1.3;

/** La plaza libre más cercana a `from`, o nada si está lleno. */
export function freeBay(bays: readonly Bay[], cars: readonly Spot[], from: Spot): Bay | null {
  const away = (b: Spot, p: Spot): number => Math.hypot(b.x - p.x, b.z - p.z);
  return bays.filter((b) => !cars.some((c) => away(b, c) < TAKEN_M)).sort((a, b) => away(a, from) - away(b, from))[0] ?? null;
}

interface Kept extends Spot {
  heading: number;
  lockup: string | null;
}
/**
 * Comprueba los coches guardados de una partida que se abre. `bays` da las plazas de un garaje del jugador, o nada si ya
 * no lo tiene. Cada uno vuelve a una plaza libre; los que no caben se quedan sin garaje para que los saque quien llama.
 */
export function reseat<T extends Kept>(cars: readonly T[], bays: (lockup: string) => readonly Bay[] | null): T[] {
  const taken = new Map<string, Spot[]>();
  return cars.map((car) => {
    if (car.lockup === null) return car;
    const mine = taken.get(car.lockup) ?? [];
    const bay = freeBay(bays(car.lockup) ?? [], mine, car);
    if (!bay) return { ...car, lockup: null };
    taken.set(car.lockup, [...mine, bay]);
    return { ...car, x: bay.x, z: bay.z, heading: bay.heading };
  });
}
