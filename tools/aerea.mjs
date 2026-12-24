// Recorte de la ortofoto del IGN (PNOA, CC BY 4.0) en coordenadas del juego, para comparar con el mapa.
// node tools/aerea.mjs x0 z0 x1 z1 salida.jpg [metros por píxel]
import { writeFileSync } from 'node:fs';

const [x0, z0, x1, z1, out, px = '0.25'] = process.argv.slice(2);
/** El centro del mapa en UTM 29N; el mismo que calcula build_ciudad.mjs. */
const ZERO = { e: 0, n: 0 };
{
  const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), rad = Math.PI / 180;
  const p = 39.47035 * rad, l = (-6.378 + 9) * rad, ep = e2 / (1 - e2);
  const n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), t = Math.tan(p) ** 2, c = ep * Math.cos(p) ** 2, A = l * Math.cos(p);
  const m = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  ZERO.e = 500000 + 0.9996 * n * (A + ((1 - t + c) * A ** 3) / 6 + ((5 - 18 * t + t * t + 72 * c - 58 * ep) * A ** 5) / 120);
  ZERO.n = 0.9996 * (m + n * Math.tan(p) * ((A * A) / 2 + ((5 - t + 9 * c + 4 * c * c) * A ** 4) / 24 + ((61 - 58 * t + t * t + 600 * c - 330 * ep) * A ** 6) / 720));
}
const [w, h] = [(x1 - x0) / px, (z1 - z0) / px].map(Math.round);
const url = `https://www.ign.es/wms-inspire/pnoa-ma?service=WMS&version=1.3.0&request=GetMap&layers=OI.OrthoimageCoverage&styles=&crs=EPSG:25829&bbox=${ZERO.e + +x0},${ZERO.n - z1},${ZERO.e + +x1},${ZERO.n - z0}&width=${w}&height=${h}&format=image/jpeg`;
const reply = await fetch(url, { headers: { 'user-agent': 'map-build-script/1.0' } });
writeFileSync(out, Buffer.from(await reply.arrayBuffer()));
console.log(reply.status, w, h);
