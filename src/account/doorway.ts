import type { Store } from '../core/storage';
import { LocalSlot } from '../save/slot';
import type { Accounts, Doorway } from './talk';
import { localVault, openVault } from './vault';

const KNOWN = 'cta-cuenta';
/** Quién tenía la sesión abierta aquí. Se sabe sin traer Firebase: a quien nunca ha entrado no se le descarga. */
export const knownPlayer = (store: Store): string | null => store.getItem(KNOWN);

let coming: Promise<Accounts> | null = null;
/** Si falla la descarga se olvida, para poder reintentarla. */
const load = (): Promise<Accounts> => coming ??= import('./google').then((m) => m.accounts).catch((error: unknown) => {
  coming = null;
  throw error;
});

export const doorway = (store: Store, straight: boolean): Doorway => ({
  load, straight, open: async ({ id }) => openVault(new LocalSlot(store, id), (await import('./shelves')).shelvesOf(id)),
  openHere: ({ id }) => localVault(new LocalSlot(store, id)),
  known: { get: () => knownPlayer(store), set: (id) => (id === null ? store.removeItem(KNOWN) : store.setItem(KNOWN, id)) },
  reload: () => location.reload(),
});
