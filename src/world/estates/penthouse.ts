import {
  arcLamp, armchair, armoury, ARMOURY, barUnit, bed, BED, canvas, coffeeTable, dining, fullMirror, island, kitchenRun, larder, mediaUnit, pendants, plant, rug,
  SCREEN, sideboard, sofa, shower, SHOWER, toilet, vanity, wardrobe,
} from './decor';
import { LIFT, liftShaft } from './cabin';
import { glazing, passage, type VillaPiece, type VillaPlan, type VillaRoom, type VillaWall } from './plan';
import { yardPiece } from './yard';

/**
 * Ático inventado, en la azotea de un bloque: 14,8 × 7,9 m con una terraza de 4 m a todo lo ancho. El ascensor sale al
 * salón, abierto a la cocina; al este, dormitorio, vestidor con el armero y baño.
 */
const W = 14.8;
const D = 11.9;
const DECK = 4;
const SPLIT = 9.4;
const WHITE = 0xece8df;
const CLAY = 0xc9a88c;
const BLUE = 0x5b6f80;
const STONE = 0xd6d0c4;
const SLIDE = { a: 3.5, b: 5.1 } as const;
/** Centro de la cabina. */
const CAB = { x: 7.07, z: D - 0.08 - LIFT.d / 2 } as const;

const wall = (axis: 'x' | 'z', at: number, from: number, to: number, inner: boolean, holes: VillaWall['holes'] = []): VillaWall => ({ axis, at, from, to, inner, holes });
const WALLS: readonly VillaWall[] = [
  wall('x', D, 0, W, false, [glazing(1.5, 3.9, 1.15, 2.1)]),
  wall('x', DECK, 0, W, false, [glazing(0.4, SLIDE.a), passage(SLIDE.a, SLIDE.b, 'slide'), glazing(SLIDE.b, 9), glazing(9.9, 14.4)]),
  wall('z', 0, DECK, D, false, [glazing(4.6, 7.2)]),
  wall('z', W, DECK, D, false, [glazing(4.6, 7.4), glazing(9.5, 10.1, 1.5, 2.1)]),
  wall('z', SPLIT, DECK, D, true, [passage(7.1, 8.2)]),
  wall('x', 8.4, SPLIT, W, true, [passage(10.3, 11.4), passage(12.7, 13.8)]),
  wall('z', 11.8, 8.4, D, true),
];
const ROOMS: readonly VillaRoom[] = [
  { name: 'Terraza', x0: 0, x1: W, z0: 0, z1: DECK, wall: WHITE, floor: 'stone' },
  { name: 'Salón', x0: 0, x1: SPLIT, z0: DECK, z1: D, wall: WHITE, floor: 'oak' },
  { name: 'Dormitorio', x0: SPLIT, x1: W, z0: DECK, z1: 8.4, wall: BLUE, floor: 'oak' },
  { name: 'Vestidor', x0: SPLIT, x1: 11.8, z0: 8.4, z1: D, wall: CLAY, floor: 'carpet' },
  { name: 'Baño', x0: 11.8, x1: W, z0: 8.4, z1: D, wall: STONE, floor: 'tile' },
];

const put = (x: number, z: number, turn: number, w: number, d: number, top: number | undefined, make: VillaPiece['make'], y?: number): VillaPiece => ({ x, z, turn, w, d, make, ...(top === undefined ? {} : { top }), ...(y === undefined ? {} : { y }) });
const nothing = (): void => {};
const yard = (kind: Parameters<typeof yardPiece>[0], x: number, z: number, turn: number): VillaPiece => {
  const { size, make } = yardPiece(kind);
  return put(x, z, turn, size?.[0] ?? 0.1, size?.[1] ?? 0.1, size?.[2], make);
};

const PIECES: readonly VillaPiece[] = [
  put(CAB.x, CAB.z, 2, LIFT.w, LIFT.d, 3, liftShaft),
  // Salón.
  put(7, 5.7, 1, 2.9, 3, undefined, rug(2.9, 3, 0x9fa6a3)),
  put(5.42, 5.7, 1, 2.7, 0.92, 0.85, sofa(2.7, 0xc4b59d, 0x3f5f6e)),
  put(7.05, 5.7, 1, 1.3, 0.7, 0.4, coffeeTable),
  put(9.08, 5.55, 3, 2.6, 0.44, 1.65, mediaUnit),
  put(7.35, 7.75, 2, 0.76, 0.74, 0.95, armchair(0x3f5f6e)),
  put(5.3, 7.4, 0, 0.3, 0.3, 1.2, arcLamp),
  put(9.3, 9.6, 3, 1.6, 0.03, undefined, canvas(1.6, 1, [0xe9e2d2, 0x2f5f6e, 0xd08a4e]), 1.45),
  put(9.12, 10.5, 3, 1.5, 0.34, 0.85, sideboard(1.5)),
  put(8.62, 11.42, 0, 0.4, 0.4, 0.9, plant),
  // Comedor y cocina.
  put(2, 5.75, 0, 2.2, 1.74, 0.95, dining(2.2, 3)),
  put(2, 5.75, 0, 1.6, 0.3, undefined, pendants(1.6, 1.62), 0),
  put(0.33, 8, 1, 1.36, 0.48, 2, barUnit),
  put(0.4, 10.05, 1, 2.4, 0.64, 2.1, kitchenRun(2.4, 0xe4e0d6, true, 'hob')),
  put(2.65, 11.5, 2, 3.1, 0.64, 0.95, kitchenRun(3.1, 0xe4e0d6, false, 'sink')),
  put(4.9, 11.5, 2, 1.3, 0.64, 2.14, larder(1.3, 0xe4e0d6)),
  put(3, 9.45, 0, 2.4, 1.32, 0.95, island(2.4, 0x3d4a50, 3)),
  // Dormitorio.
  put(12.75, 6.1, 3, 3, 3.3, undefined, rug(3, 3.3, 0xc2b8a6)),
  put(13.62, 6.1, 3, BED.w + 0.14, 2.2, BED.top, bed(0xd8cdb8, 0x6a5a4a)),
  put(14.5, 4.84, 3, 0.46, 0.5, 0.45, nothing),
  put(14.5, 7.36, 3, 0.46, 0.5, 0.45, nothing),
  put(10, 4.85, 1, 0.76, 0.74, 0.95, armchair(0xa5653d)),
  put(9.9, 6.2, 0, 0.4, 0.4, 0.9, plant),
  // Vestidor.
  put(10.6, 11.53, 2, 2.2, 0.56, 2.2, wardrobe(2.2)),
  put(9.69, 9.9, 1, ARMOURY.w, ARMOURY.d, ARMOURY.h, armoury),
  put(11.69, 9.9, 3, 0.8, 0.05, 1.95, fullMirror),
  // Baño.
  put(14.07, 11.07, 3, SHOWER.w, SHOWER.d, undefined, shower(-1)),
  put(12.62, 11.57, 2, 1.5, 0.5, 0.9, vanity(1.5)),
  put(14.35, 9.1, 3, 0.42, 0.66, 0.8, toilet),
  // Terraza.
  yard('sofa', 7.3, 3.45, 2), yard('firepit', 7.3, 2, 0), yard('table', 2.1, 1.9, 0),
  yard('lounger', 11.2, 2.1, 2), yard('lounger', 12.5, 2.1, 2), yard('parasol', 11.85, 3, 0),
  yard('planter', 0.5, 3.5, 0), yard('planter', 14.3, 3.5, 0), yard('planter', 14.3, 0.55, 0), yard('planter', 9.5, 0.55, 0), yard('planter', 4.6, 0.55, 0),
  yard('light', 5.9, 0.4, 0), yard('light', 0.4, 0.4, 0), yard('light', 13.4, 0.4, 0), yard('light', 9.45, 3.6, 0),
];

/** El ático, a la altura que pida su bloque. */
export const penthouse = (level: number): VillaPlan => ({
  w: W, d: D, floors: level + 1, level, deck: DECK, door: CAB.x - 0.6, slide: SLIDE,
  look: { wall: 0xf0ede6, clad: 0x8b8579, frame: 0x24282b, leaf: 0x7a5536 },
  walls: (floor) => (floor === level ? WALLS : []),
  rooms: (floor) => (floor === level ? ROOMS : []),
  pieces: (floor) => (floor === level ? PIECES : []),
  spots: [
    { kind: 'lift', floor: level, x: CAB.x, z: CAB.z - LIFT.d / 2 - 0.85, at: { x: CAB.x, y: 0, z: CAB.z }, face: 2 },
    { kind: 'bar', floor: level, x: 0.95, z: 8, at: { x: 0.33, y: 0.94, z: 8 }, face: 3 },
    { kind: 'sofa', floor: level, x: 6.15, z: 5.35, at: { x: 5.52, y: 0.49, z: 5.35 }, face: 1 },
    { kind: 'tv', floor: level, x: 8.4, z: 5.55, at: { x: 9.08 - 0.028, y: SCREEN.y, z: 5.55 }, face: 3 },
    { kind: 'bed', floor: level, x: 13.52, z: 7.42, at: { x: 13.62, y: BED.top, z: 6.55 }, face: 3 },
    { kind: 'closet', floor: level, x: 10.7, z: 10.8, at: { x: 10.7, y: 1, z: 11.4 }, face: 0 },
    { kind: 'armoury', floor: level, x: 10.25, z: 9.8, at: { x: 9.69, y: 1, z: 9.8 }, face: 3 },
    { kind: 'shower', floor: level, x: 13.05, z: 10.7, at: { x: 14.07, y: 0.05, z: 11.07 }, face: 3 },
  ],
  trim(box, mats) {
    const top = (level + 1) * 2.45;
    const white = mats.plasterTinted(0xf0ede6);
    const dark = mats.solid(0x24282b, 0.42, 0.45);
    // Visera sobre la cristalera, con su línea de luz.
    box(white, W + 0.4, 0.18, 1.1, W / 2, top - 0.09, DECK - 0.6);
    box(dark, W + 0.44, 0.05, 1.14, W / 2, top - 0.2, DECK - 0.6);
    for (const x of [1.9, 4.3, 7.3, 12]) box(mats.curtain, 0.5, 0.012, 0.05, x, top - 0.23, DECK - 0.55);
  },
});
