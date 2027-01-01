/** Metros a los que no llega ninguna cámara desde el borde de lo que se puede pisar. */
export const SIGHT_M = 450;

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Límite de una zona: su recuadro y, si no es un rectángulo, los que la forman. */
export interface Bounded {
  bounds: Rect;
  reach?: readonly Rect[];
}

/**
 * ¿Se puede estar en ese punto, a `margin` metros del borde? Los rectángulos se montan unos sobre otros
 * al menos quince metros, así que basta con que el punto quepa en uno: no hay costura entre ellos.
 */
export function inReach({ bounds, reach }: Bounded, x: number, z: number, margin = 0): boolean {
  if (!reach) return x >= bounds.x0 + margin && x <= bounds.x1 - margin && z >= bounds.z0 + margin && z <= bounds.z1 - margin;
  for (const r of reach) if (x >= r.x0 + margin && x <= r.x1 - margin && z >= r.z0 + margin && z <= r.z1 - margin) return true;
  return false;
}

/** Punto de la zona para dos números entre 0 y 1: a cada rectángulo le toca según su superficie. */
export function spotIn({ bounds, reach = [bounds] }: Bounded, u: number, v: number): { x: number; z: number } {
  const area = (r: Rect): number => (r.x1 - r.x0) * (r.z1 - r.z0);
  let left = u * reach.reduce((sum, r) => sum + area(r), 0);
  const at = reach.find((r) => (left -= area(r)) < 0) ?? reach[reach.length - 1]!;
  return { x: at.x0 + Math.min(1, 1 + left / area(at)) * (at.x1 - at.x0), z: at.z0 + v * (at.z1 - at.z0) };
}
