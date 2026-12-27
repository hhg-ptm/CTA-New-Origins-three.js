import { rotate, type Vec2 } from '../core/geom';
import { CHAIR_M, COURT } from './structures';
import type { Spot } from '../game/places';
import type { GatheringDef, GatheringKind, WorksDef } from './zone';

/** Puesto de una persona dentro de un grupo. */
export interface Slot extends Vec2 {
  face: number;
  /** Punto libre por el que se llega, si el puesto está ocupado por una silla. */
  front?: Vec2;
}

export interface GatheringPlan {
  /** Con menos gente que esta no hay actividad. El primero en llegar ocupa el puesto 0. */
  least: number;
  hours: readonly [number, number];
  seconds: readonly [number, number];
  seated: boolean;
  /** Cuánto atrae, según la edad. */
  weight: number;
  elder: number;
  slots: readonly { x: number; z: number; turn: number; front?: Vec2 }[];
}

const chairs = [0, 1, 2, 3].map((i) => {
  const turn = (i * Math.PI) / 2;
  const at = rotate(0, CHAIR_M - 0.02, turn);
  // Se llega por un lado de la silla.
  const front = rotate(0.62, CHAIR_M + 0.1, turn);
  return { x: at.x, z: at.z, turn: turn + Math.PI, front };
});
const arc = (count: number, radius: number, spread: number): { x: number; z: number; turn: number }[] =>
  Array.from({ length: count }, (_, i) => {
    const a = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
    const r = radius + (i % 2) * 0.55;
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, turn: a + Math.PI };
  });

/** Qué hace cada grupo y dónde se pone cada uno, en ejes del grupo (+Z hacia donde mira el primero). */
export const PLANS: Record<GatheringKind, GatheringPlan> = {
  terraza: { least: 2, hours: [9.5, 23], seconds: [70, 160], seated: true, weight: 1.3, elder: 1, slots: chairs },
  partida: { least: 3, hours: [10, 21.5], seconds: [100, 200], seated: true, weight: 1.2, elder: 3, slots: chairs },
  musico: { least: 1, hours: [10.5, 22], seconds: [45, 100], seated: false, weight: 1.9, elder: 1, slots: [{ x: 0, z: 0, turn: 0 }, ...arc(5, 2.7, 2)] },
  clase: {
    least: 4, hours: [8, 20.5], seconds: [80, 150], seated: false, weight: 1.2, elder: 1.6,
    slots: [{ x: 0, z: 0, turn: 0 }, ...[[-1.5, 2.4], [0, 2.6], [1.5, 2.4], [-0.8, 4.1], [0.8, 4.1]].map(([x, z]) => ({ x: x!, z: z!, turn: Math.PI }))],
  },
  petanca: {
    least: 2, hours: [9, 21], seconds: [110, 220], seated: false, weight: 1.2, elder: 2.6,
    slots: [-0.45, 0.45, -1.2, 1.2].map((x, i) => ({ x, z: COURT.l - (i < 2 ? 0.7 : 0.2), turn: Math.PI })),
  },
  pachanga: {
    least: 2, hours: [9, 22], seconds: [60, 130], seated: false, weight: 1.2, elder: 0.1,
    slots: [0, 2, 1, 3].map((i) => ({ x: Math.sin((i * Math.PI) / 2) * 2.7, z: Math.cos((i * Math.PI) / 2) * 2.7, turn: (i * Math.PI) / 2 + Math.PI })),
  },
  corrillo: { least: 2, hours: [0, 24], seconds: [24, 52], seated: false, weight: 0.8, elder: 1.3, slots: [0, 2, 3, 1, 4].map((i) => ({ x: Math.sin((i * Math.PI * 2) / 5) * 0.85, z: Math.cos((i * Math.PI * 2) / 5) * 0.85, turn: (i * Math.PI * 2) / 5 + Math.PI })) },
  // El sitio de cada mirón lo pone `Crowd`, en la acera.
  mirones: { least: 2, hours: [0, 24], seconds: [14, 30], seated: false, weight: 1.4, elder: 0.8, slots: arc(5, 2.6, 1.8) },
  visita: { least: 3, hours: [9.5, 20], seconds: [150, 260], seated: false, weight: 1.4, elder: 1, slots: [{ x: 0, z: 0, turn: 0 }, ...arc(5, 1.9, 1.9)] },
};

/** Puestos en el mundo. `flip` los pasa al otro extremo (petanca). */
export function slotsOf(at: Vec2 & { kind: GatheringDef['kind']; angle: number }, flip = false): Slot[] {
  const angle = at.angle + (flip ? Math.PI : 0);
  const place = (p: Vec2): Vec2 => {
    const q = rotate(p.x, p.z, angle);
    return { x: at.x + q.x, z: at.z + q.z };
  };
  return PLANS[at.kind].slots.map(({ x, z, turn, front }) => ({ ...place({ x, z }), face: turn + angle, ...(front ? { front: place(front) } : {}) }));
}

/** Puestos de una obra, dentro del vallado y a los lados del hueco. */
export function worksSpots(def: WorksDef): Spot[] {
  return [[-1, 0.15, Math.PI / 2], [1, -0.15, -Math.PI / 2], [0.2, 1, Math.PI]].map(([x, z, face], i) => {
    const p = rotate(x!, z!, def.angle);
    return { id: `works-${def.x}:${def.z}:${i}`, kind: 'work', x: def.x + p.x, z: def.z + p.z, face: def.angle + face! };
  });
}
