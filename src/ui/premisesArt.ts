import type { GoodId, PremisesKind } from '../empire/catalog';
import type { UpgradeId } from '../empire/upgrades';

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
const BETTER: Readonly<Record<UpgradeId, string>> = {
  almacen: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M36 16h6v90h-6zM118 16h6v90h-6z" fill="#7d8488"/><path d="M36 38h88v4H36zM36 62h88v4H36zM36 86h88v4H36z" fill="#a4aaac"/><path d="M46 22h22v16H46zM72 24h18v14H72zM48 48h26v14H48zM84 46h22v16H84zM46 70h20v16H46zM74 72h28v14H74z" fill="#a98352"/><path d="M36 14h88v4H36z" fill="#d8a52a"/>'),
  equipo: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M34 70h92v32H34z" fill="#3c444a"/><path d="M44 34h30v36H44z" fill="#2f6a8a"/><path d="M56 22h6v12h-6z" fill="#b5713a"/><circle cx="102" cy="52" r="18" fill="none" stroke="#b4babc" stroke-width="8" stroke-dasharray="9 5"/><circle cx="102" cy="52" r="8" fill="#b4babc"/><path d="M44 78h34v16H44z" fill="#1f3d4a"/><path d="M48 90l8-8 7 5 10-8" fill="none" stroke="#8fe0c0" stroke-width="2.5"/>'),
  ampliacion: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M24 56h112v7H24z" fill="#a07c50"/><path d="M28 63h5v42h-5zM127 63h5v42h-5z" fill="#4a5258"/><path d="M38 34h24v22H38zM66 30h26v26H66zM98 36h22v20H98z" fill="#a98352"/><path d="M50 44l-10 60M62 44l-10 60M48 62h11M46 76h11M43 90h11" stroke="#d8a52a" stroke-width="3.5" fill="none"/>'),
  seguridad: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M80 14l42 14v30q0 32-42 48q-42-16-42-48V28z" fill="#3c444a"/><path d="M80 24l32 11v24q0 24-32 37z" fill="#54606a"/><path d="M66 56v-8q0-14 14-14t14 14v8" fill="none" stroke="#d8a52a" stroke-width="6"/><path d="M60 56h40v26H60z" fill="#d8a52a"/>'),
  camaras: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M40 20h10v34H40z" fill="#7d8488"/><path d="M50 32h14v8H50z" fill="#7d8488"/><path d="M60 24l56 14-6 26-56-14z" fill="#e6e8e4"/><circle cx="110" cy="52" r="10" fill="#24282c"/><circle cx="110" cy="52" r="4.5" fill="#2f6a8a"/><path d="M48 74h64v28H48z" fill="#24282c"/><path d="M52 78h27v9H52zM81 89h27v9H81z" fill="#1f3d4a"/><path d="M81 78h27v9H81zM52 89h27v9H52z" fill="#8fe0c0"/>'),
  gestion: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M30 92h100v8H30z" fill="#9a7248"/><path d="M36 30h14v62H36z" fill="#8a3a32"/><path d="M52 30h14v62H52z" fill="#2f5a7a"/><path d="M68 30h14v62H68z" fill="#3f6b4e"/><path d="M39 40h8v14h-8zM55 40h8v14h-8zM71 40h8v14h-8z" fill="#f0ead8"/><path d="M90 46h38v30H90z" fill="#24282c"/><path d="M93 49h32v24H93z" fill="#1f3d4a"/><path d="M97 70v-8h5v8zM105 70V56h5v14zM113 70v-11h5v11z" fill="#8fe0c0"/><path d="M104 76h10v16h-10z" fill="#24282c"/>'),
  aspecto: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M20 20h120v84H20z" fill="#d9d0bd"/><path d="M20 66h120v38H20z" fill="#2f5f5a"/><path d="M20 62h120v4H20z" fill="#d8a52a"/><path d="M79 20h2v16h-2z" fill="#24282c"/><path d="M62 48q0-12 18-12t18 12z" fill="#24282c"/><ellipse cx="80" cy="49" rx="14" ry="3" fill="#fff6e2"/><path d="M44 92h72l12 12H32z" fill="#8a3a32"/><path d="M46 95h68l3 3H43z" fill="#e2dcc8"/>'),
  furgoneta: svg('<ellipse cx="80" cy="106" rx="56" ry="7" fill="#000" opacity=".22"/><path d="M16 40h86v52H16z" fill="#e4e2dc"/><path d="M102 50h20l20 22v20h-40z" fill="#e4e2dc"/><path d="M107 55h13l14 17h-27z" fill="#2c3a44"/><path d="M16 74h126v6H16z" fill="#3f6b4e"/><path d="M16 90h126v5H16z" fill="#3c444a"/><circle cx="42" cy="95" r="12" fill="#1b1c1e"/><circle cx="42" cy="95" r="5" fill="#9a9fa2"/><circle cx="116" cy="95" r="12" fill="#1b1c1e"/><circle cx="116" cy="95" r="5" fill="#9a9fa2"/>'),
};
export const upgradeImage = (id: UpgradeId): string => BETTER[id];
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
