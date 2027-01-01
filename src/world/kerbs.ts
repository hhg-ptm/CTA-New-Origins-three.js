import * as THREE from 'three';
import { pointInPolygon, type Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import type { ZebraDef } from './zone';

/** Lo que levanta el bordillo sobre la calzada, su anchura y la del faldón que muere en la acera. */
const RISE = 0.11;
const WIDE = 0.2;
const SKIRT = 0.16;
/** Cada cuánto se parte un tramo recto para seguir la cuesta, y junto a un paso, para rebajarlo. */
const STEP = 2;
const FINE_STEP = 0.5;
/** Cada franja de un bordillo pintado. */
const BAR = 1;

type Line = readonly (Vec2 & { nx: number; nz: number })[];

/**
 * Bordes de un recinto de calzada que dan a una acera, con la normal hacia ella. El recinto viene
 * cortado por cuadros y con los huecos enganchados por una línea de ida y vuelta: ni los cortes ni
 * los enganches son bordillo.
 */
export function kerbLines(poly: readonly Vec2[], tile: { x0: number; x1: number; z0: number; z1: number } | null, inward = false): Line[] {
  const id = (p: Vec2): string => `${Math.round(p.x * 100)},${Math.round(p.z * 100)}`;
  const seen = new Set<string>();
  poly.forEach((p, i) => seen.add(`${id(p)}|${id(poly[(i + 1) % poly.length]!)}`));
  const same = (a: number, b: number, line: number): boolean => Math.abs(a - line) < 0.011 && Math.abs(b - line) < 0.011;
  const edges: { a: Vec2; b: Vec2; nx: number; nz: number }[] = [];
  const turn = new Map<string, { nx: number; nz: number }>();
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.005 || seen.has(`${id(b)}|${id(a)}`)) return;
    if (tile && (same(a.x, b.x, tile.x0) || same(a.x, b.x, tile.x1) || same(a.z, b.z, tile.z0) || same(a.z, b.z, tile.z1))) return;
    let [nx, nz] = [-(b.z - a.z) / len, (b.x - a.x) / len];
    if (pointInPolygon((a.x + b.x) / 2 + nx * 0.03, (a.z + b.z) / 2 + nz * 0.03, poly) !== inward) [nx, nz] = [-nx, -nz];
    edges.push({ a, b, nx, nz });
    for (const p of [a, b]) {
      const sum = turn.get(id(p)) ?? { nx: 0, nz: 0 };
      turn.set(id(p), { nx: sum.nx + nx, nz: sum.nz + nz });
    }
  });
  // En cada vértice, la normal media: el bordillo dobla la esquina de una pieza.
  const at = (p: Vec2): Line[number] => {
    const { nx, nz } = turn.get(id(p))!;
    const len = Math.hypot(nx, nz) || 1;
    return { x: p.x, z: p.z, nx: nx / len, nz: nz / len };
  };
  const lines: Line[number][][] = [];
  for (const { a, b } of edges) {
    const last = lines.at(-1);
    if (last && id(last.at(-1)!) === id(a)) last.push(at(b));
    else lines.push([at(a), at(b)]);
  }
  return lines;
}

/** Cuánto se rebaja el bordillo en un punto: 0 en un paso de peatones, 1 lejos de él. */
export function raised(p: Vec2, zebras: readonly ZebraDef[]): number {
  let most = 1;
  for (const z of zebras) {
    const [s, c] = [Math.sin(z.angle), Math.cos(z.angle)];
    const right = (z.x - p.x) * c + (p.z - z.z) * s;
    if (right < -z.left - 2 || right > z.right + 2) continue;
    most = Math.min(most, Math.max(0, Math.min(1, (Math.abs((p.x - z.x) * s + (p.z - z.z) * c) - 2.1) / 0.7)));
  }
  return most;
}

/** Piezas de bordillo a lo largo de unas líneas. `onto` dice si al otro lado hay acera de verdad. */
export function addKerbs(parent: THREE.Object3D, mats: Materials, lines: readonly Line[], zebras: readonly ZebraDef[], heightAt: (x: number, z: number) => number, onto: (x: number, z: number) => boolean, bars = false): void {
  const skins = bars ? [mats.solid(0xb5392c, 0.7), mats.solid(0xe9e5da, 0.7)] : [mats.surface('kerb')];
  const sheets = skins.map(() => ({ position: [] as number[], normal: [] as number[], uv: [] as number[], index: [] as number[] }));
  const stop = (p: Line[number]): { p: Line[number]; y: number; h: number } => ({ p, y: heightAt(p.x, p.z), h: RISE * (0.12 + 0.88 * raised(p, zebras)) });
  for (const line of lines) {
    let gone = 0;
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const near = zebras.some((z) => Math.hypot(z.x - (a.x + b.x) / 2, z.z - (a.z + b.z) / 2) < len / 2 + Math.max(z.left, z.right) + 5);
      const n = Math.max(1, Math.ceil(len / (bars ? BAR : near ? FINE_STEP : STEP)));
      const mix = (t: number): Line[number] => {
        const [nx, nz] = [a.nx + (b.nx - a.nx) * t, a.nz + (b.nz - a.nz) * t];
        const l = Math.hypot(nx, nz) || 1;
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: nx / l, nz: nz / l };
      };
      for (let k = 0; k < n; k += 1) {
        const [m, q] = [stop(mix(k / n)), stop(mix((k + 1) / n))];
        gone += len / n;
        if (!onto((m.p.x + q.p.x) / 2 + m.p.nx * 0.3, (m.p.z + q.p.z) / 2 + m.p.nz * 0.3)) continue;
        const { position, normal, uv, index } = sheets[bars ? Math.floor(gone / BAR) % 2 : 0]!;
        // Según hacia dónde corra la línea, la acera cae a un lado o al otro.
        const flip = (q.p.x - m.p.x) * m.p.nz - (q.p.z - m.p.z) * m.p.nx > 0;
        const section: readonly (readonly [number, (s: typeof m) => number])[] = [[0, () => -0.05], [0, (s) => s.h], [WIDE, (s) => s.h + 0.004], [WIDE + SKIRT, () => 0.002]];
        const tilt: readonly (readonly [number, number])[] = [[-1, 0.15], [0, 1], [0.35, 0.94]];
        // A lo largo, en metros: las juntas caen cada uno.
        const run = [gone - len / n, gone];
        for (let f = 0; f < 3; f += 1) {
          const first = position.length / 3;
          for (const s of [m, q]) for (const [e, [out, up]] of [section[f]!, section[f + 1]!].entries()) {
            uv.push(run[s === m ? 0 : 1]!, f * 0.2 + e * 0.2);
            position.push(s.p.x + s.p.nx * out, s.y + up(s), s.p.z + s.p.nz * out);
            normal.push(s.p.nx * tilt[f]![0], tilt[f]![1], s.p.nz * tilt[f]![0]);
          }
          if (flip) index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
          else index.push(first, first + 2, first + 1, first + 2, first + 3, first + 1);
        }
      }
    }
  }
  sheets.forEach(({ position, normal, uv, index }, i) => {
    if (index.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.userData.metric = true;
    const mesh = new THREE.Mesh(geometry, skins[i]!);
    mesh.receiveShadow = true;
    parent.add(mesh);
  });
}
