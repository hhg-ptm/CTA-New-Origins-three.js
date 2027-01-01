/** Modelos de coche y de moto: cada uno es un `.glb` de tools/create_car.py, tools/create_premium.py o tools/create_bike.py. */
export type BikeKind = 'scooter' | 'naked' | 'racer' | 'trail' | 'cruiser' | 'retro' | 'cafe' | 'tourer';
/** Los de tools/create_premium.py: llevan pinzas de freno y salidas de escape sueltas. */
export type PremiumKind = 'umbra' | 'albor-gran' | 'albor-cabrio' | 'albor-coupe' | 'pimienta' | 'novanta' | 'vendaval' | 'bastion' | 'halcon';
export type CarKind = 'compact-car' | 'sedan' | 'van' | 'offroad' | 'patrol' | 'nacional' | 'zeta' | 'furgon' | 'bus' | 'estate' | 'coupe' | 'pickup' | 'suv' | 'micro' | 'classic' | 'taxi'
  | 'limousine' | 'hypercar' | 'grandtour' | 'turbo' | 'muscle' | 'bubble' | 'sixties' | 'british' | 'hatch' | 'hurdes' | 'coria' | 'plasencia' | 'arroyo' | 'tajo' | 'ambulancia'
  | 'sora' | 'nami' | 'tora' | 'yama' | 'encina' | 'romera' | 'centella' | PremiumKind | BikeKind;

export interface CarModel {
  name: string;
  /** Punta, empuje y resistencia frente al utilitario. */
  top: number;
  pull: number;
  tough: number;
  /** Radio de rueda y altura extra de la carrocería, en metros. */
  wheel: number;
  lift: number;
  /** Cabina para saber a qué se apunta: techo, final, morro y media anchura. */
  cabin: { top: number; back: number; front: number; half: number };
  /** Z del parabrisas abajo y arriba (`front` en tools/create_car.py): por ahí va el marco de la puerta. */
  windscreen: readonly [number, number];
  /** Alto de la puerta sobre la carrocería, si no llega al techo. */
  doorTop?: number;
  /** Puerta de las furgonetas: cintura, canto de delante y del parabrisas a la luna (`belt`, juntas y `quarter`). */
  doorEdge?: readonly [belt: number, front: number, quarter: number];
  /** Canto de atrás de la puerta, si no es el de una de cuatro puertas. */
  doorRear?: number;
  /** Dónde va el tirador de fuera (media anchura y z), si la carrocería es más ancha o la puerta más larga. */
  doorPull?: readonly [x: number, z: number];
  /** Sin techo: nadie tiene que encogerse para caber. */
  open?: boolean;
  /** Salidas de escape del lado izquierdo: x, alto y z; las del derecho son iguales. */
  exhaust?: readonly (readonly [x: number, y: number, z: number])[];
  /** Hasta dónde pueden subir los ojos de quien conduce, donde el parabrisas cae casi encima. */
  brow?: number;
  /** Trae ya un alerón de fábrica que no se cambia. */
  winged?: boolean;
  /** Lleva pinzas de freno que se pueden pintar. */
  calipers?: boolean;
  /** Medidas de lo que no es un turismo. */
  bulk?: CarBulk;
  /** `.glb` del que sale, si no se llama como él. */
  file?: string;
  /** Color que lleva siempre. */
  paint?: number;
  /** Dónde va el alerón (alto, z), si no es al final del techo. */
  wing?: readonly [number, number];
  /** Caja de carga a la que se entra por los portones de atrás. */
  hold?: Hold;
  /** Cartel luminoso en el techo. */
  sign?: string;
  /** Solo en las motos: asiento (alto de los pies de la figura y z) e inclinación de la horquilla. */
  bike?: { seat: readonly [number, number]; rake: number };
}

/** Caja de una furgoneta, en ejes del coche: final de la carrocería, pared de atrás y suelo. */
export interface Hold {
  rear: number;
  back: number;
  floor: number;
}

export interface CarBulk {
  /** Del centro al parachoques y media anchura. */
  nose: number;
  half: number;
  /** Distancia entre ejes. */
  base: number;
  /** Centros de los círculos con los que choca, a lo largo del eje. */
  spine: readonly number[];
}
const TOURER: CarBulk = { nose: 2.05, half: 0.95, base: 2.5, spine: [-1.1, 0, 1.1] };
export const bulkOf = (kind: CarKind): CarBulk => CAR_MODELS[kind].bulk ?? TOURER;

/** Una moto no tiene cabina: solo cuentan su bulto y su asiento. */
const bike = (name: string, top: number, pull: number, tough: number, wheel: number, bulk: CarBulk, seat: readonly [number, number], rake: number): CarModel => ({
  name, top, pull, tough, wheel, lift: 0, cabin: { top: 1.1, back: -0.5, front: 0.4, half: 0.3 }, windscreen: [0, 0], bulk, bike: { seat, rake },
});

export const CAR_MODELS: Record<CarKind, CarModel> = {
  // Los dos de la casa Almena, que es inventada: el pequeño y el compacto.
  'compact-car': { name: 'Almena Jerte', top: 1, pull: 1, tough: 1, wheel: 0.325, lift: 0, cabin: { top: 1.44, back: -1.7, front: 0.6, half: 0.68 }, windscreen: [0.98, 0.16], wing: [1.37, -1.36] },
  hatch: { name: 'Almena Monfragüe', top: 1.2, pull: 1.18, tough: 1.05, wheel: 0.335, lift: 0, cabin: { top: 1.43, back: -1.8, front: 0.6, half: 0.68 }, windscreen: [0.98, 0.08], wing: [1.36, -1.36],
    bulk: { nose: 2.2, half: 0.95, base: 2.66, spine: [-1.25, 0, 1.25] } },
  sedan: { name: 'berlina', top: 1.14, pull: 1.12, tough: 1.05, wheel: 0.325, lift: 0, cabin: { top: 1.42, back: -1.4, front: 0.55, half: 0.67 }, windscreen: [0.98, 0.1], wing: [1.01, -2.06],
    bulk: { nose: 2.2, half: 0.95, base: 2.6, spine: [-1.25, 0, 1.22] } },
  van: { name: 'furgoneta', top: 0.88, pull: 0.78, tough: 1.35, wheel: 0.315, lift: 0, cabin: { top: 1.8, back: -2.08, front: 1, half: 0.77 }, windscreen: [1.34, 0.42], doorTop: 1.56, doorEdge: [1, 0.877, 0.46], hold: { rear: -2.12, back: -2.1, floor: 0.3 },
    bulk: { nose: 2.1, half: 0.95, base: 2.64, spine: [-1.17, 0, 1.12] } },
  // Los humildes de Almena, los que aún se ven aparcados en cualquier barrio.
  hurdes: { name: 'Almena Hurdes', top: 0.86, pull: 0.8, tough: 0.8, wheel: 0.295, lift: 0, cabin: { top: 1.52, back: -1.55, front: 0.7, half: 0.71 }, windscreen: [1.02, 0.46], wing: [1.46, -1.28],
    bulk: { nose: 1.8, half: 0.93, base: 2.28, spine: [-0.88, 0, 0.88] } },
  coria: { name: 'Almena Coria', top: 0.96, pull: 0.92, tough: 0.9, wheel: 0.31, lift: 0, cabin: { top: 1.45, back: -1.62, front: 0.62, half: 0.69 }, windscreen: [0.98, 0.24], wing: [1.39, -1.26],
    bulk: { nose: 1.95, half: 0.94, base: 2.48, spine: [-1.02, 0, 1.03] } },
  plasencia: { name: 'Almena Plasencia', top: 1.06, pull: 0.98, tough: 0.95, wheel: 0.32, lift: 0, cabin: { top: 1.44, back: -1.4, front: 0.6, half: 0.68 }, windscreen: [0.98, 0.18], wing: [1.01, -2.02],
    bulk: { nose: 2.16, half: 0.95, base: 2.56, spine: [-1.22, 0, 1.18] } },
  arroyo: { name: 'Almena Arroyo', top: 0.9, pull: 0.8, tough: 1.3, wheel: 0.315, lift: 0, cabin: { top: 1.84, back: -2.26, front: 1, half: 0.77 }, windscreen: [1.36, 0.46], doorTop: 1.58, doorEdge: [1.01, 0.917, 0.46], hold: { rear: -2.3, back: -2.28, floor: 0.3 },
    bulk: { nose: 2.21, half: 0.95, base: 2.72, spine: [-1.33, 0, 1.18] } },
  tajo: { name: 'Almena Tajo', top: 0.92, pull: 0.72, tough: 1.8, wheel: 0.345, lift: 0.05, cabin: { top: 2.25, back: -2.82, front: 1.1, half: 0.78 }, windscreen: [1.52, 0.5], doorTop: 1.68, doorEdge: [1.07, 1.02, 0.6], hold: { rear: -2.86, back: -2.84, floor: 0.35 },
    bulk: { nose: 2.6, half: 0.95, base: 3.24, spine: [-1.9, -0.75, 0.35, 1.38] } },
  ambulancia: { name: 'ambulancia', top: 1.12, pull: 1, tough: 1.9, wheel: 0.345, lift: 0.05, cabin: { top: 2.35, back: -2.82, front: 1.1, half: 0.78 }, windscreen: [1.52, 0.5], doorTop: 1.66, doorEdge: [1.07, 1.02, 0.86], hold: { rear: -2.86, back: -2.84, floor: 0.35 },
    bulk: { nose: 2.6, half: 0.95, base: 3.24, spine: [-1.9, -0.75, 0.35, 1.38] } },
  // Hinode, casa japonesa inventada: utilitario, híbrido, cupé de los ochenta y todoterreno grande.
  sora: { name: 'Hinode Sora', top: 1.02, pull: 1.04, tough: 1, wheel: 0.315, lift: 0, cabin: { top: 1.49, back: -1.65, front: 0.65, half: 0.69 }, windscreen: [0.98, 0.26], wing: [1.42, -1.28],
    bulk: { nose: 1.98, half: 0.95, base: 2.54, spine: [-1.05, 0, 1.05] } },
  nami: { name: 'Hinode Nami', top: 1.12, pull: 1.14, tough: 1.05, wheel: 0.335, lift: 0, cabin: { top: 1.43, back: -1.6, front: 0.6, half: 0.67 }, windscreen: [1.1, -0.02], wing: [1.04, -2.08],
    bulk: { nose: 2.26, half: 0.95, base: 2.76, spine: [-1.3, 0, 1.3] } },
  tora: { name: 'Hinode Tora', top: 1.24, pull: 1.3, tough: 0.85, wheel: 0.295, lift: -0.02, cabin: { top: 1.31, back: -1.4, front: 0.55, half: 0.67 }, windscreen: [0.98, 0.22], wing: [0.97, -1.9],
    bulk: { nose: 2.12, half: 0.93, base: 2.4, spine: [-1.15, 0, 1.15] } },
  yama: { name: 'Hinode Yama', top: 1.02, pull: 1.05, tough: 1.9, wheel: 0.39, lift: 0.15, cabin: { top: 1.77, back: -2.1, front: 0.65, half: 0.74 }, windscreen: [0.98, 0.44],
    bulk: { nose: 2.34, half: 0.96, base: 2.84, spine: [-1.4, -0.45, 0.45, 1.35] } },
  // Españolas, también inventadas: Dehesa, de campo, y Cigüeña, la de los camiones y un deportivo de rico.
  encina: { name: 'Dehesa Encina', top: 0.78, pull: 0.82, tough: 1.6, wheel: 0.37, lift: 0.16, cabin: { top: 1.78, back: -1.7, front: 0.78, half: 0.75 }, windscreen: [0.9, 0.74],
    bulk: { nose: 1.92, half: 0.93, base: 2.26, spine: [-0.95, 0, 0.95] } },
  romera: { name: 'Cigüeña Romera', top: 0.76, pull: 0.62, tough: 1.15, wheel: 0.305, lift: 0, cabin: { top: 1.8, back: -2.12, front: 0.9, half: 0.74 }, windscreen: [1.4, 0.92], doorTop: 1.53, hold: { rear: -2.24, back: -2.15, floor: 0.3 },
    bulk: { nose: 2.12, half: 0.93, base: 2.54, spine: [-1.25, 0, 1.08] } },
  centella: { name: 'Cigüeña Centella', top: 1.38, pull: 1.4, tough: 1, wheel: 0.325, lift: -0.03, cabin: { top: 1.28, back: -1.3, front: 0.5, half: 0.63 }, windscreen: [0.86, 0.32], wing: [0.92, -1.72],
    bulk: { nose: 2.14, half: 0.93, base: 2.5, spine: [-1.15, 0, 1.2] } },
  offroad: { name: 'todoterreno', top: 0.96, pull: 1.05, tough: 1.6, wheel: 0.37, lift: 0.12, cabin: { top: 1.64, back: -1.92, front: 0.78, half: 0.73 }, windscreen: [0.98, 0.58] },
  // Policía: el todocamino es el mismo en los dos cuerpos, con otra pintura.
  patrol: { name: 'patrulla', top: 1.35, pull: 1.3, tough: 1.8, wheel: 0.36, lift: 0.07, cabin: { top: 1.6, back: -1.85, front: 0.62, half: 0.7 }, windscreen: [0.98, 0.24] },
  nacional: { name: 'patrulla de la Central', top: 1.37, pull: 1.35, tough: 1.9, wheel: 0.36, lift: 0.07, cabin: { top: 1.6, back: -1.85, front: 0.62, half: 0.7 }, windscreen: [0.98, 0.24], file: 'patrol' },
  zeta: { name: 'patrulla rápido de la Central', top: 1.5, pull: 1.55, tough: 1.8, wheel: 0.335, lift: 0.02, cabin: { top: 1.46, back: -1.8, front: 0.6, half: 0.68 }, windscreen: [0.98, 0.14] },
  furgon: { name: 'furgón de la Central', top: 1.18, pull: 1.05, tough: 2.4, wheel: 0.35, lift: 0.05, cabin: { top: 2.03, back: -2.58, front: 1.1, half: 0.77 }, windscreen: [1.52, 0.52], doorTop: 1.62, doorEdge: [1.05, 1.02, 0.6], hold: { rear: -2.62, back: -2.6, floor: 0.35 },
    bulk: { nose: 2.48, half: 0.95, base: 3.04, spine: [-1.66, -0.55, 0.45, 1.4] } },
  estate: { name: 'familiar', top: 1.1, pull: 1.04, tough: 1.1, wheel: 0.33, lift: 0, cabin: { top: 1.44, back: -1.98, front: 0.55, half: 0.68 }, windscreen: [0.98, 0.1],
    bulk: { nose: 2.22, half: 0.95, base: 2.66, spine: [-1.3, 0, 1.24] } },
  coupe: { name: 'deportivo', top: 1.42, pull: 1.5, tough: 0.95, wheel: 0.33, lift: -0.07, cabin: { top: 1.29, back: -1.2, front: 0.5, half: 0.65 }, windscreen: [0.98, 0.06], wing: [0.94, -1.84] },
  pickup: { name: 'camioneta', top: 0.98, pull: 1.0, tough: 1.55, wheel: 0.375, lift: 0.12, cabin: { top: 1.64, back: -0.85, front: 0.65, half: 0.71 }, windscreen: [0.98, 0.32],
    bulk: { nose: 2.32, half: 0.96, base: 2.76, spine: [-1.5, -0.45, 0.4, 1.25] } },
  suv: { name: 'todocamino', top: 1.08, pull: 1.08, tough: 1.35, wheel: 0.355, lift: 0.09, cabin: { top: 1.635, back: -1.85, front: 0.62, half: 0.7 }, windscreen: [0.98, 0.2],
    bulk: { nose: 2.1, half: 0.96, base: 2.56, spine: [-1.14, 0, 1.12] } },
  micro: { name: 'urbano', top: 0.92, pull: 0.95, tough: 0.85, wheel: 0.3, lift: 0, cabin: { top: 1.49, back: -1.52, front: 0.68, half: 0.69 }, windscreen: [1.02, 0.36],
    bulk: { nose: 1.84, half: 0.93, base: 2.36, spine: [-0.9, 0, 0.93] } },
  classic: { name: 'clásico', top: 0.88, pull: 0.8, tough: 0.95, wheel: 0.3, lift: 0, cabin: { top: 1.4, back: -1.35, front: 0.7, half: 0.7 }, windscreen: [0.98, 0.5], wing: [0.93, -1.72] },
  taxi: { name: 'taxi', top: 1.1, pull: 1.05, tough: 1.1, wheel: 0.325, lift: 0, cabin: { top: 1.42, back: -1.4, front: 0.55, half: 0.67 }, windscreen: [0.98, 0.1], file: 'sedan', paint: 0xeeede8, sign: 'TAXI', wing: [1.01, -2.06],
    bulk: { nose: 2.2, half: 0.95, base: 2.6, spine: [-1.25, 0, 1.22] } },
  // Gama alta.
  limousine: { name: 'berlina de lujo', top: 1.18, pull: 1.15, tough: 1.6, wheel: 0.36, lift: 0.03, cabin: { top: 1.52, back: -1.7, front: 0.6, half: 0.7 }, windscreen: [0.98, 0.34], wing: [1.02, -2.3],
    bulk: { nose: 2.5, half: 0.95, base: 2.84, spine: [-1.55, -0.5, 0.5, 1.45] } },
  hypercar: { name: 'superdeportivo', top: 1.7, pull: 1.95, tough: 0.9, wheel: 0.32, lift: -0.05, cabin: { top: 1.27, back: -1.1, front: 0.5, half: 0.62 }, windscreen: [1.1, 0.1], wing: [1.2, -2.02],
    bulk: { nose: 2.15, half: 0.95, base: 2.64, spine: [-1.2, 0, 1.2] } },
  grandtour: { name: 'todoterreno de lujo', top: 1.12, pull: 1.2, tough: 1.8, wheel: 0.4, lift: 0.13, cabin: { top: 1.75, back: -2, front: 0.62, half: 0.74 }, windscreen: [0.98, 0.52],
    bulk: { nose: 2.2, half: 0.96, base: 2.68, spine: [-1.25, 0, 1.2] } },
  turbo: { name: 'deportivo de motor trasero', top: 1.5, pull: 1.65, tough: 0.95, wheel: 0.32, lift: -0.03, cabin: { top: 1.33, back: -1.2, front: 0.5, half: 0.65 }, windscreen: [0.98, 0.26], wing: [0.92, -1.82] },
  // Los de la vitrina: siete marcas inventadas, con las medidas de los que se ven por la calle.
  umbra: { name: 'Brennau Umbra', top: 1.18, pull: 1.2, tough: 1.35, wheel: 0.37, lift: 0.08, cabin: { top: 1.65, back: -1.9, front: 0.6, half: 0.7 }, windscreen: [1.05, 0.23], doorPull: [0.93, -0.14], calipers: true, exhaust: [[0.56, 0.285, -2.2]],
    bulk: { nose: 2.28, half: 0.96, base: 2.68, spine: [-1.32, 0, 1.32] } },
  'albor-gran': { name: 'Auerbach Albor Gran Coupé', top: 1.42, pull: 1.55, tough: 1.1, wheel: 0.34, lift: -0.01, cabin: { top: 1.49, back: -1.8, front: 0.6, half: 0.67 }, windscreen: [1.08, 0.165], doorPull: [0.91, -0.13], wing: [1.0, -2.22], calipers: true, exhaust: [[0.6, 0.29, -2.385]],
    bulk: { nose: 2.41, half: 0.95, base: 2.856, spine: [-1.46, -0.48, 0.48, 1.43] } },
  'albor-cabrio': { name: 'Auerbach Albor Cabrio', top: 1.44, pull: 1.55, tough: 1, wheel: 0.34, lift: -0.03, cabin: { top: 1.39, back: -1.2, front: 0.6, half: 0.67 }, windscreen: [1.08, 0.145], doorRear: -0.62, doorPull: [0.91, -0.44], open: true, wing: [0.96, -2.22], calipers: true, exhaust: [[0.6, 0.27, -2.385]],
    bulk: { nose: 2.41, half: 0.95, base: 2.856, spine: [-1.46, -0.48, 0.48, 1.43] } },
  'albor-coupe': { name: 'Auerbach Albor Coupé', top: 1.5, pull: 1.68, tough: 1.05, wheel: 0.34, lift: -0.03, cabin: { top: 1.43, back: -1.6, front: 0.6, half: 0.66 }, windscreen: [1.08, 0.145], doorRear: -0.62, doorPull: [0.91, -0.44], wing: [0.96, -2.22], calipers: true, exhaust: [[0.6, 0.27, -2.385]],
    bulk: { nose: 2.41, half: 0.95, base: 2.856, spine: [-1.46, -0.48, 0.48, 1.43] } },
  pimienta: { name: 'Karrer Pimienta', top: 1.4, pull: 1.5, tough: 1.6, wheel: 0.385, lift: 0.11, cabin: { top: 1.72, back: -1.95, front: 0.65, half: 0.73 }, windscreen: [1.1, 0.235], doorPull: [0.97, -0.14], calipers: true, exhaust: [[0.66, 0.375, -2.425], [0.535, 0.375, -2.435]],
    bulk: { nose: 2.47, half: 1, base: 2.895, spine: [-1.46, -0.5, 0.5, 1.45] } },
  novanta: { name: 'Cavalcanti Novanta', top: 1.78, pull: 2.1, tough: 0.95, wheel: 0.35, lift: -0.1, cabin: { top: 1.235, back: -1, front: 0.5, half: 0.62 }, windscreen: [1.13, 0.1], doorRear: -0.62, doorPull: [0.97, -0.46], wing: [0.93, -2.1], calipers: true, exhaust: [[0.245, 0.58, -2.3]],
    bulk: { nose: 2.36, half: 1, base: 2.65, spine: [-1.34, -0.45, 0.45, 1.36] } },
  vendaval: { name: 'Bravante Vendaval', top: 1.86, pull: 2.2, tough: 0.9, wheel: 0.36, lift: -0.11, cabin: { top: 1.205, back: -1, front: 0.6, half: 0.55 }, windscreen: [1.28, 0.17], doorRear: -0.62, doorPull: [0.94, -0.44], winged: true, brow: 0.97, calipers: true, exhaust: [[0.09, 0.615, -2.262]],
    bulk: { nose: 2.4, half: 1.02, base: 2.71, spine: [-1.36, -0.45, 0.45, 1.38] } },
  bastion: { name: 'Kaltenbach Bastión', top: 1.26, pull: 1.45, tough: 2.2, wheel: 0.4, lift: 0.2, cabin: { top: 2.01, back: -2.26, front: 0.8, half: 0.8 }, windscreen: [1, 0.44], doorEdge: [0.955, 0.8, 0.18], doorPull: [0.97, -0.16], calipers: true, exhaust: [[0.905, 0.4, -0.96]],
    bulk: { nose: 2.46, half: 0.98, base: 2.89, spine: [-1.46, -0.5, 0.5, 1.44] } },
  halcon: { name: 'Harlan Halcón R', top: 1.24, pull: 1.45, tough: 2.1, wheel: 0.47, lift: 0.26, cabin: { top: 2.095, back: -1.5, front: 0.75, half: 0.84 }, windscreen: [1.17, 0.21], doorEdge: [1.085, 0.8, 0.18], doorPull: [1, -0.13], calipers: true, exhaust: [[0.6, 0.56, -3.36]],
    bulk: { nose: 3.02, half: 1.08, base: 3.693, spine: [-2.35, -1.4, -0.45, 0.45, 1.5] } },
  // Clásicos.
  muscle: { name: 'cupé americano', top: 1.32, pull: 1.5, tough: 1.15, wheel: 0.34, lift: 0, cabin: { top: 1.38, back: -1.4, front: 0.5, half: 0.67 }, windscreen: [0.9, 0.3], wing: [0.94, -2.1],
    bulk: { nose: 2.42, half: 0.95, base: 2.84, spine: [-1.4, -0.45, 0.45, 1.45] } },
  bubble: { name: 'burbuja', top: 0.86, pull: 0.78, tough: 1, wheel: 0.325, lift: 0, cabin: { top: 1.49, back: -1.4, front: 0.62, half: 0.66 }, windscreen: [0.92, 0.56] },
  sixties: { name: 'popular', top: 0.75, pull: 0.65, tough: 0.8, wheel: 0.275, lift: 0, cabin: { top: 1.44, back: -1.3, front: 0.62, half: 0.67 }, windscreen: [0.92, 0.52],
    bulk: { nose: 1.75, half: 0.88, base: 2.2, spine: [-0.85, 0, 0.85] } },
  british: { name: 'utilitario inglés', top: 1.08, pull: 1.2, tough: 0.9, wheel: 0.305, lift: 0, cabin: { top: 1.41, back: -1.55, front: 0.7, half: 0.7 }, windscreen: [0.98, 0.56],
    bulk: { nose: 1.82, half: 0.93, base: 2.44, spine: [-0.9, 0, 0.9] } },
  scooter: bike('scooter', 0.95, 1.15, 0.45, 0.235, { nose: 0.98, half: 0.37, base: 1.32, spine: [-0.6, 0, 0.55] }, [0.01, -0.2], 0.44),
  naked: bike('moto', 1.4, 1.7, 0.55, 0.3, { nose: 1.02, half: 0.38, base: 1.4, spine: [-0.6, 0, 0.6] }, [0.05, -0.22], 0.42),
  racer: bike('moto deportiva', 1.62, 2.05, 0.5, 0.3, { nose: 1.0, half: 0.38, base: 1.38, spine: [-0.6, 0, 0.6] }, [0.03, -0.27], 0.4),
  trail: bike('moto trail', 1.3, 1.5, 0.7, 0.335, { nose: 1.1, half: 0.42, base: 1.5, spine: [-0.65, 0, 0.65] }, [0.13, -0.2], 0.46),
  cruiser: bike('moto custom', 1.2, 1.25, 0.7, 0.315, { nose: 1.15, half: 0.42, base: 1.64, spine: [-0.7, 0, 0.7] }, [-0.125, -0.34], 0.6),
  retro: bike('scooter clásico', 0.9, 1.05, 0.5, 0.225, { nose: 0.95, half: 0.38, base: 1.26, spine: [-0.58, 0, 0.52] }, [0.01, -0.2], 0.46),
  cafe: bike('moto clásica', 1.35, 1.55, 0.55, 0.315, { nose: 1.03, half: 0.38, base: 1.42, spine: [-0.6, 0, 0.6] }, [0.05, -0.25], 0.44),
  tourer: bike('moto gran turismo', 1.38, 1.6, 0.9, 0.315, { nose: 1.2, half: 0.44, base: 1.68, spine: [-0.75, 0, 0.75] }, [-0.125, -0.34], 0.52),
  bus: {
    name: 'autobús', top: 0.9, pull: 0.5, tough: 12, wheel: 0.48, lift: 0, cabin: { top: 3.05, back: -5.9, front: 5.9, half: 1.25 }, windscreen: [5.95, 5.9],
    bulk: { nose: 6, half: 1.27, base: 5.9, spine: [-4.7, -3.13, -1.57, 0, 1.57, 3.13, 4.7] },
  },
};

/** Los que vienen de un `.glb`: el autobús se monta en `render/busModel.ts`. */
export const CAR_KINDS = (Object.keys(CAR_MODELS) as CarKind[]).filter((kind) => kind !== 'bus');
export const isBike = (kind: CarKind): boolean => CAR_MODELS[kind].bike !== undefined;
/** Coches patrulla, por orden de salida: municipales y, para lo grave, de la Policía Central. */
const UNIT_KINDS = ['patrol', 'patrol', 'nacional', 'zeta', 'furgon'] as const satisfies readonly CarKind[];
/** Coche de la unidad, contando desde 1. */
export const unitKind = (unit: number): CarKind => UNIT_KINDS[Math.min(unit, UNIT_KINDS.length) - 1] ?? 'patrol';
export const isNational = (kind: CarKind): kind is 'nacional' | 'zeta' | 'furgon' => kind === 'nacional' || kind === 'zeta' || kind === 'furgon';
export const isPolice = (kind: CarKind): boolean => kind === 'patrol' || isNational(kind);
/** Los que se le pueden comprar a un particular: ni patrullas ni taxis. */
export const CIVIL_KINDS = CAR_KINDS.filter((kind) => !isPolice(kind) && kind !== 'ambulancia' && kind !== 'taxi' && !isBike(kind));
/** Lo que se ve por la calle, por orden: se repite lo corriente y lo raro sale poco. */
export const STREET_KINDS: readonly CarKind[] = [
  'sedan', 'scooter', 'compact-car', 'taxi', 'sora', 'coria', 'naked', 'arroyo', 'suv', 'nami', 'plasencia', 'hatch', 'micro',
  'hurdes', 'encina', 'compact-car', 'british', 'scooter', 'tajo', 'offroad', 'classic', 'turbo', 'trail', 'hatch', 'sixties', 'suv', 'limousine', 'retro', 'pickup', 'bubble', 'estate', 'cafe', 'compact-car', 'grandtour', 'umbra', 'coupe', 'cruiser',
  'van', 'plasencia', 'sora', 'yama', 'coria', 'tora', 'micro', 'romera', 'muscle', 'centella', 'racer', 'taxi', 'albor-gran', 'tourer', 'hypercar',
  // Los de vitrina, casi al final: salen uno o dos a la vez.
  'pimienta', 'albor-coupe', 'halcon', 'bastion', 'albor-cabrio', 'novanta', 'vendaval',
];
