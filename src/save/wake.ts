import { LUXURY } from '../estate/luxury';
import type { Asker } from '../ui/home';
import type { SaveGame } from './format';

const HERE = 'aqui';
/** Desde aquí, la policía lo busca: la primera estrella. */
const SOUGHT = 12;

/** Casas de lujo en las que puede aparecer: suyas, y solo si al guardar estaba en pie y sin la policía detrás. */
export function bedsOf({ estate, place, police }: Pick<SaveGame, 'estate' | 'place' | 'police'>): { id: string; name: string }[] {
  if (place.state !== 'up' || police.warrant > 0 || police.heat >= SOUGHT) return [];
  return LUXURY.filter((home) => estate.owned.some((o) => o.site === home.id));
}

/** Pregunta dónde sigue la partida quien tiene una casa de lujo. Sin respuesta que dar, sigue donde estaba. */
export async function askWhere(home: Asker, save: SaveGame): Promise<string | undefined> {
  const beds = bedsOf(save);
  if (beds.length === 0) return undefined;
  const go = await home.ask({
    text: '¿Dónde quieres aparecer?',
    options: [{ id: HERE, label: 'Donde lo dejaste', kind: 'main' }, ...beds.map(({ id, name }) => ({ id, label: name }))],
  });
  return go === HERE ? undefined : go;
}
