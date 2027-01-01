// Junta imágenes a la mitad de tamaño, de dos en dos. node mosaico.mjs <salida.png> <imagen>...
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const list = process.argv.slice(3).map((f) => PNG.sync.read(readFileSync(f)));
const [w, h] = [list[0].width >> 1, list[0].height >> 1];
const out = new PNG({ width: w * 2, height: h * Math.ceil(list.length / 2) });
list.forEach((image, n) => {
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const [from, to] = [(y * 2 * image.width + x * 2) * 4, ((y + (n >> 1) * h) * w * 2 + x + (n % 2) * w) * 4];
    image.data.copy(out.data, to, from, from + 4);
  }
});
writeFileSync(process.argv[2], PNG.sync.write(out));
