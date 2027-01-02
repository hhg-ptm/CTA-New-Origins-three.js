import { floorOf, paintOf, pieceOf } from '../estate/catalog';
import type { Decor } from '../estate/estate';
import type { Listing } from '../estate/listings';
import { wallsOf } from '../estate/plan';
import { outlineOf } from '../estate/decor';

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const n = (v: number): string => v.toFixed(2);

/** Plano de una vivienda como dibujo, con sus muebles y sus suelos. La calle queda abajo. */
export function planArt(listing: Listing, decor: Decor): HTMLElement {
  const { plan } = listing;
  const rooms = plan.rooms.map((r) => `<rect x="${n(r.x0)}" y="${n(r.z0)}" width="${n(r.x1 - r.x0)}" height="${n(r.z1 - r.z0)}" fill="${css(floorOf(decor.looks[r.id]!.floor).color)}"/>`);
  const stuff = [...listing.fixed, ...decor.items].flatMap((o) => {
    const piece = pieceOf(o.piece);
    if (!piece || piece.rest === 'wall' || piece.rest === 'ceiling') return [];
    return [`<path d="M${outlineOf(o, piece).map((p) => `${n(p.x)} ${n(p.z)}`).join('L')}Z" fill="${css(piece.tints[o.tint] ?? 0xcccccc)}" stroke="#171619" stroke-width=".04"/>`];
  });
  const walls = wallsOf(plan).flatMap((w) => {
    const [a, b] = w.sides;
    const tone = a && b ? '#171619' : '#000';
    const cuts = [...w.holes].sort((p, q) => p.from - q.from);
    const line = (from: number, to: number, color: string, wide: number): string => (w.axis === 'x' ? `<path d="M${n(from)} ${n(w.at)}H${n(to)}" stroke="${color}" stroke-width="${wide}"/>` : `<path d="M${n(w.at)} ${n(from)}V${n(to)}" stroke="${color}" stroke-width="${wide}"/>`);
    const out: string[] = [];
    let at = w.from;
    for (const hole of cuts) {
      if (hole.from > at) out.push(line(at, hole.from, tone, w.rail ? 0.07 : 0.18));
      if (hole.kind === 'window' || hole.kind === 'glass') out.push(line(hole.from, hole.to, '#8cc3ea', 0.12));
      if (hole.kind === 'entry') out.push(line(hole.from, hole.to, '#f2ab3c', 0.2));
      at = hole.to;
    }
    if (w.to > at) out.push(line(at, w.to, tone, w.rail ? 0.07 : 0.18));
    return out;
  });
  const node = document.createElement('div');
  node.className = 'ph-plan';
  node.style.background = css(paintOf(listing.look.paint).color);
  node.innerHTML = `<svg viewBox="-.3 -.3 ${n(plan.w + 0.6)} ${n(plan.d + 0.6)}" role="img" aria-label="Plano de ${listing.name}">${rooms.join('')}${stuff.join('')}${walls.join('')}</svg>`;
  return node;
}
