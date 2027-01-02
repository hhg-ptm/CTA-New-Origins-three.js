import type { EstateSite } from '../estate/catalog';

/** Dibujos propios de garajes y casas, trazados a mano como los de los negocios. */
const svg = (body: string): string => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><path d="M8 104h144v4H8z" fill="#6a665e"/>${body}</svg>`)}`;
const sash = (x: number, y: number, w = 14, h = 18): string => `<path d="M${x - 2} ${y - 2}h${w + 4}v${h + 4}h-${w + 4}z" fill="#f2ece0"/><path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#3f5a66"/><path d="M${x + w / 2 - 0.7} ${y}h1.4v${h}h-1.4zM${x} ${y + h / 2 - 0.7}h${w}v1.4h-${w}z" fill="#f2ece0"/>`;
const door = (x: number, tint: string): string => `<path d="M${x - 2} 76h18v28h-18z" fill="#f2ece0"/><path d="M${x} 78h14v26h-14z" fill="${tint}"/><circle cx="${x + 11}" cy="92" r="1.2" fill="#e0b84a"/>`;
const shutter = (x: number, w: number, tint: string): string => `<path d="M${x} 66h${w}v38h-${w}z" fill="${tint}"/>${[73, 80, 87, 94].map((y) => `<path d="M${x} ${y}h${w}v1.5h-${w}z" fill="#000" opacity=".25"/>`).join('')}`;
const shed = (w: number, wall: string, gate: string): string => {
  const x = 80 - w / 2;
  return `<path d="M${x} 50L80 ${36 - w * 0.05} ${x + w} 50z" fill="#7d8488"/><path d="M${x} 50h${w}v54h-${w}z" fill="${wall}"/><path d="M${x + 6} 53h${w - 12}v9h-${w - 12}z" fill="#2c3034"/>${shutter(80 - Math.min(52, w * 0.62) / 2, Math.min(52, w * 0.62), gate)}`;
};

const DRAWN: Readonly<Record<EstateSite['kind'], string>> = {
  cochera: svg(shed(60, '#e6dcc8', '#4a6a4e')),
  garaje: svg(shed(94, '#cfd2cd', '#2c4f74')),
  nave: svg(shed(132, '#b4babb', '#8a2f2a')),
  anejo: svg(shed(80, '#f0ede6', '#3a4044')),
  villa: '',
  patio: svg(`<path d="M28 58h104v46h-104z" fill="#f4f0e6"/><path d="M22 58l10-14h96l10 14z" fill="#b5603c"/>${[36, 56, 76, 96, 116].map((x) => `<path d="M${x} 66h12v38h-12z" fill="#5a4634" opacity=".75"/>`).join('')}<path d="M28 62h104v4h-104z" fill="#6e4526"/><path d="M34 110h92v8h-92z" fill="#5fb3c4"/>`),
  mirador: svg(`<path d="M36 72h88v32h-88z" fill="#9a5f3c"/><path d="M28 38h104v34h-104z" fill="#e9e2d4"/><path d="M22 32h116v6h-116z" fill="#2b2724"/><path d="M32 44h46v22h-46zM82 44h46v22h-46z" fill="#8fc1cf"/><path d="M46 80h12v24h-12z" fill="#5a3b26"/><path d="M70 80h44v14h-44z" fill="#5f8a96"/><path d="M28 38v66M132 38v66" stroke="#2b2724" stroke-width="2"/>`),
  cielo: svg(`<path d="M42 44h76v60h-76z" fill="#d9d2c2"/>${[54, 70, 86].map((y) => [48, 66, 84, 102].map((x) => `<path d="M${x} ${y}h11v9h-11z" fill="#3f5a66"/>`).join('')).join('')}<path d="M50 20h72v24h-72z" fill="#e4e1da"/><path d="M46 16h80v4h-80z" fill="#1f2528"/><path d="M54 24h20v20h-20zM77 24h20v20h-20zM100 24h18v20h-18z" fill="#8fc1cf"/><path d="M34 34h20v10h-20z" fill="#cfe4ea" opacity=".7"/><path d="M34 33h20v1.6h-20z" fill="#1f2528"/>`),
  pinar: svg(`<path d="M36 46h84v58h-84z" fill="#a79b86"/><path d="M36 46h84v26h-84z" fill="#54392a"/><path d="M28 38h100v8h-100z" fill="#1f1c1a"/><path d="M44 22h12v82h-12z" fill="#8b8372"/><path d="M62 50h24v18h-24zM92 50h22v18h-22zM62 80h28v24h-28z" fill="#8fb3a8"/><path d="M98 80h12v24h-12z" fill="#54392a"/><path d="M14 104l10-52 10 52zM128 104l9-44 9 44z" fill="#4d6a4a"/>`),
  atico: svg(`<path d="M46 40h68v64h-68z" fill="#e8dcc4"/>${[50, 66, 82].map((y) => [52, 72, 92].map((x) => `<path d="M${x} ${y}h14v9h-14z" fill="#3f5a66"/>`).join('')).join('')}<path d="M58 18h56v22h-56z" fill="#f0ede6"/><path d="M54 15h64v4h-64z" fill="#24282b"/><path d="M62 22h24v18h-24zM89 22h21v18h-21z" fill="#8fc1cf"/><path d="M42 30h16v10h-16z" fill="#cfe4ea" opacity=".7"/><path d="M42 29h16v1.6h-16z" fill="#24282b"/><path d="M73 90h14v14h-14z" fill="#7a5536"/>`),
  estudio: svg(`<path d="M48 14h64v90h-64z" fill="#d8b48c"/><path d="M48 14h64v4h-64z" fill="#8a6a4a"/><path d="M52 46h56v26h-56z" fill="#f6d98a" opacity=".55"/>${sash(57, 24)}${sash(89, 24)}${sash(57, 50)}${sash(89, 50)}${door(73, '#6e4b30')}`),
  piso: svg(`<path d="M30 22h100v82h-100z" fill="#e2cfae"/><path d="M30 22h100v4h-100z" fill="#8a6a4a"/><path d="M34 70h92v34h-92z" fill="#f6d98a" opacity=".55"/>${sash(44, 34)}${sash(73, 34)}${sash(102, 34)}${sash(44, 78)}${sash(102, 78)}${door(73, '#3f6b4e')}`),
  casa: svg(`<path d="M30 44L80 14l50 30z" fill="#a8482f"/><path d="M36 42h88v62h-88z" fill="#f3ead8"/>${sash(48, 50)}${sash(73, 50)}${sash(98, 50)}${sash(48, 80)}${sash(98, 80)}${door(73, '#2c4f74')}`),
};
const MODERN = `<path d="M44 30h96v36h-96z" fill="#f0ede6"/><path d="M44 30h96v3h-96z" fill="#24282b"/><path d="M34 66h106v38h-106z" fill="#e2ddd2"/><path d="M34 64h112v4h-112z" fill="#24282b"/>${[[52, 38, 34], [96, 38, 36], [42, 72, 30], [104, 72, 30]].map(([x, y, w]) => `<path d="M${x} ${y}h${w}v22h-${w}z" fill="#8fc1cf"/><path d="M${x! + w! / 2 - 0.8} ${y}h1.6v22h-1.6z" fill="#24282b"/>`).join('')}<path d="M80 72h14v32h-14z" fill="#7a5536"/><path d="M8 96h66l10 12h-84z" fill="#3fa4bd"/><path d="M12 99h50v1.5h-50zM6 103h60v1.5h-60z" fill="#fff" opacity=".5"/><path d="M18 62q-10-14 0-26q10 12 0 26zM17 60h2v34h-2z" fill="#5f8a4a"/>`;
export const estateImage = (site: Pick<EstateSite, 'kind'>): string => (site.kind === 'villa' ? svg(MODERN) : DRAWN[site.kind]);
