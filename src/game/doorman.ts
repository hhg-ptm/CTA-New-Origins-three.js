import type { Vec2 } from '../core/geom';
import type { Building } from '../world/building';
import { inHall, toHall } from '../world/halls';
import { isShop } from '../world/shops';
import type { HallDef } from '../world/zone';

/** Por qué no se pasa: lo busca la policía, o llega a pie a un taller. */
export type Refusal = 'wanted' | 'onFoot';

export interface Visitor extends Vec2 {
  floor: number;
  wanted: number;
  /** Con un arma en la mano se entra a atracar, y ahí nadie le cierra la puerta. */
  armed: boolean;
}

/** Desde qué distancia de la puerta se mira si puede pasar. */
const NEAR_M = 4;

interface Place { readonly buildings: readonly Building[]; readonly zone: { readonly halls?: readonly HallDef[] | undefined } }

/**
 * Quién entra en los locales. En las tiendas y concesionarios no entra quien lleva
 * estrellas, salvo a atracarlos; en los talleres solo se entra en un vehículo. A quien
 * ya está dentro nunca se le encierra.
 */
export class Doorman {
  private shop: Building | null = null;
  private hall: HallDef | null = null;
  private why: Refusal | null = null;
  /** Ha topado con la puerta desde la última vez que se preguntó. */
  private bumped = false;

  constructor(private readonly world: Place) {}

  /** Mira una vez por fotograma qué puerta tiene cerca el jugador. */
  watch(v: Visitor | null): void {
    this.shop = this.hall = this.why = null;
    if (!v || v.floor !== 0) return;
    const hunted = v.wanted > 0 && !v.armed;
    for (const hall of this.world.zone.halls ?? []) {
      const why = hall.kind === 'garage' ? 'onFoot' : hall.kind === 'showroom' && hunted ? 'wanted' : null;
      if (!why || Math.abs(hall.x - v.x) > 40 || Math.abs(hall.z - v.z) > 40 || inHall(hall, v.x, v.z)) continue;
      const p = toHall(hall, v.x, v.z);
      if (p.z > NEAR_M || p.z < 0 || Math.abs(p.x) > hall.w / 2 + 1) continue;
      this.hall = hall;
      this.why = why;
      return;
    }
    if (!hunted) return;
    for (const b of this.world.buildings) {
      if (!isShop(b.def.kind) || Math.hypot(b.door.x - v.x, b.door.z - v.z) > NEAR_M || b.contains(v.x, v.z)) continue;
      this.shop = b;
      this.why = 'wanted';
      return;
    }
  }

  /** ¿Le cierra el paso en ese punto? */
  blocks(x: number, z: number, floor: number): boolean {
    if (floor !== 0 || !((this.shop?.contains(x, z) ?? false) || (this.hall !== null && inHall(this.hall, x, z)))) return false;
    this.bumped = true;
    return true;
  }

  /** Por qué no le han dejado pasar ahora mismo, si lo ha intentado. */
  refused(): Refusal | null {
    const why = this.bumped ? this.why : null;
    this.bumped = false;
    return why;
  }
}
