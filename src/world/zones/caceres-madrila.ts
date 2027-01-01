import { pointInPolygon, type Vec2 } from '../../core/geom';

/** Pintura de un bloque: el muro, la franja de cada forjado y, si la lleva, la de encima de los bajos. */
export interface Coat { wall: number; band: number; low?: number }

/**
 * Los bloques de La Madrila, reconocibles por sus franjas: muro claro y cada forjado de otro color. Mirado a pie de
 * calle; el Catastro solo da el tono medio de la fachada. Un punto dentro de cada finca.
 */
const COATS: readonly (readonly [x: number, z: number, coat: Coat])[] = [
  [-110.1, -353, { wall: 0xe6d8b6, band: 0xb9803f, low: 0x9c3a2c }],
  [-131, -297, { wall: 0xe3d5b4, band: 0xc9b489 }],
  [-163.2, -306.6, { wall: 0xeeeae0, band: 0xb78a4c, low: 0x3f3d6b }],
  [-194, -307.7, { wall: 0xf0ece2, band: 0xb98d52 }],
  [-212.2, -332.9, { wall: 0xf0ece2, band: 0xb98d52 }],
  [-246.9, -296.2, { wall: 0xe8cfa2, band: 0xc58a4e }],
  [-286, -322.9, { wall: 0xdcaea0, band: 0xe9d6c8, low: 0x9a3a30 }],
  [-272.5, -307.3, { wall: 0xdcaea0, band: 0xe9d6c8, low: 0x9a3a30 }],
  [-210.3, -278.8, { wall: 0xa8674a, band: 0xe2d8c4 }],
  [-188.4, -264.2, { wall: 0xa8674a, band: 0xe2d8c4 }],
  [-180.3, -253.1, { wall: 0xb0785a, band: 0xe2d8c4 }],
];

export const coatOf = (poly: readonly Vec2[]): Coat | undefined => COATS.find(([x, z]) => Math.abs(x - poly[0]!.x) < 90 && Math.abs(z - poly[0]!.z) < 90 && pointInPolygon(x, z, poly))?.[2];
