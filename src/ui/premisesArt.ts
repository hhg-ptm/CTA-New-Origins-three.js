import type { GoodId, PremisesKind } from '../empire/catalog';

/** Dibujos propios para la pantalla de los negocios: como no hay modelo que retratar, se trazan a mano. */
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const svg = (body: string): string => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">${body}</svg>`)}`;

const box = (x: number, y: number, tint: string): string =>
  `<path d="M${x} ${y + 12}l22-10 22 10-22 10z" fill="#c29c66"/><path d="M${x} ${y + 12}v26l22 10V${y + 22}z" fill="#9c7a4c"/><path d="M${x + 44} ${y + 12}v26l-22 10V${y + 22}z" fill="#84643c"/><path d="M${x} ${y + 20}l22 10v9l-22-10z" fill="${tint}"/><path d="M${x + 44} ${y + 20}l-22 10v9l22-10z" fill="${tint}" opacity=".8"/>`;

export const goodImage = (_id: GoodId, tint: number): string => svg(`<ellipse cx="80" cy="102" rx="58" ry="9" fill="#000" opacity=".25"/>${box(34, 48, css(tint))}${box(82, 48, css(tint))}${box(58, 12, css(tint))}`);

const DRAWN: Readonly<Record<'feed' | 'cash' | 'work', string>> = {
  feed: svg('<ellipse cx="80" cy="104" rx="60" ry="8" fill="#000" opacity=".25"/><path d="M28 96h104v8H28z" fill="#8a6a40"/><path d="M34 62q-4 16 0 32h44V62z" fill="#55683f"/><path d="M82 62v32h44q4-16 0-32z" fill="#4a5a36"/><path d="M58 30q-4 16 0 30h46q4-16 0-30z" fill="#62784a"/><path d="M70 38h22v14H70z" fill="#e0d8ba"/><path d="M45 70h20v14H45zM94 70h20v14H94z" fill="#d4ccae"/>'),
  cash: svg('<ellipse cx="80" cy="104" rx="56" ry="8" fill="#000" opacity=".25"/><path d="M30 34h100v66H30z" fill="#3d4a52"/><path d="M36 40h88v54H36z" fill="#52626c"/><circle cx="96" cy="67" r="15" fill="#2c363c"/><circle cx="96" cy="67" r="10" fill="#aab6bc"/><path d="M96 58v18M87 67h18" stroke="#2c363c" stroke-width="3"/><path d="M48 54h20v4H48zM48 64h20v4H48zM48 74h20v4H48z" fill="#2c363c"/>'),
  work: svg('<path d="M28 20h104v68H28z" fill="#22282c"/><path d="M34 26h92v56H34z" fill="#1f3d4a"/><path d="M44 70l16-18 14 10 18-24 22 14" fill="none" stroke="#8fe0c0" stroke-width="4"/><path d="M68 88h24v10H68z" fill="#22282c"/><path d="M54 98h52v6H54z" fill="#30383c"/>'),
};
/** Retrato de alguien por sus iniciales, cada uno de su color. */
export function personImage(who: number, name: string): string {
  const hue = (who * 47) % 360;
  const letters = name.split(' ').map((w) => w[0]).join('').slice(0, 2);
  return svg(`<circle cx="80" cy="60" r="46" fill="hsl(${hue} 32% 42%)"/><text x="80" y="76" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="44" fill="#fff">${letters}</text>`);
}
export const deskImage = (what: keyof typeof DRAWN): string => DRAWN[what];

const TONES: Readonly<Record<PremisesKind, readonly [wall: string, gate: string]>> = { trastero: ['#d9d0bd', '#7a8a90'], cultivo: ['#cfd3c8', '#3f6b4e'], procesado: ['#d6d2c4', '#8a5a2a'], laboratorio: ['#e6e8e6', '#c8741e'], centro: ['#c4cac8', '#3a5a74'] };
const WIDE: Readonly<Record<PremisesKind, number>> = { trastero: 64, cultivo: 84, procesado: 92, laboratorio: 106, centro: 136 };
export function premisesImage(kind: PremisesKind): string {
  const [wall, gate] = TONES[kind];
  const w = WIDE[kind];
  const x = 80 - w / 2;
  const door = Math.min(46, w * 0.5);
  return svg(`<path d="M8 104h144v4H8z" fill="#6a665e"/><path d="M${x} 50L80 ${34 - w * 0.04} ${x + w} 50z" fill="#7d8488"/><path d="M${x} 50h${w}v54H${x}z" fill="${wall}"/><path d="M${x + 6} 54h${w - 12}v9H${x + 6}z" fill="#2c3034"/><path d="M${80 - door / 2} 68h${door}v36h-${door}z" fill="${gate}"/>${[75, 82, 89, 96].map((y) => `<path d="M${80 - door / 2} ${y}h${door}v1.5h-${door}z" fill="#000" opacity=".25"/>`).join('')}`);
}
