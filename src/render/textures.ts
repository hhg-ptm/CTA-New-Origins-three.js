import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

/**
 * Texturas pintadas por código, originales y deterministas. Cada una da color y
 * relieve, y se repite sin costuras. `tile` es el lado en metros que cubre.
 */
export interface PaintedSurface {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  tile: number;
}

export type PaintedKind =
  | 'lime'
  | 'granite'
  | 'ashlar'
  | 'rubble'
  | 'brick'
  | 'block'
  | 'slabs'
  | 'paving'
  | 'setts'
  | 'soil'
  | 'planks'
  | 'clayTile'
  | 'roof'
  | 'teja'
  | 'grain'
  | 'cloth'
  | 'timber'
  | 'tar'
  | 'marking'
  | 'buttons'
  | 'kerbstone';

/** Lado en píxeles. Las pruebas no miran las texturas: pintarlas enteras cuesta 3 s cada vez. */
const SIZE = import.meta.env.MODE === 'test' ? 32 : 512;

type Rgb = [number, number, number];
/** Color 0..1 y altura 0..1 de un punto; `u` y `v` van de 0 a 1. */
type Painter = (u: number, v: number, i: number) => { c: Rgb; h: number };

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const step = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix3 = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const scale3 = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];
const hex = (v: number): Rgb => [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];

/** Ruido fractal periódico precalculado para toda la textura. */
function field(seed: number, periodX: number, octaves: number, periodY = periodX): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  const rnd = mulberry32(seed);
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    const px = periodX << o;
    const py = periodY << o;
    if (px > SIZE / 2 || py > SIZE / 2) break;
    const lattice = Float32Array.from({ length: px * py }, () => rnd());
    // Las columnas son las mismas en cada fila: se calculan una vez, y cada fila se mezcla antes en vertical.
    const left = new Uint16Array(SIZE);
    const right = new Uint16Array(SIZE);
    const blend = new Float64Array(SIZE);
    for (let x = 0; x < SIZE; x += 1) {
      const fx = (x / SIZE) * px;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      left[x] = x0 % px;
      right[x] = (x0 + 1) % px;
      blend[x] = tx * tx * (3 - 2 * tx);
    }
    const row = new Float64Array(px);
    for (let y = 0; y < SIZE; y += 1) {
      const fy = (y / SIZE) * py;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % py) * px;
      const r1 = ((y0 + 1) % py) * px;
      for (let k = 0; k < px; k += 1) row[k] = lattice[r0 + k]! + (lattice[r1 + k]! - lattice[r0 + k]!) * sy;
      const start = y * SIZE;
      for (let x = 0; x < SIZE; x += 1) {
        const from = row[left[x]!]!;
        out[start + x]! += (from + (row[right[x]!]! - from) * blend[x]!) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i += 1) out[i]! /= total;
  return out;
}

/** Línea fina donde el ruido cruza 0,5: sirve de grieta. */
const crack = (noise: number, width: number): number => 1 - step(0, width, Math.abs(noise - 0.5));

function paint(tile: number, relief: number, painter: Painter): PaintedSurface {
  const color = new Uint8Array(SIZE * SIZE * 4);
  const height = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const i = y * SIZE + x;
      const { c, h } = painter((x + 0.5) / SIZE, (y + 0.5) / SIZE, i);
      height[i] = h;
      for (let k = 0; k < 3; k += 1) color[i * 4 + k] = clamp01(c[k]!) * 255;
      color[i * 4 + 3] = 255;
    }
  }
  const normal = new Uint8Array(SIZE * SIZE * 4);
  const last = SIZE - 1;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const dx = height[y * SIZE + ((x - 1) & last)]! - height[y * SIZE + ((x + 1) & last)]!;
      const dy = height[((y - 1) & last) * SIZE + x]! - height[((y + 1) & last) * SIZE + x]!;
      const nx = dx * relief;
      const ny = dy * relief;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * SIZE + x) * 4;
      normal[i] = (nx / len) * 127.5 + 127.5;
      normal[i + 1] = (ny / len) * 127.5 + 127.5;
      normal[i + 2] = (1 / len) * 127.5 + 127.5;
      normal[i + 3] = 255;
    }
  }
  return { map: dataTexture(color, SIZE, true), normalMap: dataTexture(normal, SIZE, false), tile };
}

export function dataTexture(data: Uint8Array, size: number, srgb: boolean, repeat = true): THREE.DataTexture {
  const texture = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, size, size);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Aparejo a soga: devuelve la pieza y la distancia (en metros) a su borde. */
function bond(
  u: number, v: number, tile: number, rows: number, cols: number, seed: number, wobble: number,
): { id: number; edge: number; fx: number; fy: number } {
  const fy = v * rows;
  const row = Math.min(rows - 1, Math.floor(fy));
  // Cada hilada se desplaza y tiene piezas de largo algo distinto.
  const shift = ((row * 0.5) % 1) + (hash(row, seed) - 0.5) * 0.3;
  let fx = u * cols + shift + wobble;
  fx = ((fx % cols) + cols) % cols;
  const col = Math.floor(fx);
  const lx = fx - col;
  const ly = fy - row;
  const edge = Math.min(Math.min(lx, 1 - lx) * (tile / cols), Math.min(ly, 1 - ly) * (tile / rows));
  return { id: row * 131 + col * 17 + seed, edge, fx: lx, fy: ly };
}

function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Piedras irregulares (Voronoi periódico). */
function stones(u: number, v: number, nx: number, ny: number, seed: number): { id: number; edge: number } {
  const x = u * nx;
  const y = v * ny;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const cx = (ix + i + nx) % nx;
      const cy = (iy + j + ny) % ny;
      const dx = ix + i + 0.5 + (hash(cx + seed, cy) - 0.5) * 0.85 - x;
      const dy = iy + j + 0.5 + (hash(cx, cy + seed) - 0.5) * 0.7 - y;
      const d = Math.hypot(dx, dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = cy * 97 + cx;
      } else if (d < d2) d2 = d;
    }
  }
  return { id, edge: d2 - d1 };
}

export function createSurfaces(): Record<PaintedKind, PaintedSurface> {
  const soft = field(11, 3, 5);
  const broad = field(23, 2, 4);
  const mid = field(37, 8, 4);
  const fine = field(41, 48, 3);
  const speck = field(53, 128, 1);
  const veins = field(67, 4, 5);
  const streak = field(71, 24, 3, 2);
  const grainX = field(83, 2, 4, 40);

  const lime = paint(4, 2.2, (_u, _v, i) => {
    // Cal vieja: manos de pintura, humedad suave, desconchones y grietas finas.
    const tone = 0.9 + (soft[i]! - 0.5) * 0.16 + (fine[i]! - 0.5) * 0.05;
    let c: Rgb = [tone, tone * 0.985, tone * 0.955];
    c = mix3(c, scale3([0.86, 0.79, 0.68], tone), step(0.55, 0.72, broad[i]!) * 0.35);
    const worn = step(0.66, 0.7, mid[i]! * 0.6 + broad[i]! * 0.4);
    c = mix3(c, [0.72, 0.64, 0.53], worn * 0.65);
    const line = crack(veins[i]!, 0.0022) * step(0.58, 0.7, soft[i]!);
    c = scale3(c, 1 - line * 0.22);
    return { c, h: mid[i]! * 0.5 + fine[i]! * 0.25 - worn * 0.35 - line * 0.5 };
  });

  const stone = (i: number, base: Rgb, lichen: number): Rgb => {
    let c = scale3(base, 0.88 + soft[i]! * 0.24);
    c = scale3(c, 0.93 + (speck[i]! - 0.5) * 0.16 + (fine[i]! - 0.5) * 0.18);
    c = mix3(c, hex(0xb98f52), step(0.55, 0.78, mid[i]!) * 0.28);
    return mix3(c, hex(0x6f7058), step(0.62, 0.72, broad[i]! * 0.5 + fine[i]! * 0.5) * lichen);
  };

  const granite = paint(2, 1.6, (_u, _v, i) => ({
    c: stone(i, hex(0xc9bfac), 0.25),
    h: fine[i]! * 0.5 + mid[i]! * 0.5,
  }));

  const ashlar = paint(3, 3.2, (u, v, i) => {
    const b = bond(u, v, 3, 7, 4, 3, (mid[i]! - 0.5) * 0.03);
    const joint = step(0.004, 0.022, b.edge + (fine[i]! - 0.5) * 0.014);
    const c = scale3(stone(i, hex(0xd6c5a2), 0.35), 0.84 + hash(b.id, 5) * 0.28);
    return { c: mix3(hex(0x86785f), c, joint), h: joint * 0.7 + fine[i]! * 0.2 + mid[i]! * 0.2 };
  });

  const rubble = paint(3, 3.4, (u, v, i) => {
    const s = stones(u + (mid[i]! - 0.5) * 0.02, v + (soft[i]! - 0.5) * 0.02, 9, 12, 7);
    const body = step(0.05, 0.2, s.edge);
    const base = mix3(hex(0xc6b492), hex(0xa39076), hash(s.id, 2));
    const c = scale3(stone(i, base, 0.4), 0.86 + hash(s.id, 9) * 0.3);
    return { c: mix3(scale3(hex(0xb5a588), 0.8 + fine[i]! * 0.3), c, body), h: body * 0.7 + step(0.1, 0.6, s.edge) * 0.25 + fine[i]! * 0.2 };
  });

  // Ladrillo visto: el color lo pone cada fachada; la llaga, más clara.
  const brick = paint(2, 2.4, (u, v, i) => {
    const b = bond(u, v, 2, 28, 8, 13, 0);
    const joint = step(0.003, 0.008, b.edge + (fine[i]! - 0.5) * 0.004);
    const c = scale3([1, 0.95, 0.92], (0.62 + hash(b.id, 5) * 0.22) * (0.9 + soft[i]! * 0.2) + (speck[i]! - 0.5) * 0.06);
    return { c: mix3([0.98, 1, 1], c, joint), h: joint * 0.6 + fine[i]! * 0.15 };
  });

  // Bloque de hormigón de cara partida, de cuarenta por veinte: áspero, y la llaga hundida. El color lo pone cada fachada.
  const block = paint(2.4, 3.2, (u, v, i) => {
    const b = bond(u, v, 2.4, 12, 6, 37, 0);
    const joint = step(0.004, 0.014, b.edge + (fine[i]! - 0.5) * 0.006);
    const c = scale3([1, 1, 1], (0.94 + hash(b.id, 6) * 0.07) * (0.9 + mid[i]! * 0.2) + (speck[i]! - 0.5) * 0.08);
    return { c: scale3(c, 0.74 + joint * 0.26), h: joint * 0.5 + mid[i]! * 0.35 + fine[i]! * 0.3 };
  });

  const slabs = paint(4, 2.2, (u, v, i) => {
    const b = bond(u, v, 4, 8, 5, 21, (mid[i]! - 0.5) * 0.02);
    const joint = step(0.003, 0.016, b.edge + (fine[i]! - 0.5) * 0.01);
    let c = scale3(stone(i, hex(0xc6bba6), 0.12), 0.88 + hash(b.id, 1) * 0.18);
    const line = crack(veins[i]!, 0.0025) * (hash(b.id, 8) > 0.9 ? 1 : 0);
    c = scale3(c, 1 - line * 0.25);
    return { c: mix3(hex(0x7d705c), c, joint), h: joint * 0.6 + fine[i]! * 0.12 + hash(b.id, 4) * 0.12 - line * 0.2 };
  });

  // Loseta hidráulica de cuatro pastillas, la de casi todas las aceras: gris claro y de 40 cm.
  const paving = paint(3.2, 2, (u, v, i) => {
    const n = 8;
    const [x, y] = [u * n, v * n];
    const [lx, ly] = [x - Math.floor(x), y - Math.floor(y)];
    const id = Math.floor(y) * 31 + Math.floor(x);
    const joint = step(0.002, 0.009, Math.min(lx, 1 - lx, ly, 1 - ly) * (3.2 / n));
    const groove = step(0.002, 0.012, Math.min(Math.abs(lx - 0.5), Math.abs(ly - 0.5)) * (3.2 / n));
    // Alguna suelta es de otra partida, y todas tienen años de pisadas.
    const batch = hash(id, 9) > 0.93 ? 0.86 : 1;
    let c = scale3(mix3(hex(0xb3aca0), hex(0xc0b8aa), hash(id, 6)), (0.86 + soft[i]! * 0.22 + (fine[i]! - 0.5) * 0.1 + (speck[i]! - 0.5) * 0.08) * batch);
    c = mix3(c, hex(0x837a6d), step(0.56, 0.74, mid[i]!) * 0.22);
    return { c: mix3(hex(0x736c61), scale3(c, 0.9 + 0.1 * groove), joint), h: joint * 0.5 + groove * 0.3 + fine[i]! * 0.12 };
  });

  const setts = paint(2, 3, (u, v, i) => {
    const b = bond(u, v, 2, 16, 11, 41, (mid[i]! - 0.5) * 0.12);
    const dome = step(0.002, 0.034, b.edge + (fine[i]! - 0.5) * 0.012);
    const base = mix3(hex(0x8e8578), hex(0xa3967f), hash(b.id, 3));
    const c = scale3(stone(i, base, 0.1), 0.82 + hash(b.id, 7) * 0.32);
    return { c: mix3(hex(0x5b5145), c, dome), h: dome * 0.8 + fine[i]! * 0.12 };
  });

  const soil = paint(4, 2.4, (_u, _v, i) => {
    // Hierba corta y agostada sobre tierra clara.
    const dry = mix3(hex(0x8b8a45), hex(0xb9a55e), step(0.35, 0.65, broad[i]!));
    const grass = mix3(hex(0x657436), dry, step(0.3, 0.6, soft[i]!));
    const earth = hex(0xa98d64);
    const bare = step(0.52, 0.66, mid[i]! * 0.6 + broad[i]! * 0.4);
    const c = scale3(mix3(grass, earth, bare), 0.72 + fine[i]! * 0.42 + (speck[i]! - 0.5) * 0.22);
    return { c, h: fine[i]! * 0.6 + speck[i]! * 0.3 - bare * 0.2 };
  });

  const planks = paint(2.4, 1.6, (u, v, i) => {
    const b = bond(u, v, 2.4, 16, 2, 51, 0);
    const joint = step(0.001, 0.007, b.edge);
    const g = grainX[i]!;
    let c = mix3(hex(0x9a6a3f), hex(0xb98a56), hash(b.id, 2));
    c = scale3(c, 0.76 + g * 0.42 + (fine[i]! - 0.5) * 0.12);
    return { c: mix3(hex(0x4a2f1c), c, joint), h: joint * 0.5 + g * 0.3 };
  });

  const clayTile = paint(2.4, 1.8, (u, v, i) => {
    const n = 8;
    const x = u * n;
    const y = v * n;
    const lx = x - Math.floor(x);
    const ly = y - Math.floor(y);
    const id = Math.floor(y) * 31 + Math.floor(x);
    const edge = Math.min(lx, 1 - lx, ly, 1 - ly) * (2.4 / n);
    const joint = step(0.003, 0.012, edge);
    let c = mix3(hex(0xa56a4a), hex(0xbb8460), hash(id, 4));
    c = scale3(c, 0.8 + soft[i]! * 0.26 + (fine[i]! - 0.5) * 0.14);
    c = mix3(c, hex(0xd9b48c), step(0.55, 0.75, mid[i]!) * 0.22);
    return { c: mix3(hex(0xa89478), c, joint), h: joint * 0.5 + fine[i]! * 0.12 };
  });

  // El color de cada teja lo pone la instancia; aquí solo va el grano y la mugre.
  const roof = paint(1.5, 1.8, (_u, _v, i) => {
    const k = 0.72 + mid[i]! * 0.3 + (fine[i]! - 0.5) * 0.22 + (speck[i]! - 0.5) * 0.1;
    const c = mix3([k, k, k], [k * 0.78, k * 0.8, k * 0.66], step(0.55, 0.7, soft[i]!));
    return { c, h: fine[i]! };
  });

  // Tejado de teja árabe visto entero: canales y cobijas en hiladas. `v` baja por el faldón.
  const teja = paint(2.4, 5, (u, v, i) => {
    const x = u * 10;
    const column = Math.floor(x);
    const y = v * 6 + (hash(column, 12) - 0.5) * 0.16;
    const lx = x - column;
    const ly = y - Math.floor(y);
    const cover = Math.sin(lx * Math.PI);
    const id = (((Math.floor(y) % 6) + 6) % 6) * 10 + column;
    // Cada teja tapa el arranque de la siguiente y le echa su sombra.
    const lap = step(0, 0.13, ly);
    const lip = step(0.86, 0.97, ly) * (1 - step(0.985, 1, ly));
    let c = mix3(hex(0xb06c4c), hex(0xd49e78), hash(id, 5));
    c = mix3(c, hex(0xe6c096), step(0.7, 0.88, hash(id, 9)) * 0.6);
    c = mix3(c, hex(0x85573f), step(0.84, 0.95, hash(id, 17)) * 0.55);
    // Líquenes en lo alto de la teja y verdín en las canales.
    c = mix3(c, hex(0x8c8562), step(0.54, 0.7, mid[i]!) * 0.38);
    c = mix3(c, hex(0xc9bf9c), step(0.66, 0.74, fine[i]!) * step(0.4, 0.6, soft[i]!) * 0.4);
    c = scale3(c, (0.36 + 0.64 * step(0.05, 0.6, cover)) * (0.5 + 0.5 * lap) * (1 + lip * 0.14) * (0.84 + fine[i]! * 0.3));
    return { c, h: cover * 0.8 + ly * 0.4 * step(0.1, 0.5, cover) };
  });

  const grain = paint(1.6, 0.8, (_u, _v, i) => {
    const k = 0.93 + (soft[i]! - 0.5) * 0.14 + (fine[i]! - 0.5) * 0.05;
    return { c: [k, k, k], h: fine[i]! * 0.6 };
  });

  const cloth = paint(0.8, 1.4, (u, v, i) => {
    const weave = Math.sin(u * Math.PI * 2 * 64) * Math.sin(v * Math.PI * 2 * 64);
    const k = 0.88 + weave * 0.05 + (soft[i]! - 0.5) * 0.26;
    return { c: [k, k, k], h: weave * 0.3 + soft[i]! };
  });

  const timber = paint(1.6, 1.4, (_u, _v, i) => {
    const g = grainX[i]!;
    const k = 0.7 + g * 0.5 + (streak[i]! - 0.5) * 0.06;
    return { c: [k, k * 0.98, k * 0.95], h: g };
  });

  // Aglomerado: árido fino, con alguna piedra clara.
  const tar = paint(1.6, 1.4, (_u, _v, i) => {
    const k = 0.62 + (speck[i]! - 0.5) * 0.2 + (fine[i]! - 0.5) * 0.18 + (soft[i]! - 0.5) * 0.3;
    return { c: [k, k, k * 0.99], h: speck[i]! * 0.7 + fine[i]! * 0.3 };
  });

  // Pintura vial: cuarteada y comida por las ruedas; por los rotos asoma el asfalto.
  const marking = paint(2, 1, (_u, _v, i) => {
    const line = Math.max(crack(veins[i]!, 0.007), crack(mid[i]!, 0.012)) * step(0.4, 0.56, soft[i]!);
    const gone = Math.max(line * 0.8, step(0.6, 0.67, mid[i]! * 0.6 + fine[i]! * 0.4) * 0.85);
    const k = 0.97 + (soft[i]! - 0.5) * 0.12 + (speck[i]! - 0.5) * 0.08;
    return { c: mix3([k, k, k], [0.5, 0.5, 0.5], gone), h: 0.4 - gone * 0.3 };
  });

  // Loseta de botones: cuatro por lado en 40 cm.
  const buttons = paint(0.8, 3, (u, v, i) => {
    const [x, y] = [u * 8, v * 8];
    const d = Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5);
    const dome = 1 - step(0.2, 0.3, d);
    const [jx, jy] = [(u * 2) % 1, (v * 2) % 1];
    const joint = step(0.004, 0.018, Math.min(jx, 1 - jx, jy, 1 - jy));
    const k = (0.8 + dome * 0.18 + (fine[i]! - 0.5) * 0.12) * (0.88 + soft[i]! * 0.2) * (0.68 + 0.32 * joint);
    return { c: [k, k, k], h: dome * 0.9 + joint * 0.2 };
  });

  // Bordillo de granito: piezas de un metro a testa.
  const kerbstone = paint(2, 1.6, (u, _v, i) => {
    const x = (u * 2) % 1;
    const joint = step(0.004, 0.016, Math.min(x, 1 - x) + (fine[i]! - 0.5) * 0.006);
    const c = scale3(stone(i, hex(0xc9bfac), 0.2), 0.9 + hash(Math.floor(u * 2), 3) * 0.14);
    return { c: mix3(hex(0x5f594e), c, joint), h: joint * 0.6 + fine[i]! * 0.3 };
  });

  return { tar, marking, buttons, kerbstone, lime, granite, ashlar, rubble, brick, block, slabs, paving, setts, soil, planks, clayTile, roof, teja, grain, cloth, timber };
}

/** `leaf`, `fine`, `fan` y `bloom` van en claro: el color de cada especie lo pone la geometría. */
export type LeafKind = 'broad' | 'needle' | 'grass' | 'flower' | 'frond' | 'leaf' | 'fine' | 'citrus' | 'fan' | 'bloom';

/** Ramillete de hojas con transparencia para copas, matas y macetas. */
export function leafTexture(kind: LeafKind): THREE.Texture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rnd = mulberry32(kind.length * 97 + kind.charCodeAt(0));
  const base = hex(({ needle: 0x3f5a36, grass: 0x9a9a4e, leaf: 0xb9bda6, fine: 0xb9bda6, citrus: 0x3d5a2a, fan: 0xb4b79c, bloom: 0xe6e0da } as Partial<Record<LeafKind, number>>)[kind] ?? 0x5f8038);
  // El fondo lleva el color de la hoja: así los bordes no salen negros al reducir.
  for (let i = 0; i < size * size; i += 1) {
    for (let k = 0; k < 3; k += 1) data[i * 4 + k] = base[k]! * 235;
  }
  const leaf = (cx: number, cy: number, len: number, wide: number, angle: number, color: Rgb): void => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const r = Math.ceil(len);
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(size - 1, cy + r); y += 1) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(size - 1, cx + r); x += 1) {
        const a = ((x - cx) * ca + (y - cy) * sa) / len;
        const b = ((y - cy) * ca - (x - cx) * sa) / wide;
        if (Math.abs(a) > 1) continue;
        const half = Math.sqrt(1 - a * a) * (1 - a * 0.35);
        if (Math.abs(b) > half) continue;
        // Nervio claro y una mitad en sombra.
        const shade = 0.82 + (b > 0 ? 0.2 : 0) + (Math.abs(b) < 0.1 ? 0.14 : 0) + a * 0.1;
        const i = (y * size + x) * 4;
        for (let k = 0; k < 3; k += 1) data[i + k] = clamp01(color[k]! * shade) * 255;
        data[i + 3] = 255;
      }
    }
  };
  const tint = (from: number, to: number): Rgb => mix3(hex(from), hex(to), rnd());
  if (kind === 'grass') {
    for (let i = 0; i < 46; i += 1) {
      const x0 = size * (0.12 + rnd() * 0.76);
      const h = size * (0.35 + rnd() * 0.6);
      const lean = (rnd() - 0.5) * 0.9;
      const color = tint(0x6f8238, 0xc2ae62);
      for (let s = 0; s < 30; s += 1) {
        const t = s / 30;
        leaf(x0 + lean * h * 0.4 * t * t, t * h, 6, 3.4 * (1 - t) + 0.9, Math.PI / 2 - lean * t * 0.8, scale3(color, 0.6 + t * 0.45));
      }
    }
  } else if (kind === 'fan') {
    // Abanico: radios que salen del pie, con la punta partida.
    for (let i = 0; i < 19; i += 1) {
      const t = (i - 9) / 9;
      const angle = Math.PI / 2 + t * 1.5;
      const tone = tint(0x9c9f86, 0xf4f3dc);
      const reach = size * (0.86 - Math.abs(t) * 0.24);
      for (let k = 0; k < 26; k += 1) {
        const d = (k / 26) * reach;
        leaf(size / 2 + Math.cos(angle) * d, 4 + Math.sin(angle) * d, 9, (k < 17 ? 2 + k * 0.42 : (26 - k) * 0.95) + 0.6, angle, scale3(tone, 0.72 + k * 0.012));
      }
    }
  } else if (kind === 'leaf') {
    for (let i = 0; i < 118; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * size * 0.41;
      leaf(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r, 14 + rnd() * 9, 7.5 + rnd() * 3.5, rnd() * Math.PI * 2, tint(0x7f8a70, 0xf6f2d6));
    }
  } else if (kind === 'fine') {
    // Ramillas con foliolos menudos: deja ver el cielo entre medias.
    for (let i = 0; i < 26; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * size * 0.26;
      const x0 = size / 2 + Math.cos(a) * r;
      const y0 = size / 2 + Math.sin(a) * r;
      const angle = a + (rnd() - 0.5) * 1.4;
      const color = tint(0x828c74, 0xf4f1d8);
      for (let k = 0; k < 8; k += 1) {
        for (const s of [-1, 1]) {
          const lean = angle + s * 1.05;
          leaf(x0 + Math.cos(angle) * k * 8 + Math.cos(lean) * 7, y0 + Math.sin(angle) * k * 8 + Math.sin(lean) * 7, 8.5, 3.6, lean, scale3(color, 0.82 + k * 0.03));
        }
      }
    }
  } else if (kind === 'bloom') {
    for (let i = 0; i < 34; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * size * 0.41;
      const cx = size / 2 + Math.cos(a) * r;
      const cy = size / 2 + Math.sin(a) * r;
      const color = tint(0xc4beb8, 0xffffff);
      for (let p = 0; p < 5; p += 1) {
        const t = (p / 5) * Math.PI * 2 + a;
        leaf(cx + Math.cos(t) * 8, cy + Math.sin(t) * 8, 9, 7, t, color);
      }
      leaf(cx, cy, 4, 4, 0, scale3(color, 0.72));
    }
  } else if (kind === 'frond') {
    // Nervio central y foliolos en espiga hacia la punta.
    for (let y = -30; y < size; y += 9) {
      for (const s of [-1, 1]) {
        const angle = s > 0 ? 0.62 : Math.PI - 0.62;
        leaf(size / 2 + s * 52, y + 38 + s * 2, 68, 4.1, angle, tint(0x466232, 0x8c9e56));
      }
    }
    for (let y = 0; y < size; y += 4) leaf(size / 2, y, 7, 4, Math.PI / 2, hex(0x8d8a4e));
  } else {
    if (kind === 'citrus') {
      for (let i = 0; i < 5; i += 1) {
        const a = i * 2.4 + rnd();
        const [cx, cy, big] = [size / 2 + Math.cos(a) * size * 0.27, size / 2 + Math.sin(a) * size * 0.27, 13 + rnd() * 3];
        for (let y = -big; y <= big; y += 1) for (let x = -big; x <= big; x += 1) {
          if (x * x + y * y > big * big) continue;
          const c = scale3(hex(0xe8871c), 0.78 + ((x + y) / big) * 0.18);
          const k = ((Math.round(cy) + Math.round(y)) * size + Math.round(cx) + Math.round(x)) * 4;
          for (let n = 0; n < 3; n += 1) data[k + n] = clamp01(c[n]!) * 255;
          data[k + 3] = 255;
        }
      }
    }
    const count = kind === 'citrus' ? 84 : kind === 'needle' ? 210 : kind === 'flower' ? 90 : 105;
    for (let i = 0; i < count; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * size * 0.4;
      const cx = size / 2 + Math.cos(a) * r;
      const cy = size / 2 + Math.sin(a) * r;
      const flower = kind === 'flower' && rnd() > 0.45;
      if (flower) {
        const color = tint(0xc0263a, 0xe8506a);
        for (let p = 0; p < 5; p += 1) {
          const t = (p / 5) * Math.PI * 2 + a;
          leaf(cx + Math.cos(t) * 7, cy + Math.sin(t) * 7, 8, 6, t, color);
        }
      } else if (kind === 'citrus') {
        // Las naranjas asoman entre las hojas.
        if (data[(Math.round(cy) * size + Math.round(cx)) * 4]! < 170 || rnd() < 0.3) leaf(cx, cy, 13 + rnd() * 7, 6.5 + rnd() * 2.5, rnd() * Math.PI * 2, tint(0x2c4a1c, 0x6d8a3a));
      } else if (kind === 'needle') leaf(cx, cy, 13 + rnd() * 8, 3.4, a + (rnd() - 0.5), tint(0x2c4428, 0x587446));
      else leaf(cx, cy, 15 + rnd() * 9, 7 + rnd() * 3, rnd() * Math.PI * 2, tint(0x3c5a26, 0x86a04a));
    }
  }
  const texture = dataTexture(data, size, true, false);
  texture.anisotropy = 4;
  return texture;
}
