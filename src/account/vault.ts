import { readSave, type Reading, type SaveGame } from '../save/format';
import type { Who } from '../save/greet';
import type { LocalSlot } from '../save/slot';
import { Cloud, type Remote } from '../save/uplink';
import type { Vault } from './talk';

export interface CloudSave {
  text: string;
  rev: number;
  /** Quién la escribió. */
  session?: string;
}
/** `copias`, la partida anterior; `rotas`, la última que no se pudo abrir. */
export type Spare = 'copias' | 'rotas';
/** Las partidas de un jugador en la nube. */
export interface Shelves extends Remote {
  read(): Promise<CloudSave | null>;
  readSpare(what: Spare): Promise<string | null>;
  writeSpare(what: Spare, text: string): Promise<void>;
  erase(): Promise<void>;
}

const opened = (text: string | null): Reading | null => (text === null ? null : readSave(text));
const good = (text: string | null): SaveGame | null => {
  const reading = opened(text);
  return reading?.ok ? reading.save : null;
};

/** Solo lo de este navegador, cuando la nube no contesta o no admite partidas. La próxima vez que se pueda, se junta y se sube. */
export function localVault(slot: LocalSlot, newId: () => string = () => crypto.randomUUID()): Vault {
  return {
    clash: () => null,
    pick() {},
    read: () => slot.read(),
    previous: () => slot.previous(),
    backUp: () => slot.backUp(),
    setAside: () => slot.setAside(),
    startOver: () => slot.startOver(),
    play(save): Who {
      slot.claim(newId());
      return { as: 'account', save, shelf: slot, uplink: null };
    },
    leave: () => Promise.resolve(!slot.cloud.dirty),
    forget: () => slot.clear(),
    erase: () => Promise.reject(Object.assign(new Error('sin nube'), { code: 'unavailable' })),
  };
}

/** Junta lo de la nube con lo de este navegador, que puede tener algo que no llegó a subir. */
export async function openVault(slot: LocalSlot, shelves: Shelves, newId: () => string = () => crypto.randomUUID()): Promise<Vault> {
  const there = await shelves.read();
  const { rev: base, dirty } = slot.cloud;
  const rev = there?.rev ?? 0;
  const here = dirty ? good(slot.text) : null;
  // Si lo último de la nube lo subió esta misma copia al cerrarse, lo de aquí es lo mismo o más nuevo: no hay dos partidas.
  const same = !there || there.rev === base || (there.session !== undefined && there.session === slot.owner);
  let clash = here && there && !same ? good(there.text) : null;
  /** La que se sigue, si está pendiente de subir, y la otra si había dos. */
  let text = here && same ? slot.text : there?.text ?? null;
  let waiting = here !== null && text === slot.text;
  let other: string | null = null;
  // La copia solo hace falta si la partida no se abre; si aquí quedó algo sin subir, es más nuevo que ella.
  const reading = opened(text);
  let before = reading && !reading.ok ? (here ? slot.text : await shelves.readSpare('copias')) : null;

  const spare = async (): Promise<void> => {
    const keep = other ?? text;
    if (good(keep)) {
      await shelves.writeSpare('copias', keep!);
      before = keep;
    }
  };
  return {
    clash: () => (clash && here ? { here, there: clash } : null),
    pick(which) {
      const [mine, cloud] = [slot.text, there!.text];
      waiting = which === 'here';
      [text, other] = waiting ? [mine, cloud] : [cloud, mine];
      clash = null;
    },
    read: () => opened(text),
    previous: () => opened(before),
    backUp: spare,
    async setAside() {
      if (text !== null) await shelves.writeSpare('rotas', text);
    },
    startOver: spare,
    play(save): Who {
      const session = newId();
      slot.claim(session);
      if (save !== null && waiting) slot.rebase(rev);
      else slot.adopt(save !== null && good(text) ? text : null, rev);
      const uplink = new Cloud({ remote: shelves, session, rev, synced: (sent, at) => slot.synced(sent, at), now: () => Date.now() });
      return { as: 'account', save, shelf: slot, uplink };
    },
    async leave() {
      if ((waiting && text !== null) || other !== null) {
        try {
          if (waiting) await shelves.write(text!, rev + 1, newId());
          if (other !== null) await shelves.writeSpare('copias', other);
        } catch {
          return false;
        }
      }
      slot.clear();
      return true;
    },
    forget: () => slot.clear(),
    async erase() {
      await shelves.erase();
      slot.clear();
    },
  };
}
