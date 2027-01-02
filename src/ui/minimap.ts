import { distanceLabel } from '../core/navigate';
import type { Vec2 } from '../core/geom';
import type { HaulMark } from '../street/haulage';
import type { PremisesMark } from '../street/premisesMarks';
import type { SaleMark } from '../street/saleMarks';
import { drawArrow, drawHunt, drawMark, drawPin, drawProperty, drawRoute, headingUp, toScreen, type CityMap, type MapView } from './cityMap';
import { h, put } from './dom';
import { INK } from './mapInk';

export interface MapNow {
  me: Vec2;
  /** Hacia dónde mira el jugador o su coche. */
  facing: Vec2;
  /** Hacia dónde mira la cámara. */
  up: Vec2;
  /** En m/s: en marcha se ve más lejos. */
  speed: number;
  cars: readonly Vec2[];
  /** Casa y garajes del jugador. */
  estate: readonly (Vec2 & { name: string; note: string; kind: 'home' | 'lockup'; live: boolean })[];
  /** Casas, pisos y garajes que se venden. */
  sale: readonly SaleMark[];
  /** Negocios: los suyos y los que se venden. */
  premises: { readonly owned: readonly PremisesMark[]; readonly sale: readonly PremisesMark[] };
  /** Lo de los negocios que va de camino, y quien vende en la calle. */
  hauls: readonly HaulMark[];
  /** Lo que marca el encargo en marcha. */
  jobs: readonly (Vec2 & { name: string })[];
  /** Pisos del jugador. */
  homes: readonly (Vec2 & { name: string; note: string; kind: 'flat' })[];
  /** Agentes y coches patrulla; con rumbo, se ve hacia dónde miran. */
  police: readonly (Vec2 & { heading?: number | undefined })[];
  /** Zona en la que lo buscan. */
  hunt: (Vec2 & { r: number }) | null;
  target: Vec2 | null;
  route: { points: readonly Vec2[]; drive: { from: number; to: number } | null };
  metres: number;
}

const W = 244;
const H = 158;
/** El jugador queda algo por debajo del centro: importa más lo que viene. */
const ANCHOR = { x: W / 2, y: H * 0.6 };

/** Plano pequeño de la esquina, girado como la cámara. */
export class Minimap {
  private readonly canvas = h('canvas.minimap-map', { width: W, height: H });
  private readonly street = h('span.minimap-street');
  private readonly left = h('span.minimap-left');
  readonly root = h('div.minimap', {}, this.canvas, h('div.minimap-row', {}, this.street, this.left));
  private readonly ctx = this.canvas.getContext('2d')!;
  private scale = 1.5;
  private ratio = 0;
  private lastView: MapView = { x: 0, z: 0, px: ANCHOR.x, py: ANCHOR.y, scale: 1.5, angle: 0 };

  constructor(private readonly city: CityMap) {}

  /** Encuadre actual y hueco que ocupa en la pantalla: de ahí despega el mapa grande. */
  get pose(): { view: MapView; rect: DOMRect } {
    return { view: this.lastView, rect: this.canvas.getBoundingClientRect() };
  }

  draw(now: MapNow, dt: number): void {
    const { ctx } = this;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (ratio !== this.ratio) {
      this.ratio = ratio;
      this.canvas.width = W * ratio;
      this.canvas.height = H * ratio;
    }
    const wanted = 1.75 - 0.85 * Math.min(1, Math.max(0, now.speed - 4) / 14);
    this.scale += (wanted - this.scale) * (1 - Math.exp(-1.6 * dt));
    const angle = headingUp(now.up.x, now.up.z);
    const view = this.lastView = { x: now.me.x, z: now.me.z, px: ANCHOR.x, py: ANCHOR.y, scale: this.scale, angle };
    this.city.stamp(ctx, view, W, H, ratio);
    drawRoute(ctx, view, now.route.points, now.route.drive, 4.5);

    for (const p of this.city.places) {
      if (p.kind === 'palace' || p.kind === 'museum' || p.away) continue;
      const [x, y] = toScreen(view, p.x, p.z);
      if (x > 6 && y > 6 && x < W - 6 && y < H - 6) drawMark(ctx, p.kind, x, y, 17);
    }
    if (now.hunt) drawHunt(ctx, view, now.hunt);
    for (const p of now.police) {
      const [x, y] = toScreen(view, p.x, p.z);
      if (now.hunt && p.heading !== undefined) {
        // Hasta donde alcanza la vista de cada uno.
        const [fx, fy] = toScreen(view, p.x + Math.sin(p.heading) * 20, p.z + Math.cos(p.heading) * 20);
        const aim = Math.atan2(fy - y, fx - x);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, Math.hypot(fx - x, fy - y), aim - 0.75, aim + 0.75);
        ctx.closePath();
        ctx.fillStyle = 'rgba(79, 143, 224, 0.28)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = INK.police;
      ctx.strokeStyle = INK.me;
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
    }
    for (const o of now.homes) {
      const [x, y] = toScreen(view, o.x, o.z);
      const [ex, ey] = this.edge(x, y, 10);
      if (ex === x && ey === y) drawMark(ctx, o.kind, x, y, 18);
    }
    for (const b of now.premises.owned) {
      const [x, y] = toScreen(view, b.x, b.z);
      const [ex, ey] = this.edge(x, y, 12);
      if (b.urgent || (ex === x && ey === y)) drawProperty(ctx, b, ex, ey, 18);
    }
    for (const t of now.hauls) {
      const [x, y] = toScreen(view, t.x, t.z);
      if (x > 9 && y > 9 && x < W - 9 && y < H - 9) drawMark(ctx, t.kind, x, y, 16);
    }
    // Su casa, el coche propio y el destino no se pierden: si caen fuera, se quedan en el borde.
    for (const e of now.estate) {
      const [x, y] = toScreen(view, e.x, e.z);
      const [ex, ey] = this.edge(x, y, 11);
      if (e.live || (ex === x && ey === y)) drawMark(ctx, e.kind, ex, ey, 18);
    }
    for (const c of now.cars) if (Math.hypot(c.x - now.me.x, c.z - now.me.z) > 4) drawMark(ctx, 'car', ...this.edge(...toScreen(view, c.x, c.z), 11), 18);
    if (now.target) {
      const [x, y] = toScreen(view, now.target.x, now.target.z);
      const [ex, ey] = this.edge(x, y, 12);
      if (ex === x && ey === y) drawPin(ctx, x, y, 22);
      else {
        ctx.beginPath();
        ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = INK.route;
        ctx.strokeStyle = INK.casing;
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
      }
    }
    for (const j of now.jobs) drawMark(ctx, 'job', ...this.edge(...toScreen(view, j.x, j.z), 12), 21);
    const [nx, ny] = this.edge(ANCHOR.x + Math.sin(angle) * 900, ANCHOR.y - Math.cos(angle) * 900, 12);
    ctx.font = `700 14px ${INK.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK.halo;
    ctx.strokeText('N', nx, ny);
    ctx.fillStyle = INK.name;
    ctx.fillText('N', nx, ny);
    drawArrow(ctx, ANCHOR.x, ANCHOR.y, Math.atan2(now.facing.x, -now.facing.z) + angle);
  }

  /** Rótulos de debajo; basta con ponerlos al día unas veces por segundo. */
  label(now: MapNow): void {
    put(this.street, this.city.streetAt(now.me.x, now.me.z) ?? '');
    put(this.left, now.target ? distanceLabel(now.metres) : '');
  }

  /** Lleva un punto de fuera al borde, en línea recta desde el jugador. */
  private edge(x: number, y: number, inset: number): [number, number] {
    const [dx, dy] = [x - ANCHOR.x, y - ANCHOR.y];
    const kx = dx > 0 ? (W - inset - ANCHOR.x) / dx : dx < 0 ? (inset - ANCHOR.x) / dx : Infinity;
    const ky = dy > 0 ? (H - inset - ANCHOR.y) / dy : dy < 0 ? (inset - ANCHOR.y) / dy : Infinity;
    const k = Math.min(1, kx, ky);
    return k === 1 ? [x, y] : [ANCHOR.x + dx * k, ANCHOR.y + dy * k];
  }
}
