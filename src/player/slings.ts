import * as THREE from 'three';
import { Hold } from '../game/hold';
import type { Places } from '../game/loadout';
import { along, type Beat, beat, detour, type Flank, type Frame, girthOf, longPlace, type Place, shortPlace, SLING_S, strapAt, STRAPPED, type Sway, sway } from '../game/slingPose';
import { createSheath, createSlungModel, createStrap, createWeaponModel, weaponHold, type WeaponHold } from '../game/weaponView';
import { Shell } from '../render/officers';
import type { Outfit } from '../render/outfit';
import { snug } from '../render/physique';
import { slingStrap } from '../render/sewn';

/** Un arma que se lleva encima: colgada o enfundada, o en la mano con la funda vacía. */
interface Hung {
  id: string;
  long: boolean;
  side: Flank;
  place: Place;
  gun: THREE.Group;
  /** Correa, que solo se ve con ella colgada, o funda, que se queda. */
  strap: THREE.Mesh;
}

/** Guardar (`stow`) o sacar (`draw`) un arma. */
interface Move {
  id: string;
  way: 'stow' | 'draw';
}

const GARMENTS = /^(Shirt|ShirtF|Tee|TeeF|Vest)$/;
const sideOf = (slot: number): Flank => (slot === 0 ? 1 : -1);

/** Lo que el gesto pide a los brazos en este instante. */
export interface Reach {
  /** Empuñadura y guardamanos, en el mundo, y el peso de cada mano. */
  lead: 'Left' | 'Right';
  leadAt: THREE.Vector3;
  leadWeight: number;
  helpAt: THREE.Vector3;
  helpWeight: number;
}

/**
 * Las armas guardadas del jugador. Cuelgan de los huesos del pecho y de la cadera, así que van con el cuerpo
 * en cualquier postura; se crean al cambiar de ropa o de armas, nunca a cada fotograma.
 */
export class Slings {
  private places: Places = { short: [], long: [] };
  private readonly hung = new Map<string, Hung>();
  private body: THREE.Object3D | null = null;
  private outfit: Outfit | null = null;
  /** Del cuerpo en reposo a cada hueso. */
  private readonly rest: Partial<Record<Place['bone'], { node: THREE.Object3D; from: THREE.Matrix4 }>> = {};
  private shape: Frame | null = null;
  /** La que va en la mano. */
  private held: string | null = null;
  private seated = false;
  private eyed = false;
  private readonly belt = { Left: false, Right: false };
  private readonly queue: Move[] = [];
  private t = 0;
  private readonly pulse: Beat = { move: 0, spin: 0, lead: 0, help: 0, slide: 0 };
  private readonly lean: Sway = { chest: [0, 0, 0], head: [0, 0, 0], strap: 0 };
  private head: THREE.Object3D | null = null;
  private readonly euler = new THREE.Euler();
  private readonly reach: Reach = { lead: 'Right', leadAt: new THREE.Vector3(), leadWeight: 0, helpAt: new THREE.Vector3(), helpWeight: 0 };
  private readonly keys = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  private readonly from = new THREE.Quaternion();
  private readonly to = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly back = new THREE.Matrix4();

  /** `grab` pone un arma en la mano, aún sin empuñarla; `done`, ya empuñada o con las manos vacías. */
  constructor(private readonly holder: THREE.Object3D, private readonly grab: (model: THREE.Group | null) => void, private readonly done: (id: string | null) => void) {}

  /** Se viste de nuevo: antes hay que soltar lo que cuelga, que no es de la ropa. */
  undress(): void {
    for (const one of this.hung.values()) this.unhang(one);
    this.hung.clear();
    this.body = null;
  }

  /** `body`, recién vestido y en reposo. */
  dress(body: THREE.Object3D, outfit: Outfit): void {
    this.body = body;
    this.outfit = outfit;
    this.shape = null;
    body.updateWorldMatrix(true, true);
    for (const name of ['TorsoPivot', 'Hips'] as const) {
      const node = body.getObjectByName(name);
      if (node) this.rest[name] = { node, from: node.matrixWorld.clone().invert().multiply(body.matrixWorld) };
    }
    this.head = body.getObjectByName('HeadPivot') ?? null;
    this.carry(this.places);
  }

  /** La ropa solo se mide si hay algo que colgar. */
  private frame(body: THREE.Object3D, outfit: Outfit): Frame {
    if (this.shape) return this.shape;
    const top = new Shell(body, GARMENTS);
    const low = new Shell(body, /^(Pants|Skirt)$/);
    this.shape = {
      back: (x, y) => top.touch(y, x, 1, 0, -1)?.z ?? 0.11,
      belly: (x, y) => Math.min(top.touch(y, x, -1, 0, 1)?.z ?? -0.12, low.touch(y, x, -1, 0, 1)?.z ?? 0),
      // Desde dentro hacia fuera: así no se toca la manga, que cuelga al lado.
      hip: (side, y, z) => Math.max(...[top.touch(y, 0, z, side, 0), low.touch(y, 0, z, side, 0)].map((p) => (p ? p.x * side : 0)), 0.13),
      pack: outfit.backpack !== undefined,
      satchel: outfit.satchel !== undefined,
    };
    return this.shape;
  }

  /** Lo que se lleva en cada hueco. */
  carry(places: Places): void {
    this.places = { short: [...places.short], long: [...places.long] };
    const { body, outfit } = this;
    if (!body || !outfit) return;
    const now = new Map<string, { long: boolean; side: Flank }>();
    for (const reach of ['short', 'long'] as const) this.places[reach].forEach((id, slot) => { if (id) now.set(id, { long: reach === 'long', side: sideOf(slot) }); });
    for (const [id, one] of this.hung) {
      if (now.get(id)?.side === one.side) continue;
      this.unhang(one);
      this.hung.delete(id);
    }
    for (const [id, { long, side }] of now) if (!this.hung.has(id)) this.hung.set(id, this.hang(id, long, side, this.frame(body, outfit), outfit));
    this.belt.Right = this.belt.Left = false;
    for (const { long, side } of this.hung.values()) if (!long) this.belt[side > 0 ? 'Right' : 'Left'] = true;
    this.show();
  }

  private hang(id: string, long: boolean, side: Flank, frame: Frame, outfit: Outfit): Hung {
    const gun = createSlungModel(id);
    const place = long ? longPlace(side, girthOf(id), frame) : shortPlace(side, frame);
    this.pin(gun, place);
    let strap: THREE.Mesh;
    if (long) {
      const { up, down } = girthOf(id);
      const along = new THREE.Vector3(0, 1, 0).applyQuaternion(place.turn);
      const high = place.at.clone().addScaledVector(along, Math.min(up * 0.86, 1.385 - place.at.y));
      const low = place.at.clone().addScaledVector(along, -down * 0.7);
      const pad = (outfit.jacket !== undefined || outfit.vest !== undefined ? 0.015 : 0);
      const raw = slingStrap(side, [high.x, high.y, high.z], [low.x, low.y, low.z], frame.pack ? 0.014 : 0);
      strap = createStrap(snug(raw, outfit.build ?? { heft: 0, shoulders: 0 }, pad));
      raw.dispose();
      this.pin(strap, { bone: place.bone, at: new THREE.Vector3(), turn: new THREE.Quaternion() });
    } else {
      strap = createSheath(id);
      this.pin(strap, place);
    }
    return { id, long, side, place, gun, strap };
  }

  private pin(thing: THREE.Object3D, { bone, at, turn }: Place): void {
    const rest = this.rest[bone];
    if (!rest) return;
    new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, 1)).premultiply(rest.from).decompose(thing.position, thing.quaternion, thing.scale);
    rest.node.add(thing);
  }

  private unhang(one: Hung): void {
    one.gun.removeFromParent();
    one.strap.removeFromParent();
    one.strap.geometry.dispose();
  }

  private show(): void {
    for (const { id, long, gun, strap } of this.hung.values()) {
      const away = id !== this.held;
      const on = away && !(this.seated && long);
      gun.visible = on && !(this.eyed && long);
      strap.visible = on || !long;
    }
  }

  /** Desde sus ojos no se ve la espalda: el cañón no asoma al volver la cabeza. */
  eyes(on: boolean): void {
    if (on === this.eyed) return;
    this.eyed = on;
    this.show();
  }

  /** Lo que se separa ese brazo del cuerpo para no darse con la funda (radianes). */
  clear(side: Flank): number {
    return this.belt[side > 0 ? 'Right' : 'Left'] ? 0.1 : 0;
  }

  /** En un asiento con respaldo, las largas no van a la espalda. */
  sit(on: boolean): void {
    if (on === this.seated) return;
    this.seated = on;
    this.show();
  }

  /** La que va en la mano o va camino de ella. */
  get drawn(): string | null {
    const last = this.queue.at(-1);
    return last ? (last.way === 'draw' ? last.id : null) : this.held;
  }

  get busy(): boolean {
    return this.queue.length > 0;
  }

  /** Empuña otra, o ninguna: guarda la que lleve, si sigue siendo suya, y saca la nueva. */
  take(id: string | null): void {
    // Un gesto a medias se da por hecho: lo que cuenta es lo último que se pide.
    if (this.busy) this.settle();
    const old = this.held;
    if (old === id) return;
    if (old && this.hung.has(old)) this.queue.push({ id: old, way: 'stow' });
    else if (old) this.hold(null);
    if (id && this.hung.has(id)) this.queue.push({ id, way: 'draw' });
    if (this.busy) this.begin();
    else {
      this.hold(id);
      this.done(id);
    }
  }

  /** Una recién cogida, con las manos vacías: se la cuelga. */
  collect(id: string): void {
    if (this.busy) this.settle();
    if (this.held || !this.hung.has(id)) return;
    this.hold(id);
    this.queue.push({ id, way: 'stow' });
    this.begin();
  }

  private hold(id: string | null): void {
    this.held = id;
    this.grab(id ? createWeaponModel(id) : null);
    this.show();
  }

  private begin(): void {
    this.t = 0;
    const move = this.queue[0]!;
    if (move.way === 'draw') this.hold(move.id);
    else {
      // Las manos dejan de llevarla: la lleva el gesto.
      this.grab(createWeaponModel(move.id));
      this.show();
    }
  }

  private finish(): void {
    const move = this.queue.shift()!;
    if (move.way === 'stow') this.hold(null);
    if (this.busy) {
      this.begin();
      return;
    }
    this.show();
    this.done(this.held);
  }

  /** Lo deja todo como va a quedar, sin gesto: se sube a un coche, cae o trepa. */
  settle(): void {
    while (this.busy) this.finish();
  }

  /** Lleva el arma por su camino. Va después de posar el cuerpo; devuelve lo que han de hacer las manos. */
  drive(dt: number, root: THREE.Object3D): Reach | null {
    const move = this.queue[0];
    const one = move && this.hung.get(move.id);
    const chest = this.rest.TorsoPivot;
    const bone = one && this.rest[one.place.bone];
    if (!move || !one || !chest || !bone) {
      this.settle();
      return null;
    }
    this.t += dt / SLING_S[one.long ? 'long' : 'short'];
    if (this.t >= 1) {
      this.finish();
      if (!this.busy) return null;
      return this.drive(0, root);
    }
    const { pulse, reach, keys } = this;
    beat(move.way === 'stow' ? this.t : 1 - this.t, pulse);
    const lean = sway(pulse.move, one.long, one.side, this.lean);
    chest.node.quaternion.multiply(this.turn.setFromEuler(this.euler.set(...lean.chest)));
    this.head?.quaternion.multiply(this.turn.setFromEuler(this.euler.set(...lean.head)));
    if (one.long) one.strap.visible = pulse.move > STRAPPED && !this.seated && !this.eyed;
    root.updateWorldMatrix(true, true);
    const hold = holdOf(one.id);
    // Manos, rodeo y sitio, en ejes del jugador.
    Hold.lowered(hold.kind, keys[0], this.from);
    const [out, behind] = detour(one.long, one.side);
    keys[1].copy(out);
    keys[2].copy(behind);
    this.back.copy(root.matrixWorld).invert();
    for (const key of [keys[0], keys[1], keys[2]]) key.applyMatrix4(chest.from).applyMatrix4(chest.node.matrixWorld).applyMatrix4(this.back);
    keys[3].copy(one.place.at).applyMatrix4(bone.from).applyMatrix4(bone.node.matrixWorld).applyMatrix4(this.back);
    bone.node.getWorldQuaternion(this.to).premultiply(root.getWorldQuaternion(this.turn).invert()).multiply(one.gun.quaternion);
    along(pulse.move, keys[0], keys[1], keys[2], keys[3], this.holder.position);
    this.holder.quaternion.slerpQuaternions(this.from, this.to, pulse.spin);
    this.holder.updateMatrix();
    // La mano de ese lado se lo lleva; la otra suelta enseguida.
    const support = hold.support;
    const right = one.side > 0;
    reach.lead = right ? 'Right' : 'Left';
    reach.leadWeight = pulse.lead * (right || one.long ? 1 : Math.min(1, pulse.move * 4));
    reach.helpWeight = right && !one.long ? 0 : pulse.help;
    const grip = reach.leadAt.set(0, 0, 0);
    const far = reach.helpAt.set(0, support?.[0] ?? 0, support?.[1] ?? 0);
    if (!right && one.long) {
      grip.copy(far).multiplyScalar(1 - pulse.slide);
      far.set(0, 0, 0);
    } else if (!right) far.set(0, 0, 0);
    for (const point of [grip, far]) root.localToWorld(point.applyMatrix4(this.holder.matrix));
    if (lean.strap > 0) {
      // Ya sin el arma, la otra mano tira de la correa.
      strapAt(one.side, far).applyMatrix4(chest.from).applyMatrix4(chest.node.matrixWorld);
      reach.helpWeight = lean.strap;
    }
    return reach;
  }
}

const holds = new Map<string, WeaponHold>();
/** Las medidas de agarre no cambian: se calculan una vez por arma. */
function holdOf(id: string): WeaponHold {
  let hold = holds.get(id);
  if (!hold) holds.set(id, hold = weaponHold(id));
  return hold;
}
