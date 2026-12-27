import type { MallDef, MallUnit, Rect } from '../mallPlan';
import { behind, mallBays, mallDeck, mallPoint } from '../mallPlan';
import type { BuildingDef } from '../building';
import type { NpcSpawn } from '../zone';
import type { ShopFit } from '../shopPlan';

/**
 * Centro comercial Ruta de la Plata. El contorno es el del Catastro; la cubierta, con sus tres bóvedas y la junta
 * entre la parte vieja y la ampliación, la de la foto aérea del PNOA; y el reparto de locales, el de su directorio.
 * `u` corre por la fachada de la calle Londres, de oeste a este, y `v` entra hacia la avenida. Nombres inventados.
 */
const FLOOR = 6.45;
const CELLAR = 1.95;

const north = (list: readonly (readonly [number, number, string?, string?, number?])[]): MallUnit[] =>
  list.map(([u0, u1, name, kind, own]) => ({ box: [u0, 0.4, u1, 23], face: 's', ...(name ? { name, kind: kind! } : {}), ...(own ? { own } : {}) }));
const row = (face: MallUnit['face'], list: readonly (readonly [number, number, number, number, string, string])[]): MallUnit[] =>
  list.map(([u0, v0, u1, v1, name, kind]) => ({ box: [u0, v0, u1, v1], face, name, kind }));

const units: MallUnit[] = [
  // Al norte, contra la calle Londres.
  { box: [19.8, 0.4, 45.5, 23], face: 's' },
  ...north([
    [45.5, 60.3, 'Mi Salón Hogar', 'gift'], [60.3, 72.3, 'Enana Kids', 'clothes'], [72.3, 80.7, 'Sueños de Lana', 'gift'], [80.7, 97.5, 'Dorsal Sport', 'shoes'], [97.5, 108.6],
    [108.6, 115.5, 'Punto Celular', 'phone'], [115.5, 123.1, 'PELUQUERÍA TIJERA VELOZ', 'barber', 9], [123.1, 152, 'TIRA Y OSO', 'clothes', 12], [152, 160.4, 'Medias Tintas', 'clothes'],
    [160.4, 176.3, 'SARA MODA', 'clothes', 11], [176.3, 186, 'Diner Ochenta y Seis', 'burger'],
  ]),
  { box: [186.3, 14.4, 191.8, 23], face: 's', name: 'Loterías La Plata', kind: 'tobacco' },
  // A levante, a la plaza grande.
  { box: [208, 0.4, 232.9, 14.6], face: 'w', name: 'BURRIKING RUTA', kind: 'bar', own: 11 },
  ...row('w', [[214.8, 14.6, 232.9, 25, 'Diez Marcas', 'shoes'], [214.8, 25, 233, 35, 'Estrada Joven', 'clothes'], [214.8, 35, 238, 49, 'Estrada Vario', 'clothes'], [207.3, 49, 238, 77.4, 'Sara Grande', 'clothes']]),
  ...row('n', [[197.6, 70, 207.3, 76.4, 'Óptica Buenavista', 'optician'], [189.5, 70, 197.6, 76.4, 'Viajes El Ancla', 'travel']]),
  // Al sur, contra la avenida.
  ...row('n', [
    [166, 60, 188.3, 95.4, 'Cortefino', 'clothes'], [158.2, 60, 166, 95.4, 'Bolsos Marea', 'gift'], [136.4, 60, 158.2, 95.4, 'Berska y Olé', 'clothes'], [125, 60, 136.4, 84.2, 'Mundo Bebé', 'clothes'],
    [108.4, 60, 125, 84.2, 'Primavera Campo', 'clothes'], [89.6, 60, 108.4, 101.6, 'Papaya', 'clothes'], [72.8, 60, 89.6, 101.6, 'Primoroso', 'perfume'],
  ]),
  { box: [46, 60, 72.8, 101.6], face: 'n', name: 'MERCACHONA', kind: 'store', own: 15 },
  { box: [-1.4, 64.6, 46, 101.6], face: 'n' },
  { box: [20, 57, 46, 64.6], face: 'n' },
  // A poniente, a la plaza nueva.
  ...row('e', [[19.8, 23, 45.5, 37.4, 'Hache y Eme', 'clothes'], [20, 37.4, 44.9, 57, 'Velocista', 'shoes']]),
  // En medio, espalda con espalda: unos dan a la galería del norte y otros a la del sur.
  ...row('n', [
    [187, 31, 193.7, 37.3, 'Oro Viejo', 'jewelry'], [181.6, 31, 187, 37.3, 'Golosinas Pum', 'pastry'], [175.7, 31, 181.6, 37.3, 'Funda Mental', 'phone'], [168.4, 31, 175.7, 37.3, 'Calzoncetín', 'clothes'],
    [161, 31, 168.4, 37.3, 'Tigre Volador', 'gift'], [151, 31, 161, 42.7, 'Tramoya Hogar', 'gift'], [144.2, 31, 151, 42.7, 'Relojes Tomás', 'jewelry'], [127, 31, 144.2, 42.7, 'Pies Contentos', 'shoes'],
    [120.2, 31, 127, 42.7, 'Zarpa Friki', 'computer'], [112, 31, 120.2, 42.7, 'Lente y Cía', 'optician'], [100, 31, 106, 42.7, 'Parfuá', 'gift'], [91, 31, 100, 42.7, 'Nácar', 'jewelry'],
    [78.6, 31, 91, 42.7, 'Secreto de Encaje', 'clothes'], [66, 31, 78.6, 42.7, 'Calzados Trote', 'shoes'],
  ]),
  ...row('w', [[59.3, 31, 66, 36.6, 'Bocata Express', 'sandwich'], [59.3, 36.6, 66, 41.4, 'Café Adarve', 'cafe'], [59.3, 41.4, 66, 45.7, 'Heladería Escarcha', 'icecream']]),
  ...row('s', [
    [187, 45.7, 193.7, 52, 'Cuadra y Compás', 'phone'], [181.5, 45.7, 187, 52, 'Llave Exprés', 'hardware'], [176, 45.7, 181.5, 52, 'Té con Té', 'tea'], [160.3, 43.6, 176, 52, 'Étoile Íntima', 'clothes'],
    [145.4, 42.7, 160.3, 52, 'Mayólica Niños', 'clothes'], [139.3, 42.7, 145.4, 52, 'Aromas Sésamo', 'perfume'], [132.8, 42.7, 139.3, 52, 'Pincel y Colorete', 'perfume'], [126.9, 42.7, 132.8, 52, 'Plata de Ley', 'jewelry'],
    [112, 42.7, 126.9, 52, 'Tapería La Dehesa', 'restaurant'], [96, 42.7, 106, 52, 'Papelería Compás', 'stationery'], [79.6, 42.7, 96, 52, 'Boston y Medio', 'clothes'], [66, 42.7, 79.6, 52, 'Páginas Sueltas', 'books'],
    [59.3, 45.7, 66, 52, 'Pizza Nostra Ruta', 'pizza'],
  ]),
  { box: [176, 43.6, 187, 45.7], face: 's' },
  { box: [188.3, 60, 189.5, 76.4], face: 'n' },
];

const TRAVELATOR: Rect = [161, 37.3, 187, 43.6];

export const RUTA: MallDef = {
  id: 890001,
  name: 'Ruta de la Plata',
  x: -1109.92, z: 179.97, angle: -0.39556,
  floor: FLOOR, cellar: CELLAR, top: 15.3, low: 13, front: 14,
  ring: ([
    [0, 0], [233.3, 0], [233.6, 31.6], [238.4, 31.5], [238.4, 77.9], [236.2, 78.4], [203.9, 76.8], [193.8, 76.8], [193.9, 89.7], [188.5, 89.8], [188.5, 96], [135.5, 96], [135.5, 84.6], [121.5, 84.7], [121.6, 102],
    [-10.6, 102.3], [-10.7, 64.2], [19.6, 64.2], [19.6, 37.4], [0.1, 37.5],
  ] as const).map(([x, z]) => ({ x, z })),
  units,
  floors: [[19.7, 0, 233.4, 37.3], [19.7, 37.3, 161, 43.6], [187, 37.3, 238.2, 43.6], [19.7, 43.6, 238.2, 64.3], [-10.5, 64.3, 238.2, 77.4], [-10.5, 77.4, 121.4, 102], [121.4, 77.4, 135.6, 84.5], [135.6, 77.4, 188.4, 95.9]],
  pits: [[0, 0.05, 233.4, 37.4], [19.6, 37.4, 238.3, 64.2], [-10.6, 64.2, 238.3, 77.4], [-10.6, 77.4, 121.5, 102.2], [121.5, 77.4, 135.5, 84.6], [135.5, 77.4, 188.4, 96]],
  // Ocupa toda la planta, como el de verdad: debajo de los cinco comercios en los que se entra quedan los cuartos de instalaciones.
  garage: [[19.7, 0.2, 233.2, 37.3], [0.4, 17.9, 19.7, 37.2], [19.7, 37.3, 238.2, 64.2], [-10.4, 64.2, 238.2, 76.7], [-10.4, 76.7, 121.4, 101.8], [121.4, 76.7, 135.6, 84.4], [135.6, 76.7, 188.3, 95.8]],
  cores: [[8.6, 0.2, 19.7, 17.9], [115.5, 0.2, 123.1, 23], [123.1, 0.2, 152, 23], [160.4, 0.2, 176.3, 23], [208, 0.2, 233.2, 14.6], [46, 60, 72.8, 76.4]],
  travelator: TRAVELATOR,
  ramp: { box: [0.4, 0, 8.6, 18], street: 4.06 },
  porch: { u0: 186.3, u1: 208, deep: 14, door: 197, terrace: [200.4, 0, 208, 4.9] },
  west: -1.8,
  gate: [0, 0, 8.6, 10],
  vaults: [{ u0: 113, u1: 187, v: 27, half: 3.9 }, { u0: 112.5, u1: 188, v: 56, half: 3.9 }, { u0: 161, u1: 208, v: 40.4, half: 4.6, rose: true }],
  seam: 106,
  rests: [
    ...[120, 137, 154, 171].flatMap((u) => [{ box: [u, 25.4, u + 2.6, 28.6] as Rect, what: 'benches' as const }, { box: [u + 6, 54.4, u + 8.6, 57.6] as Rect, what: 'benches' as const }]),
    ...[72, 90].flatMap((u) => [{ box: [u, 25.4, u + 2.6, 28.6] as Rect, what: 'benches' as const }, { box: [u, 54.4, u + 2.6, 57.6] as Rect, what: 'benches' as const }]),
    { box: [50.6, 28, 53.6, 31.4], what: 'benches' }, { box: [50.6, 42, 53.6, 45.4], what: 'benches' }, { box: [50.4, 35, 53.8, 38.2], what: 'kiosk' },
    { box: [200.6, 27.4, 210.8, 44.2], what: 'terrace' }, { box: [205, 20.6, 208, 23.6], what: 'kiosk' }, { box: [202, 45, 205, 48.4], what: 'benches' }, { box: [198, 55, 201, 58.4], what: 'benches' }, { box: [201.5, 61, 205, 64], what: 'play' }, { box: [200.5, 20.5, 203.5, 23.7], what: 'benches' },
  ],
};

// --------------------------------------------------- comercios en los que se entra

const steps = (from: number, to: number, by: number): number[] => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);

/** Medidas: las del frente del local por `own`, con el mostrador y los muebles en metros desde el fondo a la izquierda. */
export const RUTA_SHOPS: readonly (ShopFit & { name: string; kind: 'store' | 'bar' | 'clothes' | 'barber' })[] = [
  {
    name: 'BURRIKING RUTA', kind: 'bar', greet: 'Bienvenido a la cuadra. ¿Menú o solo la hamburguesa?', door: 6.6, counter: { wall: 'n', at: 7.1, off: 2, w: 6.4 },
    walls: { n: ['cocina:3.2', 'botellero:3', 'cocina:3.2', 'nevera:1.4'], w: [2.6, 'reservado', 'reservado', 'reservado', 'planta'], e: [2.6, 'reservado', 'reservado', 'reservado', 'planta'] },
    floor: [...[3.4, 10.8].flatMap((x) => [4.6, 6.2, 7.8, 9.4].map((z) => ['mesa', x, z, 's'] as const)), ['mesa', 5.6, 6.2, 's'], ['mesa', 5.6, 7.8, 's'], ['mesa', 8.6, 6.2, 's'], ['mesa', 8.6, 7.8, 's']],
    table: { top: 0xf2ead8, chair: 0x8a4a22, food: 'burger' }, show: 'none', wood: 0x8a5a34, tone: 0x7a2f1c, clad: 'tiles',
    look: { wall: 0xf0d9a6, dado: 0x7a2f1c, trim: 0xe8a32c, gloss: 0.3, floor: { kind: 'tiles', size: 0.9, tones: [0xd8cdb8, 0xa05a3a] } },
    front: { joinery: 0x2a2320, glass: 'plate', sill: 0.15, clad: { kind: 'timber', color: 0x6a3a22 }, sign: { form: 'band', board: 0x7a2f1c, trim: 0xe8a32c, ink: '#ffd98a', font: 'heavy' } },
  },
  {
    name: 'TIRA Y OSO', kind: 'clothes', greet: 'Hay de todo en el burro del fondo. Tallas, las que quieras.', door: 13.9, counter: { wall: 'n', at: 14.4, off: 1.7, w: 4.6 },
    walls: { n: ['probador', 'probador', 'probador', 'probador', 3, 'zapatos:3', 5, 'doblado:3', 'probador', 'probador', 'probador', 'probador'], w: [0.6, 'perchero:2.4', 'espejo', 'perchero:2.4', 'doblado:2'], e: [0.6, 'perchero:2.4', 'espejo', 'perchero:2.4', 'doblado:2'] },
    floor: [...steps(3.6, 25.4, 3.6).flatMap((x) => (Math.abs(x - 14.4) < 1.6 ? [] : [['perchero:2', x, 4.4, 'e'] as const, ['redondo', x, 7, 's'] as const])), ['mesa ropa', 7.5, 9.2, 's'], ['mesa ropa', 11, 9.2, 's'], ['mesa ropa', 18, 9.2, 's'], ['mesa ropa', 21.5, 9.2, 's']],
    show: 'fashion', wood: 0x9a7443, tone: 0x3a4a3c, clad: 'slats',
    look: { wall: 0xdad6cc, trim: 0x2c2f31, gloss: 0.5, floor: { kind: 'boards', size: 0.5, tones: [0xb58d5e, 0xa98254, 0xbf9868] } },
    front: { joinery: 0x23262a, glass: 'plate', sill: 0.1, clad: { kind: 'plain', color: 0x2b3130 }, sign: { form: 'band', board: 0x2b3130, trim: 0xc9b27a, ink: '#f4efe2', font: 'heavy' } },
  },
  {
    name: 'SARA MODA', kind: 'clothes', greet: 'Hoy ha entrado temporada. Lo nuevo está en el centro.', door: 7.4, counter: { wall: 'e', at: 3.4, off: 1.65, w: 3 },
    walls: { n: ['probador', 'probador', 'probador', 'espejo doble', 'probador', 'probador', 'probador', 2.4], w: [1.2, 'perchero:2.4', 'espejo', 'perchero:2.4', 'zapatos:1.8'], e: [5.6, 'perchero:2.2', 'espejo'] },
    floor: [['podio', 8, 6.6, 's'], ['perchero:2', 3.6, 4.2, 'e'], ['perchero:2', 5.6, 4.2, 'e'], ['redondo', 3.8, 7.4, 's'], ['mesa ropa', 11, 7.4, 's'], ['redondo', 9.4, 3.8, 's']],
    show: 'fashion', wood: 0xcbb08a, tone: 0x25272a, clad: 'plain',
    look: { wall: 0xf4f2ec, trim: 0x25272a, gloss: 0.6, floor: { kind: 'tiles', size: 1.1, tones: [0xe9e6df, 0xe2dfd6] } },
    front: { joinery: 0x17181a, glass: 'plate', sill: 0.1, clad: { kind: 'stone', color: 0xf4f2ec }, sign: { form: 'band', board: 0xf2f0ea, trim: 0x17181a, ink: '#17181a', font: 'serif' } },
  },
  {
    name: 'PELUQUERÍA TIJERA VELOZ', kind: 'barber', greet: 'Sin cita y en veinte minutos. ¿Lavar también?', door: 5.4, counter: { wall: 'e', at: 5.4, off: 1.5, w: 2.4 },
    walls: { n: ['lavabo', 'lavabo', 1.2, 'productos:1.6', 'productos:1.2'], w: [0.6, 'tocador', 'tocador', 'tocador', 'planta'], e: [0.4, 'espera', 2.2, 'cartel'] },
    floor: [['sillón', 1.55, 2.9, 'w'], ['sillón', 1.55, 4.8, 'w'], ['sillón', 1.55, 6.6, 'w']],
    show: 'none', wood: 0xe0dcd2, tone: 0x3f7a86, clad: 'plain',
    look: { wall: 0xf0f2ee, dado: 0x3f7a86, trim: 0xe0a13a, gloss: 0.4, floor: { kind: 'tiles', size: 0.7, tones: [0xdcdad2, 0xd2d0c8] } },
    front: { joinery: 0xc9cdcc, glass: 'plate', sill: 0.1, clad: { kind: 'plain', color: 0x3f7a86 }, sign: { form: 'band', board: 0x3f7a86, trim: 0xe0a13a, ink: '#ffffff', font: 'narrow' } },
  },
  {
    name: 'MERCACHONA', kind: 'store', greet: 'Buenas. ¿Tiene tarjeta? Pues casi que mejor.', door: 12.8, counter: { wall: 's', at: 19, off: 2.4, w: 3 },
    walls: { n: ['nevera:2.4', 'nevera:2.4', 'quesos:3', 'quesos:3', 'jamones:3', 'nevera:2.4', 'nevera:2.4', 'pan:3'], w: ['fruta:3', 'fruta:3', 'fruta:2.4'], e: ['arcón:2.4', 'arcón:2.4', 'estantes:3', 'estantes:2'] },
    floor: [...steps(3.6, 23.6, 2.5).flatMap((x) => [['góndola:3', x, 4.2, 'e'] as const, ['góndola:3', x, 8.6, 'e'] as const]), ['cestas', 10.6, 13.4, 'e'], ['cestas', 10, 13.4, 'e']],
    show: 'none', wood: 0xe4e0d4, tone: 0x2f7a5a, clad: 'plain',
    look: { wall: 0xf4f4ee, dado: 0xdce6dc, trim: 0x2f7a5a, gloss: 0.3, floor: { kind: 'tiles', size: 1.2, tones: [0xe8e6de, 0xe0ded4] } },
    front: { joinery: 0xc9cdcc, glass: 'plate', sill: 0.15, clad: { kind: 'plain', color: 0xf0efe8 }, sign: { form: 'band', board: 0xf4f4ee, trim: 0x2f7a5a, ink: '#2f7a5a', font: 'heavy' } },
  },
];

const TURN = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 } as const;

/** Los cinco comercios en los que se entra, cada uno en su local. */
export const RUTA_BUILDINGS: readonly BuildingDef[] = RUTA_SHOPS.map((fit, i) => {
  const { box, face, own } = units.find((o) => o.name === fit.name)!;
  const back = behind(box, face, own!);
  // El hueco del local menos el almacén: lo que queda delante.
  const front: Rect = face === 's' ? [box[0], back[3], box[2], box[3]] : face === 'n' ? [box[0], box[1], box[2], back[1]] : face === 'e' ? [back[2], box[1], box[2], box[3]] : [box[0], box[1], back[0], box[3]];
  const [w, d] = face === 's' || face === 'n' ? [front[2] - front[0], front[3] - front[1]] : [front[3] - front[1], front[2] - front[0]];
  const c = mallPoint(RUTA, (front[0] + front[2]) / 2, (front[1] + front[3]) / 2);
  return { id: 7801 + i, kind: fit.kind, name: fit.name, x0: c.x - w / 2, z0: c.z - d / 2, w, d, floors: 1, doorSide: 'zmax', angle: RUTA.angle + TURN[face], y: FLOOR, tint: 0xe6d8bd, under: true, fit };
});

export const RUTA_DECK = mallDeck(RUTA);
export const RUTA_BAYS = mallBays(RUTA);

/** Quien pasea por las galerías: de punta a punta y vuelta. */
export const RUTA_VISITORS: readonly NpcSpawn[] = ([
  [[196, 24.6], [160, 24.6], [115, 24.4]], [[114, 29.6], [150, 29.7], [190, 29.6]], [[186, 53.4], [140, 53.4], [109, 53.6]], [[112, 58.6], [150, 58.7], [188, 58.6]], [[196.5, 18], [197.6, 36], [197, 52]],
  [[212.7, 48], [212.8, 36], [212.6, 26]], [[109, 26], [109, 42], [109, 56]], [[96, 24.6], [70, 24.6], [57.5, 26]], [[58, 29.6], [80, 29.6], [104, 29.6]], [[102, 53.4], [76, 53.4], [57.5, 54]],
  [[48, 26], [48, 42], [48, 57]], [[56.6, 57.5], [56.6, 44], [56.6, 33]], [[191, 41], [198.4, 43], [199, 30]], [[60, 58.6], [84, 58.6], [104, 58.6]],
] as const).map((path, i) => ({ id: 7850 + i, role: 'civilian', speed: 0.85 + (i % 4) * 0.12, waypoints: path.map(([u, v]) => mallPoint(RUTA, u, v)) }));
