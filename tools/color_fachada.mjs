/**
 * Color de la fachada en una foto reducida de `tools/fachadas.mjs`: se apartan el cielo, los árboles, la calzada y
 * los huecos, y de lo que queda manda el tono que más ocupa. Se devuelve su puesto en la carta del juego.
 */
const [W, H] = [96, 72];
/** La misma carta que `FACADES`, en `src/world/flats.ts`. */
export const CARD = { white: 0, cream: 1, sand: 2, yellow: 3, ochre: 4, salmon: 5, brick: 6, brown: 7, grey: 8, tan: 9 };
export const TINTS = [0xf1ede4, 0xe9dfc8, 0xd9c6a0, 0xe6cd86, 0xd0a262, 0xd9a583, 0xb4623f, 0x8e5a45, 0xb9b5ac, 0xc4a784];
const lab = ([r, g, b]) => {
  const l = [r, g, b].map((v) => (v / 255 > 0.04045 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [x, y, z] = [f((0.4124 * l[0] + 0.3576 * l[1] + 0.1805 * l[2]) / 0.9505), f(0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]), f((0.0193 * l[0] + 0.1192 * l[1] + 0.9505 * l[2]) / 1.089)];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
/** Familia de un punto de pared, o −1 si es otra cosa. */
function family([l, a, b], [r, g, blue]) {
  const chroma = Math.hypot(a, b);
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  if (l < 34 || (a < -5 && b > 9) || (a < -9)) return -1;
  // Una pared blanca a la sombra tira a azul; un coche o un toldo azules, mucho más.
  if (chroma < 6.5 || (b < 2 && chroma < 13)) return l > 63 ? CARD.white : l > 46 ? CARD.grey : -1;
  if (b < 2 || r < blue) return -1;
  if (hue > 78) return chroma < 15 ? CARD.cream : chroma < 26 ? CARD.sand : CARD.yellow;
  if (hue > 62) return chroma < 14 ? CARD.cream : chroma < 24 ? (l > 66 ? CARD.sand : CARD.tan) : CARD.ochre;
  if (chroma > 26) return l < 68 || chroma > 33 ? CARD.brick : CARD.salmon;
  return l < 48 ? CARD.brown : chroma < 13 ? CARD.tan : CARD.salmon;
}

export function wallColor(px) {
  const at = (x, y) => { const k = (y * W + x) * 3; return [px[k], px[k + 1], px[k + 2]]; };
  // Una hoja escaneada, no una foto.
  if ([[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3]].every(([x, y]) => at(x, y).every((v) => v > 244))) return null;
  const sky = new Uint8Array(W * H);
  for (let x = 0; x < W; x += 1) for (let y = 0; y < H * 0.75; y += 1) {
    const [r, , b] = at(x, y);
    const [pr, , pb] = at(x, Math.max(0, y - 1));
    // El cielo cambia poco a poco; donde da un salto empieza el tejado.
    if (!(b >= r - 6 && b > 100) || Math.abs(r - pr) + Math.abs(b - pb) > 38) break;
    sky[y * W + x] = 1;
  }
  const votes = new Float64Array(TINTS.length);
  let all = 0;
  for (let y = 8; y < H * 0.7; y += 1) for (let x = 6; x < W - 6; x += 1) {
    if (sky[y * W + x]) continue;
    const c = at(x, y);
    const f = family(lab(c), c);
    if (f < 0) continue;
    // Lo del centro pesa más: la finca es la que se encuadra. Y un color vivo, más que el gris de persianas y aceras.
    const weight = (1.5 - Math.abs(x - W / 2) / (W / 2)) * (f === CARD.brick || f === CARD.yellow || f === CARD.ochre ? 1.5 : f === CARD.grey ? 0.55 : f === CARD.white ? 0.8 : 1);
    votes[f] += weight; all += weight;
  }
  if (all < 300) return null;
  // Tonos vecinos se suman a la mitad: una pared crema da también puntos blancos y arena.
  const KIN = [[0, 1], [1, 2], [2, 3], [3, 4], [6, 7], [6, 5], [2, 9]];
  const score = votes.slice();
  for (const [m, n] of KIN) { score[m] += votes[n] * 0.35; score[n] += votes[m] * 0.35; }
  const index = score.indexOf(Math.max(...score));
  return { index, tint: TINTS[index], share: votes[index] / all };
}
