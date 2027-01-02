import type { Vector3 } from 'three';
import type { NpcAgent, NpcManager } from '../game/npc';
import { rayCircleT, resolveShot, shotLine, type ShotOptions, type ShotOutcome } from '../game/weapons';

export interface ShotGame {
  npcs: NpcManager;
  world: ShotOptions['world'];
  /** Altura del arma y del pecho sobre los pies. */
  gun: number;
  chest: number;
  /** Boca y ventana de la pistola de quien dispara. */
  point(id: number, part: 'muzzle' | 'eject', out: Vector3): boolean;
  muzzle: Vector3;
  eject: Vector3;
  flash(dx: number, dz: number): void;
  casing(dx: number, dz: number): void;
  show(outcome: ShotOutcome): void;
  /** Se oye en la calle. */
  heard(a: NpcAgent): void;
}

const DAMAGE = 17;
const REACH_M = 20;
/** Lo que se desvía una bala entre dos que se mueven. */
const SPREAD = 0.075;

/** Un tiro entre una banda y un vigilante. Con otro en medio no dispara y devuelve `false`. */
export function crewShot(game: ShotGame, a: NpcAgent, foe: NpcAgent): boolean {
  const [dx, dz] = [foe.x - a.x, foe.z - a.z];
  const dist = Math.hypot(dx, dz) || 1;
  const near = game.npcs.agents.filter((o) => o !== a && o.active && o.alive && o.floor === a.floor && Math.abs(o.x - a.x) < REACH_M + 1 && Math.abs(o.z - a.z) < REACH_M + 1);
  if (near.some((o) => { const t = o === foe || o.down > 0 ? null : rayCircleT(a.x, a.z, dx / dist, dz / dist, o.x, o.z, 0.4); return t !== null && t < dist; })) return false;
  const outcome = resolveShot({
    ox: a.x, oz: a.z, dirX: dx, dirZ: dz, spreadRad: SPREAD, pellets: 1, range: REACH_M, damage: DAMAGE, floor: a.floor, world: game.world, height: shotLine(a.y + game.gun, foe.y + game.chest, dist),
    // A un vecino que pase por detrás no le toca: la pelea no es suya.
    agents: [foe],
  });
  const { dx: rx, dz: rz } = outcome.pellets[0]!;
  if (!game.point(a.id, 'muzzle', game.muzzle)) game.muzzle.set(a.x, a.y + game.gun, a.z);
  game.flash(rx, rz);
  if (game.point(a.id, 'eject', game.eject)) game.casing(rx, rz);
  game.show(outcome);
  for (const [o, damage] of outcome.damageByAgent) game.npcs.damageAgent(o, damage, rx, rz, outcome.partByAgent.get(o));
  game.heard(a);
  return true;
}
