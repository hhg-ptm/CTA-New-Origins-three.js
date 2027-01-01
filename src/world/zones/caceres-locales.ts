import type { Site } from '../../empire/catalog';
import { pointInPolygon, type Vec2 } from '../../core/geom';
import { cutOut, edgeAt, type Host } from '../premises/carve';
import type { HallDef } from '../zone';

/**
 * Locales que se pueden comprar. Cada uno sale de una nave o un edificio sin viviendas según el Catastro (`parcel`
 * es su referencia, consultada el 1-1-2027), igual que las naves de `caceres-naves.ts`. Se recortan al cargar y no al
 * generar el mapa: así añadir uno no obliga a reescribir `caceres.json`. `near` es el centro de la fachada.
 */
interface Local extends Site {
  hall: number;
  parcel: string;
  near: Vec2;
  w: number;
  d: number;
  h: number;
  door?: number;
  gate: number;
  look: HallDef['look'];
}

const sheet = (wall: number, trim: number, gate: number, board: number, ink: string, font: HallDef['look']['font'] = 'narrow'): HallDef['look'] => ({ clad: 'metal', wall, trim, frame: 0x2e3236, roof: 0x7d8488, gate, board, ink, font });
const lime = (wall: number, trim: number, gate: number, board: number, ink: string, font: HallDef['look']['font'] = 'hand'): HallDef['look'] => ({ clad: 'plaster', wall, trim, frame: 0x3a3632, roof: 0x8a6a56, gate, board, ink, font });

const SMALL = { w: 6.4, d: 7.6, h: 4.5, gate: 3 } as const;
const GROW = { w: 10.4, d: 13.4, h: 5.2, door: 2.3, gate: 4 } as const;
const PRESS = { w: 11.4, d: 14.4, h: 5.2, door: 2.6, gate: 4 } as const;
const LAB = { w: 13.4, d: 15.4, h: 5.6, door: 3.4, gate: 4 } as const;
const HUB = { w: 19, d: 20.4, h: 6.4, gate: 5.4 } as const;

const LOCALS: readonly Local[] = [
  { hall: 20, id: 'trastero-madrila', kind: 'trastero', name: 'TRASTEROS LA MADRILA', rate: 1.1, parcel: '4823001QD2742D', near: { x: -823.49, z: 57.17 }, ...SMALL, look: lime(0xd9d0bd, 0x6a4a3a, 0x7a8a90, 0x3a3632, '#f0e2c0') },
  { hall: 21, id: 'trastero-estacion', kind: 'trastero', name: 'GUARDAMUEBLES ALEMANIA', rate: 1, parcel: '5111006QD2751A', near: { x: -605.5, z: 1167.43 }, ...SMALL, look: sheet(0xbfc4c2, 0x2f5f7a, 0x2f5f7a, 0x1c3f63, '#ffffff') },
  { hall: 22, id: 'trastero-espiritu', kind: 'trastero', name: 'TRASTEROS EL CRUCERO', rate: 0.9, parcel: '6614202QD2761D', near: { x: 960.82, z: 994.6 }, ...SMALL, look: lime(0xe4dac6, 0x8a3a2c, 0x8a3a2c, 0x5a2820, '#f4e6cc') },
  { hall: 23, id: 'cultivo-aldea', kind: 'cultivo', name: 'VIVEROS EL CALERIZO', rate: 0.9, parcel: '5301008QD2750A', near: { x: -339.69, z: 2222.38 }, ...GROW, look: sheet(0xcfd3c8, 0x3f6b4e, 0x3f6b4e, 0x2c4a36, '#e6f0c8') },
  { hall: 24, id: 'cultivo-mejostilla', kind: 'cultivo', name: 'SEMILLAS GREDOS', rate: 1.1, parcel: '7345501QD2774E', near: { x: 1721.7, z: -2201.03 }, ...GROW, look: sheet(0xa9b0ac, 0x5a7a3a, 0xd8dbd6, 0x24382a, '#c8e07a') },
  { hall: 25, id: 'procesado-capellanias', kind: 'procesado', name: 'ENVASADOS CAPELLANÍAS', rate: 1, parcel: '2043001QD2724C', near: { x: -3494.97, z: -1725.84 }, ...PRESS, look: sheet(0xd6d2c4, 0x8a5a2a, 0x8a5a2a, 0x3a2c20, '#f0c46a') },
  { hall: 26, id: 'procesado-aldea', kind: 'procesado', name: 'HERBORISTERÍA AL POR MAYOR', rate: 1.05, parcel: '4902003QD2740D', near: { x: -794.34, z: 2191.7 }, ...PRESS, look: lime(0xe2d6bc, 0x4a5a3a, 0x6a7a5a, 0x3a4630, '#f0e2c0', 'serif') },
  { hall: 27, id: 'laboratorio-capellanias', kind: 'laboratorio', name: 'QUÍMICAS DEL SALOR', rate: 1.05, parcel: '2338004QD2723G', near: { x: -3373.88, z: -1317.8 }, ...LAB, look: sheet(0xe6e8e6, 0xc8741e, 0x5a6468, 0x2a2f33, '#ffb04a') },
  { hall: 28, id: 'laboratorio-aldea', kind: 'laboratorio', name: 'BARNICES LA ENCINA', rate: 1, parcel: '5699901QD2659H', near: { x: -66.17, z: 2506.98 }, ...LAB, look: sheet(0xb9bec0, 0xa86a22, 0xa86a22, 0x3a2a1a, '#f4d9a0', 'heavy') },
  { hall: 29, id: 'centro-capellanias', kind: 'centro', name: 'LOGÍSTICA TRES TORRES', rate: 1, parcel: '2037004QD2723E', near: { x: -3656.56, z: -1275.33 }, ...HUB, look: sheet(0xc4cac8, 0x27343f, 0x3a5a74, 0x1a2630, '#e8eef2', 'heavy') },
];

export const SITES: readonly Site[] = LOCALS.map(({ id, kind, name, rate }) => ({ id, kind, name, rate }));

/** Recorta los locales de los edificios de `plots` y devuelve sus naves. `level` da la cota de la calle. */
export function carveLocals(plots: Host[], level: (x: number, z: number) => number): HallDef[] {
  return LOCALS.map(({ hall, near, w, d, h, door, gate, name, kind, id, look }) => {
    const at = plots.findIndex(({ poly }) => {
      const first = poly[0]!;
      if (Math.abs(first.x - near.x) > 200 || Math.abs(first.z - near.z) > 200 || edgeAt(poly, near) < 0) return false;
      // Dos naves pegadas comparten lado: la buena es la que queda detrás de la puerta.
      const cut = cutOut({ ...plots[0]!, poly, seen: [] }, near, w, d);
      return cut !== null && pointInPolygon(cut.x - Math.sin(cut.angle) * d * 0.5, cut.z - Math.cos(cut.angle) * d * 0.5, poly);
    });
    const cut = at < 0 ? null : cutOut(plots[at]!, near, w, d);
    if (!cut) throw new Error(`Ha cambiado el edificio de ${name}`);
    if (cut.rest) Object.assign(plots[at]!, cut.rest);
    else plots.splice(at, 1);
    const y = level(cut.x + Math.sin(cut.angle) * 0.8, cut.z + Math.cos(cut.angle) * 0.8);
    return { id: hall, kind: 'premises', site: { id, kind }, name, x: cut.x, z: cut.z, angle: cut.angle, y, w, d, h, ...(door === undefined ? {} : { door }), gate, look };
  });
}
