import { hallPolygon } from '../world/halls';
import { mallRing } from '../world/mallPlan';
import { arcPlan, RING_ARCS } from '../world/bullring';
import { LAYER } from './mapPainter';
import { MapTiles } from './mapTiles';
import { GLYPHS, INK, WIDTH_OF_ARROW, type MarkKind } from './mapInk';
import { rectPolygon, type Vec2 } from '../core/geom';
import { localToWorld } from '../world/building';
import { edgeFrame } from '../world/flats';
import { isShop } from '../world/shops';
import { inReach } from '../world/reach';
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
  /** Lo que hay que saber de él: su precio, lo que le pasa. */
  note?: string;
  /** Lleva un aviso encima. */
  warn?: boolean;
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
  paving: INK.ground, slabs: INK.walk, mosaic: INK.walk, cobble: INK.cobble, sand: INK.sand, soil: INK.trail, field: INK.park, asphalt: INK.road, setts: INK.road, pavers: INK.road,
};

const SHOP_MARK: Record<string, MarkKind> = { gunshop: 'gunshop', clothes: 'clothes', barber: 'barber', store: 'store', bar: 'bar' };

const LOCAL_MARK: Record<string, MarkKind> = Object.fromEntries([...['burger', 'pizza', 'kebab', 'sandwich', 'restaurant', 'tavern', 'pub', 'cafe', 'icecream', 'wine'].map((k) => [k, 'bar']), ['clothes', 'clothes'], ['shoes', 'clothes'], ['hairdresser', 'barber']]);

/** Cuerpo de los rótulos guardados. */
const SPRITE_PX = 14;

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
  /** Hasta dónde hay plano dibujado: la zona y sus alrededores. */
  readonly drawn: ZoneDef['bounds'];
  private readonly labels: Label[];
  private readonly squares: readonly (Vec2 & { name: string; r: number })[];
  private readonly tiles: MapTiles;
  private readonly widths = new Map<string, number>();
  /** Rótulos ya dibujados, para moverlos sin volver a trazar las letras. */
  private readonly sprites = new Map<string, HTMLCanvasElement>();

  /** Mapa real, con sus fuentes por citar; no la zona inventada. */
  readonly real: boolean;

  constructor(private readonly zone: ZoneDef) {
    this.bounds = zone.bounds;
    const around = zone.chart?.around;
    this.drawn = around?.bounds ?? zone.bounds;
    this.locals = zone.blocks.flatMap((block) => (block.flats?.locals ?? []).map((l): Place => {
      const { origin, along, out } = edgeFrame(block.poly, l.edge);
      const s = (l.a + l.b) / 2;
      return { name: l.name, kind: LOCAL_MARK[l.kind] ?? 'store', x: origin.x + along.x * s + out.x * 1.6, z: origin.z + along.z * s + out.z * 1.6 };
    }));
    this.real = zone.chart !== undefined;
    const points: number[] = [];
    const starts: number[] = [0];
    const layers: number[] = [];
    const inkOf: number[] = [];
    const inks = [...new Set([...Object.values(SURFACE_INK), INK.walk, INK.water])];
    const add = (layer: keyof typeof LAYER, poly: readonly Vec2[], ink: string = inks[0]!): void => {
      for (const p of poly) points.push(p.x, p.z);
      starts.push(points.length / 2);
      layers.push(LAYER[layer]);
      inkOf.push(inks.indexOf(ink));
    };
    const ring = (flat: readonly number[]): Vec2[] => flat.flatMap((x, i) => (i % 2 ? [] : [{ x, z: flat[i + 1]! }]));
    if (around) {
      const { x0, z0, x1, z1 } = around.bounds;
      add('floor', [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], INK.park);
      for (const town of around.town) add('floor', ring(town), INK.ground);
      for (const water of around.water) add('floor', ring(water), INK.water);
      for (const kind of ['river', 'trail', 'rail', 'lane', 'main', 'block'] as const) for (const line of around[kind]) add(kind, ring(line));
    }
    for (const { kind, poly } of zone.surfaces) {
      // Todos con el mismo sentido: si no, dos pavimentos solapados se restan.
      const area = poly.reduce((sum, p, i) => sum + p.x * poly[(i + 1) % poly.length]!.z - poly[(i + 1) % poly.length]!.x * p.z, 0);
      add('floor', area < 0 ? [...poly].reverse() : poly, SURFACE_INK[kind]);
    }
    // Los tableros de los puentes no son suelo, pero la calle sigue por ellos.
    for (const d of zone.decks ?? []) if (d.kind === 'road' && !d.hollow) for (const { poly } of d.slabs) add('floor', poly, SURFACE_INK.asphalt);
    for (const c of zone.courts ?? []) add('floor', rectPolygon(c.x, c.z, c.w, c.d, c.angle), INK.walk);
    for (const p of zone.pools ?? []) add('floor', p.poly, INK.water);
    if (zone.bullring) for (let i = 0; i < RING_ARCS; i += 1) add('old', arcPlan(zone.bullring, i));
    for (const b of zone.blocks) add(b.flats?.style ? 'old' : 'block', b.poly);
    for (const b of [...zone.buildings, ...(zone.villas ?? [])]) if (!isShop(b.kind) || !zone.urban) add('block', [[b.x0, b.z0], [b.x0 + b.w, b.z0], [b.x0 + b.w, b.z0 + b.d], [b.x0, b.z0 + b.d]].map(([x, z]) => localToWorld(b, x!, z!)));
    for (const h of zone.halls ?? []) add('block', hallPolygon(h));
    if (zone.mall) add('block', mallRing(zone.mall));
    for (const w of zone.walls) add('wall', [w.a, w.b]);
    for (const s of zone.chart?.streets ?? []) if (s.main) for (const line of s.lines) add('main', line.flatMap((x, i) => (i % 2 ? [] : [{ x, z: line[i + 1]! }])));
    for (const t of zone.railway?.tracks ?? []) add('rail', ring(t.line));
    for (const s of zone.streams ?? []) add('river', ring(s.line.filter((_, i) => i % 3 !== 2)));
    this.tiles = new MapTiles({
      points: new Float32Array(points), starts: new Uint32Array(starts), layer: new Uint8Array(layers), ink: new Uint8Array(inkOf), inks,
      reach: around ? [around.bounds] : (zone.reach ?? [zone.bounds]).map((r) => ({ x0: r.x0 - 24, z0: r.z0 - 24, x1: r.x1 + 24, z1: r.z1 + 24 })),
    });
    this.labels = (zone.chart?.streets ?? []).map((s) => ({ name: short(s.name), main: s.main, spots: s.lines.flatMap(straights) }));
    this.squares = [...(zone.chart?.squares ?? []), ...(around?.places ?? [])].map((s) => ({ ...s, name: s.name.replace(/^Calle /, 'C. ') }));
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

  /** Cambia cuando hay teselas nuevas que enseñar. */
  get version(): number {
    return this.tiles.version;
  }

  /** La ciudad sin rótulos, a partir de las teselas ya hechas: barato para cada fotograma. */
  stamp(ctx: Ctx, view: MapView, width: number, height: number, ratio: number, sky = false): void {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // En pleno vuelo, fuera de la ciudad se ve el cielo.
    if (sky) ctx.clearRect(0, 0, width, height);
    else {
      ctx.fillStyle = INK.outside;
      ctx.fillRect(0, 0, width, height);
    }
    const corners = [[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => toWorld(view, x!, y!));
    const [xs, zs] = [corners.map((p) => p.x), corners.map((p) => p.z)];
    this.enter(ctx, view);
    this.tiles.draw(ctx, { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }, view.scale * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /** ¿Es sitio de la zona, y no el hueco entre dos de sus partes? */
  has(p: Vec2): boolean {
    return inReach(this.zone, p.x, p.z);
  }

  private enter(ctx: Ctx, v: MapView): void {
    ctx.translate(v.px, v.py);
    ctx.rotate(v.angle);
    ctx.scale(v.scale, v.scale);
    ctx.translate(-v.x, -v.z);
  }

  /** Nombres de calles y plazas donde caben, sin pisarse. Con `moving` van de copia: trazar letras giradas en cada fotograma se nota. */
  names(ctx: Ctx, view: MapView, width: number, height: number, alpha: number, taken: DOMRectReadOnly[], moving = false): void {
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
    let fresh = 5;
    const write = (text: string, x: number, y: number, angle: number, ink: string, body: number, weight: number): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (moving) {
        // Pocos nuevos por fotograma: van apareciendo.
        const known = this.sprites.get(text) ?? (fresh > 0 ? this.sprite(text, ink, weight) : null);
        if (!this.sprites.has(text)) fresh -= 1;
        if (known) {
          this.sprites.set(text, known);
          const k = body / SPRITE_PX / 2;
          ctx.drawImage(known, (-known.width * k) / 2, (-known.height * k) / 2, known.width * k, known.height * k);
        }
        ctx.restore();
        return;
      }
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
      if (free(x, y, this.measure(ctx, s.name, size + 1.5) + 8, size + 8)) write(s.name, x, y, 0, INK.square, size + 1.5, 600);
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
          write(label.name, x, y, angle, main ? INK.name : INK.lane, size, main ? 600 : 400);
          placed.push([x, y]);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Un rótulo suelto, al doble de tamaño para que gire sin dientes. */
  private sprite(text: string, ink: string, weight: number): HTMLCanvasElement {
    if (this.sprites.size > 500) this.sprites.clear();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const font = `${weight} ${SPRITE_PX}px ${INK.font}`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width + 10) * 2;
    canvas.height = (SPRITE_PX + 10) * 2;
    ctx.setTransform(2, 0, 0, 2, canvas.width / 2, canvas.height / 2);
    Object.assign(ctx, { font, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 3.5, strokeStyle: INK.halo, fillStyle: ink });
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
    return canvas;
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

/** Chapa pequeña en la esquina de otra: el euro de lo que se vende o el aviso de lo que va mal. */
function drawBadge(ctx: Ctx, what: 'sale' | 'warn', x: number, y: number, size: number): void {
  const r = size * 0.29;
  ctx.save();
  ctx.translate(x + size * 0.38, y - size * 0.36);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = what === 'warn' ? '#e0452f' : '#f3ecdd';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK.casing;
  ctx.stroke();
  ctx.font = `800 ${(r * 1.7).toFixed(1)}px ${INK.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = what === 'warn' ? '#fff6ea' : '#1b1a1d';
  ctx.fillText(what === 'warn' ? '!' : '€', 0, r * 0.1);
  ctx.restore();
}

const SOLD_HERE: ReadonlySet<MarkKind> = new Set(['forsale', 'homesale', 'flatsale', 'lockupsale']);

/** Una propiedad o un negocio: lo suyo en verde y lo que se vende en gris, con su aviso o su euro encima. */
export function drawProperty(ctx: Ctx, p: Pick<Place, 'kind' | 'warn'>, x: number, y: number, size: number, lit = false): void {
  drawMark(ctx, p.kind, x, y, size, lit);
  if (p.warn) drawBadge(ctx, 'warn', x, y, size);
  else if (SOLD_HERE.has(p.kind)) drawBadge(ctx, 'sale', x, y, size);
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
