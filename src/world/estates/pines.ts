import {
  arcLamp, armchair, armoury, ARMOURY, barUnit, bed, BED, bookshelf, canvas, coffeeTable, desk, dining, fullMirror, island, kitchenRun, larder, mediaUnit, pendants, plant, pouf, rug,
  SCREEN, sideboard, sofa, shower, SHOWER, toilet, tub, vanity, wardrobe,
} from './decor';
import { glazing, passage, piece, run, type VillaPiece, type VillaPlan, type VillaRoom, type VillaWall } from './plan';

/**
 * Villa entre pinos, inventada: 15 × 9,5 m de piedra y madera oscura. Abajo, salón de lado a lado, cocina en medio y una
 * bodega; arriba, biblioteca, dormitorio a los árboles, vestidor y baño. La escalera va al este.
 */
const W = 15;
const D = 9.5;
const CREAM = 0xe4dac6;
const PINE = 0x55664f;
const WINE = 0x6d3b38;
const SLATE = 0x5d666b;
const SLIDE = { a: 4.6, b: 6.2 } as const;
const DOOR = 13.2;
const nothing = (): void => {};

const GROUND: readonly VillaWall[] = [
  run('x', D, 0, W, false, [glazing(1.4, 5.8, 0.6), passage(DOOR, DOOR + 1.2, 'front')]),
  run('x', 0, 0, W, false, [glazing(0.5, SLIDE.a), passage(SLIDE.a, SLIDE.b, 'slide'), glazing(SLIDE.b, 7.2), glazing(8.6, 11.4, 1.15, 2.1), glazing(12.9, 14.6, 0.6)]),
  run('z', 0, 0, D, false, [glazing(6, 8.6, 0.6)]),
  run('z', W, 0, D, false, [glazing(7, 8.2, 1.2, 2.1)]),
  run('z', 12.4, 0, D, true, [passage(1.4, 3.2, 'gap'), passage(7.9, 9)]),
  run('z', 7.6, 0, D, true, [passage(2.6, 5, 'gap'), passage(7.9, 9)]),
  run('x', 7.2, 7.6, 12.4, true),
  run('z', 10, 7.2, D, true),
];
const UPPER: readonly VillaWall[] = [
  run('x', D, 0, W, false, [glazing(5.2, 6.4, 0.9), glazing(8.9, 10.2, 1.5, 2.1), glazing(13, 14.5, 0.6)]),
  run('x', 0, 0, W, false, [glazing(0.6, 6.2), glazing(7.4, 11.8, 0.6), glazing(12.9, 14.6, 0.6)]),
  run('z', 0, 0, D, false),
  run('z', W, 0, D, false, [glazing(6.6, 8.4, 0.9)]),
  run('z', 12.4, 0, D, true, [passage(2, 4.2, 'gap')]),
  run('z', 6.8, 0, D, true, [passage(3.7, 4.8)]),
  run('x', 5, 0, 12.4, true, [passage(4.8, 5.9), passage(10.9, 12)]),
];
const ROOMS: readonly (readonly VillaRoom[])[] = [
  [
    { name: 'Salón', x0: 0, x1: 7.6, z0: 0, z1: D, wall: CREAM, floor: 'oak' },
    { name: 'Cocina', x0: 7.6, x1: 12.4, z0: 0, z1: 7.2, wall: PINE, floor: 'stone' },
    { name: 'Bodega', x0: 7.6, x1: 10, z0: 7.2, z1: D, wall: WINE, floor: 'stone' },
    { name: 'Aseo', x0: 10, x1: 12.4, z0: 7.2, z1: D, wall: SLATE, floor: 'tile' },
    { name: 'Recibidor', x0: 12.4, x1: W, z0: 0, z1: D, wall: CREAM, floor: 'stone' },
  ],
  [
    { name: 'Dormitorio', x0: 0, x1: 6.8, z0: 0, z1: 5, wall: PINE, floor: 'oak' },
    { name: 'Vestidor', x0: 0, x1: 6.8, z0: 5, z1: D, wall: CREAM, floor: 'carpet' },
    { name: 'Biblioteca', x0: 6.8, x1: 12.4, z0: 0, z1: 5, wall: WINE, floor: 'oak' },
    { name: 'Baño', x0: 6.8, x1: 12.4, z0: 5, z1: D, wall: SLATE, floor: 'tile' },
    { name: 'Pasillo', x0: 12.4, x1: W, z0: 0, z1: D, wall: CREAM, floor: 'oak' },
  ],
];
const PIECES: readonly (readonly VillaPiece[])[] = [
  [
    // Salón, con la tele en el muro de piedra.
    piece(2.3, 2.4, 1, 3, 3.1, undefined, rug(3, 3.1, 0x7d4a3c)),
    piece(3.9, 2.4, 3, 2.8, 0.92, 0.85, sofa(2.8, 0x6b4a34, 0xd6c8a8)),
    piece(2.25, 2.4, 1, 1.3, 0.7, 0.4, coffeeTable),
    piece(0.32, 2.4, 1, 2.6, 0.44, 1.65, mediaUnit),
    piece(2.1, 4.6, 2, 0.76, 0.74, 0.95, armchair(0x55664f)),
    piece(4.7, 4.2, 0, 0.3, 0.3, 1.2, arcLamp),
    piece(3.6, 7.4, 0, 3.2, 2.6, undefined, rug(3.2, 2.6, 0x9a8c74)),
    piece(3.6, 7.4, 0, 2.2, 1.74, 0.95, dining(2.2, 3)),
    piece(3.6, 7.4, 0, 1.6, 0.3, undefined, pendants(1.6, 1.62), 0),
    piece(7.34, 6.3, 3, 1.02, 0.34, 1.9, bookshelf),
    piece(7.5, 1.3, 3, 1.5, 0.03, undefined, canvas(1.5, 0.95, [0xe4dac6, 0x55664f, 0xb5813f]), 1.5),
    piece(0.5, 9, 0, 0.4, 0.4, 0.9, plant),
    // Cocina.
    piece(10.6, 6.8, 2, 2.7, 0.64, 2.1, kitchenRun(2.7, 0xd9cdb4, true, 'hob')),
    piece(8.5, 6.8, 2, 1.3, 0.64, 2.14, larder(1.3, 0xd9cdb4)),
    piece(10, 0.4, 0, 3.1, 0.64, 0.95, kitchenRun(3.1, 0xd9cdb4, false, 'sink')),
    piece(10.1, 3.7, 0, 2.4, 1.32, 0.95, island(2.4, 0x6b4a34, 3)),
    // Bodega y aseo.
    piece(8.8, D - 0.33, 2, 1.36, 0.48, 2, barUnit),
    piece(10.36, 8.4, 1, 0.9, 0.5, 0.9, vanity(0.9)),
    piece(10.9, 7.65, 0, 0.42, 0.66, 0.8, toilet),
    // Recibidor.
    piece(12.69, 5.6, 1, 1.5, 0.34, 0.85, sideboard(1.5)),
    piece(12.85, 0.5, 0, 0.4, 0.4, 0.9, plant),
  ],
  [
    // Dormitorio.
    piece(1.9, 2.5, 1, 3, 3.3, undefined, rug(3, 3.3, 0xcbbd9f)),
    piece(1.18, 2.5, 1, BED.w + 0.14, 2.2, BED.top, bed(0xd6c8a8, 0x6d3b38)),
    piece(0.3, 1.24, 1, 0.46, 0.5, 0.45, nothing),
    piece(0.3, 3.76, 1, 0.46, 0.5, 0.45, nothing),
    piece(0.1, 2.5, 1, 1.7, 0.03, undefined, canvas(1.7, 0.6, [0x2f3a30, 0xb5813f, 0xe4dac6]), 1.62),
    piece(6.1, 1, 3, 0.76, 0.74, 0.95, armchair(0x6d3b38)),
    piece(6.3, 2.4, 0, 0.4, 0.4, 0.9, plant),
    // Vestidor.
    piece(2.8, D - 0.37, 2, 3.9, 0.56, 2.2, wardrobe(3.9)),
    piece(0.29, 6.9, 1, ARMOURY.w, ARMOURY.d, ARMOURY.h, armoury),
    piece(6.69, 7.4, 3, 0.8, 0.05, 1.95, fullMirror),
    piece(3, 6.9, 0, 0.9, 0.5, 0.42, pouf(0x55664f)),
    // Biblioteca.
    piece(7.9, 4.74, 2, 1.02, 0.34, 1.9, bookshelf),
    piece(9, 4.74, 2, 1.02, 0.34, 1.9, bookshelf),
    piece(10.1, 4.74, 2, 1.02, 0.34, 1.9, bookshelf),
    piece(9.6, 1.9, 2, 1.2, 1, 0.78, desk),
    piece(11.9, 0.9, 3, 0.76, 0.74, 0.95, armchair(0x6b4a34)),
    // Baño.
    piece(11.67, D - 0.83, 3, SHOWER.w, SHOWER.d, undefined, shower(-1)),
    piece(7.75, D - 0.33, 2, 1.6, 0.5, 0.9, vanity(1.6)),
    piece(9.55, D - 0.43, 2, 0.42, 0.66, 0.8, toilet),
    piece(8.2, 5.62, 0, 1.75, 0.85, 0.6, tub),
    piece(12.85, 0.5, 0, 0.4, 0.4, 0.9, plant),
  ],
];

export const PINES: VillaPlan = {
  w: W, d: D, floors: 2, door: DOOR, slide: SLIDE,
  stair: { wall: 'east', climb: 'north', from: 3 },
  look: { wall: 0xa79b86, clad: 0x54392a, frame: 0x1f1c1a, leaf: 0x54392a },
  walls: (floor) => (floor === 0 ? GROUND : UPPER),
  rooms: (floor) => ROOMS[floor]!,
  pieces: (floor) => PIECES[floor]!,
  spots: [
    { kind: 'bar', floor: 0, x: 8.8, z: D - 0.95, at: { x: 8.8, y: 0.94, z: D - 0.33 }, face: 0 },
    { kind: 'sofa', floor: 0, x: 3.17, z: 2.75, at: { x: 3.8, y: 0.49, z: 2.75 }, face: 3 },
    { kind: 'tv', floor: 0, x: 1, z: 2.4, at: { x: 0.32 + 0.028, y: SCREEN.y, z: 2.4 }, face: 1 },
    { kind: 'bed', floor: 1, x: 1.28, z: 1.18, at: { x: 1.18, y: BED.top, z: 2.05 }, face: 1 },
    { kind: 'closet', floor: 1, x: 2.8, z: D - 1.05, at: { x: 2.8, y: 1, z: D - 0.5 }, face: 0 },
    { kind: 'armoury', floor: 1, x: 0.85, z: 6.9, at: { x: 0.29, y: 1, z: 6.9 }, face: 3 },
    { kind: 'shower', floor: 1, x: 10.65, z: D - 1.2, at: { x: 11.67, y: 0.05, z: D - 0.83 }, face: 3 },
  ],
  trim(box, mats) {
    const stone = mats.surface('ashlar');
    const wood = mats.timber(0x54392a, 0.7);
    const dark = mats.solid(0x1f1c1a, 0.5, 0.4);
    const light = mats.curtain;
    // Zócalo de piedra, tablas en la planta de arriba y un alero ancho de madera.
    for (const z of [-0.32, D + 0.32]) for (let i = 0; i < 6; i += 1) box(wood, W + 0.62, 0.05, 0.05, W / 2, 2.56 + i * 0.06, z);
    box(wood, W + 2, 0.14, D + 2, W / 2, 5.2, D / 2);
    box(dark, W + 2.06, 0.09, D + 2.06, W / 2, 5.31, D / 2);
    // Chimenea de sillería en el muro del salón.
    box(stone, 0.75, 6.4, 1.5, -0.62, 3.2, 2.4);
    box(dark, 0.9, 0.08, 1.65, -0.62, 6.44, 2.4);
    // Porche del jardín, sobre troncos.
    for (const x of [0.3, 4.1, 7.9]) box(wood, 0.24, 2.44, 0.24, x, 1.22, -2.8);
    box(wood, 8.2, 0.24, 0.22, 4.1, 2.5, -2.8);
    for (let i = 0; i <= 20; i += 1) box(wood, 0.1, 0.12, 2.8, 0.25 + i * 0.385, 2.64, -1.55);
    // Entrada.
    box(wood, 3, 0.16, 1.7, DOOR + 0.3, 2.44, D + 1);
    for (const x of [DOOR - 1, DOOR + 1.6]) box(stone, 0.36, 2.36, 0.36, x, 1.18, D + 1.65);
    for (const x of [DOOR - 0.35, DOOR + 1.5]) box(light, 0.1, 0.2, 0.08, x, 1.85, D + 0.34);
    for (const x of [1, 7.9, 12.1]) box(light, 0.1, 0.2, 0.08, x, 1.9, -0.34);
  },
};
