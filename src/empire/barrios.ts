/** Barrios en los que puede vender un distribuidor, y dónde se pone: junto a una parada de autobús conocida. */
export interface Barrio {
  name: string;
  x: number;
  z: number;
}
export const BARRIOS: readonly Barrio[] = [
  { name: 'Centro', x: 147, z: -223 },
  { name: 'San Francisco', x: 757, z: 99 },
  { name: 'Las Delicias', x: 235, z: -989 },
  { name: 'Moctezuma', x: -90, z: 517 },
  { name: 'El Perú', x: -582, z: 260 },
  { name: 'Nuevo Cáceres', x: -1140, z: 136 },
  { name: 'Espíritu Santo', x: 712, z: 1058 },
  { name: 'Aldea Moret', x: -949, z: 2072 },
  { name: 'Mejostilla', x: 1134, z: -2235 },
  { name: 'El Junquillo', x: -1766, z: 719 },
];
