import {
  arcLamp, armchair, armoury, ARMOURY, barUnit, bed, BED, bookshelf, canvas, coffeeTable, dining, fullMirror, island, kitchenRun, larder, mediaUnit, pendants, plant, pouf, rug,
  SCREEN, sofa, shower, SHOWER, toilet, vanity, wardrobe,
} from './decor';
import { LIFT, liftShaft } from './cabin';
import { glazing, passage, piece, run, type VillaPiece, type VillaPlan, type VillaRoom, type VillaWall } from './plan';
import { yardPiece } from './yard';

/**
 * Ático grande de la avenida de España, inventado: 20 × 8 m con una terraza de 4,4 m a todo lo largo. Al este del
 * ascensor, un solo salón de trece metros con comedor y cocina; al oeste, dormitorio, vestidor con el armero y baño.
 */
const W = 20;
const D = 12.4;
const DECK = 4.4;
const CHALK = 0xe9e6df;
const INK = 0x39444d;
const SAND = 0xcdb897;
const SLATE = 0x77827f;
const SLIDE = { a: 12.6, b: 14.4 } as const;
/** Centro de la cabina. */
const CAB = { x: 8.1, z: D - 0.08 - LIFT.d / 2 } as const;
const nothing = (): void => {};

const WALLS: readonly VillaWall[] = [
  run('x', D, 0, W, false, [glazing(13.1, 16.1, 1.15, 2.1)]),
  run('x', DECK, 0, W, false, [glazing(0.4, 3.5), glazing(3.7, 6.7), glazing(7.6, SLIDE.a), passage(SLIDE.a, SLIDE.b, 'slide'), glazing(SLIDE.b, 19.6)]),
  run('z', 0, DECK, D, false, [glazing(10.3, 11.3, 1.5, 2.1)]),
  run('z', W, DECK, D, false, [glazing(4.9, 8.6)]),
  run('z', 7, DECK, D, true, [passage(7.5, 8.6)]),
  run('x', 8.8, 0, 7, true, [passage(1.6, 2.7), passage(4.6, 5.7)]),
  run('z', 3.4, 8.8, D, true),
];
const ROOMS: readonly VillaRoom[] = [
  { name: 'Terraza', x0: 0, x1: W, z0: 0, z1: DECK, wall: CHALK, floor: 'stone' },
  { name: 'Salón', x0: 7, x1: W, z0: DECK, z1: D, wall: CHALK, floor: 'oak' },
  { name: 'Dormitorio', x0: 0, x1: 7, z0: DECK, z1: 8.8, wall: INK, floor: 'oak' },
  { name: 'Baño', x0: 0, x1: 3.4, z0: 8.8, z1: D, wall: SLATE, floor: 'tile' },
  { name: 'Vestidor', x0: 3.4, x1: 7, z0: 8.8, z1: D, wall: SAND, floor: 'carpet' },
];
const yard = (kind: Parameters<typeof yardPiece>[0], x: number, z: number, turn: number): VillaPiece => {
  const { size, make } = yardPiece(kind);
  return piece(x, z, turn, size?.[0] ?? 0.1, size?.[1] ?? 0.1, size?.[2], make);
};
const PIECES: readonly VillaPiece[] = [
  piece(CAB.x, CAB.z, 2, LIFT.w, LIFT.d, 3, liftShaft),
  // Salón.
  piece(9.3, 5.95, 1, 2.8, 3.1, undefined, rug(2.8, 3.1, 0x3f4f58)),
  piece(10.9, 5.95, 3, 2.7, 0.92, 0.85, sofa(2.7, 0xe2dccf, 0xc08a3e)),
  piece(9.25, 5.95, 1, 1.3, 0.7, 0.4, coffeeTable),
  piece(7.32, 5.95, 1, 2.6, 0.44, 1.65, mediaUnit),
  piece(9.3, 8.05, 2, 0.76, 0.74, 0.95, armchair(0xc08a3e)),
  piece(11.1, 7.75, 0, 0.3, 0.3, 1.2, arcLamp),
  piece(9.72, D - 0.24, 2, 1.02, 0.34, 1.9, bookshelf),
  piece(11.2, D - 0.33, 2, 1.36, 0.48, 2, barUnit),
  piece(12.4, D - 0.42, 0, 0.4, 0.4, 0.9, plant),
  // Comedor y cocina.
  piece(16.8, 6, 0, 3.2, 2.6, undefined, rug(3.2, 2.6, 0xb9ad98)),
  piece(16.8, 6, 0, 2.2, 1.74, 0.95, dining(2.2, 3)),
  piece(16.8, 6, 0, 1.6, 0.3, undefined, pendants(1.6, 1.62), 0),
  piece(14.6, D - 0.4, 2, 3.1, 0.64, 0.95, kitchenRun(3.1, 0x39444d, false, 'sink')),
  piece(17, D - 0.4, 2, 1.3, 0.64, 2.14, larder(1.3, 0x39444d)),
  piece(W - 0.4, 10.3, 3, 2.7, 0.64, 2.1, kitchenRun(2.7, 0x39444d, true, 'hob')),
  piece(16.2, 9.5, 0, 2.4, 1.32, 0.95, island(2.4, 0xc7b08a, 3)),
  piece(19.5, 4.95, 0, 0.4, 0.4, 0.9, plant),
  // Dormitorio, con la ciudad a los pies de la cama.
  piece(2, 6.6, 1, 3, 3.3, undefined, rug(3, 3.3, 0xa9a59b)),
  piece(1.18, 6.6, 1, BED.w + 0.14, 2.2, BED.top, bed(0xe2dccf, 0x39444d)),
  piece(0.3, 5.34, 1, 0.46, 0.5, 0.45, nothing),
  piece(0.3, 7.86, 1, 0.46, 0.5, 0.45, nothing),
  piece(0.1, 6.6, 1, 1.7, 0.03, undefined, canvas(1.7, 0.6, [0xe9e6df, 0xc08a3e, 0x77827f]), 1.62),
  piece(6.4, 5.2, 3, 0.76, 0.74, 0.95, armchair(0x77827f)),
  piece(6.5, 6.6, 0, 0.4, 0.4, 0.9, plant),
  // Vestidor.
  piece(5.2, D - 0.37, 2, 3.3, 0.56, 2.2, wardrobe(3.3)),
  piece(6.71, 10.2, 3, ARMOURY.w, ARMOURY.d, ARMOURY.h, armoury),
  piece(3.51, 10.2, 1, 0.8, 0.05, 1.95, fullMirror),
  piece(4.9, 10.2, 0, 0.9, 0.5, 0.42, pouf(0xc08a3e)),
  // Baño.
  piece(2.67, D - 0.83, 3, SHOWER.w, SHOWER.d, undefined, shower(-1)),
  piece(0.97, D - 0.33, 2, 1.5, 0.5, 0.9, vanity(1.5)),
  piece(0.45, 9.5, 1, 0.42, 0.66, 0.8, toilet),
  // Terraza.
  yard('sofa', 10.2, 3.75, 2), yard('sofa', 7.7, 2.2, 1), yard('firepit', 10.2, 2, 0), yard('table', 16.7, 2, 0), yard('grill', 19.45, 3, 3),
  yard('lounger', 2.2, 2.2, 2), yard('lounger', 3.6, 2.2, 2), yard('parasol', 2.9, 3.3, 0), yard('lounger', 5, 2.2, 2),
  yard('planter', 0.5, 3.9, 0), yard('planter', 0.5, 0.55, 0), yard('planter', 6.4, 0.55, 0), yard('planter', 13.4, 0.55, 0), yard('planter', 19.5, 0.55, 0), yard('planter', 12, 3.9, 0),
  yard('light', 8.6, 0.4, 0), yard('light', 15, 0.4, 0), yard('light', 4.3, 0.4, 0), yard('light', 14.9, 4, 0), yard('light', 6.9, 4, 0),
];

/** El ático grande, a la altura que pida su bloque. */
export const skyhome = (level: number): VillaPlan => ({
  w: W, d: D, floors: level + 1, level, deck: DECK, door: CAB.x - 0.6, slide: SLIDE,
  look: { wall: 0xe4e1da, clad: 0x39444d, frame: 0x1f2528, leaf: 0x39444d },
  walls: (floor) => (floor === level ? WALLS : []),
  rooms: (floor) => (floor === level ? ROOMS : []),
  pieces: (floor) => (floor === level ? PIECES : []),
  spots: [
    { kind: 'lift', floor: level, x: CAB.x, z: CAB.z - LIFT.d / 2 - 0.85, at: { x: CAB.x, y: 0, z: CAB.z }, face: 2 },
    { kind: 'bar', floor: level, x: 11.2, z: D - 0.95, at: { x: 11.2, y: 0.94, z: D - 0.33 }, face: 0 },
    { kind: 'sofa', floor: level, x: 10.17, z: 6.3, at: { x: 10.8, y: 0.49, z: 6.3 }, face: 3 },
    { kind: 'tv', floor: level, x: 8, z: 5.95, at: { x: 7.32 + 0.028, y: SCREEN.y, z: 5.95 }, face: 1 },
    { kind: 'bed', floor: level, x: 1.28, z: 5.28, at: { x: 1.18, y: BED.top, z: 6.15 }, face: 1 },
    { kind: 'closet', floor: level, x: 5.2, z: D - 1.05, at: { x: 5.2, y: 1, z: D - 0.5 }, face: 0 },
    { kind: 'armoury', floor: level, x: 6.15, z: 10.2, at: { x: 6.71, y: 1, z: 10.2 }, face: 1 },
    { kind: 'shower', floor: level, x: 1.65, z: D - 1.2, at: { x: 2.67, y: 0.05, z: D - 0.83 }, face: 3 },
  ],
  trim(box, mats) {
    const top = (level + 1) * 2.45;
    const pale = mats.plasterTinted(0xe4e1da);
    const dark = mats.solid(0x1f2528, 0.42, 0.45);
    const wood = mats.timber(0x8a6442, 0.55);
    // Pérgola de lamas sobre media terraza y visera en el resto.
    box(pale, W + 0.4, 0.18, 1.2, W / 2, top - 0.09, DECK - 0.65);
    box(dark, W + 0.44, 0.05, 1.24, W / 2, top - 0.2, DECK - 0.65);
    for (const x of [6.9, 13.1]) box(dark, 0.12, 2.3, 0.12, x, top - 1.25, 0.5);
    box(dark, 6.3, 0.14, 0.12, 10, top - 0.08, 0.5);
    for (let i = 0; i <= 16; i += 1) box(wood, 0.06, 0.14, 2.8, 6.95 + i * 0.381, top - 0.02, 1.85);
    for (const x of [2, 5, 10, 15, 18]) box(mats.curtain, 0.5, 0.012, 0.05, x, top - 0.23, DECK - 0.6);
  },
});
