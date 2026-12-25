import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error -- el proyecto no lleva los tipos de Node: solo hacen falta aquí.
import * as fs from 'node:fs';
// @ts-expect-error -- ídem.
import { gzipSync } from 'node:zlib';

/** Los modelos se publican comprimidos: el servidor no comprime los `.glb`. Los abre `src/render/model.ts`. */
function packModels(): Plugin {
  let out = '';
  return {
    name: 'pack-models',
    apply: 'build',
    configResolved(config) { out = `${config.build.outDir}/models`; },
    transformIndexHtml: (html) => html.replace(/(models\/[\w-]+)\.glb/g, '$1.bin').replaceAll('model/gltf-binary', 'application/octet-stream'),
    closeBundle() {
      for (const file of fs.readdirSync(out) as string[]) {
        // El personaje antiguo y su toldo siguen en el repositorio, pero el juego no los usa.
        if (/^(survivor|shop-awning)/.test(file)) fs.rmSync(`${out}/${file}`);
        else if (!file.endsWith('.glb')) continue;
        else {
        fs.writeFileSync(`${out}/${file.replace('.glb', '.bin')}`, gzipSync(fs.readFileSync(`${out}/${file}`), { level: 9 }));
        fs.rmSync(`${out}/${file}`);
        }
      }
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
  plugins: [packModels(), readMap()],
  // Deja usar el perfilador del navegador desde `tools/gasto.js`.
  server: { headers: { 'Document-Policy': 'js-profiling' } },
  build: {
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        // El motor y el mapa cambian poco: aparte, el navegador los guarda de una versión a otra.
        manualChunks: (id: string) => (id.includes('node_modules/three') ? 'three' : id.includes('/zones/caceres') && id.endsWith('.json') ? 'ciudad' : undefined),
      },
    },
  },
});
