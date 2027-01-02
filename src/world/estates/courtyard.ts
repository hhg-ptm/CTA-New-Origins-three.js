import {
  arcLamp, armchair, armoury, ARMOURY, barUnit, bed, BED, bookshelf, canvas, coffeeTable, dining, fullMirror, island, kitchenRun, larder, mediaUnit, pendants, plant, pouf, rug,
  SCREEN, sideboard, sofa, shower, SHOWER, toilet, tub, vanity, wardrobe,
} from './decor';
import { glazing, passage, piece, run, type VillaPiece, type VillaPlan, type VillaRoom, type VillaWall } from './plan';

/**
 * Casa de patio de Mejostilla, inventada: una sola planta de 18 × 9 m, encalada, con un porche de pilares y teja que da
 * al patio. Salón y comedor corridos, cocina aparte y, al otro lado, dormitorio, vestidor y baño.
 */
const W = 18;
const D = 9;
const LIME = 0xf1ece0;
const CLAY = 0xb5714d;
const STRAW = 0xe0cfa8;
const SLIDE = { a: 4.6, b: 6.2 } as const;
const DOOR = 7;
const nothing = (): void => {};

const WALLS: readonly VillaWall[] = [
  run('x', D, 0, W, false, [glazing(1, 3.6, 1.15, 2.1), passage(DOOR, DOOR + 1.2, 'front'), glazing(9, 10, 1.2, 2.1)]),
  run('x', 0, 0, W, false, [glazing(0.6, SLIDE.a), passage(SLIDE.a, SLIDE.b, 'slide'), glazing(SLIDE.b, 7.6), glazing(11.4, 15.4, 0.5)]),
  run('z', 0, 0, D, false, [glazing(1.2, 3.4, 0.9)]),
  run('z', W, 0, D, false, [glazing(1.4, 3.4, 1.5, 2.1), glazing(5.9, 7, 1.5, 2.1)]),
  run('z', 10.6, 0, D, true, [passage(3.6, 4.7)]),
  run('x', 5.6, 0, 10.6, true, [passage(1.6, 3.4, 'gap'), passage(6.6, 9.2, 'gap')]),
  run('z', 5, 5.6, D, true, [passage(6.2, 7.3)]),
  run('x', 5, 10.6, W, true, [passage(11.4, 12.5), passage(14.8, 15.9)]),
  run('z', 14, 5, D, true),
];
const ROOMS: readonly VillaRoom[] = [
  { name: 'Salón', x0: 0, x1: 10.6, z0: 0, z1: 5.6, wall: LIME, floor: 'stone' },
  { name: 'Cocina', x0: 0, x1: 5, z0: 5.6, z1: D, wall: STRAW, floor: 'stone' },
  { name: 'Recibidor', x0: 5, x1: 10.6, z0: 5.6, z1: D, wall: LIME, floor: 'stone' },
  { name: 'Dormitorio', x0: 10.6, x1: W, z0: 0, z1: 5, wall: STRAW, floor: 'oak' },
  { name: 'Vestidor', x0: 10.6, x1: 14, z0: 5, z1: D, wall: LIME, floor: 'carpet' },
  { name: 'Baño', x0: 14, x1: W, z0: 5, z1: D, wall: CLAY, floor: 'tile' },
];
const PIECES: readonly VillaPiece[] = [
  // Salón y comedor.
  piece(8.4, 1.9, 1, 3, 3.1, undefined, rug(3, 3.1, 0xb06a4a)),
  piece(6.7, 1.9, 1, 2.8, 0.92, 0.85, sofa(2.8, 0xd9cbb0, 0xb5532f)),
  piece(8.35, 1.9, 1, 1.3, 0.7, 0.4, coffeeTable),
  piece(10.28, 1.9, 3, 2.6, 0.44, 1.65, mediaUnit),
  piece(8.6, 4.2, 2, 0.76, 0.74, 0.95, armchair(0x7a4b2e)),
  piece(6.05, 3.7, 0, 0.3, 0.3, 1.2, arcLamp),
  piece(2.5, 2.3, 0, 2.2, 1.74, 0.95, dining(2.2, 3)),
  piece(2.5, 2.3, 0, 1.6, 0.3, undefined, pendants(1.6, 1.62), 0),
  piece(0.33, 4.75, 1, 1.36, 0.48, 2, barUnit),
  piece(4.3, 5.34, 2, 1.02, 0.34, 1.9, bookshelf),
  piece(5.4, 5.34, 2, 1.02, 0.34, 1.9, bookshelf),
  piece(0.5, 0.5, 0, 0.4, 0.4, 0.9, plant),
  // Cocina.
  piece(2.35, 8.6, 2, 3.1, 0.64, 0.95, kitchenRun(3.1, 0x6f7d5e, false, 'sink')),
  piece(0.4, 7.05, 1, 2.2, 0.64, 2.1, kitchenRun(2.2, 0x6f7d5e, true, 'hob')),
  piece(4.42, 8.6, 2, 1, 0.64, 2.14, larder(1, 0x6f7d5e)),
  piece(2.7, 7, 0, 1.6, 1.32, 0.95, island(1.6, 0x9c6a42, 2)),
  // Recibidor.
  piece(10.33, 7.3, 3, 1.5, 0.34, 0.85, sideboard(1.5)),
  piece(10.5, 7.3, 3, 1.5, 0.03, undefined, canvas(1.5, 0.95, [0xe9dcc0, 0xb5532f, 0x5b6f4a]), 1.5),
  piece(5.5, 8.5, 0, 0.4, 0.4, 0.9, plant),
  // Dormitorio.
  piece(16, 2.4, 3, 3, 3.3, undefined, rug(3, 3.3, 0xc9b48c)),
  piece(W - 1.18, 2.4, 3, BED.w + 0.14, 2.2, BED.top, bed(0xe6dcc6, 0xa9583a)),
  piece(W - 0.3, 1.14, 3, 0.46, 0.5, 0.45, nothing),
  piece(W - 0.3, 3.66, 3, 0.46, 0.5, 0.45, nothing),
  piece(11.2, 1.1, 1, 0.76, 0.74, 0.95, armchair(0x5b6f4a)),
  piece(11.05, 2.6, 0, 0.4, 0.4, 0.9, plant),
  // Vestidor.
  piece(12.3, 8.63, 2, 3.1, 0.56, 2.2, wardrobe(3.1)),
  piece(10.89, 6.9, 1, ARMOURY.w, ARMOURY.d, ARMOURY.h, armoury),
  piece(13.89, 6.9, 3, 0.8, 0.05, 1.95, fullMirror),
  piece(12.9, 6.7, 0, 0.9, 0.5, 0.42, pouf(0xa9583a)),
  // Baño.
  piece(W - 0.73, D - 0.83, 3, SHOWER.w, SHOWER.d, undefined, shower(-1)),
  piece(15, D - 0.33, 2, 1.6, 0.5, 0.9, vanity(1.6)),
  piece(16.95, 5.62, 0, 1.75, 0.85, 0.6, tub),
  piece(W - 0.45, 6.72, 3, 0.42, 0.66, 0.8, toilet),
];

export const COURTYARD: VillaPlan = {
  w: W, d: D, floors: 1, door: DOOR, slide: SLIDE,
  look: { wall: 0xf4f0e6, clad: 0xeee6d4, frame: 0x5a3b26, leaf: 0x6e4526 },
  walls: () => WALLS,
  rooms: () => ROOMS,
  pieces: () => PIECES,
  spots: [
    { kind: 'bar', floor: 0, x: 0.95, z: 4.75, at: { x: 0.33, y: 0.94, z: 4.75 }, face: 3 },
    { kind: 'sofa', floor: 0, x: 7.43, z: 1.55, at: { x: 6.8, y: 0.49, z: 1.55 }, face: 1 },
    { kind: 'tv', floor: 0, x: 9.6, z: 1.9, at: { x: 10.28 - 0.028, y: SCREEN.y, z: 1.9 }, face: 3 },
    { kind: 'bed', floor: 0, x: W - 1.28, z: 3.72, at: { x: W - 1.18, y: BED.top, z: 2.85 }, face: 3 },
    { kind: 'closet', floor: 0, x: 12.3, z: 7.95, at: { x: 12.3, y: 1, z: 8.5 }, face: 0 },
    { kind: 'armoury', floor: 0, x: 11.45, z: 6.9, at: { x: 10.89, y: 1, z: 6.9 }, face: 3 },
    { kind: 'shower', floor: 0, x: W - 1.75, z: D - 1.2, at: { x: W - 0.73, y: 0.05, z: D - 0.83 }, face: 3 },
  ],
  trim(box, mats) {
    const white = mats.plasterTinted(0xf4f0e6);
    const wood = mats.timber(0x6e4526, 0.6);
    const tile = mats.solid(0xb5603c, 0.85);
    const light = mats.curtain;
    // Porche del patio: pilares encalados, viga, pares de madera y el faldón de teja, en escalones.
    for (let i = 0; i < 6; i += 1) {
      const x = 0.4 + i * 3.44;
      box(white, 0.42, 2.3, 0.42, x, 1.15, -2.9);
      box(tile, 0.52, 0.06, 0.52, x, 2.22, -2.9);
    }
    box(wood, W + 0.3, 0.22, 0.2, W / 2, 2.36, -2.9);
    for (let i = 0; i <= 24; i += 1) box(wood, 0.09, 0.11, 2.9, 0.1 + i * 0.742, 2.5, -1.6);
    for (let i = 0; i < 9; i += 1) box(tile, W + 0.7, 0.1, 0.4, W / 2, 2.56 + i * 0.045, -3.25 + i * 0.36);
    // Cornisa de teja alrededor y tejadillo de la entrada.
    for (const [dz, y] of [[0.42, 2.56], [0.3, 2.64]] as const) box(tile, W + dz * 2, 0.07, 0.36, W / 2, y, D + dz);
    for (let i = 0; i < 4; i += 1) box(tile, 2.6, 0.08, 0.34, DOOR + 0.6, 2.32 + i * 0.07, D + 1.25 - i * 0.3);
    for (const x of [DOOR - 0.5, DOOR + 1.7]) box(wood, 0.1, 0.1, 1.2, x, 2.26, D + 0.7);
    // Faroles.
    for (const x of [DOOR - 0.35, DOOR + 1.55]) box(light, 0.12, 0.2, 0.12, x, 1.85, D + 0.36);
    for (const x of [3.9, 10.4, 16.6]) box(light, 0.12, 0.2, 0.12, x, 1.95, -0.36);
  },
};
