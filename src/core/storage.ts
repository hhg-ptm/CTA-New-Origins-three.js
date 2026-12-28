/** Lo que se usa del almacén del navegador. */
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Almacén que no falla nunca. El del navegador lanza un error al tocarlo en ventanas privadas, dentro de
 * un marco de otra web o si está lleno: entonces se recuerda en memoria, hasta cerrar la pestaña.
 */
export function safeStore(open: () => Store | null | undefined): Store {
  const kept = new Map<string, string | null>();
  let real: Store | null = null;
  try {
    real = open() ?? null;
  } catch {
    real = null;
  }
  return {
    getItem(key) {
      if (kept.has(key)) return kept.get(key) ?? null;
      try {
        return real?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        if (!real) throw new Error('sin almacén');
        real.setItem(key, value);
        kept.delete(key);
      } catch {
        kept.set(key, value);
      }
    },
    removeItem(key) {
      kept.delete(key);
      try {
        real?.removeItem(key);
      } catch {
        kept.set(key, null);
      }
    },
  };
}

export const store: Store = safeStore(() => globalThis.localStorage);
