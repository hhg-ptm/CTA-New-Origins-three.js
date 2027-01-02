import { afterEach, describe, expect, it, vi } from 'vitest';
import { Printer } from './printer';

const canvas = (): HTMLCanvasElement => ({ toBlob: (done: (file: Blob) => void) => done(new Blob(['directo'])) }) as unknown as HTMLCanvasElement;

describe('Printer', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sin hilos, usa toBlob', async () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    const got: string[] = [];
    const printer = new Printer((id) => got.push(id));
    await printer.print('a', canvas());
    expect(got).toEqual(['a']);
  });

  it('si el hilo falla a la primera, sigue con toBlob y no pierde ninguna', async () => {
    vi.stubGlobal('OffscreenCanvas', class {});
    vi.stubGlobal('createImageBitmap', async () => ({}));
    let closed = 0;
    vi.stubGlobal('Worker', class { onerror: (() => void) | null = null; postMessage(): void { this.onerror?.(); } terminate(): void { closed += 1; } });
    const got: string[] = [];
    const printer = new Printer((id) => got.push(id));
    await printer.print('a', canvas());
    await printer.print('b', canvas());
    expect(got).toEqual(['a', 'b']);
    expect(closed).toBe(1);
  });

  it('con el hilo en marcha, cada archivo llega con su nombre y se cierra al acabar', async () => {
    vi.stubGlobal('OffscreenCanvas', class {});
    vi.stubGlobal('createImageBitmap', async () => ({}));
    let closed = 0;
    vi.stubGlobal('Worker', class {
      onmessage: ((e: unknown) => void) | null = null;
      postMessage({ id }: { id: string }): void { setTimeout(() => this.onmessage?.({ data: { id, file: new Blob([id]) } }), 5); }
      terminate(): void { closed += 1; }
    });
    const got: string[] = [];
    const printer = new Printer((id) => got.push(id));
    for (const id of ['a', 'b', 'c']) await printer.print(id, canvas());
    await printer.close();
    expect(got).toEqual(['a', 'b', 'c']);
    expect(closed).toBe(1);
  });
});
