/**
 * Empaqueta datos por columnas: de una lista de fichas iguales salen todos los `x` seguidos, luego
 * todos los `z`… con los números en enteros. Comprimido ocupa mucho menos que el JSON y se abre antes.
 * `pack` se usa al compilar (`vite.config.ts`); `unpack`, en el navegador.
 */

/** Columna de números: `n` valores con `d` decimales, restando el de `lag` puestos antes, en `w` planos de un byte desde `at`. */
interface Numbers { t: 'n'; n: number; d: number; lag: number; w: number; at: number }
type Column =
  | Numbers
  /** Valores sueltos tal cual, y cuál toca en cada puesto. */
  | { t: 'v'; all: unknown[]; of: Numbers | null }
  /** Fichas: las claves en su orden, con quién las lleva si no son todas. */
  | { t: 'o'; n: number; keys: [name: string, has: Numbers | null, values: Column][] }
  /** Listas cortas del mismo largo: una columna por puesto. */
  | { t: 't'; n: number; cols: Column[] }
  /** Listas de largo variable, seguidas. */
  | { t: 'l'; size: Numbers; items: Column };

const POWERS = [1, 10, 100, 1000, 10000, 100000, 1000000];
const MAX_TUPLE = 8;

/** Lee lo que escribió `pack`. */
export function unpack(bytes: Uint8Array): unknown {
  const head = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
  const root = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + head))) as Column;
  return readColumn(bytes.subarray(4 + head), root)[0];
}

function readNumbers(body: Uint8Array, { n, d, lag, w, at }: Numbers): number[] {
  const out = new Array<number>(n);
  const scale = POWERS[d]!;
  const ints = new Int32Array(n);
  for (let i = 0; i < n; i += 1) {
    let q = 0;
    for (let k = 0, from = at + i; k < w; k += 1, from += n) q |= body[from]! << (8 * k);
    // El signo va en el bit de abajo.
    const v = (q >>> 1) ^ -(q & 1);
    ints[i] = lag && i >= lag ? v + ints[i - lag]! : v;
    out[i] = d ? ints[i]! / scale : ints[i]!;
  }
  return out;
}

function readColumn(body: Uint8Array, column: Column): unknown[] {
  if (column.t === 'n') return readNumbers(body, column);
  if (column.t === 'v') return column.of ? readNumbers(body, column.of).map((i) => column.all[i]) : [column.all[0]];
  if (column.t === 'o') {
    const out: Record<string, unknown>[] = Array.from({ length: column.n }, () => ({}));
    for (const [name, has, values] of column.keys) {
      const list = readColumn(body, values);
      const yes = has && readNumbers(body, has);
      let next = 0;
      for (let i = 0; i < out.length; i += 1) if (!yes || yes[i]) out[i]![name] = list[next++];
    }
    return out;
  }
  if (column.t === 't') {
    const cols = column.cols.map((c) => readColumn(body, c));
    return Array.from({ length: column.n }, (_, i) => cols.map((c) => c[i]));
  }
  const items = readColumn(body, column.items);
  let from = 0;
  return readNumbers(body, column.size).map((n) => items.slice(from, from += n));
}

/** Escribe un valor de JSON. `size` dice cuánto ocupa un trozo ya comprimido, para elegir la forma más corta de cada columna. */
export function pack(value: unknown, size: (bytes: Uint8Array) => number): Uint8Array {
  const parts: Uint8Array[] = [];
  let length = 0;

  const numbers = (list: readonly number[], d: number): Numbers => {
    const ints = list.map((v) => Math.round(v * POWERS[d]!));
    let best: { bytes: Uint8Array; lag: number; w: number; cost: number } | null = null;
    for (const lag of [0, 1, 2, 4]) {
      const coded = ints.map((v, i) => { const q = lag && i >= lag ? v - ints[i - lag]! : v; return q < 0 ? -2 * q - 1 : 2 * q; });
      const most = coded.reduce((a, b) => Math.max(a, b), 0);
      if (most > 0x7fffffff) continue;
      const w = most > 0xffffff ? 4 : most > 0xffff ? 3 : most > 0xff ? 2 : most > 0 ? 1 : 0;
      const bytes = new Uint8Array(list.length * w);
      coded.forEach((q, i) => { for (let k = 0; k < w; k += 1) bytes[i + k * list.length] = (q >>> (8 * k)) & 255; });
      const cost = size(bytes);
      if (!best || cost < best.cost) best = { bytes, lag, w, cost };
    }
    if (!best) throw new Error('Un número no cabe en 32 bits.');
    parts.push(best.bytes);
    const at = length;
    length += best.bytes.length;
    return { t: 'n', n: list.length, d, lag: best.lag, w: best.w, at };
  };

  const column = (list: readonly unknown[]): Column => {
    if (list.length && list.every((v) => typeof v === 'number')) {
      const d = POWERS.findIndex((p) => list.every((v) => Math.abs(v * p) < 0x3fffffff && Math.round(v * p) / p === v));
      if (d >= 0) return numbers(list, d);
    }
    if (list.length && list.every((v) => Array.isArray(v))) {
      const lists = list as unknown[][];
      const wide = lists[0]!.length;
      if (wide > 0 && wide <= MAX_TUPLE && lists.every((v) => v.length === wide)) return { t: 't', n: lists.length, cols: lists[0]!.map((_, i) => column(lists.map((v) => v[i]))) };
      return { t: 'l', size: numbers(lists.map((v) => v.length), 0), items: column(lists.flat()) };
    }
    if (list.length && list.every((v) => typeof v === 'object' && v !== null && !Array.isArray(v))) {
      const sheets = list as Record<string, unknown>[];
      const names = new Set(sheets.flatMap((v) => Object.keys(v)));
      return {
        t: 'o', n: sheets.length,
        keys: [...names].map((name) => {
          const with_ = sheets.filter((v) => name in v);
          return [name, with_.length === sheets.length ? null : numbers(sheets.map((v) => (name in v ? 1 : 0)), 0), column(with_.map((v) => v[name]))];
        }),
      };
    }
    const all = new Map<string, number>();
    const of = list.map((v) => { const key = JSON.stringify(v); if (!all.has(key)) all.set(key, all.size); return all.get(key)!; });
    return { t: 'v', all: [...all.keys()].map((key) => JSON.parse(key) as unknown), of: list.length === 1 ? null : numbers(of, 0) };
  };

  const root = new TextEncoder().encode(JSON.stringify(column([value])));
  const out = new Uint8Array(4 + root.length + length);
  new DataView(out.buffer).setUint32(0, root.length, true);
  out.set(root, 4);
  let at = 4 + root.length;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}
