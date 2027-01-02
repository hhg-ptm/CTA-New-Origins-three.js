import * as THREE from 'three';
import { CEILING_M } from '../flats/plan';
import { pieceOf } from '../flats/catalog';
import { MOST, outlineOf, TURN_DEG, turned, WHY, type Placed, type Why } from '../flats/decor';
import type { Draft } from '../flats/flats';
import type { DecorateHooks, DecorateUi } from '../ui/decorate';
import type { HomeDesk } from './flat';

export interface DecorGame {
  camera(): THREE.Camera;
  /** Fija la cámara en un punto, desde arriba; `null` la suelta. */
  frame(at: THREE.Vector3 | null, covered: number): void;
  /** Hacia dónde son «arriba» y «derecha» en la pantalla, en el suelo. */
  axes(): { forward: THREE.Vector3; right: THREE.Vector3 };
  at(): { x: number; z: number };
  pay(amount: number, concept: string): boolean;
  earn(amount: number, concept: string): void;
  balance(): number;
  note(text: string): void;
  sound(what: 'pick' | 'drop' | 'no' | 'cash'): void;
}

/** Lo que se lleva en la mano. */
interface Carry {
  item: Placed;
  /** De dónde sale, si ya estaba puesto. */
  from: Placed | null;
  group: THREE.Group;
  plate: THREE.Mesh;
  why: Why | null;
  /** Dónde se comprobó por última vez. */
  asked: string;
}

const PAN_MS = 5.5;
const GOOD = 0x5fd08a;
const BAD = 0xe0523c;

/** La reforma: coger, llevar, girar y soltar muebles con el ratón, desde arriba. */
export class Decorating implements Pick<DecorateHooks, 'pick'> {
  private draft: Draft | null = null;
  private held: Carry | null = null;
  private chosen: Placed | null = null;
  private readonly focus = new THREE.Vector3();
  private readonly pointer = new THREE.Vector2();
  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly hit = new THREE.Vector3();
  private readonly plateMat = new THREE.MeshBasicMaterial({ color: GOOD, transparent: true, opacity: 0.45, depthWrite: false });
  private readonly markMat = new THREE.LineBasicMaterial({ color: 0xf3ecdd });
  private mark: THREE.LineLoop | null = null;
  private room: string | null = null;
  ui!: DecorateUi;

  constructor(private readonly home: HomeDesk, private readonly game: DecorGame) {}

  get open(): boolean {
    return this.draft !== null;
  }

  /** Punto al que se mira: manda en qué muros se cortan. */
  get at(): THREE.Vector3 | null {
    return this.draft ? this.focus : null;
  }

  start(): void {
    const { here, flats, interior } = this.home;
    const draft = here && flats.draft(here);
    if (!draft || !interior || this.draft) return;
    this.draft = draft;
    const me = this.game.at();
    this.focus.set(me.x, interior.loft.y + 0.4, me.z);
    this.room = null;
    this.warned = false;
    this.ui.show(draft);
    this.game.frame(this.focus, this.ui.covered);
    this.home.preview(draft);
  }

  // ------------------------------------------------------------- panel

  readonly hooks: DecorateHooks = {
    pick: (kind, swap) => this.pick(kind, swap),
    finish: (look, all) => {
      if (!this.draft || (!all && !this.room)) return;
      this.draft.finish(all ? null : this.room, look);
      this.home.preview(this.draft, true);
      this.changed();
    },
    light: (mood) => {
      this.draft?.light(mood);
      this.changed();
      if (this.draft) this.home.preview(this.draft);
    },
    recolour: (tint) => {
      const { draft, chosen } = this;
      if (!draft || !chosen) return;
      const at = draft.items.indexOf(chosen);
      if (this.tell(draft.swap(chosen, { piece: chosen.piece, tint }))) return;
      this.redraw();
      this.choose(draft.items[at] ?? null);
    },
    carry: () => { if (this.chosen) this.lift(this.chosen); },
    turn: () => this.spin(1),
    remove: () => this.remove(),
    undo: () => {
      this.putBack();
      if (!this.draft?.undo()) return;
      this.choose(null);
      this.home.preview(this.draft, true);
      this.changed();
    },
    confirm: () => this.confirm(),
    cancel: () => this.cancel(),
    sell: (kind) => {
      const { draft } = this;
      if (!draft || draft.dirty) return;
      const got = this.home.flats.sellPiece(kind);
      if (got === 0) return;
      this.game.earn(got, pieceOf(kind.piece)!.name);
      this.game.sound('cash');
      this.ui.say(`Vendido por ${got} €.`);
      this.ui.sync();
    },
    balance: () => this.game.balance(),
    room: () => this.draft?.listing.plan.rooms.find((r) => r.id === this.room) ?? null,
  };

  pick(kind: { piece: string; tint: number }, swap: boolean): void {
    const { draft, chosen } = this;
    if (!draft) return;
    this.putBack();
    if (swap && chosen) {
      const at = draft.items.indexOf(chosen);
      if (this.tell(draft.swap(chosen, kind))) return;
      this.game.sound('drop');
      this.redraw();
      this.choose(draft.items[at] ?? null);
      return;
    }
    if (draft.items.length >= MOST) {
      this.tell('muchos');
      return;
    }
    this.choose(null);
    const p = this.home.interior!.loft.toPlan(this.focus.x, this.focus.z);
    this.take({ ...kind, x: p.x, z: p.z, turn: 0 }, null);
  }

  private tell(why: Why | null): boolean {
    if (!why) return false;
    this.ui.say(WHY[why], true);
    this.game.sound('no');
    return true;
  }

  private changed(): void {
    this.warned = false;
    this.ui.sync();
  }

  private redraw(): void {
    if (this.draft) this.home.preview(this.draft);
    this.changed();
  }

  // ------------------------------------------------------- en la mano

  private take(item: Placed, from: Placed | null): void {
    const interior = this.home.interior!;
    const group = interior.pieceAt({ ...item, x: 0, z: 0, turn: 0 }, []);
    group.position.set(0, 0, 0);
    const carrier = new THREE.Group();
    carrier.add(group);
    if (from) {
      const angle = (-from.turn * Math.PI) / 180;
      for (const r of this.draft!.riders(from)) {
        const g = interior.pieceAt({ ...r, x: 0, z: 0, turn: 0 }, []);
        const [dx, dz] = [r.x - from.x, r.z - from.z];
        g.position.set(dx * Math.cos(angle) + dz * Math.sin(angle), pieceOf(from.piece)!.top ?? 0, -dx * Math.sin(angle) + dz * Math.cos(angle));
        g.rotation.y = ((r.turn - from.turn) * Math.PI) / 180;
        carrier.add(g);
        const own = interior.looseOf(r);
        if (own) own.visible = false;
      }
      const own = interior.looseOf(from);
      if (own) own.visible = false;
    }
    const { w, d } = pieceOf(item.piece)!;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.06, d + 0.06).rotateX(-Math.PI / 2), this.plateMat);
    plate.renderOrder = 4;
    interior.root.add(carrier, plate);
    this.held = { item, from, group: carrier, plate, why: null, asked: '' };
    this.game.sound('pick');
    this.aim();
  }

  private lift(item: Placed): void {
    this.choose(null);
    this.take({ ...item }, item);
  }

  /** Suelta lo que se lleva sin cambiar nada. */
  private putBack(): boolean {
    const { held, draft } = this;
    if (!held || !draft) return false;
    this.discard();
    if (held.from) {
      const { interior } = this.home;
      for (const o of [held.from, ...draft.riders(held.from)]) {
        const g = interior?.looseOf(o);
        if (g) g.visible = true;
      }
    }
    return true;
  }

  private discard(): void {
    const { held } = this;
    if (!held) return;
    held.group.removeFromParent();
    held.plate.removeFromParent();
    held.plate.geometry.dispose();
    this.held = null;
  }

  private drop(): void {
    const { held, draft } = this;
    if (!held || !draft) return;
    const { item, from } = held;
    const why = from ? draft.move(from, item) : draft.add({ ...item });
    if (this.tell(why)) return;
    const at = from ? draft.items.findIndex((o) => o.piece === item.piece && o.x === item.x && o.z === item.z && o.turn === item.turn) : draft.items.length - 1;
    this.discard();
    this.ui.hush();
    this.game.sound('drop');
    this.redraw();
    this.choose(draft.items[at] ?? null);
  }

  /** Lleva lo cogido a donde señala el ratón y lo pinta de verde o de rojo. */
  private aim(): void {
    const { held, draft } = this;
    const interior = this.home.interior;
    if (!held || !draft || !interior) return;
    const piece = pieceOf(held.item.piece)!;
    const { loft } = interior;
    // Lo de pared se señala a su altura; lo de encima de un mueble, a la de una mesa.
    const over = piece.rest === 'wall' ? (piece.hang ?? 0) + piece.h / 2 : piece.rest === 'top' ? draft.shell.liftOf(held.item, draft.items) || 0.6 : 0;
    this.ray.setFromCamera(this.pointer, this.game.camera());
    this.plane.constant = -(loft.y + over);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return;
    const p = loft.toPlan(this.hit.x, this.hit.z);
    const { w, d } = draft.listing.plan;
    const next = draft.shell.settle({ ...held.item, x: Math.min(w + 0.5, Math.max(-0.5, p.x)), z: Math.min(d + 0.5, Math.max(-0.5, p.z)) }, undefined, interior.stands);
    held.item = next;
    // En un muro cortado no se cuelga nada: no se vería lo que se compra.
    const bare = piece.rest === 'wall' && !draft.shell.faceNear(next.x, next.z, 0.3, interior.stands);
    const key = `${next.x}|${next.z}|${next.turn}|${bare}`;
    if (key !== held.asked) {
      held.asked = key;
      const riders = held.from ? draft.riders(held.from) : [];
      const rest = draft.items.filter((o) => o !== held.from && !riders.includes(o));
      held.why = bare ? 'pared' : draft.shell.refusal(next, rest) ?? (draft.shell.walkable([...rest, next]) ? null : 'paso');
      held.group.position.set(next.x, piece.rest === 'ceiling' ? CEILING_M - piece.h : draft.shell.liftOf(next, rest), next.z);
      held.group.rotation.y = (next.turn * Math.PI) / 180;
      held.plate.position.set(next.x, 0.03, next.z);
      held.plate.rotation.y = held.group.rotation.y;
      this.plateMat.color.set(held.why ? BAD : GOOD);
    }
  }

  // ----------------------------------------------------------- elegido

  private choose(item: Placed | null): void {
    this.chosen = item;
    this.ui.select(item);
    if (this.mark) {
      this.mark.removeFromParent();
      this.mark.geometry.dispose();
      this.mark = null;
    }
    const interior = this.home.interior;
    if (!item || !interior) return;
    const points = outlineOf(item, pieceOf(item.piece)!, 0.08).map((p) => new THREE.Vector3(p.x, 0.04, p.z));
    this.mark = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), this.markMat);
    interior.root.add(this.mark);
  }

  private spin(way: 1 | -1): void {
    const { held, chosen, draft } = this;
    if (!draft) return;
    if (held) {
      if (pieceOf(held.item.piece)!.rest !== 'wall') held.item = { ...held.item, turn: turned(held.item.turn + way * TURN_DEG) };
      this.aim();
      return;
    }
    if (!chosen) return;
    if (pieceOf(chosen.piece)!.rest === 'wall') {
      this.ui.say('Lo de pared mira siempre hacia fuera.');
      return;
    }
    const at = draft.items.indexOf(chosen);
    // Si no cabe con un toque, se busca el siguiente giro en el que sí.
    let first: Why | null = null;
    for (let i = 1; i < 360 / TURN_DEG; i += 1) {
      const why = draft.move(chosen, { x: chosen.x, z: chosen.z, turn: turned(chosen.turn + way * TURN_DEG * i) });
      first ??= why;
      if (why) continue;
      this.game.sound('drop');
      this.redraw();
      this.choose(draft.items[at] ?? null);
      return;
    }
    this.tell(first);
  }

  private remove(): void {
    const { draft } = this;
    const item = this.held?.from ?? this.chosen;
    if (this.held && !this.held.from) {
      this.discard();
      return;
    }
    if (!draft || !item) return;
    this.discard();
    draft.remove(item);
    this.choose(null);
    this.redraw();
    this.game.sound('pick');
  }

  // ------------------------------------------------------------ salir

  private confirm(): void {
    const { draft } = this;
    if (!draft) return;
    this.putBack();
    const why = draft.shell.faults(draft.items);
    if (this.tell(why)) return;
    const { cost } = draft;
    if (!this.home.flats.commit(draft, (n) => this.game.pay(n, 'Muebles y reforma'))) {
      this.ui.say('No te llega.', true);
      return;
    }
    this.game.sound(cost > 0 ? 'cash' : 'drop');
    this.leave();
    this.game.note(cost > 0 ? `Casa a tu gusto por ${cost.toLocaleString('es-ES')} €.` : 'Casa a tu gusto.');
  }

  /** Sale sin tocar nada. */
  cancel(): void {
    if (!this.draft) return;
    this.discard();
    this.leave();
  }

  private leave(): void {
    this.choose(null);
    this.draft = null;
    this.ui.close();
    this.game.frame(null, 0);
    this.home.refresh();
  }

  // ---------------------------------------------------------- entradas

  point(x: number, y: number): void {
    this.pointer.set((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2);
  }

  /** Clic en la casa: suelta lo que se lleva, o elige lo que haya debajo. Otro clic en lo elegido lo coge. */
  click(): void {
    if (!this.draft) return;
    if (this.held) {
      this.aim();
      this.drop();
      return;
    }
    const interior = this.home.interior!;
    this.ray.setFromCamera(this.pointer, this.game.camera());
    let best: { item: Placed; far: number } | null = null;
    for (const item of this.draft.items) {
      const g = interior.looseOf(item);
      if (!g || !shownUp(g)) continue;
      const hit = this.ray.intersectObject(g, true)[0];
      if (hit && (!best || hit.distance < best.far)) best = { item, far: hit.distance };
    }
    if (best && best.item === this.chosen) this.lift(best.item);
    else this.choose(best?.item ?? null);
  }

  /** Botón derecho: suelta sin más. */
  release(): void {
    if (!this.putBack()) this.choose(null);
  }

  key(code: string): void {
    if (code === 'Escape') {
      if (this.putBack()) return;
      if (this.chosen) this.choose(null);
      else if (this.draft?.dirty && !this.warned) {
        this.warned = true;
        this.ui.say('Tienes cambios sin confirmar. Pulsa Esc otra vez para dejarlos.', true);
        return;
      } else this.cancel();
      this.warned = false;
    } else if (code === 'KeyR') this.spin(1);
    else if (code === 'KeyE') this.spin(1);
    else if (code === 'KeyQ') this.spin(-1);
    else if (code === 'Delete' || code === 'Backspace') this.remove();
    else if (code === 'KeyZ') this.hooks.undo();
  }
  private warned = false;

  /** `pan`: lo que se pide con las teclas de andar. */
  update(dt: number, pan: { x: number; z: number }): void {
    const { draft } = this;
    const interior = this.home.interior;
    if (!draft) return;
    if (!interior) {
      // Lo han sacado de casa a la fuerza.
      this.draft = null;
      this.discard();
      this.ui.close();
      this.game.frame(null, 0);
      return;
    }
    this.ui.update(dt);
    const { forward, right } = this.game.axes();
    if (pan.x !== 0 || pan.z !== 0) {
      this.focus.addScaledVector(right, pan.x * PAN_MS * dt).addScaledVector(forward, pan.z * PAN_MS * dt);
      const p = interior.loft.toPlan(this.focus.x, this.focus.z);
      const { w, d } = draft.listing.plan;
      const q = interior.loft.toWorld(Math.min(w, Math.max(0, p.x)), Math.min(d, Math.max(0, p.z)));
      this.focus.x = q.x;
      this.focus.z = q.z;
    }
    const at = interior.loft.toPlan(this.focus.x, this.focus.z);
    const room = draft.roomAt(at.x, at.z);
    if (room !== this.room) {
      this.room = room;
      this.ui.roomChanged();
    }
    this.aim();
  }
}

/** ¿Se está dibujando? Lo colgado de un muro cortado no se puede coger. */
function shownUp(o: THREE.Object3D): boolean {
  for (let at: THREE.Object3D | null = o; at; at = at.parent) if (!at.visible) return false;
  return true;
}
