import type { RoadNet } from '../../core/roads';
import type { Vec2 } from '../../core/geom';

/** Un hospital con urgencias: `x`, `z` es el sitio de la acera, a la puerta. */
export interface Ward extends Vec2 {
  name: string;
  /** Como se dice al llevar a alguien: «al…». */
  to: string;
  /** Donde para la ambulancia. */
  stop: Vec2;
  /** Ambulancias aparcadas. Con carril propio, la primera sale desde su plaza. */
  bays: readonly (Vec2 & { heading: number })[];
  /** Carril de urgencias, en su sentido, de un nudo de la calle a otro: solo para ambulancias. */
  lane?: readonly (readonly [x: number, z: number])[];
}

/**
 * Los hospitales que caen dentro del mapa. Puertas, rampas y carriles, de OpenStreetMap
 * (`emergency_ward_entrance`, `highway=service`); las plazas de las ambulancias están puestas a ojo junto a ellos.
 */
export const WARDS: readonly Ward[] = [
  {
    name: 'Hospital San Pedro de Alcántara', to: 'al hospital San Pedro de Alcántara', x: 859.6, z: 419.9, stop: { x: 858.4, z: 415.4 },
    bays: [{ x: 867.9, z: 397.9, heading: -2.92 }, { x: 850.8, z: 400.9, heading: -0.84 }, { x: 917, z: 556, heading: 0.304 }, { x: 919.3, z: 564, heading: 0.304 }],
    lane: [[857, 371], [858.9, 391.6], [858.2, 397.9], [847, 407.9], [845.5, 413.6], [848.5, 417.5], [855.6, 417.9], [861.6, 412.4], [865.1, 409.1], [866.7, 405], [863.8, 392], [857, 371]],
  },
  {
    name: 'Hospital Nuestra Señora de la Montaña', to: 'al hospital de la Montaña', x: -5.9, z: -299, stop: { x: -6.6, z: -302 },
    bays: [{ x: -18.2, z: -288.1, heading: -0.548 }],
    lane: [[102, -298], [96.6, -297.3], [22.7, -338.4], [17.3, -339.4], [13.8, -335.3], [-32.9, -258.9], [-31.9, -253.1], [43.5, -211.3], [49.9, -212.2], [54.5, -220.6], [70.6, -249.9], [77, -261.5], [91.3, -287.6], [95.3, -289.3], [99.3, -289.2], [104, -283]],
  },
  { name: 'Clínica San Francisco', to: 'a la clínica San Francisco', x: 850, z: 163.6, stop: { x: 846, z: 168.3 }, bays: [{ x: 857.02, z: 164.56, heading: 1.65 }] },
  { name: 'Hospital de la avenida de la Universidad', to: 'al hospital de la avenida de la Universidad', x: 1183.6, z: -1362.3, stop: { x: 1186.5, z: -1373.2 }, bays: [{ x: 1190.88, z: -1367.31, heading: 1.77 }] },
];

/** El que queda más cerca de un punto. */
export const nearestWard = (wards: readonly Ward[], p: Vec2): Ward | null =>
  wards.reduce<Ward | null>((a, b) => (!a || Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a), null);

const JOIN_M = 9;
const LANE_SPEED = 4;

/** Añade a la red los carriles de urgencias, detrás de lo que ya hay para no mover ningún número. */
export function withLanes(net: RoadNet, wards: readonly Ward[] = WARDS): RoadNet {
  const nodes = [...net.nodes];
  const links = [...net.links];
  for (const { lane } of wards) {
    if (!lane) continue;
    const ids = lane.map(([x, z], i) => {
      if (i > 0 && i < lane.length - 1) return nodes.push({ x, z }) - 1;
      const at = net.nodes.reduce((best, p, k) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(net.nodes[best]!.x - x, net.nodes[best]!.z - z) ? k : best), 0);
      return Math.hypot(net.nodes[at]!.x - x, net.nodes[at]!.z - z) < JOIN_M ? at : -1;
    });
    if (ids.includes(-1)) continue;
    for (let i = 1; i < ids.length; i += 1) links.push({ from: ids[i - 1]!, to: ids[i]!, speed: LANE_SPEED, bus: true });
  }
  return { ...net, nodes, links };
}
