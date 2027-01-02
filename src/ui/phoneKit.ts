import type { Vec2 } from '../core/geom';
import { h } from './dom';

/** Piezas que comparten las aplicaciones del móvil. */
export const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
export const metres = (n: number): string => (n < 950 ? `${Math.max(10, Math.round(n / 10) * 10)} m` : `${(n / 1000).toFixed(1).replace('.', ',')} km`);
export const far = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

export const btn = (cls: string, act: () => void, ...children: (Node | string | null)[]): HTMLButtonElement => h(`button.${cls}`, { type: 'button', tabIndex: -1, onclick: act }, ...children);
export const para = (text: string): HTMLElement => h('p', {}, text);
export const label = (text: string): HTMLElement => h('h2', {}, text);

interface RowParts {
  lead?: Node | null;
  title: string;
  sub?: string;
  end?: string;
  count?: number;
}
export function row({ lead = null, title, sub, end, count = 0 }: RowParts, act: () => void): HTMLButtonElement {
  return btn('ph-row', act, lead, h('span', {}, h('b', {}, title), sub ? h('small', {}, sub) : null), end ? h('em', {}, end) : null, count > 0 ? h('i.ph-count', {}, String(count)) : null);
}
