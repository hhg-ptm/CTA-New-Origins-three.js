/** Trae un archivo de los que comprime `vite.config.ts` y lo deja descomprimido. */
export async function fetchPacked(url: string): Promise<Uint8Array> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${reply.status} en ${url}`);
  const bytes = new Uint8Array(await reply.arrayBuffer());
  // Hay servidores que ya lo descomprimen por el camino.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
