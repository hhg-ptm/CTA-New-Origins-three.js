import type { Asker, HomeOption } from '../ui/home';
import type { Reading, SaveGame } from './format';
import type { Shelf, Uplink } from './keeper';

/** Con quién se juega esta vez; con cuenta, la partida que se sigue, o nada si empieza una. */
export type Who = { as: 'guest' } | { as: 'account'; save: SaveGame | null; /** Casa en la que quiere aparecer. */ wake?: string | undefined; shelf: Shelf; uplink: Uplink | null };

/** Progreso que antes se guardaba en el navegador sin cuenta: quien entra sin ella no hereda nada. */
const OLD_PROGRESS = ['cta-historia', 'cta-rincones', 'cta-rincones-memoria', 'cta-creativo'] as const;

export function forgetOldProgress(kept: Pick<Storage, 'removeItem'>): void {
  for (const key of OLD_PROGRESS) kept.removeItem(key);
}

export const GUEST: HomeOption = { id: 'guest', label: 'Jugar sin cuenta' };
export const GUEST_NOTE = 'Sin cuenta se empieza siempre de cero y no se guarda la partida.';

/** Las partidas de una cuenta, estén donde estén. */
export interface Saves {
  read(): Reading | null;
  previous(): Reading | null;
  backUp(): void | Promise<void>;
  setAside(): void | Promise<void>;
  startOver(): void | Promise<void>;
}

/** «1.240 € · 1 de enero, 20:31». */
export function describe({ money, at }: Pick<SaveGame, 'money' | 'at'>): string {
  const when = new Date(at);
  return `${money.toLocaleString('es-ES')} € · ${when.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}, ${when.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
}

const READYING = 'Preparando tu partida…';

const WHY = {
  broken: 'Tu última partida está dañada y no se puede abrir. No se ha borrado.',
  newer: 'Tu partida es de una versión más nueva del juego que la que tienes abierta. Recarga la página para actualizarlo. No se ha borrado.',
} as const;

export type Chosen = { go: 'play'; save: SaveGame | null } | { go: 'guest' } | { go: string };

/** Qué hacer con las partidas de la cuenta. `more`, las opciones de la cuenta, que atiende quien llama. */
export async function chooseGame(home: Asker, saves: Saves, more: readonly HomeOption[] = [], hello = '', trouble = ''): Promise<Chosen> {
  let wrong: string | undefined = trouble || undefined;
  for (;;) {
    const last = saves.read();
    if (!last) {
      const go = await home.ask({ wrong, text: hello || undefined, options: [{ id: 'new', label: 'Empezar a jugar', kind: 'main' }, ...more], small: 'La partida se guarda sola.' });
      if (go === 'new') return { go: 'play', save: null };
      return { go };
    }
    if (last.ok) {
      const go = await home.ask({
        wrong,
        text: [hello, `Última partida: ${describe(last.save)}.`].filter(Boolean).join(' '),
        options: [{ id: 'continue', label: 'Continuar', kind: 'main' }, { id: 'new', label: 'Partida nueva' }, ...more],
      });
      if (go === 'continue') {
        home.wait(READYING);
        await saves.backUp();
        return { go: 'play', save: last.save };
      }
      if (go !== 'new') return { go };
      wrong = undefined;
      const sure = await home.ask({
        text: '¿Empezar otra partida? La que tienes se guarda como copia anterior y la nueva ocupa su lugar.',
        options: [{ id: 'no', label: 'No, volver', kind: 'main' }, { id: 'yes', label: 'Sí, empezar de cero', kind: 'danger' }],
      });
      if (sure !== 'yes') continue;
      home.wait(READYING);
      await saves.startOver();
      return { go: 'play', save: null };
    }
    const before = saves.previous();
    const go = await home.ask({
      wrong: WHY[last.why],
      options: [
        ...(last.why === 'newer' ? [{ id: 'reload', label: 'Recargar', kind: 'main' } as const] : []),
        ...(last.why === 'broken' && before?.ok ? [{ id: 'before', label: `Usar la copia anterior (${describe(before.save)})`, kind: 'main' } as const] : []),
        ...(last.why === 'broken' ? [{ id: 'new', label: 'Partida nueva' }] : []), ...more,
      ],
    });
    if (go === 'before' && before?.ok) {
      home.wait(READYING);
      await saves.setAside();
      return { go: 'play', save: before.save };
    }
    if (go === 'new') {
      home.wait(READYING);
      await saves.setAside();
      return { go: 'play', save: null };
    }
    return { go };
  }
}

/** La conversación del principio, sin cuentas. */
export async function greet(home: Asker): Promise<Who> {
  await home.ask({ options: [{ ...GUEST, kind: 'main' }], small: GUEST_NOTE });
  return { as: 'guest' };
}
