import { mulberry32 } from '../core/rng';

export const PUFFS_PX = 512;
const SIDE = PUFFS_PX;

/** Ruido que se repite sin costuras: en rojo, los bultos grandes de las nubes; en verde, el rizo de los bordes. */
export function paintPuffs(): Uint8Array<ArrayBuffer> {
  const rnd = mulberry32(8123);
  /** Bolas: 1 en el centro de cada una y 0 lejos. Amontonadas dan el perfil de coliflor. */
  const balls = (cells: number): Float32Array => {
    const at = Float32Array.from({ length: cells * cells * 2 }, () => rnd());
    const out = new Float32Array(SIDE * SIDE);
    for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) {
      const [u, v] = [(x / SIDE) * cells, (y / SIDE) * cells];
      const [cu, cv] = [Math.floor(u), Math.floor(v)];
      let near = 9;
      for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) {
        const k = (((cv + j + cells) % cells) * cells + ((cu + i + cells) % cells)) * 2;
        const [dx, dy] = [cu + i + at[k]! - u, cv + j + at[k + 1]! - v];
        near = Math.min(near, dx * dx + dy * dy);
      }
      out[y * SIDE + x] = Math.max(0, 1 - Math.sqrt(near));
    }
    return out;
  };
  const smooth = (cells: number): Float32Array => {
    const at = Float32Array.from({ length: cells * cells }, () => rnd());
    const out = new Float32Array(SIDE * SIDE);
    for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) {
      const [u, v] = [(x / SIDE) * cells, (y / SIDE) * cells];
      const [cu, cv] = [Math.floor(u), Math.floor(v)];
      const [fu, fv] = [u - cu, v - cv].map((f) => f * f * f * (f * (f * 6 - 15) + 10)) as [number, number];
      const corner = (i: number, j: number): number => at[((cv + j) % cells) * cells + ((cu + i) % cells)]!;
      out[y * SIDE + x] = (corner(0, 0) * (1 - fu) + corner(1, 0) * fu) * (1 - fv) + (corner(0, 1) * (1 - fu) + corner(1, 1) * fu) * fv;
    }
    return out;
  };
  const mix = (parts: readonly (readonly [Float32Array, number])[]): Float32Array => {
    const out = new Float32Array(SIDE * SIDE);
    for (const [part, weight] of parts) for (let i = 0; i < out.length; i += 1) out[i]! += part[i]! * weight;
    // De 0 a 1 según cuánto hay por debajo: así el corte dice qué parte del cielo se cubre.
    const order = Float32Array.from(out).sort();
    const [lo, hi] = [order[Math.floor(out.length * 0.002)]!, order[Math.floor(out.length * 0.998)]!];
    return out.map((v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo))));
  };
  const big = mix([[smooth(5), 0.5], [smooth(11), 0.3], [balls(9), 0.42], [balls(19), 0.24], [balls(41), 0.12]]);
  const curl = mix([[balls(13), 0.5], [balls(29), 0.3], [balls(61), 0.2]]);
  const data = new Uint8Array(SIDE * SIDE * 4);
  for (let i = 0; i < SIDE * SIDE; i += 1) data.set([big[i]! * 255, curl[i]! * 255, 0, 255], i * 4);
  return data;
}
