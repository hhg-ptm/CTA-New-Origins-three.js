import type { Vec2 } from '../core/geom';

/** Portal de un bloque, delante de la puerta. `face`: rumbo de quien entra. */
export interface Portal extends Vec2 {
  id: string;
  face: number;
}

const portals = new Map<number, Map<number, Portal>>();

/** Lo apunta la fachada al levantarse: el sitio de la puerta sale de su propio sorteo y de la cuesta. */
export function notePortal(block: number, edge: number, { origin, along, out }: { origin: Vec2; along: Vec2; out: Vec2 }, c: number): void {
  let own = portals.get(block);
  if (!own) portals.set(block, own = new Map());
  own.set(edge, { id: `home-${block}-${edge}`, x: origin.x + along.x * c + out.x * 0.75, z: origin.z + along.z * c + out.z * 0.75, face: Math.atan2(-out.x, -out.z) });
}

/** Portales de un bloque ya levantado. */
export const portalsOf = (block: number): Portal[] => [...(portals.get(block)?.values() ?? [])];
