export { INK } from './mapColours';

export const WIDTH_OF_ARROW = 20;

export type MarkKind = 'gunshop' | 'clothes' | 'barber' | 'store' | 'bar' | 'garage' | 'church' | 'museum' | 'palace' | 'sight' | 'people' | 'car' | 'job' | 'home' | 'lockup' | 'business' | 'forsale' | 'van' | 'supply' | 'dealer' | 'flat' | 'homesale' | 'flatsale' | 'lockupsale';

const SHOP = { ink: '#1b1a1d', back: '#f3ecdd' };
const SIGHT = { ink: '#f0e2c6', back: '#7a4a38' };
/** Lo que es del jugador va en verde, y lo que puede comprar, en gris. */
const OWNED = { ink: '#0b2215', back: '#4cc783' };
const SALE = { ink: '#2b2d31', back: '#a9abb0' };
const draw = (d: string): Path2D => new Path2D(d);

const HOUSE = draw('M12 3 2 12h3v9h5v-6h4v6h5v-9h3z');
const BLOCK = draw('M5 2h14v20h-5v-4.500h-4V22H5zM7.800 5v2.500h3V5zM13.200 5v2.500h3V5zM7.800 10v2.500h3V10zM13.200 10v2.500h3V10z');
const PARKING = draw('M12 3 2.500 8.500V21H5.500V11h13v10h3V8.500zM7.500 13h9v1.800h-9zM7.500 16h9v1.800h-9zM7.500 19h9v2h-9z');
const LOCAL = draw('M5 2h14v3H5zM2.500 7h19v3H2.500zM4 11.500h16V22h-5v-7H9v7H4z');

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
  job: { ink: '#1b1a1d', back: '#f2ab3c', path: draw('M8 3h8v4h6v13H2V7h6zM10 5v2h4V5zM2 12h8v2h4v-2h8v1.500h-6.500V15.500h-7V13.500H2z') },
  home: { ...OWNED, path: HOUSE },
  flat: { ...OWNED, path: BLOCK },
  business: { ...OWNED, path: LOCAL },
  van: { ...OWNED, path: draw('M1.500 5.500h13V9h4l4 4.500V18h-2.300a2.700 2.700 0 0 1-5.400 0H9.200a2.700 2.700 0 0 1-5.400 0H1.500zM16 10.700v3h4.300l-2.600-3z') },
  supply: { ink: '#1b1a1d', back: '#f2ab3c', path: draw('M12 1.500 2.500 6v12l9.500 4.500 9.500-4.500V6zM12 4.200 17.800 7 12 9.800 6.200 7zM5 9.300l6 2.900v6.900l-6-2.900z') },
  dealer: { ...OWNED, path: draw('M12 2a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zM3.500 22c0-6 3.500-9 8.500-9s8.500 3 8.500 9z') },
  forsale: { ...SALE, path: LOCAL },
  homesale: { ...SALE, path: HOUSE },
  flatsale: { ...SALE, path: BLOCK },
  lockupsale: { ...SALE, path: PARKING },
  lockup: { ...OWNED, path: PARKING },
  car: { ink: '#0f2233', back: '#8cc3ea', path: draw('M6.500 5h11l2.500 6 1.500 1.500V20H18v-2.500H6V20H2.500v-7.500L4 11zM8 7.500 6.800 11h10.400L16 7.500z') },
};
