import * as THREE from 'three';
import type { InventorySlot } from './inventory';
import { createDroppedModel } from './weaponView';

/** Un arma que ha soltado el jugador, con su licencia y sus balas. */
export interface Dropped {
  slot: InventorySlot;
  x: number;
  y: number;
  z: number;
  floor: number;
}

/** Más lejos no se dibuja. */
const SEEN_M = 45;
/** Lo que se separan dos que caen en el mismo sitio. */
const APART_M = 0.75;

/** Media arma larga: a esa distancia no toca los muebles. */
const WIDE_M = 0.45;
/** ¿Está despejado ese punto con esa holgura? */
type Free = (x: number, z: number, wide: number) => boolean;

/** Armas que el jugador ha dejado en el suelo. Se quedan donde cayeron hasta que las recoja. */
export class GroundWeapons {
  readonly root = new THREE.Group();
  readonly list: Dropped[] = [];
  private readonly views = new Map<Dropped, THREE.Object3D>();

  constructor() {
    this.root.name = 'dropped-weapons';
  }

  /** La deja cerca de ese punto, donde quepa: `free` dice si un sitio está despejado. */
  drop(slot: InventorySlot, at: { x: number; z: number; floor: number }, ground: (x: number, z: number) => number, free: Free, facing = 0): Dropped {
    const { x, z } = this.spot(at, free, facing);
    const one: Dropped = { slot, x, z, y: ground(x, z), floor: at.floor };
    const view = createDroppedModel(slot.item.id);
    view.position.set(x, one.y, z);
    view.rotation.y = facing + this.list.length * 1.3;
    this.root.add(view);
    this.views.set(one, view);
    this.list.push(one);
    return one;
  }

  /** Una que ya estaba en el suelo en una partida guardada. */
  put({ slot, x, y, z, floor }: Dropped): void {
    const one = this.drop(slot, { x, z, floor }, () => y, () => true);
    Object.assign(one, { x, z });
    this.views.get(one)!.position.set(x, y, z);
  }

  private spot({ x, z, floor }: { x: number; z: number; floor: number }, free: Free, facing: number): { x: number; z: number } {
    // Primero donde quepa entera; en un sitio estrecho, donde al menos se vea.
    for (const [far, wide] of [[0.75, WIDE_M], [1.15, WIDE_M], [0.75, 0.15], [0.45, 0.15]] as const) {
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
        const at = { x: x + Math.sin(facing + turn) * far, z: z + Math.cos(facing + turn) * far };
        if (free(at.x, at.z, wide) && !this.list.some((o) => o.floor === floor && Math.hypot(o.x - at.x, o.z - at.z) < APART_M)) return at;
      }
    }
    return { x, z };
  }

  /** La más próxima al alcance; `open` descarta las que quedan tras una pared. */
  near(x: number, z: number, floor: number, reach: number, open: (one: Dropped) => boolean): Dropped | null {
    let best: Dropped | null = null;
    let closest = reach;
    for (const one of this.list) {
      const dist = Math.hypot(one.x - x, one.z - z);
      if (one.floor !== floor || dist > closest || !open(one)) continue;
      best = one;
      closest = dist;
    }
    return best;
  }

  /** Ya no está en el suelo. */
  lift(one: Dropped): void {
    const at = this.list.indexOf(one);
    if (at < 0) return;
    this.list.splice(at, 1);
    this.views.get(one)?.removeFromParent();
    this.views.delete(one);
  }

  /** Solo se dibujan las de alrededor. */
  sync(x: number, z: number): void {
    for (const [one, view] of this.views) view.visible = Math.hypot(one.x - x, one.z - z) < SEEN_M;
  }
}
