import type { Store } from '../core/storage';
import { LocalSlot } from '../save/slot';
import type { Accounts, Doorway, Vault } from './talk';

const KNOWN = 'cta-cuenta';
/** Quién tenía la sesión abierta aquí. Se sabe sin traer Firebase: a quien nunca ha entrado no se le descarga. */
export const knownPlayer = (store: Store): string | null => store.getItem(KNOWN);

let coming: Promise<Accounts> | null = null;
/** Si falla la descarga se olvida, para poder reintentarla. */
const load = (): Promise<Accounts> => coming ??= import('./google').then((m) => m.accounts).catch((error: unknown) => {
  coming = null;
  throw error;
});

function localVault(store: Store, id: string): Vault {
  const slot = new LocalSlot(store, id);
  return {
    read: () => slot.read(), previous: () => slot.previous(), backUp: () => slot.backUp(), setAside: () => slot.setAside(), startOver: () => slot.startOver(),
    play: (save) => ({ as: 'account', save, shelf: slot, uplink: null }),
    leave: async () => true,
    forget: () => slot.clear(),
    erase: async () => slot.clear(),
  };
}

export const doorway = (store: Store, straight: boolean): Doorway => ({
  load, straight, open: async ({ id }) => localVault(store, id),
  known: { get: () => knownPlayer(store), set: (id) => (id === null ? store.removeItem(KNOWN) : store.setItem(KNOWN, id)) },
  reload: () => location.reload(),
});
