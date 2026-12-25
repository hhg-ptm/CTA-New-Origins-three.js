import { hallPolygon } from '../world/halls';
import { arcPlan, RING_ARCS } from '../world/bullring';
import { GLYPHS, INK, WIDTH_OF_ARROW, type MarkKind } from './mapInk';
import { rectPolygon, type Vec2 } from '../core/geom';
import { localToWorld } from '../world/building';
import { edgeFrame } from '../world/flats';
import { isShop } from '../world/shops';
import { inReach, type Rect } from '../world/reach';
import type { SurfaceKind, ZoneDef } from '../world/zone';

/** Encuadre: el punto del mundo `x, z` cae en el píxel `px, py` con `scale` píxeles por metro y girado `angle`. */
export interface MapView {
  x: number;
  z: number;
  px: number;
  py: number;
  scale: number;
  angle: number;
}

export interface Place extends Vec2 {
  name: string;
  kind: MarkKind;
  /** Horas a las que hay alguien. */
  when?: string;
  /** Gente que hoy no ha venido, o ya se ha ido. */
  away?: boolean;
}

type Ctx = CanvasRenderingContext2D;

/** Giro del plano para que un rumbo quede hacia arriba. */
export const headingUp = (fx: number, fz: number): number => -Math.PI / 2 - Math.atan2(fz, fx);

export function toScreen(v: MapView, x: number, z: number): [number, number] {
  const [dx, dz] = [(x - v.x) * v.scale, (z - v.z) * v.scale];
  const [c, s] = [Math.cos(v.angle), Math.sin(v.angle)];
  return [v.px + dx * c - dz * s, v.py + dx * s + dz * c];
}

export function toWorld(v: MapView, px: number, py: number): Vec2 {
  const [dx, dy] = [(px - v.px) / v.scale, (py - v.py) / v.scale];
  const [c, s] = [Math.cos(v.angle), Math.sin(v.angle)];
  return { x: v.x + dx * c + dy * s, z: v.z - dx * s + dy * c };
}

const SURFACE_INK: Record<SurfaceKind, string> = {
  paving: INK.ground, slabs: INK.walk, mosaic: INK.walk, cobble: INK.cobble, sand: INK.sand, soil: INK.park, field: INK.park, asphalt: INK.road, setts: INK.road,
};

const SHOP_MARK: Record<string, MarkKind> = { gunshop: 'gunshop', clothes: 'clothes', barber: 'barber', store: 'store', bar: 'bar' };

const LOCAL_MARK: Record<string, MarkKind> = Object.fromEntries([...['burger', 'pizza', 'kebab', 'sandwich', 'restaurant', 'tavern', 'pub', 'cafe', 'icecream', 'wine'].map((k) => [k, 'bar']), ['clothes', 'clothes'], ['shoes', 'clothes'], ['hairdresser', 'barber']]);

/** Para el minimapa se dibuja por hojas a esta escala, según se van viendo. */
const SHEET_SCALE = 2;
const SHEET_M = 512;
/** Lo que se monta una hoja sobre la siguiente, para que no se vea la junta. */
const LAP = 2;
const MAX_SHEETS = 24;

/** Una pieza del plano y el recuadro que ocupa. */
interface Piece extends Rect {
  poly: readonly Vec2[];
}

interface Drawing {
  layers: { ink: string; path: Path2D }[];
  blocks: Path2D;
  oldBlocks: Path2D;
  walls: Path2D;
  main: Path2D;
}

const pieceOf = (poly: readonly Vec2[]): Piece => {
  const piece = { poly, x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const { x, z } of poly) {
    piece.x0 = Math.min(piece.x0, x);
    piece.x1 = Math.max(piece.x1, x);
    piece.z0 = Math.min(piece.z0, z);
    piece.z1 = Math.max(piece.z1, z);
  }
  return piece;
};

interface Label {
  name: string;
  main: boolean;
  /** Tramos casi rectos donde cabe el nombre: centro, largo y giro. */
  spots: { x: number; z: number; length: number; angle: number }[];
}

/** Plano de la zona: dibujo de la ciudad, nombres y sitios. Lo usan el minimapa y el mapa grande. */
const clock = (hour: number): string => `${Math.floor(hour) % 24}:${hour % 1 ? '30' : '00'}`;

export class CityMap {
  readonly places: readonly Place[];
  /** Negocios con rótulo; salen al buscar y en la lista, sin llenar el plano de marcas. */
  readonly locals: readonly Place[];
  readonly bounds: ZoneDef['bounds'];
  private readonly floor: (Piece & { ink: string })[] = [];
  private readonly blocks: Piece[] = [];
  private readonly oldBlocks: Piece[] = [];
  private readonly walls: Piece[] = [];
  private readonly main: Piece[] = [];
  private readonly labels: Label[];
  private readonly squares: readonly (Vec2 & { name: string; r: number })[];
  private readonly sheets = new Map<string, HTMLCanvasElement>();
  /** El plano entero: solo hace falta con el mapa grande abierto. */
  private whole: Drawing | null = null;
  private readonly widths = new Map<string, number>();

  /** Mapa real, con sus fuentes por citar; no la zona inventada. */
  readonly real: boolean;

  constructor(private readonly zone: ZoneDef) {
    this.bounds = zone.bounds;
    this.locals = zone.blocks.flatMap((block) => (block.flats?.locals ?? []).map((l): Place => {
      const { origin, along, out } = edgeFrame(block.poly, l.edge);
      const s = (l.a + l.b) / 2;
      return { name: l.name, kind: LOCAL_MARK[l.kind] ?? 'store', x: origin.x + along.x * s + out.x * 1.6, z: origin.z + along.z * s + out.z * 1.6 };
    }));
    this.real = zone.chart !== undefined;
    for (const { kind, poly } of zone.surfaces) {
      // Todos con el mismo sentido: si no, dos pavimentos solapados se restan.
      const area = poly.reduce((sum, p, i) => sum + p.x * poly[(i + 1) % poly.length]!.z - poly[(i + 1) % poly.length]!.x * p.z, 0);
      this.floor.push({ ...pieceOf(area < 0 ? [...poly].reverse() : poly), ink: SURFACE_INK[kind] });
    }
    // Los tableros de los puentes no son suelo, pero la calle sigue por ellos.
    for (const d of zone.decks ?? []) if (d.kind === 'road') for (const { poly } of d.slabs) this.floor.push({ ...pieceOf(poly), ink: SURFACE_INK.asphalt });
    const trace = (list: Piece[], poly: readonly Vec2[]): void => { list.push(pieceOf(poly)); };
    for (const c of zone.courts ?? []) this.floor.push({ ...pieceOf(rectPolygon(c.x, c.z, c.w, c.d, c.angle)), ink: INK.walk });
    for (const p of zone.pools ?? []) this.floor.push({ ...pieceOf(p.poly), ink: INK.water });
    if (zone.bullring) for (let i = 0; i < RING_ARCS; i += 1) trace(this.oldBlocks, arcPlan(zone.bullring, i));
    for (const b of zone.blocks) trace(b.flats?.style ? this.oldBlocks : this.blocks, b.poly);
    for (const b of zone.buildings) if (!isShop(b.kind) || !zone.urban) trace(this.blocks, [[b.x0, b.z0], [b.x0 + b.w, b.z0], [b.x0 + b.w, b.z0 + b.d], [b.x0, b.z0 + b.d]].map(([x, z]) => localToWorld(b, x!, z!)));
    for (const h of zone.halls ?? []) trace(this.blocks, hallPolygon(h));
    for (const w of zone.walls) trace(this.walls, [w.a, w.b]);
    for (const s of zone.chart?.streets ?? []) if (s.main) for (const line of s.lines) trace(this.main, line.flatMap((x, i) => (i % 2 ? [] : [{ x, z: line[i + 1]! }])));
    this.labels = (zone.chart?.streets ?? []).map((s) => ({ name: short(s.name), main: s.main, spots: s.lines.flatMap(straights) }));
    this.squares = (zone.chart?.squares ?? []).map((s) => ({ ...s, name: s.name.replace(/^Calle /, 'C. ') }));
    this.places = [
      ...zone.buildings.flatMap((b): Place[] => {
        const kind = SHOP_MARK[b.kind ?? ''];
        if (!kind) return [];
        const at = localToWorld(b, b.x0 + b.w / 2, b.z0 + b.d + 0.6);
        return [{ name: titled(b.name ?? 'Comercio'), kind, x: at.x, z: at.z }];
      }),
      ...zone.garages.map((g): Place => ({ name: titled(g.style?.name ?? 'Taller'), kind: 'garage', x: g.bay.x, z: g.bay.z })),
      ...zone.dealers.map((d): Place => ({ name: titled(d.style?.name ?? 'Concesionario'), kind: 'garage', x: d.desk.x, z: d.desk.z })),
      ...(zone.chart?.sights ?? []).map((s): Place => ({ name: s.name, kind: s.kind as MarkKind, x: s.x, z: s.z })),
      ...(zone.corners ?? []).map((c): Place => ({ name: c.name, kind: 'people', x: c.x, z: c.z, when: c.hours.map(([a, b]) => `${clock(a)}–${clock(b)}`).join(' y ') })),
    ];
  }

  /** Marca de un grupo: si está, y dónde, cuando va andando. */
  move(name: string, at: Vec2 | null, here: boolean): void {
    const place = this.places.find((p) => p.name === name);
    if (!place) return;
    place.away = !here;
    if (at) [place.x, place.z] = [at.x, at.z];
  }

  /** Sitios, plazas y calles que contienen lo escrito, sin mirar tildes; primero los que empiezan así. */
  find(text: string): Place[] {
    const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const wanted = plain(text).trim().split(/\s+/).filter(Boolean);
    if (wanted.length === 0) return [];
    const middle = (line: readonly number[]): Vec2 => { const i = Math.floor(line.length / 4) * 2; return { x: line[i]!, z: line[i + 1]! }; };
    const all: Place[] = [
      ...this.places,
      ...this.locals,
      ...(this.zone.chart?.squares ?? []).map((s): Place => ({ name: s.name, kind: 'sight', x: s.x, z: s.z })),
      ...(this.zone.chart?.streets ?? []).map((s): Place => ({ name: s.name, kind: 'sight', ...middle([...s.lines].sort((a, b) => b.length - a.length)[0]!) })),
    ];
    const seen = new Set<string>();
    return all.map((p) => ({ p, name: plain(p.name) })).filter(({ name }) => wanted.every((w) => name.includes(w)) && !seen.has(name) && seen.add(name))
      .sort((a, b) => Number(b.name.startsWith(wanted[0]!)) - Number(a.name.startsWith(wanted[0]!)) || a.name.localeCompare(b.name)).slice(0, 30).map(({ p }) => p);
  }

  /** Calle o plaza en la que está un punto. */
  streetAt(x: number, z: number): string | null {
    const { chart } = this.zone;
    if (!chart) return null;
    const square = chart.squares.filter((s) => Math.hypot(s.x - x, s.z - z) < s.r * 0.95).sort((a, b) => a.r - b.r)[0];
    if (square) return square.name;
    let best: string | null = null;
    let near = 26;
    for (const s of chart.streets) for (const line of s.lines) {
      for (let i = 2; i < line.length; i += 2) {
        const [ax, az, bx, bz] = [line[i - 2]!, line[i - 1]!, line[i]!, line[i + 1]!];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const off = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (off < near) [near, best] = [off, s.name];
      }
    }
    return best;
  }

  /** La ciudad sin rótulos. */
  paint(ctx: Ctx, view: MapView, width: number, height: number, ratio: number): void {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = INK.outside;
    ctx.fillRect(0, 0, width, height);
    this.enter(ctx, view);
    this.drawCity(ctx, view.scale, this.whole ??= this.drawing());
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /** Lo mismo a partir del dibujo ya hecho: barato para cada fotograma. */
  stamp(ctx: Ctx, view: MapView, width: number, height: number, ratio: number, sky = false): void {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // En pleno vuelo, fuera de la ciudad se ve el cielo.
    if (sky) ctx.clearRect(0, 0, width, height);
    else {
      ctx.fillStyle = INK.outside;
      ctx.fillRect(0, 0, width, height);
    }
    this.enter(ctx, view);
    const far = Math.hypot(Math.max(view.px, width - view.px), Math.max(view.py, height - view.py)) / view.scale;
    for (let j = Math.floor((view.z - far) / SHEET_M); j <= Math.floor((view.z + far) / SHEET_M); j += 1) {
      for (let i = Math.floor((view.x - far) / SHEET_M); i <= Math.floor((view.x + far) / SHEET_M); i += 1) {
        const sheet = this.sheetAt(i, j);
        if (sheet) ctx.drawImage(sheet, i * SHEET_M - LAP, j * SHEET_M - LAP, SHEET_M + LAP * 2, SHEET_M + LAP * 2);
      }
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private sheetAt(i: number, j: number): HTMLCanvasElement | null {
    const [x, z] = [i * SHEET_M - LAP, j * SHEET_M - LAP];
    const size = SHEET_M + LAP * 2;
    const region = { x0: x, z0: z, x1: x + size, z1: z + size };
    if (!this.rects().some((r) => r.x0 < region.x1 && r.x1 > region.x0 && r.z0 < region.z1 && r.z1 > region.z0)) return null;
    const key = `${i},${j}`;
    const known = this.sheets.get(key);
    if (known) {
      // La recién usada, al final: se tira la que lleve más tiempo sin verse.
      this.sheets.delete(key);
      this.sheets.set(key, known);
      return known;
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * SHEET_SCALE;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(SHEET_SCALE, 0, 0, SHEET_SCALE, -x * SHEET_SCALE, -z * SHEET_SCALE);
    this.drawCity(ctx, SHEET_SCALE, this.drawing(region));
    this.sheets.set(key, canvas);
    if (this.sheets.size > MAX_SHEETS) this.sheets.delete(this.sheets.keys().next().value!);
    return canvas;
  }

  /** ¿Es sitio de la zona, y no el hueco entre dos de sus partes? */
  has(p: Vec2): boolean {
    return inReach(this.zone, p.x, p.z);
  }

  private rects(): readonly Rect[] {
    return (this.zone.reach ?? [this.bounds]).map((r) => ({ x0: r.x0 - 24, z0: r.z0 - 24, x1: r.x1 + 24, z1: r.z1 + 24 }));
  }

  /** Los trazos de un recuadro, o los de toda la ciudad. */
  private drawing(region?: Rect): Drawing {
    const out: Drawing = { layers: [], blocks: new Path2D(), oldBlocks: new Path2D(), walls: new Path2D(), main: new Path2D() };
    const seen = (p: Piece): boolean => !region || (p.x0 < region.x1 + 4 && p.x1 > region.x0 - 4 && p.z0 < region.z1 + 4 && p.z1 > region.z0 - 4);
    const trace = (path: Path2D, { poly }: Piece, shut = true): void => {
      for (let i = 0; i < poly.length; i += 1) path[i ? 'lineTo' : 'moveTo'](poly[i]!.x, poly[i]!.z);
      if (shut) path.closePath();
    };
    // Gana el último pavimento: se agrupan solo los seguidos del mismo color.
    for (const piece of this.floor) {
      if (!seen(piece)) continue;
      let layer = out.layers[out.layers.length - 1];
      if (layer?.ink !== piece.ink) out.layers.push(layer = { ink: piece.ink, path: new Path2D() });
      trace(layer.path, piece);
    }
    for (const p of this.blocks) if (seen(p)) trace(out.blocks, p);
    for (const p of this.oldBlocks) if (seen(p)) trace(out.oldBlocks, p);
    for (const p of this.walls) if (seen(p)) trace(out.walls, p, false);
    for (const p of this.main) if (seen(p)) trace(out.main, p, false);
    return out;
  }

  private enter(ctx: Ctx, v: MapView): void {
    ctx.translate(v.px, v.py);
    ctx.rotate(v.angle);
    ctx.scale(v.scale, v.scale);
    ctx.translate(-v.x, -v.z);
  }

  private drawCity(ctx: Ctx, scale: number, drawing: Drawing): void {
    ctx.save();
    ctx.beginPath();
    for (const r of this.rects()) ctx.rect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
    ctx.clip();
    for (const { ink, path } of drawing.layers) {
      ctx.fillStyle = ink;
      ctx.fill(path);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK.main;
    ctx.lineWidth = Math.max(5, 3 / scale);
    ctx.stroke(drawing.main);
    // Una sombra corta despega los edificios del suelo.
    ctx.save();
    ctx.translate(1.3, 1.6);
    ctx.fillStyle = INK.shadow;
    ctx.fill(drawing.blocks);
    ctx.fill(drawing.oldBlocks);
    ctx.restore();
    ctx.lineWidth = Math.max(0.35, 0.6 / scale);
    ctx.strokeStyle = INK.edge;
    ctx.fillStyle = INK.block;
    ctx.fill(drawing.blocks);
    ctx.stroke(drawing.blocks);
    ctx.fillStyle = INK.old;
    ctx.fill(drawing.oldBlocks);
    ctx.stroke(drawing.oldBlocks);
    ctx.strokeStyle = INK.wall;
    ctx.lineWidth = Math.max(0.6, 0.8 / scale);
    ctx.stroke(drawing.walls);
    ctx.restore();
  }

  /** Nombres de calles y plazas donde caben, sin pisarse. */
  names(ctx: Ctx, view: MapView, width: number, height: number, alpha: number, taken: DOMRectReadOnly[]): void {
    if (alpha <= 0) return;
    const size = Math.min(15, 10.5 + view.scale * 0.9);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const free = (x: number, y: number, w: number, h: number): boolean => {
      const box = new DOMRectReadOnly(x - w / 2, y - h / 2, w, h);
      if (taken.some((t) => box.left < t.right && box.right > t.left && box.top < t.bottom && box.bottom > t.top)) return false;
      taken.push(box);
      return true;
    };
    const write = (text: string, x: number, y: number, angle: number, ink: string): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK.halo;
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = ink;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    ctx.font = `600 ${size + 1.5}px ${INK.font}`;
    for (const s of this.squares) {
      const [x, y] = toScreen(view, s.x, s.z);
      if (s.r * view.scale < 17 || x < -80 || y < -20 || x > width + 80 || y > height + 20) continue;
      if (free(x, y, this.measure(ctx, s.name, size + 1.5) + 8, size + 8)) write(s.name, x, y, 0, INK.square);
    }
    for (const main of [true, false]) {
      ctx.font = `${main ? 600 : 400} ${size}px ${INK.font}`;
      for (const label of this.labels) {
        if (label.main !== main) continue;
        const long = this.measure(ctx, label.name, size) + 10;
        const placed: [number, number][] = [];
        for (const s of label.spots) {
          if (s.length * view.scale < long) continue;
          const [x, y] = toScreen(view, s.x, s.z);
          if (x < -60 || y < -60 || x > width + 60 || y > height + 60 || placed.some(([a, b]) => Math.hypot(a - x, b - y) < 340)) continue;
          let angle = s.angle + view.angle;
          angle -= Math.PI * Math.round(angle / Math.PI);
          const [c, n] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
          if (!free(x, y, long * c + size * n, long * n + size * c)) continue;
          write(label.name, x, y, angle, main ? INK.name : INK.lane);
          placed.push([x, y]);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private measure(ctx: Ctx, text: string, size: number): number {
    // El ancho crece con el cuerpo: se mide una vez.
    const known = this.widths.get(text);
    if (known) return known * size;
    const unit = ctx.measureText(text).width / size;
    this.widths.set(text, unit);
    return unit * size;
  }
}

/** Partes casi rectas de una calle, de mayor a menor. */
function straights(line: readonly number[]): Label['spots'] {
  const out: Label['spots'] = [];
  let start = 0;
  const add = (end: number): void => {
    const [ax, az, bx, bz] = [line[start]!, line[start + 1]!, line[end]!, line[end + 1]!];
    out.push({ x: (ax + bx) / 2, z: (az + bz) / 2, length: Math.hypot(bx - ax, bz - az), angle: Math.atan2(bz - az, bx - ax) });
  };
  for (let i = 4; i < line.length; i += 2) {
    const [sx, sz] = [line[start]!, line[start + 1]!];
    // Hasta que algún punto intermedio se separa de la cuerda.
    const [dx, dz] = [line[i]! - sx, line[i + 1]! - sz];
    const long = Math.hypot(dx, dz) || 1;
    let bent = false;
    for (let k = start + 2; k < i && !bent; k += 2) bent = Math.abs((line[k]! - sx) * dz - (line[k + 1]! - sz) * dx) / long > 3;
    if (!bent) continue;
    add(i - 2);
    start = i - 2;
  }
  add(line.length - 2);
  return out.sort((a, b) => b.length - a.length);
}

/** Como en los planos: «C. Pintores», «Av. de España». */
const short = (name: string): string => name.replace(/^Calle /, 'C. ').replace(/^Avenida/, 'Av.').replace(/^Plaza /, 'Pza. ');

/** De rótulo en mayúsculas a nombre: «BAR LA CIGÜEÑA» → «Bar La Cigüeña». */
function titled(name: string): string {
  return name.toLocaleLowerCase('es').replace(/(^|\s)\p{L}/gu, (c) => c.toLocaleUpperCase('es')).replace(/ (De|Y|Del) /g, (w) => w.toLocaleLowerCase('es'));
}

/** Recorrido: funda oscura y trazo vivo; a puntos lo que se anda. `part` lo dibuja solo hasta ahí. */
export function drawRoute(ctx: Ctx, view: MapView, points: readonly Vec2[], drive: { from: number; to: number } | null, width: number, ink: string = INK.route, part = 1): void {
  if (points.length < 2) return;
  const spots = points.map((p) => toScreen(view, p.x, p.z));
  let total = 0;
  const upTo = spots.map((p, i) => (total += i ? Math.hypot(p[0] - spots[i - 1]![0], p[1] - spots[i - 1]![1]) : 0));
  const limit = total * part;
  const run = (from: number, to: number, dotted: boolean): void => {
    if (to <= from || upTo[from]! >= limit) return;
    ctx.beginPath();
    ctx.moveTo(...spots[from]!);
    for (let i = from + 1; i <= to; i += 1) {
      if (upTo[i]! <= limit) {
        ctx.lineTo(...spots[i]!);
        continue;
      }
      const t = (limit - upTo[i - 1]!) / (upTo[i]! - upTo[i - 1]! || 1);
      ctx.lineTo(spots[i - 1]![0] + (spots[i]![0] - spots[i - 1]![0]) * t, spots[i - 1]![1] + (spots[i]![1] - spots[i - 1]![1]) * t);
      break;
    }
    ctx.setLineDash([]);
    if (dotted) ctx.setLineDash([0.01, width * 1.75]);
    ctx.strokeStyle = INK.casing;
    ctx.lineWidth = width + 3;
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = dotted ? width * 1.05 : width;
    ctx.stroke();
    ctx.setLineDash([]);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const last = points.length - 1;
  if (!drive) run(0, last, true);
  else {
    run(0, drive.from, true);
    run(drive.to, last, true);
    run(drive.from, drive.to, false);
  }
}

/** Chapa redonda con su dibujo. */
export function drawMark(ctx: Ctx, kind: MarkKind, x: number, y: number, size: number, lit = false): void {
  const { ink, back, path } = GLYPHS[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = lit ? INK.route : back;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK.casing;
  ctx.stroke();
  const k = (size * 0.62) / 24;
  ctx.scale(k, k);
  ctx.translate(-12, -12);
  ctx.fillStyle = lit ? INK.casing : ink;
  ctx.fill(path, 'evenodd');
  ctx.restore();
}

/** Punta de flecha del jugador; `angle` 0 apunta hacia arriba. */
/** Círculo de la zona en la que busca la policía. */
export function drawHunt(ctx: CanvasRenderingContext2D, view: MapView, zone: Vec2 & { r: number }): void {
  const [x, y] = toScreen(view, zone.x, zone.z);
  ctx.beginPath();
  ctx.arc(x, y, zone.r * view.scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(79, 143, 224, 0.16)';
  ctx.strokeStyle = 'rgba(79, 143, 224, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.fill();
  ctx.stroke();
}

export function drawArrow(ctx: Ctx, x: number, y: number, angle: number, size = WIDTH_OF_ARROW): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.62);
  ctx.lineTo(size * 0.46, size * 0.48);
  ctx.lineTo(0, size * 0.22);
  ctx.lineTo(-size * 0.46, size * 0.48);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK.casing;
  ctx.stroke();
  ctx.fillStyle = INK.me;
  ctx.fill();
  ctx.restore();
}

/** Banderín del destino, clavado en su punto. */
export function drawPin(ctx: Ctx, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-size * 0.12, -size * 0.36, -size * 0.42, -size * 0.45, -size * 0.42, -size * 0.8);
  ctx.arc(0, -size * 0.8, size * 0.42, Math.PI, 0);
  ctx.bezierCurveTo(size * 0.42, -size * 0.45, size * 0.12, -size * 0.36, 0, 0);
  ctx.closePath();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK.casing;
  ctx.fillStyle = INK.route;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -size * 0.8, size * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = INK.casing;
  ctx.fill();
  ctx.restore();
}
