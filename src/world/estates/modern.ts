import {
  arcLamp, armchair, armoury, ARMOURY, barUnit, bed, BED, bookshelf, canvas, coffeeTable, desk, dining, fullMirror, island, kitchenRun, larder, mediaUnit, pendants, plant, pouf, rug,
  SCREEN, sideboard, sofa, shower, SHOWER, toilet, tub, vanity, wardrobe,
} from './decor';
import { glazing, passage, type VillaPiece, type VillaPlan, type VillaRoom, type VillaWall } from './plan';

/**
 * Casa moderna de Mejostilla, inventada: 14 × 9 m en dos plantas. Abajo, salón abierto al jardín, cocina con isla y
 * aseo; arriba, dormitorio sobre la piscina, vestidor con el armero, baño y despacho.
 */
const W = 14;
const D = 9;
const WHITE = 0xe9e5dc;
const SAND = 0xd8ccb8;
const SAGE = 0x9aa693;
const SLATE = 0x66747c;

const wall = (axis: 'x' | 'z', at: number, from: number, to: number, inner: boolean, holes: VillaWall['holes'] = []): VillaWall => ({ axis, at, from, to, inner, holes });
const SLIDE = { a: 5.2, b: 7 } as const;
const DOOR = 4.6;

const GROUND: readonly VillaWall[] = [
  wall('x', D, 0, W, false, [passage(DOOR, DOOR + 1.2, 'front'), glazing(6.3, 7.9, 0.95), glazing(10, 13, 1.5, 2.1)]),
  wall('x', 0, 0, W, false, [glazing(1.6, SLIDE.a), passage(SLIDE.a, SLIDE.b, 'slide'), glazing(SLIDE.b, 8.3), glazing(9, 13.6)]),
  wall('z', 0, 0, D, false, [glazing(7.1, 8.5, 1.5, 2.1)]),
  wall('z', W, 0, D, false, [glazing(0.6, 3.4)]),
  wall('z', 8.6, 0, D, true, [passage(4.9, 6.6, 'gap')]),
  wall('z', 2.3, 6.6, D, true, [passage(7.6, 8.6)]),
  wall('x', 6.6, 0, 2.3, true),
];
const UPPER: readonly VillaWall[] = [
  wall('x', D, 0, W, false, [glazing(0.5, 1.9, 0.6), glazing(8, 12.8, 0.6)]),
  wall('x', 0, 0, W, false, [glazing(0.5, 1.9), glazing(2.9, 8.1), glazing(9.6, 12.6, 1.2)]),
  wall('z', 0, 0, D, false, [glazing(3.2, 5.4, 1)]),
  wall('z', W, 0, D, false, [glazing(5.8, 8.2, 0.9)]),
  wall('z', 2.3, 0, D, true, [passage(1, 2.1), passage(6.5, 7.6)]),
  wall('x', 5, 2.3, W, true, [passage(3.9, 5), passage(7.1, 8.2)]),
  wall('z', 8.6, 0, 5, true, [passage(3.6, 4.7)]),
  wall('z', 6.6, 5, D, true),
];

const ROOMS: readonly (readonly VillaRoom[])[] = [
  [
    { name: 'Aseo', x0: 0, x1: 2.3, z0: 6.6, z1: D, wall: SLATE, floor: 'tile' },
    { name: 'Salón', x0: 0, x1: 8.6, z0: 0, z1: 6.6, wall: WHITE, floor: 'oak' },
    { name: 'Recibidor', x0: 2.3, x1: 8.6, z0: 6.6, z1: D, wall: WHITE, floor: 'oak' },
    { name: 'Cocina', x0: 8.6, x1: W, z0: 0, z1: D, wall: SAND, floor: 'stone' },
  ],
  [
    { name: 'Pasillo', x0: 0, x1: 2.3, z0: 0, z1: D, wall: WHITE, floor: 'oak' },
    { name: 'Dormitorio', x0: 2.3, x1: 8.6, z0: 0, z1: 5, wall: SAGE, floor: 'oak' },
    { name: 'Vestidor', x0: 2.3, x1: 6.6, z0: 5, z1: D, wall: SAND, floor: 'carpet' },
    { name: 'Baño', x0: 8.6, x1: W, z0: 0, z1: 5, wall: WHITE, floor: 'tile' },
    { name: 'Despacho', x0: 6.6, x1: W, z0: 5, z1: D, wall: SLATE, floor: 'oak' },
  ],
];

const put = (x: number, z: number, turn: number, w: number, d: number, top: number | undefined, make: VillaPiece['make'], y?: number): VillaPiece => ({ x, z, turn, w, d, make, ...(top === undefined ? {} : { top }), ...(y === undefined ? {} : { y }) });
const nothing = (): void => {};

const PIECES: readonly (readonly VillaPiece[])[] = [
  [
    // Salón.
    put(6.2, 2.6, 1, 3, 3.1, undefined, rug(3, 3.1, 0xb7ab96)),
    put(4.62, 2.6, 1, 2.8, 0.92, 0.85, sofa(2.8, 0x76808a, 0xb56a3f)),
    put(6.25, 2.6, 1, 1.3, 0.7, 0.4, coffeeTable),
    put(8.28, 2.6, 3, 2.6, 0.44, 1.65, mediaUnit),
    put(6.5, 4.55, 2, 0.76, 0.74, 0.95, armchair(0x7a4b2e)),
    put(3.75, 4.35, 0, 0.3, 0.3, 1.2, arcLamp),
    put(0.33, 1.6, 1, 1.36, 0.48, 2, barUnit),
    put(2.1, 0.5, 0, 0.4, 0.4, 0.9, plant),
    put(3.6, 6.48, 2, 1.6, 0.05, undefined, nothing),
    put(8.5, 7.8, 3, 1.5, 0.03, undefined, canvas(1.5, 0.95, [0xe3dccb, 0xc07a4a, 0x3b5a66]), 1.45),
    put(7.2, 8.72, 2, 1.5, 0.34, 0.85, sideboard(1.5)),
    // Aseo.
    put(0.36, 8.1, 1, 0.9, 0.5, 0.9, vanity(0.9)),
    put(0.45, 7.05, 1, 0.42, 0.66, 0.8, toilet),
    // Cocina y comedor.
    put(13.6, 8.25, 3, 1.3, 0.64, 2.14, larder(1.3, 0x3f4a48)),
    put(13.6, 6.25, 3, 2.7, 0.64, 2.1, kitchenRun(2.7, 0x3f4a48, true, 'hob')),
    put(11.4, 8.6, 2, 3.1, 0.64, 0.95, kitchenRun(3.1, 0x3f4a48, false, 'sink')),
    put(11.15, 6.1, 1, 2.4, 1.32, 0.95, island(2.4, 0x9c8a6e, 3)),
    put(11.3, 2.2, 0, 3.2, 2.6, undefined, rug(3.2, 2.6, 0x8d938c)),
    put(11.3, 2.2, 0, 2.2, 1.74, 0.95, dining(2.2, 3)),
    put(11.3, 2.2, 0, 1.6, 0.3, undefined, pendants(1.6, 1.62), 0),
    put(13.5, 4.3, 0, 0.4, 0.4, 0.9, plant),
  ],
  [
    // Dormitorio: la cama mira al ventanal de costado y queda a mano del vestidor.
    put(6.6, 1.9, 3, 3, 3.3, undefined, rug(3, 3.3, 0xa9a08f)),
    put(7.42, 1.9, 3, BED.w + 0.14, 2.2, BED.top, bed(0x5d6f78, 0x8c7f6d)),
    put(8.3, 0.64, 3, 0.46, 0.5, 0.45, nothing),
    put(8.3, 3.16, 3, 0.46, 0.5, 0.45, nothing),
    put(8.5, 1.9, 3, 1.7, 0.03, undefined, canvas(1.7, 0.6, [0x42555c, 0xd9c9a4, 0xb56a3f]), 1.62),
    put(3, 3.9, 1, 0.76, 0.74, 0.95, armchair(0x4e5a52)),
    put(3, 0.55, 0, 0.4, 0.4, 0.9, plant),
    // Vestidor.
    put(4.45, 8.63, 2, 3.9, 0.56, 2.2, wardrobe(3.9)),
    put(6.31, 6.7, 3, ARMOURY.w, ARMOURY.d, ARMOURY.h, armoury),
    put(2.95, 5.11, 0, 0.8, 0.05, 1.95, fullMirror),
    put(4.3, 6.75, 0, 0.9, 0.5, 0.42, pouf(0x7a6a58)),
    // Baño.
    put(13.27, 4.17, 3, SHOWER.w, SHOWER.d, undefined, shower(-1)),
    put(11.1, 0.62, 0, 1.75, 0.85, 0.6, tub),
    put(10.25, 4.67, 2, 1.6, 0.5, 0.9, vanity(1.6)),
    put(11.75, 4.57, 2, 0.42, 0.66, 0.8, toilet),
    // Despacho.
    put(10.6, 7.4, 2, 1.2, 1, 0.78, desk),
    put(9.4, 5.26, 0, 1.02, 0.34, 1.9, bookshelf),
    put(10.5, 5.26, 0, 1.02, 0.34, 1.9, bookshelf),
    put(13.42, 7, 3, 2.1, 0.92, 0.85, sofa(2.1, 0x3d4a52, 0xc9b892)),
    put(7.2, 8.4, 0, 0.4, 0.4, 0.9, plant),
    put(6.69, 6.9, 1, 1.4, 0.03, undefined, canvas(1.4, 0.9, [0x2f3a40, 0xc9a45a, 0xe3dccb]), 1.45),
  ],
];

export const MODERN: VillaPlan = {
  w: W, d: D, floors: 2, door: DOOR, slide: SLIDE,
  stair: { wall: 'west', climb: 'north', from: 3 },
  look: { wall: 0xf0ede6, clad: 0x8b8579, frame: 0x24282b, leaf: 0x7a5536 },
  walls: (floor) => (floor === 0 ? GROUND : UPPER),
  rooms: (floor) => ROOMS[floor]!,
  pieces: (floor) => PIECES[floor]!,
  spots: [
    { kind: 'bar', floor: 0, x: 0.95, z: 1.6, at: { x: 0.33, y: 0.94, z: 1.6 }, face: 3 },
    { kind: 'sofa', floor: 0, x: 5.35, z: 2.25, at: { x: 4.72, y: 0.49, z: 2.25 }, face: 1 },
    { kind: 'tv', floor: 0, x: 7.6, z: 2.6, at: { x: 8.28 - 0.028, y: SCREEN.y, z: 2.6 }, face: 3 },
    { kind: 'bed', floor: 1, x: 7.32, z: 3.22, at: { x: 7.42, y: BED.top, z: 2.35 }, face: 3 },
    { kind: 'closet', floor: 1, x: 4.45, z: 7.95, at: { x: 4.45, y: 1, z: 8.5 }, face: 0 },
    { kind: 'armoury', floor: 1, x: 5.75, z: 6.7, at: { x: 6.31, y: 1, z: 6.7 }, face: 1 },
    { kind: 'shower', floor: 1, x: 12.25, z: 3.8, at: { x: 13.27, y: 0.05, z: 4.17 }, face: 3 },
  ],
  trim(box, mats) {
    const white = mats.plasterTinted(0xf0ede6);
    const dark = mats.solid(0x24282b, 0.42, 0.45);
    const wood = mats.timber(0x8a6442, 0.55);
    const light = mats.curtain;
    // Marquesina de la entrada, con la celosía de madera al lado.
    box(white, 4.2, 0.2, 1.7, 5.5, 2.5, D + 1);
    box(dark, 4.24, 0.05, 1.74, 5.5, 2.38, D + 1);
    box(dark, 0.1, 2.36, 0.1, 7.5, 1.18, D + 1.72);
    for (let i = 0; i < 9; i += 1) box(wood, 0.045, 2.34, 0.12, 2.75 + i * 0.14, 1.17, D + 0.36);
    for (const x of [4.7, 5.8]) box(light, 0.16, 0.012, 0.16, x, 2.35, D + 1);
    // Pérgola del jardín: viga a viga, sobre dos pies.
    box(dark, 7.2, 0.16, 0.12, 5, 2.42, -2.95);
    for (const x of [1.5, 8.5]) box(dark, 0.12, 2.5, 0.12, x, 1.17, -2.95);
    for (let i = 0; i <= 20; i += 1) box(wood, 0.06, 0.14, 2.9, 1.5 + i * 0.35, 2.53, -1.6);
    // Aplacado de madera entre los ventanales de arriba y luces al pie.
    for (let i = 0; i < 7; i += 1) box(wood, 0.16, 2.28, 0.03, 8.32 + i * 0.18, 3.62, -0.3);
    for (const x of [1.3, 8.65, 13.8]) box(light, 0.08, 0.22, 0.05, x, 1.9, -0.31);
    for (const x of [3.9, 9.3]) box(light, 0.08, 0.22, 0.05, x, 1.9, D + 0.31);
  },
};
