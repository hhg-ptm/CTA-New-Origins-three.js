import { rectPolygon, type Vec2 } from '../../core/geom';
import { localToWorld, type BuildingDef } from '../building';
import { isShop, SHOP_PLAN } from '../shops';
import { gridFromFunction } from '../terrain';
import type { Trade, ZoneDef } from '../zone';

/**
 * Zona de pruebas inventada (62 × 99 m). No reproduce ningún lugar real: junta
 * lo que tendrá Cáceres (placita alta con soportales, calles en cuesta,
 * escalinata y muros de contención) para probar motor y estilo.
 *
 * La placita y la calle norte están a +3 m; de la calle central al sur, todo a 0.
 * Las calles este y oeste salvan el desnivel (14 %). Al sur queda la plaza baja,
 * con bar, tienda y sitios donde se junta la gente, rodeada por su propia calle.
 * Más abajo, la calle comercial: ropa, peluquería, taller y concesionario.
 */
const HIGH = 3;

const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const slope = (z: number): number => HIGH * clamp01((13 - z) / 21);

export function prototypeHeight(x: number, z: number): number {
  const side = Math.abs(x);
  if (side < 17) {
    if (z <= 3) return HIGH;
    // Talud entre la hondonada de las casas bajas y las calles en cuesta.
    return slope(z) * smooth(13.8, 17, side);
  }
  return slope(z);
}

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] =>
  rectPolygon((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
const deg = (v: number): number => (v * Math.PI) / 180;

/** La solería queda un poco por encima de la calle, como un umbral. */
const SILL = 0.06;

const CASA_SOPORTAL: BuildingDef = {
  id: 1, x0: -16.5, z0: -6.5, w: 8, d: 7, floors: 2, doorSide: 'zmax', tint: 0xf0e6d2, angle: deg(90), y: HIGH + SILL, plinth: 3.4,
};
const CASA_ALTA: BuildingDef = {
  id: 2, x0: -15.5, z0: -21, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xe3b877, y: HIGH + SILL,
};
const CASA_BAJA: BuildingDef = {
  id: 3, x0: -12.5, z0: 4.75, w: 6, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xefe7d6, angle: deg(-8), y: SILL,
};
const ARMERIA: BuildingDef = {
  id: 4, x0: -5, z0: -21, w: 5.5, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xe8d2a4, y: HIGH + SILL, kind: 'gunshop', name: 'ARMERÍA',
};
const CASA_GIRADA: BuildingDef = {
  id: 5, x0: 6.2, z0: 4.75, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xdca878, angle: deg(12), y: SILL,
};

const TIENDA: BuildingDef = {
  id: 6, x0: -15.6, z0: 21.4, w: 6, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xeadfc6, y: SILL, kind: 'store', name: 'ULTRAMARINOS',
};
const BAR: BuildingDef = {
  id: 7, x0: -7.2, z0: 21.4, w: 6.5, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xe0b183, y: SILL, kind: 'bar', name: 'BAR LA CIGÜEÑA',
};

const ROPA: BuildingDef = {
  id: 8, x0: -16, z0: 46, w: 7, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xefe0cf, y: SILL, kind: 'clothes', name: 'TIENDA DE ROPA',
};
const PELUQUERIA: BuildingDef = {
  id: 9, x0: -7.8, z0: 46, w: 6.4, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xd9c8a0, y: SILL, kind: 'barber', name: 'PELUQUERÍA',
};

/** Quien atiende un local, detrás de su mostrador. */
const clerk = (id: number, shop: BuildingDef, trade?: Trade): ZoneDef['npcs'][number] => {
  const at = SHOP_PLAN[isShop(shop.kind) ? shop.kind : 'store'].clerk;
  return { id, role: 'clerk', speed: 0, floor: 0, ...(trade ? { trade } : {}), waypoints: [localToWorld(shop, shop.x0 + at.x, shop.z0 + at.z)] };
};
const WEST = -Math.PI / 2;

export const PROTOTIPO: ZoneDef = {
  id: 'prototipo',
  bounds: { x0: -31, z0: -23, x1: 31, z1: 76 },
  spawn: { x: 1, z: -2 },
  // Aparcado junto a la acera de la calle norte, a la vista desde la placita.
  car: { x: 5.2, z: -12.2, heading: Math.PI / 2 },
  // Tres circuitos de sentido único que comparten las calles este y oeste.
  roads: {
    nodes: [{ x: -19.6, z: -9.8 }, { x: 19.6, z: -9.8 }, { x: 19.6, z: 15.7 }, { x: -19.6, z: 15.7 }, { x: 19.6, z: 40 }, { x: -19.6, z: 40 },
      { x: 19.6, z: 59 }, { x: -19.6, z: 59 }],
    links: [
      { from: 0, to: 1 }, { from: 1, to: 2, speed: 4.5 }, { from: 2, to: 3 }, { from: 3, to: 0, speed: 4.5 },
      { from: 2, to: 4 }, { from: 4, to: 5 }, { from: 5, to: 3 },
      { from: 4, to: 6 }, { from: 6, to: 7 }, { from: 7, to: 5 },
    ],
  },
  traffic: 4,
  parking: [
    { x: -4.5, z: -12.2, heading: -WEST },
    { x: 9, z: 18.1, heading: WEST }, { x: -9, z: 18.1, heading: WEST },
    { x: 8, z: 37.6, heading: WEST }, { x: 0, z: 37.6, heading: WEST }, { x: -8, z: 37.6, heading: WEST },
    { x: 8, z: 42.4, heading: WEST }, { x: 0, z: 42.4, heading: WEST }, { x: -8, z: 42.4, heading: WEST },
    { x: 1, z: 56.6, heading: WEST }, { x: -8, z: 56.6, heading: WEST },
  ],
  owners: 5,
  terrain: gridFromFunction(-56, -48, 56, 104, 0.5, prototypeHeight),
  steps: [{ x: 0, z: 6, angle: 0, width: 6, length: 6, yTop: HIGH, yBottom: 0, count: 20 }],
  surfaces: [
    { poly: rect(-24, -14.5, 24, 64.4), kind: 'paving' },
    { poly: rect(-17, 3.5, 17, 13), kind: 'soil' },
    { poly: rect(-4.5, 3.5, 4.5, 13), kind: 'paving' },
    { poly: rect(-22, -13, 22, -8), kind: 'setts' },
    { poly: rect(-22, 13.2, 22, 18.2), kind: 'setts' },
    { poly: rect(-22, -13, -17.2, 62.5), kind: 'setts' },
    { poly: rect(17.2, -13, 22, 62.5), kind: 'setts' },
    { poly: rect(-22, 36.5, 22, 43.5), kind: 'setts' },
    { poly: rect(-22, 55.5, 22, 62.5), kind: 'setts' },
    // Explanada del taller y campa del concesionario.
    { poly: rect(5.6, 50, 16.6, 55.5), kind: 'setts' },
    { poly: rect(-13, 64.4, 15.2, 74), kind: 'slabs' },
    // Entrantes para aparcar sin comerse la calle central.
    { poly: rect(-12, 18.2, -6, 19.1), kind: 'setts' },
    { poly: rect(6, 18.2, 12, 19.1), kind: 'setts' },
    // Plaza baja: losas, y albero para la petanca.
    { poly: rect(-16, 28.4, 12, 35.6), kind: 'slabs' },
    { poly: rect(0.4, 21, 12, 28.4), kind: 'slabs' },
    { poly: rect(13, 22.6, 16.2, 32.6), kind: 'sand' },
    { poly: rect(-17, -7.8, 17, 3), kind: 'slabs' },
  ],
  buildings: [CASA_SOPORTAL, CASA_ALTA, CASA_BAJA, ARMERIA, CASA_GIRADA, TIENDA, BAR, ROPA, PELUQUERIA],
  // Manzanas macizas con huella irregular, como las que saldrán de OSM.
  blocks: [
    { id: 101, poly: [{ x: 3, z: -22 }, { x: 13.5, z: -22.6 }, { x: 14.6, z: -14.2 }, { x: 8, z: -14.8 }, { x: 7.6, z: -16.4 }, { x: 3.4, z: -16 }], y0: 2, y1: 10.2, tint: 0xe9dcc2 },
    { id: 102, poly: [{ x: 23.8, z: -14 }, { x: 30.5, z: -12.5 }, { x: 30, z: -1 }, { x: 24.2, z: -2.2 }], y0: 0, y1: 9.4, tint: 0xe2bd84 },
    { id: 103, poly: [{ x: 24, z: 1.5 }, { x: 30.4, z: 0.4 }, { x: 30.8, z: 14 }, { x: 24.6, z: 12.6 }], y0: -1, y1: 7.6, tint: 0xeee4cf },
    { id: 104, poly: [{ x: -30.6, z: -16 }, { x: -24, z: -14.6 }, { x: -24.3, z: 0 }, { x: -30, z: -1.2 }], y0: 0, y1: 10.8, tint: 0xe6d7b8 },
    { id: 105, poly: [{ x: -30, z: 3 }, { x: -24.2, z: 2 }, { x: -24, z: 15 }, { x: -30.4, z: 14.2 }], y0: -1, y1: 7, tint: 0xdfb084 },
    // Alrededor de la plaza baja.
    { id: 106, poly: [{ x: -30.4, z: 20.6 }, { x: -24, z: 21.4 }, { x: -24.3, z: 42.6 }, { x: -30.8, z: 43 }], y0: -1, y1: 8.6, tint: 0xe8dcc0 },
    { id: 107, poly: [{ x: 24.2, z: 20.4 }, { x: 30.6, z: 21 }, { x: 30.2, z: 42 }, { x: 24, z: 42.8 }], y0: -1, y1: 9.6, tint: 0xe4c08c },
    // Calle comercial.
    { id: 109, poly: [{ x: -0.6, z: 46 }, { x: 4.8, z: 46 }, { x: 4.8, z: 52.4 }, { x: -0.6, z: 52.4 }], y0: -1, y1: 9.4, tint: 0xeee5d2 },
    { id: 110, poly: [{ x: 5.8, z: 46 }, { x: 16.4, z: 46 }, { x: 16.4, z: 50 }, { x: 5.8, z: 50 }], y0: -1, y1: 4.6, tint: 0xe7d2a6, front: { edge: 2, kind: 'garage', name: 'TALLER' } },
    { id: 111, poly: [{ x: -17.6, z: 64.6 }, { x: -13.2, z: 64.6 }, { x: -13.2, z: 74 }, { x: -17.6, z: 74 }], y0: -1, y1: 4.7, tint: 0xeae6da, front: { edge: 1, kind: 'dealer', name: 'CONCESIONARIO' } },
    { id: 112, poly: [{ x: 15.4, z: 65 }, { x: 22, z: 64.6 }, { x: 22.4, z: 73.4 }, { x: 15.6, z: 73.8 }], y0: -1, y1: 3.3, tint: 0xddab7c },
    { id: 113, poly: [{ x: -30.6, z: 46 }, { x: -24, z: 45.6 }, { x: -24.2, z: 64 }, { x: -30.4, z: 64.6 }], y0: -1, y1: 9.2, tint: 0xe8d6b4 },
    { id: 114, poly: [{ x: 24.1, z: 46 }, { x: 30.4, z: 45.6 }, { x: 30.8, z: 63.8 }, { x: 24, z: 64.2 }], y0: -1, y1: 8, tint: 0xe2c394 },
  ],
  arcades: [
    { id: 201, x: -7.6, z: -3, y: HIGH, angle: deg(90), length: 8, depth: 2.8, height: 3.2, bays: 3, tint: 0xc3bcac },
  ],
  walls: [
    // Contención de la placita sobre la hondonada, abierta en la escalinata.
    { a: { x: -17, z: 3.25 }, b: { x: -3, z: 3.25 }, thick: 0.5, y0: -0.3, topA: 3.9, topB: 3.9 },
    { a: { x: 3, z: 3.25 }, b: { x: 17, z: 3.25 }, thick: 0.5, y0: -0.3, topA: 3.9, topB: 3.9 },
    // Contención sobre las calles en cuesta.
    { a: { x: -16.75, z: -7 }, b: { x: -16.75, z: 3.5 }, thick: 0.5, y0: 0.8, topA: 3.9, topB: 3.9 },
    { a: { x: 16.75, z: -7 }, b: { x: 16.75, z: 3.5 }, thick: 0.5, y0: 0.8, topA: 3.9, topB: 3.9 },
    // Fondo de la calle comercial.
    { a: { x: -31, z: 74.5 }, b: { x: 31, z: 74.5 }, thick: 0.4, y0: -0.3, topA: 1, topB: 1 },
    // Zancas de la escalinata.
    { a: { x: -3.2, z: 3.5 }, b: { x: -3.2, z: 9.2 }, thick: 0.4, y0: -0.3, topA: 3.9, topB: 0.9 },
    { a: { x: 3.2, z: 3.5 }, b: { x: 3.2, z: 9.2 }, thick: 0.4, y0: -0.3, topA: 3.9, topB: 0.9 },
  ],
  lamps: [{ x: -4.5, z: 1.8 }, { x: 12, z: 1.8 }, { x: 4, z: -7 }, { x: -20, z: -13.9 }, { x: 4.6, z: 12.4 }, { x: -13.5, z: 12.4 },
    { x: -8.4, z: 28.9 }, { x: 0.6, z: 28.9 }, { x: 12.5, z: 21.6 }, { x: -16.2, z: 35.4 }, { x: 12.4, z: 35.4 }, { x: 16.4, z: 20.6 },
    { x: -8.4, z: 54.9 }, { x: 2.2, z: 54.9 }, { x: -11.8, z: 63.4 }, { x: 0, z: 63.4 }, { x: 10.6, z: 63.4 }, { x: -22.8, z: 58 }, { x: 22.8, z: 58 }],
  benches: [{ x: 8, z: 1.9, angle: Math.PI }, { x: 14.8, z: -3, angle: deg(-90) }, { x: 6.5, z: 12.2, angle: 0 },
    { x: -10.5, z: 35.2, angle: Math.PI }, { x: 1.5, z: 35.2, angle: Math.PI }, { x: 7.5, z: 35.2, angle: Math.PI }, { x: 12.3, z: 27.6, angle: deg(90) },
    { x: 2, z: 53.1, angle: 0 }, { x: -15, z: 53.3, angle: 0 }],
  trees: [
    { id: 301, kind: 'orange', x: 7.5, z: -2, size: 1.05 },
    { id: 302, kind: 'orange', x: 14.4, z: -6, size: 0.95 },
    { id: 303, kind: 'orange', x: -3, z: -6.3, size: 1 },
    { id: 304, kind: 'cypress', x: 14.2, z: 8.6, size: 0.94 },
    { id: 305, kind: 'cypress', x: -4.9, z: 10.6, size: 0.68 },
    { id: 306, kind: 'plane', x: -26.5, z: 17.4, size: 0.96 },
    { id: 307, kind: 'plane', x: 26.5, z: 17, size: 1.02 },
    { id: 308, kind: 'cypress', x: 16, z: -19.5, size: 0.98 },
    { id: 309, kind: 'plane', x: 20, z: -18, size: 0.84 },
    { id: 310, kind: 'orange', x: -15, z: 31.4, size: 1 },
    { id: 311, kind: 'orange', x: -1.2, z: 34.4, size: 0.95 },
    { id: 312, kind: 'plane', x: 15.4, z: 34.8, size: 0.69 },
    { id: 313, kind: 'orange', x: 4.6, z: 28.8, size: 1.05 },
    { id: 314, kind: 'cypress', x: -21, z: 66.5, size: 0.85 },
    { id: 315, kind: 'cypress', x: 24.4, z: 67, size: 0.94 },
    { id: 316, kind: 'plane', x: -24.5, z: 70, size: 0.9 },
    { id: 317, kind: 'plane', x: -6, z: 79, size: 1.02 },
    { id: 318, kind: 'plane', x: 14, z: 80, size: 0.96 },
    { id: 319, kind: 'cypress', x: 3, z: 78, size: 0.85 },
  ],
  views: [
    // Pretiles de la placita, armería, pie de la escalinata y soportal.
    { x: 6, z: 2.4, angle: 0 }, { x: -8, z: 2.4, angle: 0 }, { x: -3.2, z: -13.4, angle: Math.PI }, { x: -3.4, z: 11.6, angle: deg(150) },
    { x: -6.4, z: -1, angle: deg(90) }, { x: 2.2, z: 2.2, angle: 0 }, { x: 13.2, z: 13, angle: Math.PI },
    // Plaza baja: campo de petanca, fachada del bar y escaparate de la tienda.
    { x: 12.4, z: 30.4, angle: deg(90) }, { x: -1.4, z: 32.4, angle: deg(-150) }, { x: -13.6, z: 29.8, angle: Math.PI },
    // Calle comercial: escaparates y coches en venta.
    { x: -10.6, z: 53.6, angle: Math.PI }, { x: -6, z: 53.6, angle: Math.PI }, { x: -6.6, z: 65.2, angle: 0.3 }, { x: 1.8, z: 65.2, angle: -0.2 },
  ],
  gatherings: [
    { kind: 'terraza', x: -3, z: 30.6, angle: 0.3 }, { kind: 'terraza', x: -9.6, z: 31.6, angle: 0.9 }, { kind: 'terraza', x: -5.9, z: 33.3, angle: 0.1 },
    { kind: 'partida', x: -13, z: 33.4, angle: 0.5 },
    { kind: 'musico', x: 2.4, z: 22.6, angle: 0.25 },
    { kind: 'clase', x: 8.6, z: 21.9, angle: 0 },
    { kind: 'petanca', x: 14.6, z: 27.6, angle: 0 },
    { kind: 'pachanga', x: 8.6, z: 31.4, angle: 0 },
    { kind: 'visita', x: 2, z: 2, angle: 0 },
  ],
  policeEntries: [{ x: -20.5, z: -10.5 }, { x: 20.5, z: -10.5 }, { x: -20.5, z: 15.7 }, { x: 20.5, z: 15.7 }, { x: -20.5, z: 41 }, { x: 20.5, z: 41 }, { x: -20.5, z: 60 }, { x: 20.5, z: 60 }],
  population: 27,
  npcs: [
    { id: 3, role: 'police', speed: 1.8, waypoints: [{ x: -14, z: -8.1 }, { x: 13, z: -8.1 }] },
    { id: 5, role: 'police', speed: 1.7, waypoints: [{ x: -14.5, z: 36.1 }, { x: 14, z: 36.1 }] },
    clerk(4, ARMERIA), clerk(6, TIENDA), clerk(7, BAR), clerk(8, ROPA, 'tailor'), clerk(9, PELUQUERIA, 'barber'),
    { id: 10, role: 'clerk', speed: 0, trade: 'mechanic', waypoints: [{ x: 11.4, z: 54.2 }] },
    { id: 11, role: 'clerk', speed: 0, trade: 'sales', waypoints: [{ x: 7.2, z: 65.3 }] },
  ],
  garages: [{ bay: { x: 8.9, z: 53, heading: Math.PI }, clerk: 10 }],
  dealers: [{
    spots: [-9.6, -5, -0.4, 4.2].map((x) => ({ x, z: 69.6, heading: 0.45 })),
    desk: { x: 7.2, z: 66.1 },
    clerk: 11,
    deliveries: [-12, -5, 2, 9].map((x) => ({ x, z: 61.4, heading: WEST })),
    flags: [{ a: { x: -12.6, z: 65 }, b: { x: 5.4, z: 65 } }, { a: { x: -12.6, z: 73.7 }, b: { x: 9.4, z: 73.7 } }],
  }],
  pickups: [
    { id: 'alijo-casa-baja', weaponId: 'pistol_unregistered', floor: 0, ...localToWorld(CASA_BAJA, CASA_BAJA.x0 + 1.6, CASA_BAJA.z0 + 5.55) },
  ],
};
