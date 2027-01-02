import { describe, expect, it } from 'vitest';
import { closing, PARTING_BYTES, partingFetch } from './parting';

describe('enviar al cerrar la página', () => {
  const run = (url: string, body: string, hidden: boolean): boolean | undefined => {
    let seen: RequestInit | undefined;
    void partingFetch(async (_to, init) => { seen = init; return new Response(); }, () => hidden, /nube/)(url, { method: 'POST', body });
    return seen?.keepalive;
  };

  it('sabe que se va desde pagehide, y que ha vuelto', () => {
    const page = new EventTarget();
    const leaving = closing(page, () => false);
    expect(leaving()).toBe(false);
    page.dispatchEvent(new Event('pagehide'));
    expect(leaving()).toBe(true);
    page.dispatchEvent(new Event('pageshow'));
    expect(leaving()).toBe(false);
  });

  it('solo lo que va a la nube, con la página oculta y si cabe', () => {
    expect(run('https://nube/x', 'hola', true)).toBe(true);
    expect(run('https://nube/x', 'hola', false)).toBeUndefined();
    expect(run('https://otro/x', 'hola', true)).toBeUndefined();
    expect(run('https://nube/x', 'a'.repeat(PARTING_BYTES + 1), true)).toBeUndefined();
    // Cuenta bytes, no letras.
    expect(run('https://nube/x', 'ñ'.repeat(PARTING_BYTES / 2 + 1), true)).toBeUndefined();
  });
});
