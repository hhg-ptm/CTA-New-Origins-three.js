/** Cotas del terreno escritas en letras: la diferencia, en centímetros, con lo que harían pensar sus vecinas. Lo que no cabe en una letra va detrás de `~`. */

const guess = (cm: Int32Array, k: number, nx: number): number => {
  const i = k % nx;
  return i && k >= nx ? cm[k - 1]! + cm[k - nx]! - cm[k - nx - 1]! : i ? cm[k - 1]! : k ? cm[k - nx]! : 0;
};

/** Cotas en centímetros. */
export function readRelief(text: string, nx: number, nz: number): Int32Array {
  const cm = new Int32Array(nx * nz);
  let at = 0;
  for (let k = 0; k < cm.length; k += 1) {
    let d = text.charCodeAt(at) - 80;
    at += 1;
    if (d === 46) {
      const end = text.indexOf(';', at);
      d = Number(text.slice(at, end));
      at = end + 1;
    }
    cm[k] = d + guess(cm, k, nx);
  }
  return cm;
}

/** Igual que en `tools/build_ciudad.mjs`: de la «#» a la «}», sin la barra invertida, que en JSON ocuparía dos. */
export function writeRelief(cm: Int32Array, nx: number): string {
  const text: string[] = [];
  for (let k = 0; k < cm.length; k += 1) {
    const d = cm[k]! - guess(cm, k, nx);
    text.push(d >= -45 && d <= 44 && d !== 12 ? String.fromCharCode(80 + d) : `~${d};`);
  }
  return text.join('');
}
