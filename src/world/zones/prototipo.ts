import { rectPolygon, type Vec2 } from '../../core/geom';
import { localToWorld, type BuildingDef } from '../building';
import { GUNSHOP_CLERK } from '../gunshop';
import { gridFromFunction } from '../terrain';
import type { ZoneDef } from '../zone';

/**
 * Zona de pruebas inventada (62 × 43 m). No reproduce ningún lugar real: junta
 * lo que tendrá Cáceres (placita alta con soportales, calles en cuesta,
 * escalinata y muros de contención) para probar motor y estilo.
 *
 * La placita y la calle norte están a +3 m; la calle sur, a 0. Las calles este y
 * oeste salvan el desnivel (14 %) y cierran un circuito para el coche.
 */
const HIGH = 3;

const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const slope = (z: number): number => HIGH * clamp01((13 - z) / 21);

export function prototypeHeight(x: number, z: number): number {
  const side = Math.abs(x);
  if (side < 17) {
    if (z <= 3) return HIGH;
    // Talud entre la hondonada de las casas bajas y las calles en cuesta.
    return slope(z) * smooth(13.8, 17, side);
  }
  return slope(z);
}

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] =>
  rectPolygon((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
const deg = (v: number): number => (v * Math.PI) / 180;

/** La solería queda un poco por encima de la calle, como un umbral. */
const SILL = 0.06;

const CASA_SOPORTAL: BuildingDef = {
  id: 1, x0: -16.5, z0: -6.5, w: 8, d: 7, floors: 2, doorSide: 'zmax', tint: 0xd8d2c4, angle: deg(90), y: HIGH + SILL, plinth: 3.4,
};
const CASA_ALTA: BuildingDef = {
  id: 2, x0: -15.5, z0: -21, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xcfc8b8, y: HIGH + SILL,
};
const CASA_BAJA: BuildingDef = {
  id: 3, x0: -12.5, z0: 4.75, w: 6, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xddd8cc, angle: deg(-8), y: SILL,
};
const ARMERIA: BuildingDef = {
  id: 4, x0: -5, z0: -21, w: 5.5, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xc9bfae, y: HIGH + SILL, kind: 'gunshop', name: 'ARMERÍA',
};
const CASA_GIRADA: BuildingDef = {
  id: 5, x0: 6.2, z0: 4.75, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xd3cdbf, angle: deg(12), y: SILL,
};

const ROAD = 0x77757a;
const PAVING = 0xa8a299;
const PLAZA = 0xbab3a6;

export const PROTOTIPO: ZoneDef = {
  id: 'prototipo',
  bounds: { x0: -31, z0: -23, x1: 31, z1: 20 },
  spawn: { x: 1, z: -2 },
  car: { x: 7, z: 15.6, heading: Math.PI / 2 },
  terrain: gridFromFunction(-56, -48, 56, 48, 0.5, prototypeHeight),
  steps: [{ x: 0, z: 6, angle: 0, width: 6, length: 6, yTop: HIGH, yBottom: 0, count: 20 }],
  surfaces: [
    { poly: rect(-24, -14.5, 24, 20), color: PAVING },
    { poly: rect(-17, 3.5, 17, 13), color: 0x8f9279 },
    { poly: rect(-4.5, 3.5, 4.5, 13), color: PAVING },
    { poly: rect(-22, -13, 22, -8), color: ROAD },
    { poly: rect(-22, 13.2, 22, 18.2), color: ROAD },
    { poly: rect(-22, -13, -17.2, 18.2), color: ROAD },
    { poly: rect(17.2, -13, 22, 18.2), color: ROAD },
    { poly: rect(-17, -7.8, 17, 3), color: PLAZA },
  ],
  buildings: [CASA_SOPORTAL, CASA_ALTA, CASA_BAJA, ARMERIA, CASA_GIRADA],
  // Manzanas macizas con huella irregular, como las que saldrán de OSM.
  blocks: [
    { id: 101, poly: [{ x: 3, z: -22 }, { x: 13.5, z: -22.6 }, { x: 14.6, z: -14.2 }, { x: 8, z: -14.8 }, { x: 7.6, z: -16.4 }, { x: 3.4, z: -16 }], y0: 2, y1: 10.2, tint: 0xc4bdae },
    { id: 102, poly: [{ x: 23.8, z: -14 }, { x: 30.5, z: -12.5 }, { x: 30, z: -1 }, { x: 24.2, z: -2.2 }], y0: 0, y1: 9.4, tint: 0xd6cfc0 },
    { id: 103, poly: [{ x: 24, z: 1.5 }, { x: 30.4, z: 0.4 }, { x: 30.8, z: 14 }, { x: 24.6, z: 12.6 }], y0: -1, y1: 7.6, tint: 0xcac3b4 },
    { id: 104, poly: [{ x: -30.6, z: -16 }, { x: -24, z: -14.6 }, { x: -24.3, z: 0 }, { x: -30, z: -1.2 }], y0: 0, y1: 10.8, tint: 0xd0c9ba },
    { id: 105, poly: [{ x: -30, z: 3 }, { x: -24.2, z: 2 }, { x: -24, z: 15 }, { x: -30.4, z: 14.2 }], y0: -1, y1: 7, tint: 0xc8c0b0 },
  ],
  arcades: [
    { id: 201, x: -7.6, z: -3, y: HIGH, angle: deg(90), length: 8, depth: 2.8, height: 3.2, bays: 3, tint: 0xc3bcac },
  ],
  walls: [
    // Contención de la placita sobre la hondonada, abierta en la escalinata.
    { a: { x: -17, z: 3.25 }, b: { x: -3, z: 3.25 }, thick: 0.5, y0: -0.3, topA: 3.9, topB: 3.9 },
    { a: { x: 3, z: 3.25 }, b: { x: 17, z: 3.25 }, thick: 0.5, y0: -0.3, topA: 3.9, topB: 3.9 },
    // Contención sobre las calles en cuesta.
    { a: { x: -16.75, z: -7 }, b: { x: -16.75, z: 3.5 }, thick: 0.5, y0: 0.8, topA: 3.9, topB: 3.9 },
    { a: { x: 16.75, z: -7 }, b: { x: 16.75, z: 3.5 }, thick: 0.5, y0: 0.8, topA: 3.9, topB: 3.9 },
    // Zancas de la escalinata.
    { a: { x: -3.2, z: 3.5 }, b: { x: -3.2, z: 9.2 }, thick: 0.4, y0: -0.3, topA: 3.9, topB: 0.9 },
    { a: { x: 3.2, z: 3.5 }, b: { x: 3.2, z: 9.2 }, thick: 0.4, y0: -0.3, topA: 3.9, topB: 0.9 },
  ],
  lamps: [{ x: -4.5, z: 1.8 }, { x: 12, z: 1.8 }, { x: 4, z: -7 }, { x: -20, z: -13.9 }, { x: 4.6, z: 12.4 }, { x: -13.5, z: 12.4 }],
  benches: [{ x: 8, z: 1.9, angle: Math.PI }, { x: 14.8, z: -3, angle: deg(-90) }, { x: 6.5, z: 12.2, angle: 0 }],
  npcs: [
    { id: 1, role: 'civilian', speed: 1.4, waypoints: [{ x: 12, z: -5 }, { x: 4, z: -4 }, { x: 3, z: 0.5 }, { x: 11, z: 0 }] },
    // Sube y baja la escalinata.
    { id: 2, role: 'civilian', speed: 1.3, waypoints: [{ x: 1.5, z: 1 }, { x: 1.2, z: 11.5 }, { x: 2, z: 12.9 }, { x: 12, z: 12.9 }, { x: 2, z: 12.9 }, { x: 1.2, z: 11.5 }] },
    { id: 5, role: 'civilian', speed: 1.5, waypoints: [{ x: -16, z: -13.7 }, { x: 14, z: -13.6 }] },
    { id: 3, role: 'police', speed: 1.8, waypoints: [{ x: -14, z: -9 }, { x: 14, z: -9 }] },
    {
      id: 4,
      role: 'clerk',
      speed: 0,
      floor: 0,
      waypoints: [localToWorld(ARMERIA, ARMERIA.x0 + GUNSHOP_CLERK.x, ARMERIA.z0 + GUNSHOP_CLERK.z)],
    },
  ],
  pickups: [
    { id: 'alijo-casa-baja', weaponId: 'pistol_unregistered', floor: 0, ...localToWorld(CASA_BAJA, CASA_BAJA.x0 + 1.6, CASA_BAJA.z0 + 5.55) },
  ],
};
