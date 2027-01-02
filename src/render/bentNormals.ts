/**
 * Normales de lo abollado, sobre `normal`. Da lo mismo, bit a bit, que recalcular la malla entera con `computeVertexNormals`
 * y devolver las de fábrica a lo que no se ha movido, pero solo pasa por los triángulos que tocan algo movido. Corre una vez
 * por golpe, casi siempre sin optimizar aún por el navegador: por eso no agrupa variables en listas, que ahí salen caras.
 */
export function bendNormals(at: ArrayLike<number>, rest: ArrayLike<number>, factory: Float32Array, index: ArrayLike<number>, normal: Float32Array): void {
  const count = rest.length / 3;
  const moved = new Uint8Array(count);
  normal.set(factory);
  for (let i = 0, k = 0; i < count; i += 1, k += 3) {
    if (at[k] === rest[k] && at[k + 1] === rest[k + 1] && at[k + 2] === rest[k + 2]) continue;
    moved[i] = 1;
    normal[k] = normal[k + 1] = normal[k + 2] = 0;
  }
  for (let t = 0; t < index.length; t += 3) {
    const i = index[t]!;
    const j = index[t + 1]!;
    const l = index[t + 2]!;
    if (!moved[i] && !moved[j] && !moved[l]) continue;
    const a = i * 3;
    const b = j * 3;
    const c = l * 3;
    const bx = at[b]!;
    const by = at[b + 1]!;
    const bz = at[b + 2]!;
    const ux = at[c]! - bx;
    const uy = at[c + 1]! - by;
    const uz = at[c + 2]! - bz;
    const vx = at[a]! - bx;
    const vy = at[a + 1]! - by;
    const vz = at[a + 2]! - bz;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    if (moved[i]) { normal[a]! += x; normal[a + 1]! += y; normal[a + 2]! += z; }
    if (moved[j]) { normal[b]! += x; normal[b + 1]! += y; normal[b + 2]! += z; }
    if (moved[l]) { normal[c]! += x; normal[c + 1]! += y; normal[c + 2]! += z; }
  }
  for (let i = 0, k = 0; i < count; i += 1, k += 3) {
    if (moved[i]) {
      const x = normal[k]!;
      const y = normal[k + 1]!;
      const z = normal[k + 2]!;
      const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      normal[k] = x * scale;
      normal[k + 1] = y * scale;
      normal[k + 2] = z * scale;
    }
  }
}
