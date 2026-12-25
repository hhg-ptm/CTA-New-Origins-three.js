import type * as THREE from 'three';
import { laneEnds } from '../core/roads';
import { mulberry32 } from '../core/rng';
import type { Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { Quads } from './quads';
import type { ZebraDef, ZoneDef } from './zone';

/**
 * Lo que una calle acumula con los años: tapas de registro, sumideros junto al bordillo, zanjas y baches
 * remendados, y las franjas de botones de los pasos. El dibujo es inventado: ningún dato abierto dice dónde está
 * cada tapa. Sale siempre igual en el mismo sitio.
 */

/** Alturas sobre el suelo, de abajo arriba. La pintura va por encima, a 0,022. */
const MEND = 0.012;
const LID = 0.026;
const TACTILE = 0.014;
/** Metros de calle entre una pieza y la siguiente del mismo tipo. */
const EVERY = { lid: 34, drain: 27, mend: 21, trench: 74, cover: 17 } as const;
/** Lo más ancha que puede ser media calzada para buscarle el bordillo. */
const REACH = 9;

export interface StreetWear {
  parent: THREE.Object3D;
  mats: Materials;
  zone: ZoneDef;
  /** Rectángulo del trozo. */
  box: { x0: number; z0: number; x1: number; z1: number };
  heightAt: (x: number, z: number) => number;
  /** Calzada, y acera de losa. */
  onRoad: (x: number, z: number) => boolean;
  onPavement: (x: number, z: number) => boolean;
}

/** Ejes de calle que pasan por el trozo, sin repetir los de doble sentido. */
export function* axesIn(zone: ZoneDef, box: StreetWear['box']): Generator<{ a: Vec2; b: Vec2; id: number }> {
  const { nodes, links } = zone.roads;
  for (const [id, link] of links.entries()) {
    const [a, b] = [nodes[link.from]!, nodes[link.to]!];
    if (Math.min(a.x, b.x) > box.x1 || Math.max(a.x, b.x) < box.x0 || Math.min(a.z, b.z) > box.z1 || Math.max(a.z, b.z) < box.z0) continue;
    const [p, q] = laneEnds(zone.roads, id);
    yield { a: p, b: q, id };
  }
}

/** Remates de un paso de cebra: el centro del rebaje y hacia dónde queda la acera. */
export function landings(z: ZebraDef): (Vec2 & { ox: number; oz: number })[] {
  const [s, c] = [Math.sin(z.angle), Math.cos(z.angle)];
  // `x` del paso hacia la derecha de la marcha, como en `marking.ts`.
  return ([[-1, z.left], [1, z.right]] as const).map(([side, far]) => ({ x: z.x - c * side * far, z: z.z + s * side * far, ox: -c * side, oz: s * side }));
}

export function addStreetWear({ parent, mats, zone, box, heightAt, onRoad, onPavement }: StreetWear): void {
  const quads = new Quads();
  const mine = (x: number, z: number): boolean => x >= box.x0 && x < box.x1 && z >= box.z0 && z < box.z1;
  const zebras = (zone.zebras ?? []).filter((z) => z.x > box.x0 - 16 && z.x < box.x1 + 16 && z.z > box.z0 - 16 && z.z < box.z1 + 16);
  const crossing = (x: number, z: number, room: number): boolean => zebras.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(o.left, o.right) + room && Math.abs((x - o.x) * Math.sin(o.angle) + (z - o.z) * Math.cos(o.angle)) < 2.2 + room);
  const at = (lift: number) => (x: number, z: number): number => heightAt(x, z) + lift;
  const iron = mats.solid(0x4c4a47, 0.62, 0.45);
  const rim = mats.solid(0x5f5d59, 0.85);
  const slot = mats.solid(0x141414, 0.95);
  const seal = mats.surface('sealant');

  for (const { a, b, id } of axesIn(zone, box)) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 9) continue;
    const along = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
    const right = { x: -along.z, z: along.x };
    const rnd = mulberry32(id * 7919 + 13);
    const spot = (t: number, off: number): Vec2 => ({ x: a.x + along.x * t + right.x * off, z: a.z + along.z * t + right.z * off });
    /** Puntos de la calle a los que les toca una pieza, lejos de los cruces. Tira siempre los mismos dados, caigan o no en el trozo. */
    const each = (gap: number, put: (t: number, roll: () => number) => void): void => {
      for (let t = 5 + rnd() * gap; t < len - 4; t += gap * (0.6 + rnd() * 0.8)) {
        const seed = Math.floor(rnd() * 1e9);
        const p = spot(t, 0);
        if (mine(p.x, p.z)) put(t, mulberry32(seed));
      }
    };
    /** Metros del carril al borde de la calzada, por la derecha. */
    const edge = (t: number): number => {
      for (let off = 0.4; off < REACH; off += 0.2) {
        const p = spot(t, off);
        if (!onRoad(p.x, p.z)) return off - 0.2;
      }
      return -1;
    };
    const dry = (t: number, off: number, half: number, wide: number): boolean =>
      [[-half, -wide], [half, -wide], [-half, wide], [half, wide]].every(([u, v]) => { const p = spot(t + u!, off + v!); return onRoad(p.x, p.z); });

    each(EVERY.lid, (t, roll) => {
      const off = (roll() - 0.5) * 1.6;
      const p = spot(t, off);
      if (!dry(t, off, 0.5, 0.5) || crossing(p.x, p.z, 0.3)) return;
      quads.frame(p, along, right);
      quads.disc(rim, 0.41, at(MEND + 0.004));
      quads.disc(iron, 0.32, at(LID));
      for (const k of [-0.16, 0, 0.16]) quads.floor(slot, -0.2 + Math.abs(k) * 0.4, 0.2 - Math.abs(k) * 0.4, k - 0.012, k + 0.012, at(LID + 0.004));
    });
    each(EVERY.drain, (t) => {
      const kerb = edge(t);
      if (kerb < 1.2) return;
      const p = spot(t, kerb - 0.26);
      if (crossing(p.x, p.z, 1) || !onPavement(...pair(spot(t, kerb + 0.6)))) return;
      quads.frame(p, along, right);
      quads.floor(iron, -0.34, 0.34, -0.2, 0.2, at(LID));
      for (let x = -0.29; x < 0.28; x += 0.082) quads.floor(slot, x, x + 0.045, -0.15, 0.15, at(LID + 0.004));
    });
    each(EVERY.mend, (t, roll) => {
      const [half, wide, off] = [0.5 + roll() * 1.7, 0.35 + roll() * 0.75, (roll() - 0.4) * 2.2];
      if (!dry(t, off, half, wide) || crossing(...pair(spot(t, off)), Math.max(half, wide) + 0.3)) return;
      patch(quads, mats.surface(roll() < 0.65 ? 'mend' : 'oldMend'), seal, spot(t, off), along, right, half, wide, at(MEND));
    });
    each(EVERY.trench, (t, roll) => {
      // Zanja de una acometida: cruza el carril hasta el bordillo.
      const from = -1.2;
      const kerb = edge(t);
      if (kerb < 1.5 || [from, 0, kerb].some((o) => crossing(...pair(spot(t, o)), 0.8))) return;
      const half = 0.26 + roll() * 0.16;
      if (dry(t, from, half, 0.1)) patch(quads, mats.surface('mend'), seal, spot(t, (kerb + from) / 2), along, right, half, (kerb - from) / 2 - 0.05, at(MEND));
    });
    each(EVERY.cover, (t, roll) => {
      // Arquetas de agua, luz y teléfono, en la acera.
      const kerb = edge(t);
      if (kerb < 0.6) return;
      const p = spot(t, kerb + 0.65 + roll() * 0.7);
      const [w, d] = roll() < 0.4 ? [0.3, 0.3] : roll() < 0.6 ? [0.2, 0.14] : [0.42, 0.3];
      if (![[-w, -d], [w, -d], [-w, d], [w, d]].every(([u, v]) => onPavement(p.x + along.x * u! + right.x * v!, p.z + along.z * u! + right.z * v!)) || crossing(p.x, p.z, 1.4)) return;
      quads.frame(p, along, right);
      quads.floor(rim, -w, w, -d, d, at(MEND));
      quads.floor(iron, -w + 0.035, w - 0.035, -d + 0.035, d - 0.035, at(MEND + 0.005));
      if (w > 0.4) quads.floor(slot, -0.006, 0.006, -d + 0.035, d - 0.035, at(MEND + 0.009));
    });
  }

  // Botones a todo lo ancho del rebaje: avisan a quien no ve de que ahí acaba la acera.
  const buttons = mats.surface('tactile');
  for (const zebra of zebras) for (const end of landings(zebra)) {
    if (!mine(end.x, end.z)) continue;
    const out = { x: end.ox, z: end.oz };
    const side = { x: out.z, z: -out.x };
    // El bordillo real puede quedar algo más acá o más allá de lo que dice el paso.
    let kerb = -1.2;
    while (kerb < 2 && onRoad(end.x + out.x * kerb, end.z + out.z * kerb)) kerb += 0.1;
    if (kerb >= 2 || kerb < -1.1) continue;
    // El bordillo puede ir al sesgo: la franja gira con él.
    const edge = (u: number): number => { let d = kerb - 1.5; while (d < kerb + 1.5 && onRoad(end.x + side.x * u + out.x * d, end.z + side.z * u + out.z * d)) d += 0.05; return d; };
    const lean = Math.atan((edge(1.4) - edge(-1.4)) / 2.8);
    if (Math.abs(lean) < 0.45) {
      const [k, m] = [Math.cos(lean), Math.sin(lean)];
      const turned = { x: side.x * k + out.x * m, z: side.z * k + out.z * m };
      Object.assign(out, { x: out.x * k - side.x * m, z: out.z * k - side.z * m });
      Object.assign(side, turned);
    }
    // Girado, el bordillo se mide otra vez desde el eje del paso.
    const from = { x: end.x + end.ox * kerb - out.x * kerb, z: end.z + end.oz * kerb - out.z * kerb };
    quads.frame(from, side, out);
    for (let u = -2; u < 2; u += 0.4) {
      const near = kerb + 0.42;
      const clear = [u + 0.05, u + 0.35].every((x) => [near + 0.05, near + 0.75].every((d) => onPavement(from.x + side.x * x + out.x * d, from.z + side.z * x + out.z * d)));
      if (clear) for (const d of [0, 0.4]) quads.floor(buttons, u, u + 0.4, near + d, near + d + 0.4, at(TACTILE));
    }
  }
  quads.build(parent, false);
}

const pair = (p: Vec2): [number, number] => [p.x, p.z];

/** Remiendo de asfalto con su junta sellada, en piezas de medio metro para seguir la cuesta. */
function patch(quads: Quads, fill: THREE.Material, seal: THREE.Material, p: Vec2, along: Vec2, out: Vec2, half: number, wide: number, y: (x: number, z: number) => number): void {
  quads.frame(p, along, out);
  const lip = (x: number, z: number): number => y(x, z) + 0.004;
  const [n, m] = [Math.max(1, Math.round(half / 0.5)), Math.max(1, Math.round(wide / 0.5))];
  for (let i = 0; i < n; i += 1) {
    const [x0, x1] = [-half + (2 * half * i) / n, -half + (2 * half * (i + 1)) / n];
    for (let k = 0; k < m; k += 1) quads.floor(fill, x0, x1, -wide + (2 * wide * k) / m, -wide + (2 * wide * (k + 1)) / m, y);
    for (const s of [-wide, wide - 0.05]) quads.floor(seal, x0, x1, s, s + 0.05, lip);
  }
  for (let k = 0; k < m; k += 1) for (const s of [-half, half - 0.05]) quads.floor(seal, s, s + 0.05, -wide + (2 * wide * k) / m, -wide + (2 * wide * (k + 1)) / m, lip);
}
