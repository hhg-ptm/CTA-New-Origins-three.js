import type { Asker } from '../ui/home';

/** Con quién se juega esta vez. */
export type Who = { as: 'guest' };

/** Progreso que antes se guardaba en el navegador sin cuenta: quien entra sin ella no hereda nada. */
const OLD_PROGRESS = ['cta-historia', 'cta-rincones', 'cta-rincones-memoria', 'cta-creativo'] as const;

export function forgetOldProgress(kept: Pick<Storage, 'removeItem'>): void {
  for (const key of OLD_PROGRESS) kept.removeItem(key);
}

/** La conversación del principio. */
export async function greet(home: Asker): Promise<Who> {
  await home.ask({
    options: [{ id: 'guest', label: 'Jugar sin cuenta', kind: 'main' }],
    small: 'Sin cuenta se empieza siempre de cero y no se guarda la partida.',
  });
  return { as: 'guest' };
}
