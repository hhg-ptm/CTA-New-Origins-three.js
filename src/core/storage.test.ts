import { describe, expect, it } from 'vitest';
import { safeStore, type Store } from './storage';

const memory = (): Store => {
  const kept = new Map<string, string>();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) };
};

describe('almacén a prueba de fallos', () => {
  it('usa el del navegador si funciona', () => {
    const real = memory();
    const store = safeStore(() => real);
    store.setItem('a', '1');
    expect(real.getItem('a')).toBe('1');
    store.removeItem('a');
    expect(store.getItem('a')).toBeNull();
  });

  it('si el navegador lo prohíbe, recuerda en memoria', () => {
    const store = safeStore(() => { throw new Error('SecurityError'); });
    expect(store.getItem('a')).toBeNull();
    store.setItem('a', '1');
    expect(store.getItem('a')).toBe('1');
    store.removeItem('a');
    expect(store.getItem('a')).toBeNull();
  });

  it('si está lleno, manda lo último que se guardó', () => {
    const real = memory();
    real.setItem('a', 'viejo');
    const store = safeStore(() => ({ ...real, setItem: () => { throw new Error('QuotaExceededError'); } }));
    store.setItem('a', 'nuevo');
    expect(store.getItem('a')).toBe('nuevo');
  });
});
