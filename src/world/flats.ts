import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import { pointInPolygon, type Vec2 } from '../core/geom';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { Quads } from './quads';
import { dressLocal, hang, insideOf, lookFor, overLocal, shine, spansOf } from './locals';
import { cables, doorside, garagePlate, gutter } from './facadeWear';
import { airUnit, dish, dressRoof, laundry } from './rooftop';
import { tradeAt } from './trades';
import type { WindowKind } from '../render/windows';
import { notePortal } from './portals';
import { doorway, footing, plinth, type Ground } from './slope';
import type { BlockDef, FlatsDef, LocalDef } from './zone';

/** Alto de la planta baja comercial y de cada piso. */
export const GROUND_M = 3.7;
export const STOREY_M = 3.05;

/** Huecos de una fachada de pisos, repartidos por igual. */
export const flatBays = (length: number): number => Math.max(0, Math.floor((length - 0.5) / 2.9));

/** Colores vistos en los bloques de la avenida: ladrillo, crudo, blanco, ocre y gris. */
const WALLS = [0x9a6450, 0xe9dfcb, 0xf0ebe0, 0xcfae88, 0xa87560, 0xdccfb4, 0xc9b9a0, 0xe0cba8, 0xd8d4cb, 0xb08a6e];
/** Colores de fachada medidos en las fotos del Catastro, en el orden de `tools/color_fachada.mjs`: cal, crema, arena, amarillo, ocre, salmón, ladrillo, ladrillo pardo, gris y tostado. */
export const FACADES = [0xf1ede4, 0xe9dfc8, 0xd9c6a0, 0xe7d397, 0xd3b17b, 0xdbae91, 0xb26d4c, 0x8c6350, 0xb9b5ac, 0xc4a784] as const;
const TRIMS = [0xe8e2d4, 0xd8cfbe, 0xc8bfae, 0xf0ece2];
const AWNINGS = [0x2f6f5c, 0x2f6f5c, 0xb0532f, 0x3d5f86, 0xd3c08a];

export const flatTint = (id: number): number => WALLS[(id * 7) % WALLS.length]!;

/** Lados con +X a lo largo del muro y el exterior en +Z. El contorno viene en sentido positivo. */
export function edgeFrame(poly: readonly Vec2[], i: number): { origin: Vec2; along: Vec2; out: Vec2; len: number } {
  const a = poly[i]!;
  const b = poly[(i + 1) % poly.length]!;
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const along = { x: (a.x - b.x) / len, z: (a.z - b.z) / len };
  return { origin: b, along, out: { x: -along.z, z: along.x }, len };
}

/** ¿Hay comercio en ese punto de la planta baja? */
export function sells({ fronts }: Pick<FlatsDef, 'fronts'>, edge: number, at: number): boolean {
  if (!fronts) return true;
  for (let n = 0; n + 2 < fronts.length; n += 3) if (fronts[n] === edge && at >= fronts[n + 1]! && at <= fronts[n + 2]!) return true;
  return false;
}

/** Fachadas de un bloque de pisos: bajos comerciales, ventanas con persiana, terrazas y toldos. */
export function dressFlats(body: THREE.Object3D, mats: Materials, def: BlockDef, flats: FlatsDef, ground: Ground, open: ReadonlySet<LocalDef> = new Set()): void {
  const rnd = mulberry32(def.id * 131);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const quads = new Quads();
  const trim = mats.solid(flats.civic ? 0xd9cfb8 : pick(TRIMS), 0.9);
  // Lo que distingue a cada casa va con su propio azar: así no cambia el reparto de huecos.
  const life = mulberry32(def.id * 977 + 5);
  const glaze = (x0: number, x1: number, y0: number, y1: number, z: number, kind: WindowKind = 'home', seed = life()): void => quads.window(mats.window, x0, x1, y0, y1, z, kind, seed);
  const wall = mats.plasterTinted(def.tint);
  const frame = mats.solid(rnd() < 0.6 ? 0xd9dadb : rnd() < 0.5 ? 0x5b4030 : 0x3b3f44, 0.5, 0.1);
  const shutter = mats.solid(rnd() < 0.6 ? 0xe6e2d8 : 0xb98f5e, 0.75);
  const iron = mats.solid(0x2a2d30, 0.5, 0.55);
  const stone = mats.surface('granite');
  const awning = mats.cloth(pick(AWNINGS));
  const dark = mats.solid(0x1e2226, 0.35, 0.2);
  const parapet = rnd() < 0.45 ? wall : null;
  // Cada bloque tiene su ritmo: una de cada dos o tres calles de huecos lleva terraza.
  const low = !flats.civic && flats.plain === 'home' && flats.floors < 3;
  const pace = flats.civic ? 0 : 2 + Math.floor(rnd() * 2);
  // Una casa baja casi nunca tiene terraza a la calle.
  const every = low && def.id % 4 ? 0 : pace;
  const deep = 0.75 + rnd() * 0.35;
  const cladding = rnd() < 0.5 ? stone : mats.solid(pick([0x9b9186, 0x6d6760, 0xb7a98f]), 0.6);

  // Lo que se cuelga con los años tiene su azar aparte: no mueve nada de lo que ya había.
  const wear = mulberry32(def.id * 613 + 29);
  const wired = !flats.civic && flats.plain !== 'shed' && wear() < 0.62;
  const skirting = [0x9a9fa3, 0xa85f42, 0xb08a5e, 0x8f9498, 0x7d6a5c, 0xc8c0b0][def.id % 6]!;

  const blooms = mats.foliage('flower');
  /** Jardinera con flor. */
  const flowers = (x0: number, x1: number, y: number, back: number): void => {
    quads.box(mats.solid(0x9a5236, 0.9), x0, x1, y, y + 0.16, 0.2, back);
    for (let x = x0 + 0.16; x < x1 - 0.06; x += 0.26) quads.plant(blooms, x, y + 0.08, back + 0.11, 0.42, 0.3 + life() * 0.16);
  };

  def.poly.forEach((_, i) => {
    const from = flats.seen[i] ?? -1;
    if (from < 0) return;
    const side = edgeFrame(def.poly, i);
    const { origin, along, out, len } = side;
    const foot = footing(ground, side);
    quads.frame(origin, along, out);
    const bays = flatBays(len);
    const step = len / Math.max(1, bays);
    const floorY = (n: number): number => (n === 0 ? flats.base : flats.base + GROUND_M + (n - 1) * STOREY_M);

    if (from === 0) {
      // El contorno del lado va al revés que el hueco del comercio, medido desde el primer vértice.
      const gap = flats.notch?.edge === i ? [len - flats.notch.to, len - flats.notch.from] as const : null;
      const taken = [...(gap ? [gap] : []), ...spansOf(flats.locals, i)];
      const clear = (x0: number, x1: number): boolean => taken.every(([p, q]) => x1 <= p + 0.01 || x0 >= q - 0.01);
      // Las casas bajas llevan un zócalo hasta media pierna, de gres, de ladrillo o pintado de gris.
      if (low) plinth(quads, mats.solid(skirting, 0.8), 0, len, foot, 0.95, 0.04, taken);
      else plinth(quads, cladding, 0, len, foot, 0.45, 0.05, taken);
      const ceiling = flats.base + GROUND_M;
      for (const local of flats.locals ?? []) if (local.edge === i) dressLocal(body, quads, mats, side, foot, ground, ceiling, local, open.has(local));
      quads.frame(origin, along, out);
      quads.box(trim, -0.05, len + 0.05, flats.base + GROUND_M - 0.2, flats.base + GROUND_M, 0.14);
      if (wired) cables(quads, mats, len, flats.base + GROUND_M + 0.06, wear, foot, taken);
      if (flats.civic) {
        // Vestíbulo acristalado entre pilares, sin comercios.
        for (let k = 0; k < bays; k += 1) {
          const c = (k + 0.5) * step;
          if (!clear(c - step / 2, c + step / 2)) continue;
          glaze(c - step / 2 + 0.2, c + step / 2 - 0.2, flats.base + 0.45, flats.base + 3, 0.06, 'hall');
          quads.box(stone, c + step / 2 - 0.2, c + step / 2 + 0.2, flats.base, flats.base + GROUND_M, 0.3);
          quads.box(frame, c - 0.03, c + 0.03, flats.base + 0.45, flats.base + 3, 0.1);
        }
      }
      const span = step / 2 - 0.22;
      // En cuesta cada hueco arranca de su trozo de acera; donde no hay altura no cabe una puerta.
      const portal = doorway(bays, Math.floor(rnd() * Math.max(1, bays)), (k) => (clear((k + 0.5) * step - span, (k + 0.5) * step + span) ? ceiling - foot((k + 0.5) * step - 0.95, (k + 0.5) * step + 0.95).high : -99), 2.85);
      for (let k = 0; k < bays && !flats.civic; k += 1) {
        const c = (k + 0.5) * step;
        const half = span;
        if (!clear(c - half, c + half)) continue;
        // El portal de verdad ya está en este lado.
        if (k === portal && !(gap && flats.notch!.portal)) {
          if (!flats.cut) notePortal(def.id, i, side, c);
          const step = foot(c - 0.95, c + 0.95);
          const floor = step.high;
          const top = Math.min(2.5, Math.max(2, ceiling - floor - 0.45));
          // Portal: puerta de forja y cristal, con su escalón.
          quads.box(stone, c - 0.95, c + 0.95, step.low - 0.4, floor + top + 0.25, 0.07);
          quads.box(dark, c - 0.72, c + 0.72, floor + 0.03, floor + top, 0.09);
          glaze(c - 0.64, c + 0.64, floor + 0.1, floor + top - 0.08, 0.095, 'hall');
          doorside(quads, mats, c, 1.0, floor, foot, len, wear, taken);
          // Portero automático.
          quads.box(mats.solid(0xb8babb, 0.35, 0.6), c + 0.78, c + 0.9, floor + 1.25, floor + 1.6, 0.09);
          for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) quads.box(iron, c + x - 0.02, c + x + 0.02, floor + 0.05, floor + top - 0.02, 0.13);
          quads.box(stone, c - 0.95, c + 0.95, step.low - 0.4, floor + 0.06, 0.3);
          continue;
        }
        const style = rnd();
        const plain = sells(flats, i, c) ? (flats.fronts ? undefined : flats.plain) : flats.plain ?? 'home';
        const floor = foot(c - half, c + half).high;
        const room = ceiling - floor;
        // Calle abajo la planta baja es más alta: encima del local va un entresuelo.
        for (let y = floor + 4.4; y + 2.1 < ceiling; y += STOREY_M) {
          glaze(c - 0.6, c + 0.6, y, y + 1.3, 0.03, 'office');
          quads.box(trim, c - 0.72, c + 0.72, y - 0.08, y, 0.14);
          quads.box(trim, c - 0.72, c + 0.72, y + 1.3, y + 1.42, 0.1);
          quads.box(frame, c - 0.03, c + 0.03, y, y + 1.3, 0.06);
        }
        if (room < 2.75) {
          // Calle arriba solo cabe un ventanal bajo, o nada.
          if (room > 1.6) {
            glaze(c - half * 0.7, c + half * 0.7, floor + 0.55, ceiling - 0.45, 0.06, plain ? 'home' : 'shop');
            quads.box(frame, c - half * 0.7, c + half * 0.7, floor + 0.47, floor + 0.55, 0.1);
            quads.box(frame, c - 0.03, c + 0.03, floor + 0.55, ceiling - 0.45, 0.1);
          }
          continue;
        }
        /** Lo que baja el rótulo si el local queda bajo de techo. */
        const squeeze = Math.max(0, 3.5 - room);
        if (style < 0.16) {
          // Cierre echado.
          for (let y = floor + 0.1; y < floor + 2.7 - squeeze; y += 0.26) quads.box(shutter, c - half, c + half, y, y + 0.22, 0.07);
          continue;
        }
        if (plain) {
          const seed = life();
          if (plain === 'shed' && style < 0.45) {
            // Portón de la nave.
            const top = floor + Math.min(3.1, room - 0.35);
            for (let y = floor + 0.05; y < top; y += 0.26) quads.box(shutter, c - half, c + half, y, Math.min(top, y + 0.22), 0.07);
            if (step - half * 2 > 0.36) garagePlate(quads, mats, c + half + 0.2, floor + 1.5);
            continue;
          }
          // La casa, ventana con reja; la nave, ventanal alto y corrido.
          const [w, y0, y1] = plain === 'home' ? [Math.min(half, 0.65), floor + 1, floor + Math.min(2.3, room - 0.4)] : [half * 0.85, floor + Math.min(1.7, room - 1.3), floor + Math.min(2.7, room - 0.4)];
          glaze(c - w, c + w, y0, y1, 0.03, plain === 'home' ? 'home' : 'office', seed);
          quads.box(trim, c - w - 0.1, c + w + 0.1, y0 - 0.09, y0, 0.14);
          quads.box(frame, c - 0.03, c + 0.03, y0, y1, 0.06);
          if (plain === 'home') for (let x = -w; x <= w + 0.01; x += w / 3) quads.box(iron, c + x - 0.012, c + x + 0.012, y0, y1, 0.13, 0.1);
          continue;
        }
        const trade = tradeAt(def.id, i, k);
        const look = lookFor(trade.kind, trade.name);
        const inside = insideOf(trade.kind);
        const seed = life();
        const fascia = mats.solid(look.board, 0.6);
        glaze(c - half, c + half, floor + 0.4, floor + 2.65 - squeeze, 0.06, inside, seed);
        shine(quads, mats, side, ground, c - half, c + half, inside, seed);
        for (const x of [-half, 0, half]) quads.box(frame, c + x - 0.04, c + x + 0.04, floor + 0.35, floor + 2.7 - squeeze, 0.1);
        quads.box(frame, c - half, c + half, floor + 0.35, floor + 0.43, 0.1);
        quads.box(fascia, c - half - 0.1, c + half + 0.1, floor + 2.68 - squeeze, floor + 3.3 - squeeze, 0.16);
        hang(body, side, trade.name, look, c, floor + 2.99 - squeeze, half * 2 + 0.2, 0.56, 0.165);
        if (look.awning !== undefined && life() < 0.6) quads.box(mats.cloth(look.awning), c - half, c + half, floor + 2.58 - squeeze, floor + 2.68 - squeeze, 0.85);
        // Macetero o cartel en la puerta.
        if (life() < 0.22) {
          quads.box(mats.solid(0x4a3a2c, 0.8), c + half - 0.42, c + half - 0.08, floor, floor + 0.32, 0.34, 0.16);
          quads.box(mats.solid(0x44702f, 0.95), c + half - 0.46, c + half - 0.04, floor + 0.32, floor + 0.86, 0.4, 0.13);
        }
      }
    }

    for (let n = Math.max(1, from); n < flats.floors; n += 1) {
      const y = floorY(n);
      if (flats.coat) quads.box(mats.plasterTinted(n === 1 && flats.coat.low !== undefined ? flats.coat.low : flats.coat.band), 0, len, y - 0.34, y + 0.14, 0.06);
      else if (flats.civic) quads.box(trim, 0, len, y - 0.1, y + 0.12, 0.16);
      else if (n % 2 === 0) quads.box(trim, 0, len, y - 0.06, y + 0.06, 0.05);
      for (let k = 0; k < bays; k += 1) {
        const c = (k + 0.5) * step;
        if (flats.civic) {
          // Oficinas: bandas de ventanas entre costillas verticales.
          glaze(c - step / 2 + 0.14, c + step / 2 - 0.14, y + 0.85, y + 2.6, 0.05, 'office');
          quads.box(trim, c + step / 2 - 0.14, c + step / 2 + 0.14, y + 0.1, y + 2.95, 0.3);
          quads.box(frame, c - 0.03, c + 0.03, y + 0.85, y + 2.6, 0.09);
          continue;
        }
        const rise = y - foot(c - 0.7, c + 0.7).high;
        // El piso que queda por debajo de la calle no tiene huecos.
        if (rise < -0.5) continue;
        const terrace = every > 0 && k % every === every - 1 && step > 2.4 && len > 5 && rise > 2.4 && !(n === 1 && overLocal(flats.locals, i, c, step / 2));
        const w = terrace ? Math.min(1.05, step / 2 - 0.35) : Math.min(0.68, step / 2 - 0.35);
        const low = terrace ? y + 0.06 : y + 0.92;
        const high = y + 2.25;
        glaze(c - w, c + w, low, high, 0.03);
        quads.box(frame, c - 0.03, c + 0.03, low, high, 0.06);
        quads.box(trim, c - w - 0.1, c - w, low, high + 0.1, 0.08);
        quads.box(trim, c + w, c + w + 0.1, low, high + 0.1, 0.08);
        quads.box(trim, c - w - 0.1, c + w + 0.1, high, high + 0.12, 0.1);
        const drop = rnd();
        // Persianas: casi todas recogidas o a medias; alguna, echada del todo.
        if (drop > 0.35) quads.box(shutter, c - w, c + w, high - (high - low) * (drop > 0.93 ? 0.98 : 0.08 + (drop - 0.35) * 0.85), high, 0.07);
        if (!terrace) {
          quads.box(trim, c - w - 0.14, c + w + 0.14, low - 0.08, low, 0.16);
          const extra = life();
          if (extra < 0.13) airUnit(quads, mats, c, low - 0.72);
          else if (extra < 0.19 && rise > 2.4) {
            for (const s of [-1, 1]) quads.box(iron, c + s * 0.66 - 0.012, c + s * 0.66 + 0.012, low - 0.2, low - 0.17, 0.5);
            laundry(quads, mats, life, c - 0.64, c + 0.64, low - 0.18, 0.44);
          } else if (extra < 0.31) flowers(c - w, c + w, low, 0.02);
          continue;
        }
        const a = c - step / 2 + 0.12;
        const b = c + step / 2 - 0.12;
        quads.box(trim, a, b, y - 0.12, y + 0.05, deep);
        if (parapet) {
          quads.box(parapet, a, b, y + 0.05, y + 0.95, 0.08, deep - 0.08);
          for (const x of [a, b - 0.08]) quads.box(parapet, x, x + 0.08, y + 0.05, y + 0.95, deep - 0.08);
        } else {
          for (const [d, back] of [[0.04, deep - 0.05]] as const) {
            quads.box(iron, a, b, y + 0.95, y + 1, d, back);
            quads.box(iron, a, b, y + 0.12, y + 0.15, d, back);
            for (let x = a; x <= b; x += 0.16) quads.pane(iron, x, x + 0.025, y + 0.1, y + 0.96, back + d);
          }
          for (const x of [a, b - 0.03]) quads.box(iron, x, x + 0.03, y + 0.95, y + 1, deep - 0.05);
        }
        if (rnd() < 0.24) quads.box(awning, a, b, high - 0.05, high + 0.3, deep * 0.85);
        const mine = life();
        if (mine < 0.3) flowers(a + 0.1, b - 0.1, y + 0.62, deep - 0.3);
        else if (mine < 0.48) laundry(quads, mats, life, a + 0.12, b - 0.12, y + 1.5, deep - 0.16);
        else if (mine < 0.6) airUnit(quads, mats, a + 0.5, y + 0.06, 0.02);
        else if (mine < 0.7) dish(quads, mats, b - 0.3, y + 1.25, deep - 0.1);
      }
    }
    // Remate: cornisa y peto de la azotea.
    quads.box(trim, -0.08, len + 0.08, def.y1 - 0.12, def.y1 + 0.1, 0.22);
    if (!flats.clay && !flats.cut) quads.box(wall, 0, len, def.y1 + 0.1, def.y1 + 0.75, 0.04, -0.2);
    if (flats.clay && !flats.civic) gutter(quads, mats, len, def.y1 + 0.02, 0.24);
    // Bajante.
    if (len > 6 && !flats.civic) quads.box(mats.solid(0x8a877f, 0.55, 0.35), len - 0.24, len - 0.14, from === 0 ? foot(len - 0.3, len).high + 0.2 : floorY(from), def.y1 - 0.12, 0.12);
  });
  const front = def.poly.map((_, i) => edgeFrame(def.poly, i)).reduce((p, q) => (q.len > p.len ? q : p));
  if (!flats.clay && !flats.cut) dressRoof(quads, mats, def.poly, front.along, def.y1 + 0.04, wall, life, flats.loft);
  quads.build(body);
}

/** Bloque cortado a la altura de la cintura: suelo liso y arranque de los muros. */
export function flatsPlan(mats: Materials, def: BlockDef, flats: FlatsDef, ground: (x: number, z: number) => number): THREE.Group {
  const plan = new THREE.Group();
  const poly = flats.notch?.poly ?? def.poly;
  // En cuesta, la calle de arriba asomaría por el suelo: se corta por encima del punto más alto de la parcela.
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  let floor = flats.base;
  for (const p of poly) {
    floor = Math.max(floor, ground(p.x, p.z));
    Object.assign(box, { x0: Math.min(box.x0, p.x), x1: Math.max(box.x1, p.x), z0: Math.min(box.z0, p.z), z1: Math.max(box.z1, p.z) });
  }
  for (let x = box.x0; x < box.x1; x += 2) for (let z = box.z0; z < box.z1; z += 2) if (pointInPolygon(x, z, poly)) floor = Math.max(floor, ground(x, z));
  floor = Math.min(floor, def.y1 - 0.5);
  const shape = new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z)));
  plan.add(new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, floor + 0.12, 0), mats.surface('concrete')));
  const quads = new Quads();
  const wall = mats.plasterTinted(def.tint);
  poly.forEach((_, i) => {
    const { origin, along, out, len } = edgeFrame(poly, i);
    quads.frame(origin, along, out).box(wall, 0, len, def.y0, floor + 0.8, 0, -0.28);
  });
  quads.build(plan, false);
  bakeMetricUv(plan);
  mergeStatic(plan, mats.paintwork);
  for (const mesh of plan.children) mesh.receiveShadow = true;
  plan.userData.level = floor + 0.12;
  return plan;
}
