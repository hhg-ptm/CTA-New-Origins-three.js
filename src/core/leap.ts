import type { BoneName } from './gait';

type Bones = Partial<Record<BoneName, readonly [number, number, number]>>;

/** Lo más alto que se salva de un salto, y lo más que se baja al otro lado. */
export const VAULT_TOP = 1.25;
const VAULT_DROP = 1.9;
const VAULT_RISE = 0.9;
const RADIUS = 0.24;

export interface VaultWorld {
  collide(x: number, z: number, radius: number, floor: number, y?: number): boolean;
  contains(x: number, z: number): boolean;
  groundAt(x: number, z: number): number;
}

export interface Vault {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  /** Alto de lo que se salta. */
  top: number;
  /** Segundos que dura. */
  time: number;
}

/**
 * Valla, murete o banco que hay delante, si se puede saltar: bajo, estrecho y con sitio
 * para caer al otro lado. `dx`, `dz` es la dirección, de longitud 1.
 */
export function vaultAhead(world: VaultWorld, x: number, z: number, dx: number, dz: number): Vault | null {
  if (world.contains(x, z)) return null;
  const y = world.groundAt(x, z);
  let hit = 0;
  for (let d = 0.12; d < 0.95 && !hit; d += 0.12) if (world.collide(x + dx * d, z + dz * d, RADIUS, 0)) hit = d;
  if (!hit) return null;
  for (let far = hit + 0.4; far < hit + 1.9; far += 0.1) {
    const to = { x: x + dx * far, z: z + dz * far };
    if (world.collide(to.x, to.z, RADIUS + 0.03, 0)) continue;
    const land = world.groundAt(to.x, to.z);
    if (world.contains(to.x, to.z) || land - y > VAULT_RISE || y - land > VAULT_DROP) return null;
    const clears = (h: number): boolean => {
      for (let d = 0; d <= far; d += 0.1) if (world.collide(x + dx * d, z + dz * d, 0.16, 0, y + h)) return false;
      return true;
    };
    for (let top = 0.35; top <= VAULT_TOP; top += 0.1) if (clears(top)) return { from: { x, y, z }, to: { ...to, y: land }, top, time: 0.52 + top * 0.22 + Math.max(0, y - land) * 0.12 };
    return null;
  }
  return null;
}

/** Sitio de los pies en el instante `t` (0..1) del salto. */
export function vaultAt({ from, to, top }: Vault, t: number): { x: number; y: number; z: number } {
  const lift = Math.max(0.22, top - 0.34);
  // Sube deprisa apoyado en la mano y cae al final.
  const drop = t * t * (3 - 2 * t);
  return {
    x: from.x + (to.x - from.x) * t,
    z: from.z + (to.z - from.z) * t,
    y: from.y + (to.y - from.y) * drop + lift * Math.sin(Math.PI * t) ** 0.8,
  };
}

/** Una mano en la valla y las piernas recogidas hacia un lado. */
export function vaultPose(t: number): { bones: Bones; roll: number } {
  const e = Math.sin(Math.PI * t) ** 0.7;
  const push = 1.15 - 1.5 * t;
  return {
    roll: 0.34 * e,
    bones: {
      Hips: [0, 0, 0],
      TorsoPivot: [-0.5 * e, 0.12 * e, -0.16 * e],
      HeadPivot: [0.3 * e, 0, -0.12 * e],
      ArmLeft: [push * e, 0, 0.18 * e], ElbowLeft: [0.25 * e, 0, 0],
      ArmRight: [0.35 * e, 0, -0.95 * e], ElbowRight: [0.6 * e, 0, 0],
      LegLeft: [1.25 * e, 0, 0.1 * e], KneeLeft: [-1.75 * e, 0, 0], FootLeft: [-0.25 * e, 0, 0],
      LegRight: [(1.5 - 0.5 * t) * e, 0, 0.32 * e], KneeRight: [-1.35 * e, 0, 0], FootRight: [-0.2 * e, 0, 0],
    },
  };
}

/** En el aire: rodillas arriba al subir y piernas que buscan el suelo al bajar. `v` es la velocidad vertical. */
export function airPose(v: number): Bones {
  const up = Math.max(-1, Math.min(1, v / 4.4));
  const tuck = 0.55 + 0.45 * Math.max(0, 1 - Math.abs(up));
  return {
    TorsoPivot: [-0.16 - 0.08 * up, 0, 0], HeadPivot: [0.1, 0, 0],
    LegLeft: [0.85 * tuck, 0, 0], KneeLeft: [-1.15 * tuck, 0, 0], FootLeft: [-0.35, 0, 0],
    LegRight: [0.3 * tuck, 0, 0], KneeRight: [-0.95 * tuck, 0, 0], FootRight: [-0.4, 0, 0],
    ArmLeft: [0.35 + 0.5 * up, 0, 0.5], ElbowLeft: [0.75, 0, 0], ArmRight: [0.35 + 0.5 * up, 0, -0.5], ElbowRight: [0.75, 0, 0],
  };
}

/** Rodillas que encajan la caída, de 0 a 1, y cuánto baja la cadera. */
export function landing(k: number): { bones: Bones; drop: number } {
  const bend = 0.66 * k;
  return {
    drop: 0.8 * (1 - Math.cos(bend)),
    bones: { LegLeft: [bend, 0, 0], LegRight: [bend, 0, 0], KneeLeft: [-bend * 2, 0, 0], KneeRight: [-bend * 2, 0, 0], FootLeft: [bend, 0, 0], FootRight: [bend, 0, 0], TorsoPivot: [-0.32 * k, 0, 0], HeadPivot: [0.16 * k, 0, 0] },
  };
}

/** Echarse adelante al arrancar (`surge` > 0) y hacia atrás, con un pie por delante, al frenar. */
export function surgeBones(surge: number): Bones {
  if (surge >= 0) return { TorsoPivot: [-0.24 * surge, 0, 0], HeadPivot: [0.12 * surge, 0, 0] };
  const b = -surge;
  return { TorsoPivot: [0.2 * b, 0, 0], HeadPivot: [-0.12 * b, 0, 0], LegLeft: [0.34 * b, 0, 0], KneeLeft: [-0.12 * b, 0, 0], FootLeft: [-0.16 * b, 0, 0], LegRight: [0.1 * b, 0, 0], KneeRight: [-0.4 * b, 0, 0], FootRight: [0.28 * b, 0, 0], ArmLeft: [0.2 * b, 0, 0.16 * b], ArmRight: [0.2 * b, 0, -0.16 * b] };
}

/** Lo que tarda en agacharse antes del brinco, lo que está en el aire y lo que tarda en frenar. */
export const HOP = { crouch: 0.1, air: 0.42, land: 0.3, lift: 0.24, speed: 4.7 } as const;

/** Brinco para quitarse de delante de un coche: agacharse, saltar y encajar la caída. `t` en segundos. */
export function hopAt(t: number): { pace: number; lift: number; weight: number; bones: Bones; drop: number } {
  const { crouch, air, land, lift } = HOP;
  if (t < crouch) {
    const k = t / crouch;
    const { bones, drop } = landing(0.75);
    return { pace: 0.35 * k, lift: 0, weight: k, bones, drop: drop * k };
  }
  const up = (t - crouch) / air;
  if (up < 1) return { pace: 1, lift: 4 * lift * up * (1 - up), weight: 1, bones: airPose(4.4 * (1 - 2 * up)), drop: 0 };
  const k = Math.min(1, (t - crouch - air) / land);
  const { bones, drop } = landing(1 - k * 0.4);
  return { pace: 0.55 * (1 - k), lift: 0, weight: 1 - k, bones, drop: drop * (1 - k) };
}
