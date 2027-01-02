import type { Row } from '../empire/books';

const [W, H, FOOT] = [320, 180, 26];
const words = (n: number): string => `${Math.round(n).toLocaleString('es-ES')} €`;

/** Barras de lo vendido y lo gastado en cada jornada; la última, más clara, es la que corre. */
export function booksImage(rows: readonly Row[], now: Row): string {
  const all = [...rows.slice(-11), now];
  const most = Math.max(100, ...all.flatMap((r) => [r.came, r.went]));
  const step = (W - 24) / 12;
  const bar = (x: number, value: number, fill: string, pale: boolean): string => {
    const tall = value <= 0 ? 0 : Math.max(2, (value / most) * (H - FOOT - 34));
    return `<rect x="${x.toFixed(1)}" y="${(H - FOOT - tall).toFixed(1)}" width="${(step * 0.36).toFixed(1)}" height="${tall.toFixed(1)}" rx="2" fill="${fill}"${pale ? ' opacity=".55"' : ''}/>`;
  };
  const bars = all.map((r, i) => {
    const x = 12 + (12 - all.length + i) * step;
    return bar(x + step * 0.1, r.came, '#8fe0c0', i === all.length - 1) + bar(x + step * 0.5, r.went, '#e0876a', i === all.length - 1);
  });
  const text = (x: number, y: number, fill: string, anchor: string, said: string): string => `<text x="${x}" y="${y}" fill="${fill}" text-anchor="${anchor}" font-family="system-ui,sans-serif" font-size="12">${said}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#14232b"/><path d="M12 ${H - FOOT}H${W - 12}" stroke="#4b6470"/>${bars.join('')}${text(12, 18, '#9fb6c0', 'start', `hasta ${words(most)}`)}${text(12, H - 9, '#8fe0c0', 'start', 'Ventas')}${text(66, H - 9, '#e0876a', 'start', 'Gastos')}${text(W - 12, H - 9, '#9fb6c0', 'end', 'hoy')}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
