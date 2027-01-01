/** Cotas del terreno escritas en letras: la diferencia, en centímetros, con lo que harían pensar sus vecinas. Lo que no cabe en una letra va detrás de `~`. */

const guess = (cm: Int32Array, k: number, nx: number): number => {
  const i = k % nx;
  return i && k >= nx ? cm[k - 1]! + cm[k - nx]! - cm[k - nx - 1]! : i ? cm[k - 1]! : k ? cm[k - nx]! : 0;
};

/** Primera letra de los relieves escritos con `foresee`: no puede ser una diferencia. */
const FINE = '!';

/**
 * Lo que harían pensar diez vecinas en vez de tres: la recta que mejor sigue el relieve de Cáceres, en
 * partes de 1024. Acierta más y el mapa publicado ocupa menos; en los bordes vale la cuenta corta.
 */
const foresee = (cm: Int32Array, k: number, nx: number): number => {
  const i = k % nx;
  if (i < 3 || i >= nx - 2 || k < nx * 3) return guess(cm, k, nx);
  const [up, top] = [k - nx, k - 2 * nx];
  const w = cm[k - 1]!;
  return w + ((653 * (cm[up]! - w) - 344 * (cm[up - 1]! - w) + 316 * (cm[up + 1]! - w) - 131 * (cm[k - 2]! - w) - 230 * (cm[top]! - w)
    + 116 * (cm[top - 1]! - w) - 198 * (cm[top + 1]! - w) - 55 * (cm[up - 2]! - w) + 59 * (cm[up + 2]! - w) + 512) >> 10);
};

/** Cotas en centímetros. */
export function readRelief(text: string, nx: number, nz: number): Int32Array {
  const cm = new Int32Array(nx * nz);
  const fine = text[0] === FINE;
  let at = fine ? 1 : 0;
  for (let k = 0; k < cm.length; k += 1) {
    let d = text.charCodeAt(at) - 80;
    at += 1;
    if (d === 46) {
      const end = text.indexOf(';', at);
      d = Number(text.slice(at, end));
      at = end + 1;
    }
    cm[k] = d + (fine ? foresee(cm, k, nx) : guess(cm, k, nx));
  }
  return cm;
}

/** Igual que en `tools/build_ciudad.mjs`: de la «#» a la «}», sin la barra invertida, que en JSON ocuparía dos. */
export function writeRelief(cm: Int32Array, nx: number, fine = false): string {
  const text: string[] = fine ? [FINE] : [];
  for (let k = 0; k < cm.length; k += 1) {
    const d = cm[k]! - (fine ? foresee(cm, k, nx) : guess(cm, k, nx));
    text.push(d >= -45 && d <= 44 && d !== 12 ? String.fromCharCode(80 + d) : `~${d};`);
  }
  return text.join('');
}
