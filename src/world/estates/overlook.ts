import {
  arcLamp, armchair, armoury, ARMOURY, barUnit, bed, BED, bookshelf, canvas, coffeeTable, desk, dining, fullMirror, island, kitchenRun, larder, mediaUnit, pendants, plant, pouf, rug,
  SCREEN, sideboard, sofa, shower, SHOWER, toilet, tub, vanity, wardrobe,
} from './decor';
import { glazing, passage, piece, run, type VillaPiece, type VillaPlan, type VillaRoom, type VillaWall } from './plan';

/**
 * Villa de la loma, inventada: 16 × 9,5 m y del revés. Se duerme abajo, a pie de jardín, y se vive arriba, donde el salón,
 * el comedor y la cocina tienen la ciudad entera en la cristalera.
 */
const W = 16;
const D = 9.5;
const WHITE = 0xe6e1d6;
const RUST = 0xa8623f;
const NIGHT = 0x47586a;
const MOSS = 0x7c876b;
const SLIDE = { a: 1.5, b: 3.1 } as const;
const DOOR = 2.4;
const nothing = (): void => {};

const GROUND: readonly VillaWall[] = [
  run('x', D, 0, W, false, [passage(DOOR, DOOR + 1.2, 'front'), glazing(5.4, 9.4, 1.5, 2.1), glazing(11.8, 14.8, 0.6)]),
  run('x', 0, 0, W, false, [glazing(0.4, SLIDE.a), passage(SLIDE.a, SLIDE.b, 'slide'), glazing(4.8, 9.8), glazing(11.5, 14.6, 1.2)]),
  run('z', 0, 0, D, false, [glazing(0.6, 2.2), glazing(6.8, 8.2, 1.2, 2.1)]),
  run('z', W, 0, D, false, [glazing(5.8, 8.6, 0.9)]),
  run('z', 4.2, 0, D, true, [passage(3.7, 4.8), passage(8.2, 9.3, 'gap')]),
  run('x', 5, 4.2, W, true, [passage(5.4, 6.5)]),
  run('x', 8, 4.2, 10.4, true),
  run('z', 10.4, 0, D, true, [passage(3.6, 4.7), passage(8.2, 9.3)]),
];
const UPPER: readonly VillaWall[] = [
  run('x', D, 0, W, false, [glazing(5.6, 9.8, 1), glazing(11.9, 14.9, 1.15, 2.1)]),
  run('x', 0, 0, W, false, [glazing(0.4, 5.1), glazing(5.3, 10.3), glazing(11.3, 15.6)]),
  run('z', 0, 0, D, false, [glazing(0.5, 6.8)]),
  run('z', W, 0, D, false, [glazing(0.5, 4.6)]),
  run('z', 10.8, 0, D, true, [passage(4.3, 6.9, 'gap')]),
  run('z', 2.6, 7.4, D, true),
  run('x', 7.4, 0, 2.6, true, [passage(1.2, 2.3)]),
];
const ROOMS: readonly (readonly VillaRoom[])[] = [
  [
    { name: 'Recibidor', x0: 0, x1: 4.2, z0: 0, z1: D, wall: WHITE, floor: 'stone' },
    { name: 'Dormitorio', x0: 4.2, x1: 10.4, z0: 0, z1: 5, wall: NIGHT, floor: 'oak' },
    { name: 'Vestidor', x0: 4.2, x1: 10.4, z0: 5, z1: 8, wall: WHITE, floor: 'carpet' },
    { name: 'Pasillo', x0: 4.2, x1: 10.4, z0: 8, z1: D, wall: WHITE, floor: 'stone' },
    { name: 'Baño', x0: 10.4, x1: W, z0: 0, z1: 5, wall: MOSS, floor: 'tile' },
    { name: 'Despacho', x0: 10.4, x1: W, z0: 5, z1: D, wall: RUST, floor: 'oak' },
  ],
  [
    { name: 'Aseo', x0: 0, x1: 2.6, z0: 7.4, z1: D, wall: RUST, floor: 'tile' },
    { name: 'Salón', x0: 0, x1: 10.8, z0: 0, z1: D, wall: WHITE, floor: 'oak' },
    { name: 'Cocina', x0: 10.8, x1: W, z0: 0, z1: D, wall: WHITE, floor: 'stone' },
  ],
];
const PIECES: readonly (readonly VillaPiece[])[] = [
  [
    piece(3.93, 6.5, 3, 1.5, 0.34, 0.85, sideboard(1.5)),
    piece(4.1, 6.5, 3, 1.5, 0.03, undefined, canvas(1.5, 0.95, [0xe6e1d6, 0xa8623f, 0x47586a]), 1.5),
    piece(3.75, 0.5, 0, 0.4, 0.4, 0.9, plant),
    // Dormitorio, con el jardín de costado.
    piece(8.4, 1.9, 3, 3, 3.3, undefined, rug(3, 3.3, 0xbdb3a0)),
    piece(9.22, 1.9, 3, BED.w + 0.14, 2.2, BED.top, bed(0x3f4d5c, 0xa8623f)),
    piece(10.1, 0.64, 3, 0.46, 0.5, 0.45, nothing),
    piece(10.1, 3.16, 3, 0.46, 0.5, 0.45, nothing),
    piece(10.3, 1.9, 3, 1.7, 0.03, undefined, canvas(1.7, 0.6, [0xd9d0bd, 0x47586a, 0xa8623f]), 1.62),
    piece(4.85, 1.1, 1, 0.76, 0.74, 0.95, armchair(0xa8623f)),
    piece(4.75, 2.6, 0, 0.4, 0.4, 0.9, plant),
    // Vestidor.
    piece(7.4, 7.63, 2, 3.9, 0.56, 2.2, wardrobe(3.9)),
    piece(10.11, 6.5, 3, ARMOURY.w, ARMOURY.d, ARMOURY.h, armoury),
    piece(8.6, 5.11, 0, 0.8, 0.05, 1.95, fullMirror),
    piece(7.4, 6.05, 0, 0.9, 0.5, 0.42, pouf(0x7a6a58)),
    // Baño.
    piece(W - 0.73, 4.17, 3, SHOWER.w, SHOWER.d, undefined, shower(-1)),
    piece(13.1, 0.62, 0, 1.75, 0.85, 0.6, tub),
    piece(12.05, 4.67, 2, 1.6, 0.5, 0.9, vanity(1.6)),
    piece(13.55, 4.57, 2, 0.42, 0.66, 0.8, toilet),
    // Despacho.
    piece(13, 7.6, 2, 1.2, 1, 0.78, desk),
    piece(12, 5.26, 0, 1.02, 0.34, 1.9, bookshelf),
    piece(13.1, 5.26, 0, 1.02, 0.34, 1.9, bookshelf),
    piece(W - 0.58, 7.2, 3, 2.1, 0.92, 0.85, sofa(2.1, 0x3d4a52, 0xc9b892)),
    piece(10.9, 5.5, 0, 0.4, 0.4, 0.9, plant),
  ],
  [
    // Salón.
    piece(8.4, 2.2, 1, 3, 3.1, undefined, rug(3, 3.1, 0xc2b49c)),
    piece(6.7, 2.2, 1, 2.8, 0.92, 0.85, sofa(2.8, 0x5c6650, 0xd0a04e)),
    piece(8.35, 2.2, 1, 1.3, 0.7, 0.4, coffeeTable),
    piece(10.48, 2.2, 3, 2.6, 0.44, 1.65, mediaUnit),
    piece(8.6, 4.4, 2, 0.76, 0.74, 0.95, armchair(0xa8623f)),
    piece(6.05, 4, 0, 0.3, 0.3, 1.2, arcLamp),
    // Dos butacas ante la cristalera.
    piece(2.5, 1.5, 2, 0.76, 0.74, 0.95, armchair(0x3d4a52)),
    piece(3.9, 1.5, 2, 0.76, 0.74, 0.95, armchair(0x3d4a52)),
    piece(5.2, 0.5, 0, 0.4, 0.4, 0.9, plant),
    piece(7.7, 7.2, 0, 3.2, 2.6, undefined, rug(3.2, 2.6, 0x8d938c)),
    piece(7.7, 7.2, 0, 2.2, 1.74, 0.95, dining(2.2, 3)),
    piece(7.7, 7.2, 0, 1.6, 0.3, undefined, pendants(1.6, 1.62), 0),
    piece(4.2, D - 0.33, 2, 1.36, 0.48, 2, barUnit),
    piece(2.69, 8.3, 1, 1.4, 0.03, undefined, canvas(1.4, 0.9, [0x2f3a40, 0xd0a04e, 0xe3dccb]), 1.45),
    // Aseo.
    piece(0.36, 8.95, 1, 0.9, 0.5, 0.9, vanity(0.9)),
    piece(0.45, 7.95, 1, 0.42, 0.66, 0.8, toilet),
    // Cocina.
    piece(W - 0.4, 8.75, 3, 1.3, 0.64, 2.14, larder(1.3, 0xb9b09c)),
    piece(W - 0.4, 6.75, 3, 2.7, 0.64, 2.1, kitchenRun(2.7, 0xb9b09c, true, 'hob')),
    piece(13.4, 9.1, 2, 3.1, 0.64, 0.95, kitchenRun(3.1, 0xb9b09c, false, 'sink')),
    piece(13.15, 6.5, 1, 2.4, 1.32, 0.95, island(2.4, 0x3d4a50, 3)),
    piece(12.3, 1.5, 1, 0.76, 0.74, 0.95, armchair(0x7c876b)),
    piece(14.5, 1.5, 3, 0.76, 0.74, 0.95, armchair(0x7c876b)),
    piece(15.4, 3.6, 0, 0.4, 0.4, 0.9, plant),
  ],
];

export const OVERLOOK: VillaPlan = {
  w: W, d: D, floors: 2, door: DOOR, slide: SLIDE,
  stair: { wall: 'west', climb: 'north', from: 3 },
  look: { wall: 0xe9e2d4, clad: 0x9a5f3c, frame: 0x2b2724, leaf: 0x6b432b },
  walls: (floor) => (floor === 0 ? GROUND : UPPER),
  rooms: (floor) => ROOMS[floor]!,
  pieces: (floor) => PIECES[floor]!,
  spots: [
    { kind: 'bed', floor: 0, x: 9.12, z: 3.22, at: { x: 9.22, y: BED.top, z: 2.35 }, face: 3 },
    { kind: 'closet', floor: 0, x: 7.4, z: 6.95, at: { x: 7.4, y: 1, z: 7.5 }, face: 0 },
    { kind: 'armoury', floor: 0, x: 9.55, z: 6.5, at: { x: 10.11, y: 1, z: 6.5 }, face: 1 },
    { kind: 'shower', floor: 0, x: W - 1.75, z: 3.8, at: { x: W - 0.73, y: 0.05, z: 4.17 }, face: 3 },
    { kind: 'bar', floor: 1, x: 4.2, z: D - 0.95, at: { x: 4.2, y: 0.94, z: D - 0.33 }, face: 0 },
    { kind: 'sofa', floor: 1, x: 7.43, z: 1.85, at: { x: 6.8, y: 0.49, z: 1.85 }, face: 1 },
    { kind: 'tv', floor: 1, x: 9.8, z: 2.2, at: { x: 10.48 - 0.028, y: SCREEN.y, z: 2.2 }, face: 3 },
  ],
  trim(box, mats) {
    const white = mats.plasterTinted(0xe9e2d4);
    const wood = mats.timber(0x9a5f3c, 0.55);
    const dark = mats.solid(0x2b2724, 0.42, 0.45);
    const light = mats.curtain;
    // Gran alero sobre la cristalera de arriba, con pies de acero hasta el jardín.
    box(white, W + 1.2, 0.2, 2.6, W / 2, 4.98, -1);
    box(wood, W + 1.1, 0.03, 2.5, W / 2, 4.86, -1);
    for (const x of [-0.3, 5.2, 10.8, W + 0.3]) box(dark, 0.12, 4.86, 0.12, x, 2.43, -2.15);
    for (const x of [1.5, 4, 6.5, 9, 11.5, 14]) box(light, 0.3, 0.012, 0.05, x, 4.84, -1.2);
    // Forjado visto entre plantas y lamas de madera en la entrada.
    box(wood, W + 0.5, 0.26, 0.05, W / 2, 2.45, -0.31);
    for (let i = 0; i < 14; i += 1) box(wood, 0.05, 2.36, 0.12, 0.3 + i * 0.14, 1.18, D + 0.36);
    box(white, 4.4, 0.2, 1.8, 2.5, 2.5, D + 1.05);
    box(dark, 0.1, 2.36, 0.1, 4.5, 1.18, D + 1.8);
    for (const x of [2.5, 3.5]) box(light, 0.16, 0.012, 0.16, x, 2.39, D + 1.05);
    for (const x of [4.7, 10.1]) box(light, 0.08, 0.22, 0.05, x, 1.9, D + 0.31);
  },
};
