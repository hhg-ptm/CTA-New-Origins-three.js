import { legTo, type BoneName } from './gait';

type Bones = Partial<Record<BoneName, readonly [number, number, number]>>;

/** Lo más alto que se salva de un salto, lo más alto a lo que se trepa y lo más que se baja al otro lado. */
export const VAULT_TOP = 1.25;
export const CLIMB_TOP = 2.35;
const VAULT_DROP = 1.9;
const VAULT_RISE = 0.9;
/** Lo más ancho que se cruza: un coche por el capó, de lado a lado. */
const WIDE = 2.75;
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
  /** Se queda arriba, en vez de pasar al otro lado. */
  onto?: boolean;
  /** Alto de lo que hay que salvar antes de llegar arriba: el respaldo de un banco, por detrás. */
  clear?: number;
  /** A qué velocidad se llega, en m/s: el salto la conserva en vez de frenar en seco. */
  pace?: number;
  /** Dónde empieza y dónde acaba el obstáculo, en metros desde `from`. */
  near?: number;
  end?: number;
  /** Lo más alto que hay para apoyar la mano: a qué distancia y a qué altura sobre `from`. */
  hold?: { d: number; y: number };
  /** Se pasa andando, levantando los pies: una moto tirada en el suelo. */
  wade?: boolean;
}

/**
 * Maneras de salvar un obstáculo. Pasándolo: andando por encima, a horcajadas, de un brinco con los pies juntos, de
 * carrera con una pierna por delante, apoyando una mano, metiendo las piernas entre los brazos, deslizándose sentado o
 * trepando. Quedándose arriba: de un brinco, aupándose con las manos o trepando.
 */
export type Move = 'wade' | 'step' | 'hop' | 'hurdle' | 'side' | 'kong' | 'slide' | 'climb' | 'bound' | 'box' | 'scale';

export function moveOf(v: Vault): Move {
  const { top } = v;
  if (v.onto) return top > VAULT_TOP ? 'scale' : steps(top, v.clear) ? 'bound' : 'box';
  const fast = (v.pace ?? 0) >= RUN_PACE;
  if (v.wade) return fast ? 'hurdle' : 'wade';
  if (top > VAULT_TOP) return 'climb';
  const thick = thickness(v);
  if (thick > 1.1 && top > 0.55) return 'slide';
  if (fast) return top > HURDLE_TOP ? 'kong' : 'hurdle';
  if (top > 0.62) return 'side';
  return thick < 0.3 ? 'step' : 'hop';
}

const thickness = ({ near = 0, end = near }: Vault): number => end - near;

/** ¿Se pasa al otro lado, o es tan ancho que lo natural es subirse? */
export const crossable = (v: Vault): boolean => moveOf(v) !== 'hop' || thickness(v) < 0.95;

/** Con este ritmo se salta de carrera: sin apoyar la mano si es bajo y con las dos si no. */
export const RUN_PACE = 3.2;
const HURDLE_TOP = 0.75;

/** El mismo salto llevando ya una velocidad: dura menos y empieza y acaba con ella. */
export function atPace(vault: Vault, pace: number): Vault {
  if (vault.top > VAULT_TOP) return pace < RUN_PACE ? vault : { ...vault, time: vault.time * 0.78, pace };
  if (pace < 0.8) return vault;
  const far = Math.hypot(vault.to.x - vault.from.x, vault.to.z - vault.from.z);
  const time = vault.onto ? vault.time * (1 - 0.25 * Math.min(1, pace / 5)) : Math.max(0.36, Math.min(vault.time, (far / pace) * 1.35 + 0.08));
  return { ...vault, time, pace };
}

/** Avance de 0 a 1 que sale con la velocidad que se traía y llega con `end` (en veces la media). */
function carried({ from, to, time, pace = 0 }: Vault, t: number, most: number, end: number): number {
  const mean = Math.hypot(to.x - from.x, to.z - from.z) / Math.max(0.1, time) || 1;
  const m0 = Math.max(0.25, Math.min(most, pace / mean));
  const m1 = Math.min(most, end < 0 ? m0 : end);
  return t * (m0 * (1 - t) ** 2 + t * (3 - 2 * t) - m1 * t * (1 - t));
}

/** Lo que se sube de un paso estando en alto o en el aire: del capó al techo, por ejemplo. */
export const PERCH_STEP = 0.3;
/** Lo que se arrima uno, encima de algo, a un respaldo o un reposabrazos: lo que ocupan las piernas. */
export const SLIM = 0.16;
/** Hasta este alto se sube de un paso: un pie arriba, y se empuja con esa pierna. */
const STEP_UP = 0.65;

/**
 * Valla, murete o banco que hay delante, si se puede pasar: estrecho y con sitio para caer
 * al otro lado. Lo bajo se salta; lo más alto que VAULT_TOP se trepa. `dx`, `dz` es la dirección, de longitud 1.
 */
export function vaultAhead(world: VaultWorld, x: number, z: number, dx: number, dz: number): Vault | null {
  if (world.contains(x, z)) return null;
  const y = world.groundAt(x, z);
  let hit = 0;
  for (let d = 0.12; d < 0.95 && !hit; d += 0.12) if (world.collide(x + dx * d, z + dz * d, RADIUS, 0)) hit = d;
  if (!hit) return null;
  for (let far = hit + 0.4; far < hit + WIDE; far += 0.1) {
    const to = { x: x + dx * far, z: z + dz * far };
    if (world.collide(to.x, to.z, RADIUS + 0.03, 0)) continue;
    const land = world.groundAt(to.x, to.z);
    if (world.contains(to.x, to.z) || land - y > VAULT_RISE || y - land > VAULT_DROP) return null;
    const clears = (h: number): boolean => {
      for (let d = 0; d <= far; d += 0.1) if (world.collide(x + dx * d, z + dz * d, 0.16, 0, y + h)) return false;
      return true;
    };
    for (let top = 0.35; top <= CLIMB_TOP; top += 0.1) {
      if (!clears(top)) continue;
      // Más ancho que un banco solo se cruza deslizándose por encima: un capó.
      if (far > hit + 1.9 && (top < 0.6 || top > 1.15)) return null;
      const touch = (d: number, h: number): boolean => world.collide(x + dx * d, z + dz * d, 0.03, 0, y + h);
      let [near, end] = [0, 0];
      for (let d = 0; d <= far; d += 0.04) if (touch(d, 0.16)) [near, end] = [near || d, d];
      near ||= hit + RADIUS;
      end = Math.max(end, near);
      const hold = { d: near + 0.05, y: 0 };
      for (let d = near + 0.03; d <= Math.max(near + 0.03, end); d += 0.05) {
        let h = top + 0.05;
        while (h > hold.y + 0.04 && !touch(d, h)) h -= 0.04;
        if (h > hold.y + 0.08) Object.assign(hold, { d: d + 0.02, y: h });
      }
      if (!hold.y) hold.y = top - 0.05;
      // A un tronco o a un poste no hay de dónde colgarse.
      if (top > VAULT_TOP && !wide(world, x + dx * (near + 0.08), z + dz * (near + 0.08), dx, dz, 0, y + VAULT_TOP - 0.1)) return null;
      const time = top > VAULT_TOP ? 1.0 + top * 0.3 : end - near > 1.1 ? 1 : 0.52 + top * 0.22;
      return { from: { x, y, z }, to: { ...to, y: land }, top, near, end, hold, time: time + Math.max(0, y - land) * 0.12 };
    }
    return null;
  }
  return null;
}

/** ¿Hay canto para las dos manos a esa cota? */
const wide = (world: Pick<VaultWorld, 'collide'>, x: number, z: number, dx: number, dz: number, floor: number, y: number): boolean => [-0.24, 0.24].every((s) => world.collide(x - dz * s, z + dx * s, 0.06, floor, y));

/**
 * Lo que sostiene un círculo cuyos pies están a la cota `feet`: lo alto del obstáculo que
 * tiene debajo o, si no hay ninguno, `base`, que es el suelo.
 */
export function supportAt(world: Pick<VaultWorld, 'collide'>, x: number, z: number, radius: number, floor: number, base: number, feet: number): number {
  let high = feet + PERCH_STEP;
  // Metido en algo que sigue hacia arriba no está encima de nada.
  if (high <= base || world.collide(x, z, Math.min(radius, SLIM), floor, high)) return base;
  // Con un respaldo rozándole el cuerpo, cuenta lo que hay bajo las piernas.
  if (radius > SLIM && world.collide(x, z, radius, floor, high)) radius = SLIM;
  let low = high;
  while (low > base + 0.02) {
    low = Math.max(base + 0.02, high - 0.12);
    if (world.collide(x, z, radius, floor, low)) {
      for (let i = 0; i < 5; i += 1) {
        const mid = (low + high) / 2;
        if (world.collide(x, z, radius, floor, mid)) low = mid;
        else high = mid;
      }
      return high;
    }
    high = low;
  }
  return base;
}

/**
 * Banco, coche o muro que hay delante, si cabe quedarse encima: de más de un palmo de grueso y
 * que no pase de CLIMB_TOP sobre los pies, que están a la cota `y`.
 */
export function mountAhead(world: VaultWorld, x: number, z: number, dx: number, dz: number, floor: number, y: number): Vault | null {
  // Si justo delante hay un reposabrazos, se sube un poco más allá.
  for (const side of [0, 0.18, -0.18, 0.36, -0.36]) {
    const found = mountFrom(world, x, z, dx, dz, floor, y, side);
    if (found) return found;
  }
  return null;
}

function mountFrom(world: VaultWorld, x0: number, z0: number, dx: number, dz: number, floor: number, y: number, side: number): Vault | null {
  const [x, z] = [x0 - dz * side, z0 + dx * side];
  let hit = 0;
  for (let d = 0.08; d < 0.95 && !hit; d += 0.08) if (world.collide(x + dx * d, z + dz * d, RADIUS, floor, y + PERCH_STEP)) hit = d;
  if (!hit) return null;
  const firm = (d: number): boolean => [-0.08, 0.08].every((s) => world.collide(x + dx * (d + s), z + dz * (d + s), 0.02, floor, y + PERCH_STEP));
  for (let d = hit; d < hit + 0.75; d += 0.05) {
    if (!firm(d)) continue;
    // Cuanto más adentro mejor, para no quedar en el canto; si allí no cabe, por un respaldo, más cerca.
    for (const inner of [0.34, 0.14, 0]) {
      const at = d + inner;
      if (inner && !firm(at)) continue;
      const to = { x: x + dx * at, z: z + dz * at };
      if (world.collide(to.x, to.z, RADIUS, floor, y + CLIMB_TOP)) continue;
      const top = supportAt(world, to.x, to.z, 0.1, floor, y, y + CLIMB_TOP - PERCH_STEP);
      // Ni el canto de un respaldo: el pie entero tiene que caber.
      if ([[0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]].some(([s, w]) => supportAt(world, to.x + dx * s! - dz * w!, to.z + dz * s! + dx * w!, 0.02, floor, y, y + CLIMB_TOP - PERCH_STEP) < top - 0.25)) continue;
      // Al lado no puede haber nada que siga subiendo.
      if (top - y > VAULT_TOP && !wide(world, to.x, to.z, dx, dz, floor, y + VAULT_TOP - 0.1)) continue;
      if (top - y < 0.2 || world.collide(to.x, to.z, SLIM, floor, top + PERCH_STEP)) continue;
      let clear = 0;
      for (let h = CLIMB_TOP; h > top - y + 0.1 && !clear; h -= 0.1) for (let k = 0; k < at; k += 0.06) if (world.collide(x + dx * k, z + dz * k, 0.05, floor, y + h)) clear = h + 0.1;
      let near = 0;
      while (near < at && !world.collide(x + dx * near, z + dz * near, 0.02, floor, y + PERCH_STEP)) near += 0.03;
      let edge = top - y + 0.1;
      while (edge > 0.2 && !world.collide(x + dx * (near + 0.06), z + dz * (near + 0.06), 0.03, floor, y + edge)) edge -= 0.04;
      return { ...(clear ? { clear } : {}), near, end: at, hold: { d: near + 0.05, y: edge }, from: { x: x0, y, z: z0 }, to: { ...to, y: top }, top: top - y, time: top - y > VAULT_TOP ? 0.95 + (top - y) * 0.25 : steps(top - y, clear) ? 0.8 : 0.62 + (top - y) * 0.3, onto: true };
    }
    return null;
  }
  return null;
}

const steps = (top: number, clear = 0): boolean => top <= STEP_UP && !clear;

const ease = (a: number, b: number, t: number): number => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Trepando: se cuelga de lo alto, se aúpa, pasa las piernas y se deja caer. */
function climbAt({ from, to, top }: Vault, t: number): { x: number; y: number; z: number } {
  const hang = Math.max(0.15, top - 1.95);
  const over = top - 0.42;
  const up = hang * ease(0, 0.18, t) + (over - hang) * ease(0.26, 0.6, t);
  const fall = Math.max(0, (t - 0.74) / 0.26);
  // Hasta tener la cadera arriba no avanza: así no atraviesa la tapia.
  const go = 0.12 * ease(0, 0.2, t) + 0.38 * ease(0.46, 0.66, t) + 0.5 * ease(0.64, 0.86, t);
  return { x: from.x + (to.x - from.x) * go, z: from.z + (to.z - from.z) * go, y: from.y + up + (to.y - from.y - over) * fall * fall };
}

/** Cuándo despega y cuándo pisa arriba en un brinco con los pies juntos. */
const BOUND = { off: 0.2, on: 0.66 } as const;
/** De los pies a las nalgas, sentado con las piernas por delante. */
const SEAT_M = 0.76;
/** Coge impulso, resbala y sale: algo más despacio al sentarse y al ponerse de pie. */
const slideGo = (t: number): number => 0.55 * ease(0, 1, t) + 0.45 * t;

/** Sitio de los pies en el instante `t` (0..1) del salto. */
export function vaultAt(vault: Vault, t: number): { x: number; y: number; z: number } {
  const { from, to, top } = vault;
  if (vault.onto) {
    const move = moveOf(vault);
    const at = (go: number, up: number): { x: number; y: number; z: number } => ({ x: from.x + (to.x - from.x) * go, z: from.z + (to.z - from.z) * go, y: from.y + up });
    // Se cuelga, se aúpa y mete el cuerpo.
    if (move === 'scale') return at(0.12 * ease(0, 0.2, t) + 0.88 * ease(0.55, 0.95, t), top * (0.35 * ease(0, 0.2, t) + 0.65 * ease(0.28, 0.72, t)));
    // Se agacha, salta con los dos pies y cae arriba en cuclillas.
    const air = Math.max(0, Math.min(1, (t - BOUND.off) / (BOUND.on - BOUND.off)));
    if (move === 'bound') return at(0.12 * ease(0, BOUND.off, t) + 0.88 * ease(BOUND.off, BOUND.on, t), top * ease(0, 0.75, air) + 0.16 * Math.sin(Math.PI * air));
    // Con las manos en el canto sube el cuerpo antes de meterlo, y pasa por encima de lo que asome.
    const hop = Math.max(0.05, (vault.clear ?? 0) - top - 0.3);
    return at(0.2 * ease(0, 0.25, t) + 0.8 * ease(0.26, 0.68, t), top * ease(0.06, 0.52, t) + hop * Math.sin(Math.PI * Math.min(1, t / 0.68)));
  }
  const move = moveOf(vault);
  if (move === 'climb') return climbAt(vault, t);
  if (move === 'wade' || move === 'step' || move === 'slide') {
    const go = move === 'slide' ? slideGo(t) : carried(vault, t, 1.4, -1);
    // Andando apenas sube el cuerpo; deslizándose va sentado a la altura del capó.
    const up = move === 'slide' ? Math.max(0.1, (vault.hold?.y ?? top) - SEAT_M) * ease(0.02, 0.24, t) * (1 - ease(0.78, 0.98, t)) : 0.05 * Math.sin(Math.PI * t);
    return { x: from.x + (to.x - from.x) * go, z: from.z + (to.z - from.z) * go, y: from.y + (to.y - from.y) * ease(0.6, 1, t) + up };
  }
  // Apoyado en las manos va más bajo: el cuerpo se echa y las piernas pasan a la altura de la cadera.
  const lift = Math.max(0.2, top - (move === 'side' ? 0.42 : move === 'kong' ? 0.44 : 0.34));
  // La altura depende de por dónde va, no del tiempo: así, llegue al ritmo que llegue, pasa por encima.
  const go = carried(vault, t, 1.8, -1);
  const drop = go * go * (3 - 2 * go);
  return {
    x: from.x + (to.x - from.x) * go,
    z: from.z + (to.z - from.z) * go,
    y: from.y + (to.y - from.y) * drop + lift * Math.sin(Math.PI * Math.min(1, go)) ** 0.8,
  };
}

/** Brazos arriba para agarrarse, que empujan hacia abajo al auparse, y una pierna tras otra por encima. */
export function climbPose(t: number): { bones: Bones; roll: number } {
  const grab = ease(0, 0.14, t) * (1 - ease(0.7, 0.86, t));
  const press = ease(0.28, 0.58, t);
  const swing = ease(0.42, 0.62, t) * (1 - ease(0.74, 0.92, t));
  const scrub = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.12) / 0.4)));
  const drop = ease(0.78, 0.9, t) * (1 - ease(0.94, 1, t));
  const arm = (3.0 - 2.7 * press ** 0.7) * grab;
  const elbow = (0.25 + 0.75 * Math.sin(Math.PI * press ** 0.6)) * grab;
  return {
    roll: 0.3 * swing,
    bones: {
      Hips: [0, 0, 0],
      TorsoPivot: [-0.1 * grab - 0.75 * swing, 0, -0.12 * swing],
      HeadPivot: [0.35 * grab * (1 - press) + 0.4 * swing, 0, 0],
      ArmLeft: [arm + 0.4 * drop, 0, 0.1 * grab + 0.45 * drop], ElbowLeft: [elbow, 0, 0],
      ArmRight: [arm + 0.4 * drop, 0, -0.1 * grab - 0.45 * drop], ElbowRight: [elbow, 0, 0],
      LegLeft: [0.95 * scrub + 1.2 * swing, 0, 0.12 * swing], KneeLeft: [-1.45 * scrub - 1.1 * swing - 0.35 * drop, 0, 0], FootLeft: [-0.3 * scrub, 0, 0],
      LegRight: [0.25 * scrub + 0.7 * swing + 0.25 * drop, 0, 0.5 * swing], KneeRight: [-0.6 * scrub - 0.9 * swing - 0.5 * drop, 0, 0], FootRight: [-0.35 * scrub, 0, 0],
    },
  };
}

/** Postura de un instante: giros, ladeo del cuerpo y lo que baja la cadera al flexionar. */
export interface Stunt { bones: Bones; roll: number; drop?: number }

/** Los dos pies a la vez: se agacha con los brazos atrás, los lanza, recoge las rodillas y cae arriba en cuclillas. */
function boundPose(t: number): Stunt {
  const load = ease(0, BOUND.off * 0.7, t) * (1 - ease(BOUND.off * 0.8, BOUND.off + 0.08, t));
  const tuck = ease(BOUND.off + 0.04, 0.44, t) * (1 - ease(0.5, BOUND.on, t));
  const land = ease(0.5, BOUND.on, t) * (1 - ease(BOUND.on + 0.03, 1, t));
  const squat = landing(1.05 * load + 1.25 * land);
  const arm = -0.95 * load + 1.75 * tuck + 0.7 * land;
  return {
    roll: 0, drop: squat.drop,
    bones: {
      ...squat.bones,
      TorsoPivot: [-0.42 * load - 0.35 * tuck - 0.45 * land, 0, 0], HeadPivot: [0.25 * load + 0.1 * tuck + 0.3 * land, 0, 0],
      LegLeft: [squat.bones.LegLeft![0] + 1.45 * tuck, 0, 0.08 * tuck], KneeLeft: [squat.bones.KneeLeft![0] - 1.85 * tuck, 0, 0],
      LegRight: [squat.bones.LegRight![0] + 1.4 * tuck, 0, -0.08 * tuck], KneeRight: [squat.bones.KneeRight![0] - 1.8 * tuck, 0, 0],
      ArmLeft: [arm, 0, 0.16 * (load + land)], ElbowLeft: [0.35 * load + 0.6 * tuck + 0.5 * land, 0, 0],
      ArmRight: [arm, 0, -0.16 * (load + land)], ElbowRight: [0.35 * load + 0.6 * tuck + 0.5 * land, 0, 0],
    },
  };
}

/** Las dos manos en el canto, empuja, mete las rodillas entre los brazos y se pone de pie. */
function boxPose(t: number): Stunt {
  const press = ease(0, 0.16, t) * (1 - ease(0.5, 0.72, t));
  const tuck = ease(0.12, 0.42, t) * (1 - ease(0.52, 0.7, t));
  const land = ease(0.5, 0.68, t) * (1 - ease(0.72, 1, t));
  const squat = landing(1.45 * land);
  return {
    roll: 0, drop: squat.drop,
    bones: {
      ...squat.bones,
      TorsoPivot: [-0.6 * press - 0.55 * land, 0, 0], HeadPivot: [0.35 * press + 0.35 * land, 0, 0],
      LegLeft: [squat.bones.LegLeft![0] + 1.55 * tuck, 0, 0.14 * tuck], KneeLeft: [squat.bones.KneeLeft![0] - 1.95 * tuck, 0, 0],
      LegRight: [squat.bones.LegRight![0] + 1.4 * tuck, 0, -0.14 * tuck], KneeRight: [squat.bones.KneeRight![0] - 1.8 * tuck, 0, 0],
      ArmLeft: [1.1 * press + 0.5 * land, 0, 0.1 * press], ElbowLeft: [0.35 * press + 0.4 * land, 0, 0],
      ArmRight: [1.1 * press + 0.5 * land, 0, -0.1 * press], ElbowRight: [0.35 * press + 0.4 * land, 0, 0],
    },
  };
}

/** Subirse a algo y quedarse: trepando si es alto, de un brinco si es bajo y aupándose con las manos si no. */
export function mountPose(vault: Vault, t: number): Stunt {
  const move = moveOf(vault);
  if (move === 'bound') return boundPose(t);
  if (move === 'box') return boxPose(t);
  const { bones } = climbPose(t * 0.72);
  // Arriba acaba en cuclillas y se endereza.
  const land = ease(0.72, 0.86, t) * (1 - ease(0.88, 1, t));
  const squat = landing(1.3 * land);
  const keep = 1 - ease(0.72, 0.9, t);
  const out: Bones = {};
  for (const [bone, turn] of Object.entries(bones) as [BoneName, readonly [number, number, number]][]) {
    const low = squat.bones[bone] ?? [0, 0, 0];
    out[bone] = [turn[0] * keep + low[0], turn[1] * keep + low[1], turn[2] * keep + low[2]];
  }
  return { bones: out, roll: 0, drop: squat.drop };
}

/**
 * Por encima sin saltar: primero una pierna y luego la otra, bien altas. Si es ancho, un pie pisa en medio
 * antes de sacar el de atrás.
 */
function stepOver(vault: Vault, t: number): Stunt {
  const { from, to, top, near = 0.2, end = 0.4 } = vault;
  const far = Math.hypot(to.x - from.x, to.z - from.z);
  const at = vaultAt(vault, t);
  const [go, up] = [Math.hypot(at.x - from.x, at.z - from.z), at.y - from.y];
  const rise = to.y - from.y;
  type Fall = readonly [t0: number, t1: number, a: number, b: number, low: number, high: number];
  const wide = end - near > 0.35;
  const mid = (near + end) / 2;
  const right: Fall[] = wide ? [[0, 0.36, 0, mid, 0, 0.12], [0.68, 1, mid, far, 0.12, rise]] : [[0, 0.52, 0, far, 0, rise]];
  const left: Fall[] = wide ? [[0.3, 0.74, 0, far, 0, rise]] : [[0.44, 1, 0, far, 0, rise]];
  const foot = (falls: Fall[]): ReturnType<typeof legTo> => {
    const fall = falls.find((f) => t < f[1]) ?? falls.at(-1)!;
    const [t0, t1, a, b, low, high] = fall;
    const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
    // Sube antes de avanzar y no baja hasta haber pasado.
    const lift = (top + 0.07) * Math.min(1, 1.5 * Math.sin(Math.PI * u));
    return legTo(a + (b - a) * ease(0.12, 0.92, u) - go, Math.max(low + (high - low) * u, lift) - up);
  };
  const [r, l] = [foot(right), foot(left)];
  const e = Math.sin(Math.PI * t) ** 0.6;
  const sway = Math.sin(Math.PI * 2 * t) * e;
  return {
    roll: 0.05 * sway,
    bones: {
      TorsoPivot: [-0.2 * e, 0.1 * sway, 0], HeadPivot: [-0.22 * e, 0, 0],
      LegRight: [r.hip, 0, -0.06 * e], KneeRight: [r.knee, 0, 0], FootRight: [r.foot, 0, 0],
      LegLeft: [l.hip, 0, 0.06 * e], KneeLeft: [l.knee, 0, 0], FootLeft: [l.foot, 0, 0],
      // Los brazos abiertos, para no perder el equilibrio.
      ArmLeft: [0.25 * e + 0.25 * sway, 0, 0.5 * e], ElbowLeft: [0.55 * e, 0, 0], ArmRight: [0.25 * e - 0.25 * sway, 0, -0.5 * e], ElbowRight: [0.55 * e, 0, 0],
    },
  };
}

/** Brinco con los pies juntos por encima de un banco: rodillas al pecho. */
function hopPose(t: number): Stunt {
  const e = Math.sin(Math.PI * t) ** 0.7;
  const tuck = ease(0.06, 0.4, t) * (1 - ease(0.62, 0.95, t));
  const load = 1 - ease(0, 0.16, t);
  return {
    roll: 0,
    bones: {
      TorsoPivot: [-0.45 * e - 0.1 * load, 0, 0], HeadPivot: [0.2 * e, 0, 0],
      LegLeft: [1.6 * tuck, 0, 0.09 * tuck], KneeLeft: [-2 * tuck, 0, 0], FootLeft: [-0.25 * e, 0, 0],
      LegRight: [1.5 * tuck, 0, -0.09 * tuck], KneeRight: [-1.9 * tuck, 0, 0], FootRight: [-0.25 * e, 0, 0],
      ArmLeft: [-0.7 * load + 1.5 * e * (1 - 0.5 * t), 0, 0.3 * e], ElbowLeft: [0.5 * e, 0, 0], ArmRight: [-0.7 * load + 1.45 * e * (1 - 0.5 * t), 0, -0.3 * e], ElbowRight: [0.5 * e, 0, 0],
    },
  };
}

/** Sentado sobre el capó, con las piernas por delante y una mano detrás, hasta poner los pies al otro lado. */
function slidePose(t: number): Stunt {
  const sit = ease(0, 0.22, t) * (1 - ease(0.76, 0.98, t));
  const out = ease(0.62, 0.82, t);
  return {
    roll: 0.1 * sit,
    bones: {
      TorsoPivot: [0.24 * sit * (1 - out) - 0.3 * out * (1 - ease(0.85, 1, t)), -0.3 * sit, 0], HeadPivot: [-0.22 * sit, 0.25 * sit, 0],
      LegLeft: [1.5 * sit, 0, 0.1 * sit], KneeLeft: [-0.18 * sit - 0.7 * out * sit, 0, 0], FootLeft: [-0.2 * sit, 0, 0],
      LegRight: [1.36 * sit, 0, -0.05 * sit], KneeRight: [-0.62 * sit - 0.4 * out * sit, 0, 0], FootRight: [-0.2 * sit, 0, 0],
      ArmLeft: [0.75 * sit, 0, 0.35 * sit], ElbowLeft: [0.7 * sit, 0, 0], ArmRight: [-0.75 * sit, 0, -0.4 * sit], ElbowRight: [0.15 * sit, 0, 0],
    },
  };
}

/** Punto donde se planta una mano: metros hacia delante y a la derecha de `from`, y altura sobre él. */
export interface Plant { along: number; across: number; y: number; weight: number }
/** Manos apoyadas de verdad en lo que se salta. */
export function plants(vault: Vault, t: number): Partial<Record<'Left' | 'Right', Plant>> {
  const { hold } = vault;
  if (!hold) return {};
  const move = moveOf(vault);
  const weight = (a: number, b: number, c: number, d: number): number => ease(a, b, t) * (1 - ease(c, d, t));
  const put = (across: number, w: number, further = 0): Plant => ({ along: hold.d + further, across, y: hold.y + 0.02, weight: w });
  const both = (wide: number, w: number): Partial<Record<'Left' | 'Right', Plant>> => ({ Left: put(-wide, w), Right: put(wide, w) });
  switch (move) {
    case 'side': return { Left: put(-0.4, weight(0.02, 0.18, 0.55, 0.75)) };
    case 'kong': return both(0.21, weight(0.02, 0.16, 0.46, 0.64));
    case 'slide': return { Right: put(0.3, weight(0.04, 0.2, 0.42, 0.62), 0.28) };
    case 'climb': return both(0.24, weight(0.02, 0.14, 0.56, 0.7));
    case 'scale': return both(0.24, weight(0.02, 0.18, 0.68, 0.84));
    case 'box': return both(0.23, weight(0.02, 0.16, 0.46, 0.62));
    default: return {};
  }
}

/** Lo que dura una voltereta y lo que baja a su centro. */
export const ROLL_S = 0.62;
const BALL = { stand: 0.98, low: 0.37 } as const;
/** Voltereta al caer de alto corriendo: hecho un ovillo da la vuelta sobre el hombro. `turn` es el giro y `y`, la altura del centro. */
export function rollPose(t: number): Stunt & { turn: number; y: number; centre: number } {
  const ball = ease(0, 0.2, t) * (1 - ease(0.72, 1, t));
  return {
    roll: 0.35 * ball, turn: Math.PI * 2 * (0.75 * ease(0.02, 0.92, t) + 0.25 * t), centre: BALL.stand, y: BALL.stand + (BALL.low - BALL.stand) * ball,
    bones: {
      TorsoPivot: [-1.15 * ball, 0, 0.12 * ball], HeadPivot: [-0.65 * ball, 0.3 * ball, 0],
      LegLeft: [1.75 * ball, 0, 0.06 * ball], KneeLeft: [-2.1 * ball, 0, 0], LegRight: [1.95 * ball, 0, -0.06 * ball], KneeRight: [-2.25 * ball, 0, 0],
      ArmLeft: [1.1 * ball, 0, 0.15 * ball], ElbowLeft: [1.3 * ball, 0, 0], ArmRight: [1.3 * ball, 0, -0.1 * ball], ElbowRight: [1.4 * ball, 0, 0],
    },
  };
}

/** Los mismos giros en el espejo: cambia el lado que va delante. */
function mirrored(bones: Bones): Bones {
  const out: Bones = {};
  for (const [bone, [x, y, z]] of Object.entries(bones)) {
    const other = bone.endsWith('Left') ? bone.replace('Left', 'Right') : bone.replace('Right', 'Left');
    out[other as BoneName] = [x, -y, -z];
  }
  return out;
}

/** Entre dos posturas. */
function mixed(a: Bones, b: Bones, t: number): Bones {
  const out: Bones = {};
  for (const bone of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<BoneName>) {
    const [p, q] = [a[bone] ?? [0, 0, 0], b[bone] ?? [0, 0, 0]];
    out[bone] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  }
  return out;
}

/** De carrera por encima de algo bajo: una pierna estirada delante y la otra recogida de lado. Va delante la izquierda. */
function hurdlePose(t: number): Bones {
  const e = Math.sin(Math.PI * t) ** 0.6;
  const tuck = ease(0.12, 0.5, t) * (1 - ease(0.7, 1, t));
  return {
    TorsoPivot: [-0.42 * e, 0.16 * e, 0], HeadPivot: [0.26 * e, -0.1 * e, 0],
    LegLeft: [1.35 * e * (1 - 0.45 * t), 0, 0], KneeLeft: [-0.95 * ease(0, 0.2, t) * (1 - ease(0.15, 0.5, t)) - 0.12 * e, 0, 0], FootLeft: [0.12 * e, 0, 0],
    LegRight: [-0.55 * (1 - ease(0.2, 0.6, t)) * e + 0.85 * tuck, 0, -0.75 * tuck], KneeRight: [-0.45 * e - 1.25 * tuck, 0, 0], FootRight: [-0.35 * e, 0, 0],
    ArmLeft: [-0.75 * e, 0, 0.3 * e], ElbowLeft: [0.7 * e, 0, 0], ArmRight: [1.2 * e, 0, -0.12 * e], ElbowRight: [0.65 * e, 0, 0],
  };
}

/** De carrera por encima de algo a la altura del pecho: las dos manos encima y las rodillas pasan entre los brazos. */
function kongPose(t: number): Bones {
  const plant = ease(0, 0.2, t) * (1 - ease(0.62, 0.85, t));
  const tuck = ease(0.25, 0.5, t) * (1 - ease(0.78, 1, t));
  const trail = ease(0, 0.18, t) * (1 - ease(0.22, 0.45, t));
  const arm = (1.75 - 1.7 * ease(0.15, 0.62, t)) * plant;
  return {
    TorsoPivot: [-1.1 * plant - 0.15 * tuck, 0, 0], HeadPivot: [0.7 * plant, 0, 0],
    ArmLeft: [arm, 0, 0.06 * plant], ElbowLeft: [0.25 * plant, 0, 0], ArmRight: [arm, 0, -0.06 * plant], ElbowRight: [0.25 * plant, 0, 0],
    LegLeft: [1.65 * tuck - 0.5 * trail, 0, 0.12 * tuck], KneeLeft: [-1.95 * tuck - 0.35 * trail, 0, 0], FootLeft: [-0.3 * plant, 0, 0],
    LegRight: [1.5 * tuck - 0.35 * trail, 0, -0.12 * tuck], KneeRight: [-1.85 * tuck - 0.6 * trail, 0, 0], FootRight: [-0.3 * plant, 0, 0],
  };
}

/** Postura para salvar una valla: según el alto y a qué ritmo se llega. `left`: va delante la pierna izquierda. */
export function overPose(vault: Vault, t: number, left: boolean): Stunt {
  switch (moveOf(vault)) {
    case 'climb': return climbPose(t);
    case 'wade': case 'step': return stepOver(vault, t);
    case 'hop': return hopPose(t);
    case 'slide': return slidePose(t);
    case 'kong': return { bones: kongPose(t), roll: 0 };
    case 'hurdle': return { bones: left ? hurdlePose(t) : mirrored(hurdlePose(t)), roll: 0 };
    default: return vaultPose(t);
  }
}

/** Una mano en la valla, el cuerpo echado sobre ella y las piernas, casi tendidas, pasando por el otro lado. */
export function vaultPose(t: number): Stunt {
  const e = Math.sin(Math.PI * t) ** 0.6;
  const swing = ease(0.04, 0.36, t) * (1 - ease(0.66, 0.96, t));
  // Al salir, los pies buscan el suelo por delante.
  const reach = ease(0.55, 0.85, t) * (1 - ease(0.88, 1, t));
  return {
    roll: 0.62 * swing,
    bones: {
      Hips: [0, 0, 0],
      TorsoPivot: [-0.8 * swing - 0.2 * e, 0.25 * swing, 0.15 * swing],
      HeadPivot: [0.5 * swing + 0.1 * e, 0, -0.3 * swing],
      ArmLeft: [0.6 * e, 0, 0.15 * e], ElbowLeft: [0.2 * e, 0, 0],
      ArmRight: [0.5 * swing, 0, -1.1 * swing], ElbowRight: [0.7 * e, 0, 0],
      LegLeft: [1.05 * swing + 0.35 * reach, 0, -0.75 * swing], KneeLeft: [-0.95 * swing - 0.3 * reach, 0, 0], FootLeft: [-0.4 * swing, 0, 0],
      LegRight: [0.8 * swing + 0.1 * reach, 0, -1.05 * swing], KneeRight: [-0.55 * swing - 0.35 * reach, 0, 0], FootRight: [-0.4 * swing, 0, 0],
    },
  };
}

/** Velocidad con la que se despega de un salto, en m/s. */
export const JUMP_V = 4.5;

/** Subiendo, en lo alto y cayendo: cuánto hay de cada cosa a esa velocidad vertical. */
function phases(v: number): { push: number; top: number; fall: number } {
  const up = Math.max(-1, Math.min(1, v / JUMP_V));
  return { push: Math.max(0, up), top: 1 - Math.abs(up), fall: Math.max(0, -up) };
}

/** En el aire: estirado al despegar, rodillas arriba en lo alto y piernas que buscan el suelo al caer. */
export function airPose(v: number): Bones {
  const { push, top, fall } = phases(v);
  const arm = 2.1 * push + 0.95 * top + 0.4 * fall;
  const out = 0.18 * push + 0.42 * top + 0.62 * fall;
  const elbow = 0.35 * push + 0.7 * top + 0.5 * fall;
  return {
    TorsoPivot: [0.06 * push - 0.24 * top - 0.18 * fall, 0, 0], HeadPivot: [0.12 * push + 0.1 * top - 0.08 * fall, 0, 0],
    LegLeft: [-0.12 * push + 0.85 * top + 0.42 * fall, 0, 0], KneeLeft: [-0.12 * push - 1.25 * top - 0.5 * fall, 0, 0], FootLeft: [-0.6 * push - 0.3 * top + 0.08 * fall, 0, 0],
    LegRight: [-0.05 * push + 0.55 * top + 0.3 * fall, 0, 0], KneeRight: [-0.2 * push - 1.05 * top - 0.42 * fall, 0, 0], FootRight: [-0.6 * push - 0.35 * top + 0.1 * fall, 0, 0],
    ArmLeft: [arm, 0, out], ElbowLeft: [elbow, 0, 0], ArmRight: [arm * 0.92, 0, -out], ElbowRight: [elbow, 0, 0],
  };
}

/** Zancada en el aire, de carrera: una pierna busca adelante, la otra queda atrás y los brazos van al contrario. */
function stridePose(v: number): Bones {
  const { push, top, fall } = phases(v);
  return {
    TorsoPivot: [-0.2 * push - 0.24 * top - 0.3 * fall, 0.14, 0], HeadPivot: [0.14, -0.1, 0],
    LegLeft: [0.95 * push + 1.12 * top + 0.72 * fall, 0, 0], KneeLeft: [-1.15 * push - 0.75 * top - 0.2 * fall, 0, 0], FootLeft: [0.05 * push + 0.12 * fall, 0, 0],
    LegRight: [-0.55 * push - 0.5 * top - 0.12 * fall, 0, 0], KneeRight: [-0.2 * push - 0.85 * top - 0.9 * fall, 0, 0], FootRight: [-0.6 * push - 0.5 * top - 0.3 * fall, 0, 0],
    ArmLeft: [-0.75 * push - 0.6 * top - 0.25 * fall, 0, 0.18 + 0.25 * fall], ElbowLeft: [0.95, 0, 0],
    ArmRight: [1.15 * push + 0.95 * top + 0.55 * fall, 0, -0.14 - 0.25 * fall], ElbowRight: [1.05, 0, 0],
  };
}

/** Salto en el aire según el ritmo que se llevaba, de 0 (parado) a 1 (corriendo). */
export function jumpPose(v: number, run: number, left: boolean): Bones {
  const stride = stridePose(v);
  return mixed(airPose(v), left ? stride : mirrored(stride), run);
}

/** Rodillas que encajan la caída, de 0 a 1, y cuánto baja la cadera. */
export function landing(k: number): { bones: Bones; drop: number } {
  const bend = 0.66 * k;
  return {
    drop: 0.8 * (1 - Math.cos(bend)),
    bones: { LegLeft: [bend, 0, 0], LegRight: [bend, 0, 0], KneeLeft: [-bend * 2, 0, 0], KneeRight: [-bend * 2, 0, 0], FootLeft: [bend, 0, 0], FootRight: [bend, 0, 0], TorsoPivot: [-0.32 * k, 0, 0], HeadPivot: [0.16 * k, 0, 0],
      ArmLeft: [-0.25 * k, 0, 0.28 * k], ArmRight: [-0.25 * k, 0, -0.28 * k], ElbowLeft: [0.35 * k, 0, 0], ElbowRight: [0.35 * k, 0, 0] },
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
