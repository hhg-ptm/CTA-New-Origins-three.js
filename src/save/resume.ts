import { reseat, type Bay } from '../estate/stalls';
import type { Vehicle } from '../game/vehicle';
import type { OwnCar } from '../ui/counters';
import type { SavedCar, SaveGame } from './format';
import { refit, restore, tuningOf, type Parts } from './snapshot';

/** Lo que solo el juego sabe hacer al seguir una partida: poner coches en la calle. */
export interface Street {
  parts: Parts;
  /** El primero del jugador, que ya está hecho. */
  home: Vehicle;
  make(saved: SavedCar): Vehicle;
  /** Plaza libre cerca, para no dejar en mitad de la calzada el coche en el que iba. */
  bayNear(at: { x: number; z: number }): { x: number; z: number; heading: number } | null;
  tagOf(car: Vehicle, own: OwnCar | undefined): string;
  /** Plazas de un garaje del mapa. */
  bays(lockup: string): readonly Bay[];
}

export interface Resumed {
  own: OwnCar[];
  others: Vehicle[];
  /** El que llevaba al guardar. */
  driven: Vehicle | null;
}

/**
 * Las descripciones que guardan la policía y los vecinos nombran a cada coche por su etiqueta de entonces. Se cambian
 * por las de ahora; las de coches que ya no están dejan de valer, para que no señalen a otro.
 */
export function retagged(save: SaveGame, tags: ReadonlyMap<string, string>): SaveGame {
  const now = <T extends { ride: string | null }>(guise: T): T => (guise.ride === null ? guise : { ...guise, ride: tags.get(guise.ride) ?? `antes-${guise.ride}` });
  return {
    ...save,
    police: { ...save.police, known: save.police.known && now(save.police.known) },
    people: { ...save.people, known: save.people.known.map((m) => ({ ...m, deeds: m.deeds.map((d) => ({ ...d, guise: now(d.guise) })) })) },
  };
}

/** Repone la partida sobre un juego recién hecho. Al jugador lo coloca quien llama. */
export function resume(save: SaveGame, street: Street): Resumed {
  const own: OwnCar[] = [];
  const others: Vehicle[] = [];
  const tags = new Map<string, string>();
  // Antes que los coches, que pueden estar en uno de sus garajes.
  const { estate } = street.parts;
  estate.load(save.estate);
  save.cars = reseat(save.cars, (id) => (estate.owns(id) ? street.bays(id) : null)).map((saved, i) => {
    // Su garaje ya no está o no cabe: a la calle, en vez de dentro de un edificio.
    const out = saved.lockup === null && save.cars[i]!.lockup !== null ? street.bayNear(saved) : null;
    return out ? (save.cars[i] = { ...saved, x: out.x, z: out.z, heading: out.heading }) : saved;
  });
  const cars = save.cars.map((saved) => {
    const first = saved.own && own.length === 0;
    const car = first ? street.home : street.make(saved);
    if (first) {
      car.tuning = tuningOf(saved);
      if (car.dressed) car.tune(car.tuning!);
    }
    refit(car, saved, street.parts.cargo);
    const mine = saved.own ? { car, name: saved.name, price: saved.price, home: saved.home, ...(saved.plate === null ? {} : { plate: saved.plate }), ...(saved.lockup === null ? {} : { lockup: saved.lockup }) } : undefined;
    if (mine) own.push(mine);
    else others.push(car);
    tags.set(saved.tag, street.tagOf(car, mine));
    return car;
  });
  const driven = cars[save.place.car] ?? null;
  const bay = driven && save.place.state === 'up' ? street.bayNear(driven) : null;
  if (driven && bay) Object.assign(driven, { x: bay.x, z: bay.z, heading: bay.heading });
  restore(street.parts, retagged(save, tags));
  return { own, others, driven };
}
