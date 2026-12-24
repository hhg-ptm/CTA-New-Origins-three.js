/** Tintas del plano: la ciudad de noche, con teja en el casco viejo y las calles claras. */
export const INK = {
  outside: '#161518', ground: '#2c2a2f', walk: '#48434a', cobble: '#554b47', sand: '#5a5040', park: '#37452f', water: '#2f4a58',
  road: '#8d8579', main: '#c3b7a0', block: '#3a363d', old: '#6a4335', edge: '#211f23', shadow: 'rgba(12, 11, 14, 0.5)', wall: '#6d655c',
  route: '#f2ab3c', other: '#a88a5c', casing: '#17151a', me: '#ffffff', police: '#4f8fe0',
  halo: 'rgba(23, 21, 26, 0.85)', name: '#f7f0e1', lane: '#d3c8b4', square: '#f3d9a4',
  font: '"Bahnschrift", "Barlow Condensed", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif',
} as const;

export const WIDTH_OF_ARROW = 20;

export type MarkKind = 'gunshop' | 'clothes' | 'barber' | 'store' | 'bar' | 'garage' | 'church' | 'museum' | 'palace' | 'sight' | 'people' | 'car';

const SHOP = { ink: '#1b1a1d', back: '#f3ecdd' };
const SIGHT = { ink: '#f0e2c6', back: '#7a4a38' };
const draw = (d: string): Path2D => new Path2D(d);

/** Dibujos en una caja de 24 × 24. */
export const GLYPHS: Record<MarkKind, { ink: string; back: string; path: Path2D }> = {
  gunshop: { ...SHOP, path: draw('M2 7h20v5h-9l-1.500 3.500H8.500L7 21H2.500l2-9H2z') },
  clothes: { ...SHOP, path: draw('M8 3 2 7l2.500 5L7 11v10h10V11l2.500 1L22 7l-6-4c-1 3-7 3-8 0z') },
  barber: { ...SHOP, path: draw('M3 5h18v5H3zM4 10h2.500v9H4zM8.500 10H11v9H8.500zM13 10h2.500v9H13zM17.500 10H20v9h-2.500z') },
  store: { ...SHOP, path: draw('M2 9h4l4-6 2 1.300L9 9h6l-3-4.700L14 3l4 6h4l-2.500 12h-15z') },
  bar: { ...SHOP, path: draw('M4 4h12v4h3a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3h-3v3H4zM16 10.500v5h3v-5z') },
  garage: { ...SHOP, path: draw('M21 6.500 17 10l-3-3 3.500-4A6 6 0 0 0 9.700 10L2.500 17.200l4.300 4.300L14 14.300a6 6 0 0 0 7-7.800z') },
  church: { ...SIGHT, path: draw('M10.300 2h3.400v5H18v3.400h-4.300V22h-3.400V10.400H6V7h4.300z') },
  museum: { ...SIGHT, path: draw('M12 2 2 8v2h20V8zM4.500 11.500h3v7h-3zM10.500 11.500h3v7h-3zM16.500 11.500h3v7h-3zM2 19.500h20V22H2z') },
  palace: { ...SIGHT, path: draw('M4 2h4v3h2V2h4v3h2V2h4v8h-2v12h-4v-6h-4v6H6V10H4z') },
  sight: { ...SIGHT, path: draw('M12 2l3 7 7 .700-5.300 4.800L18.300 22 12 18l-6.300 4 1.600-7.500L2 9.700 9 9z') },
  people: { ink: '#1d2a1c', back: '#a9d48a', path: draw('M3 4h18v12h-9l-5 5v-5H3zM7 8v1.800h10V8zM7 11.500v1.800h7v-1.800z') },
  car: { ink: '#0f2233', back: '#8cc3ea', path: draw('M6.500 5h11l2.500 6 1.500 1.500V20H18v-2.500H6V20H2.500v-7.500L4 11zM8 7.500 6.800 11h10.400L16 7.500z') },
};
