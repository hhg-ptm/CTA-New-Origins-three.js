// Dibuja en rojo lo que cambia entre dos imágenes. node ver.mjs <antes.png> <ahora.png> <salida.png>
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const [a, b] = [process.argv[2], process.argv[3]].map((f) => PNG.sync.read(readFileSync(f)));
const out = new PNG({ width: a.width, height: a.height });
for (let i = 0; i < a.data.length; i += 4) {
  const gap = Math.max(...[0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c])));
  const grey = (b.data[i] + b.data[i + 1] + b.data[i + 2]) / 6;
  out.data.set(gap > 8 ? [255, 0, 0, 255] : gap ? [255, 190, 0, 255] : [grey, grey, grey, 255], i);
}
writeFileSync(process.argv[4], PNG.sync.write(out));
