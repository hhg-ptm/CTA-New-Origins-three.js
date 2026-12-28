const WAITS_MS = [600, 2000, 6000];

/** Un corte de la conexión no deja al juego sin gente ni coches: se vuelve a pedir, cada vez más despacio. */
export async function insist(url: string, waits: readonly number[] = WAITS_MS): Promise<Uint8Array<ArrayBuffer>> {
  for (let i = 0; ; i += 1) {
    try {
      const reply = await fetch(url);
      if (!reply.ok) throw new Error(`${reply.status} en ${url}`);
      return new Uint8Array(await reply.arrayBuffer());
    } catch (error) {
      if (i >= waits.length) throw error;
      await new Promise((resolve) => { setTimeout(resolve, waits[i]); });
    }
  }
}

/** Trae un archivo de los que comprime `vite.config.ts` y lo deja descomprimido. */
export async function fetchPacked(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = await insist(url);
  // Hay servidores que ya lo descomprimen por el camino.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
