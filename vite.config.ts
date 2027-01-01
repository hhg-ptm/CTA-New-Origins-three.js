import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error -- el proyecto no lleva los tipos de Node: solo hacen falta aquí.
import * as fs from 'node:fs';
// @ts-expect-error -- ídem.
import { gzipSync } from 'node:zlib';
// @ts-expect-error -- ídem.
import { createHash } from 'node:crypto';
import { pack } from './src/core/pack';
import { packGlb } from './src/core/packGlb';
import { lean } from './src/world/zones/lean';

const gzipped = (bytes: Uint8Array): number => gzipSync(bytes, { level: 6 }).length;

/** Los modelos se publican aligerados y comprimidos: el servidor no comprime los `.glb`. Los abre `src/render/model.ts`. */
function packModels(): Plugin {
  let out = '';
  return {
    name: 'pack-models',
    apply: 'build',
    configResolved(config) { out = `${config.build.outDir}/models`; },
    transformIndexHtml: (html) => html.replace(/(models\/[\w-]+)\.glb/g, '$1.bin').replaceAll('model/gltf-binary', 'application/octet-stream'),
    closeBundle() {
      for (const file of fs.readdirSync(out) as string[]) {
        const path = `${out}/${file}`;
        // El personaje antiguo y su toldo siguen en el repositorio, pero el juego no los usa.
        if (file.endsWith('.glb') && !/^(survivor|shop-awning)/.test(file)) fs.writeFileSync(path.replace('.glb', '.bin'), gzipSync(packGlb(fs.readFileSync(path), gzipped), { level: 9 }));
        fs.rmSync(path);
      }
    },
  };
}

/** El mapa se publica por columnas y comprimido, en su propio archivo: la mitad que como JSON, y no hay que interpretarlo como programa. */
function packMap(): Plugin {
  const files: string[] = [];
  let base = '';
  return {
    name: 'pack-map',
    enforce: 'pre',
    apply: 'build',
    configResolved(config) { base = config.base; },
    buildStart() { files.length = 0; },
    load(id) {
      const name = /(caceres(?:-mapa|-comarca)?)\.json$/.exec(id)?.[1];
      if (!name) return null;
      const data = JSON.parse(fs.readFileSync(id, 'utf8'));
      const source = gzipSync(pack(name === 'caceres' ? lean(data) : data, gzipped), { level: 9 }) as Uint8Array;
      const fileName = `assets/${name}-${createHash('sha256').update(source).digest('hex').slice(0, 8)}.bin`;
      this.emitFile({ type: 'asset', fileName, source });
      files.push(fileName);
      return { code: `import { fetchPacked } from '/src/core/fetchPacked';\nimport { unpack } from '/src/core/pack';\nexport default unpack(await fetchPacked(${JSON.stringify(base + fileName)}));`, moduleType: 'js' };
    },
    // Lo que de otro modo se pediría al final de una cadena de esperas, desde el principio.
    transformIndexHtml: {
      order: 'post',
      handler: (_, { bundle }) => [
        ...files.map((file) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', type: 'application/octet-stream', crossorigin: true, href: base + file } })),
        ...Object.keys(bundle ?? {}).filter((file) => /\/(main|three)-.*\.js$/.test(file)).map((file) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: base + file } })),
      ],
    },
  };
}

/** En las pruebas el mapa se lee del disco: son casi treinta megas y el conversor de Vitest no puede con ellos. */
function readMap(): Plugin {
  return {
    name: 'read-map',
    enforce: 'pre',
    apply: (_, { mode }) => mode === 'test',
    load: (id) => (/caceres\.json$/.test(id) ? { code: `import { readFileSync } from 'node:fs';\nexport default JSON.parse(readFileSync(${JSON.stringify(id)}, 'utf8'));`, moduleType: 'js' } : null),
    transform: { order: 'pre', handler: (code, id) => (/caceres\.json$/.test(id) ? { code, map: null, moduleType: 'js' } : null) },
  };
}

export default defineConfig({
  base: '/CTA-New-Origins-three.js/',
  plugins: [packModels(), packMap(), readMap()],
  // Deja usar el perfilador del navegador desde `tools/gasto.js`.
  server: { headers: { 'Document-Policy': 'js-profiling' } },
  build: {
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        // El motor cambia poco: aparte, el navegador lo guarda de una versión a otra.
        manualChunks: (id: string) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
});
