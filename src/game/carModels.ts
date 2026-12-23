/** Modelos de coche: cada uno es un `.glb` de tools/create_car.py con el mismo esqueleto. */
export type CarKind = 'compact-car' | 'sedan' | 'van' | 'offroad' | 'patrol' | 'bus';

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
  /** Medidas de lo que no es un turismo. */
  bulk?: CarBulk;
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

export const CAR_MODELS: Record<CarKind, CarModel> = {
  'compact-car': { name: 'utilitario', top: 1, pull: 1, tough: 1, wheel: 0.31, lift: 0, cabin: { top: 1.42, back: -1.7, front: 0.6, half: 0.68 }, windscreen: [0.98, 0.3] },
  sedan: { name: 'berlina', top: 1.14, pull: 1.12, tough: 1.05, wheel: 0.31, lift: 0, cabin: { top: 1.41, back: -1.3, front: 0.6, half: 0.67 }, windscreen: [0.98, 0.2] },
  van: { name: 'furgoneta', top: 0.88, pull: 0.78, tough: 1.35, wheel: 0.31, lift: 0, cabin: { top: 1.8, back: -1.95, front: 0.7, half: 0.75 }, windscreen: [0.98, 0.36] },
  offroad: { name: 'todoterreno', top: 0.96, pull: 1.05, tough: 1.6, wheel: 0.37, lift: 0.12, cabin: { top: 1.64, back: -1.92, front: 0.78, half: 0.73 }, windscreen: [0.98, 0.58] },
  patrol: { name: 'patrulla', top: 1.2, pull: 1.3, tough: 1.8, wheel: 0.335, lift: 0.05, cabin: { top: 1.57, back: -1.75, front: 0.62, half: 0.7 }, windscreen: [0.98, 0.32] },
  bus: {
    name: 'autobús', top: 0.9, pull: 0.5, tough: 12, wheel: 0.48, lift: 0, cabin: { top: 3.05, back: -5.9, front: 5.9, half: 1.25 }, windscreen: [5.95, 5.9],
    bulk: { nose: 6, half: 1.27, base: 5.9, spine: [-4.7, -3.13, -1.57, 0, 1.57, 3.13, 4.7] },
  },
};

/** Los que vienen de un `.glb`: el autobús se monta en `render/busModel.ts`. */
export const CAR_KINDS = (Object.keys(CAR_MODELS) as CarKind[]).filter((kind) => kind !== 'bus');
/** Los que lleva la gente. */
export const CIVIL_KINDS = CAR_KINDS.filter((kind) => kind !== 'patrol');
