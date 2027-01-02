import type { Vec2 } from '../core/geom';
import { BARRIOS } from '../empire/barrios';
import { GANGS } from '../empire/gangs';
import { SIDES, type Side, type Turf } from '../empire/sectors';
import { toScreen, type MapView } from './cityMap';
import { h } from './dom';

export const YOU_CSS = '#c6d84a';
export const sideColor = (side: Side): string => (side === 'you' ? YOU_CSS : GANGS[side].css);
export const sideName = (side: Side): string => (side === 'you' ? 'Tú' : GANGS[side].name);

/** Una zona ya lista para pintar. */
export interface ZoneInk {
  name: string;
  at: Vec2;
  poly: readonly Vec2[];
  /** Quien más pesa, si pesa algo, y cuánto. */
  side: Side | null;
  share: number;
  /** Manda de verdad; si no, se la disputan. */
  rules: boolean;
}

export function zoneInks(turf: Turf): ZoneInk[] {
  return BARRIOS.map(({ name, x, z, poly }) => {
    const best = SIDES.reduce((a, b) => (turf.share(name, b) > turf.share(name, a) ? b : a));
    const share = turf.share(name, best);
    return { name, at: { x, z }, poly, side: share >= 5 ? best : null, share, rules: turf.ruler(name) !== null };
  });
}

/** Cada zona con el color de quien manda, más fuerte cuanto más manda. */
export function drawZones(ctx: CanvasRenderingContext2D, view: MapView, zones: readonly ZoneInk[], alpha: number): void {
  if (alpha <= 0) return;
  ctx.save();
  for (const zone of zones) {
    ctx.beginPath();
    for (const [i, p] of zone.poly.entries()) {
      const [x, y] = toScreen(view, p.x, p.z);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    if (zone.side) {
      ctx.fillStyle = sideColor(zone.side);
      ctx.globalAlpha = alpha * (0.1 + (zone.share / 100) * 0.34);
      ctx.fill();
    }
    ctx.globalAlpha = alpha * 0.75;
    ctx.strokeStyle = 'rgba(243, 236, 221, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash(zone.rules ? [] : [7, 6]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // De cerca, el nombre estorba más que ayuda.
  ctx.globalAlpha = alpha * Math.min(1, Math.max(0, (1.1 - view.scale) / 0.4));
  const taken: [number, number][] = [];
  // Primero, los de más peso: el que no cabe se lee al acercarse.
  if (ctx.globalAlpha > 0.02) for (const zone of [...zones].sort((a, b) => b.share - a.share)) {
    const [x, y] = toScreen(view, zone.at.x, zone.at.z);
    if (taken.some(([ox, oy]) => Math.abs(ox - x) < 112 && Math.abs(oy - y) < 36)) continue;
    taken.push([x, y]);
    const text = zone.side ? `${sideName(zone.side)} ${Math.round(zone.share)} %` : 'De nadie';
    ctx.strokeStyle = 'rgba(20, 18, 16, 0.85)';
    ctx.lineWidth = 4;
    ctx.font = '600 15px Barlow, sans-serif';
    ctx.strokeText(zone.name, x, y - 9);
    ctx.fillStyle = '#f3ecdd';
    ctx.fillText(zone.name, x, y - 9);
    ctx.font = '600 12px Barlow, sans-serif';
    ctx.strokeText(text, x, y + 8);
    ctx.fillStyle = zone.side ? sideColor(zone.side) : '#b9b0a0';
    ctx.fillText(text, x, y + 8);
  }
  ctx.restore();
}

/** Qué color es cada cual. */
export const zoneKey = (): HTMLElement => h('div.map-sides', {}, ...SIDES.map((side) => h('span', {}, h('i', { style: `background:${sideColor(side)}` }), sideName(side))));
