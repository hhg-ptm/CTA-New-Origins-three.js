import * as THREE from 'three';
import { floorOf, paintOf, pieceOf } from '../../estate/catalog';
import type { Placed } from '../../estate/decor';
import type { RoomLook } from '../../estate/listings';
import { CEILING_M, DOOR_TOP, RAIL_TOP, swingOf, WALL_M, type Hole, type Wall } from '../../estate/plan';
import { bakeMetricUv, type Materials } from '../../render/materials';
import { mergeStatic } from '../../render/merge';
import { buildPiece, cocinaAlta, espejoBano } from './pieces';
import type { Loft } from './loft';

/** Hasta dónde llega un muro cortado. */
const LOW_M = 0.9;
const SKIRT_M = 0.09;
const EPS = 1e-6;

/** Un muro entero, lo que queda de él cortado y lo que lleva colgado. */
interface Panel {
  wall: Wall;
  full: THREE.Group;
  low: THREE.Group;
  hung: THREE.Group;
  cut: boolean;
}
export type LookOf = (room: string) => RoomLook;

const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Una vivienda por dentro: muros que se cortan si estorban, suelos, puertas, ventanas y muebles. */
export class Interior {
  readonly root = new THREE.Group();
  private readonly panels: Panel[] = [];
  private readonly slabs = new THREE.Group();
  private readonly ceiling = new THREE.Group();
  private readonly stuff = new THREE.Group();
  private readonly above = new THREE.Group();
  /** Cada mueble, pieza a pieza para fundirlo con los demás y ya fundido para llevarlo suelto. */
  private readonly templates = new Map<string, THREE.Group>();
  /** Muebles sueltos, mientras se decora. */
  private readonly loose = new Map<Placed, THREE.Group>();
  private cuts = '';

  constructor(private readonly mats: Materials, readonly loft: Loft, private look: LookOf, items: readonly Placed[]) {
    this.root.name = `casa-${loft.listing.id}`;
    this.root.position.set(loft.x, loft.y, loft.z);
    this.root.rotation.y = loft.angle;
    this.root.add(this.slabs, this.ceiling, this.stuff, this.above);
    for (const wall of loft.shell.walls) {
      const panel: Panel = { wall, full: new THREE.Group(), low: new THREE.Group(), hung: new THREE.Group(), cut: false };
      panel.low.visible = false;
      this.panels.push(panel);
      this.root.add(panel.full, panel.low, panel.hung);
    }
    this.paint(look);
    this.furnish(items);
  }

  /** Levanta otra vez muros y suelos con sus acabados. */
  paint(look: LookOf): void {
    this.look = look;
    for (const g of [this.slabs, this.ceiling]) this.clear(g);
    for (const p of this.panels) {
      this.clear(p.full);
      this.clear(p.low);
      this.raise(p.full, p.wall, CEILING_M);
      if (!p.wall.rail) this.raise(p.low, p.wall, LOW_M);
      else this.raise(p.low, p.wall, CEILING_M);
    }
    const { mats } = this;
    for (const r of this.loft.shell.plan.rooms) {
      const { kind, color, tone } = floorOf(look(r.id).floor);
      const [w, d] = [r.x1 - r.x0, r.z1 - r.z0];
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), mats.flooring(kind, tone ?? color));
      slab.position.set(r.x0 + w / 2, -0.025, r.z0 + d / 2);
      slab.receiveShadow = true;
      this.slabs.add(slab);
      if (r.kind === 'terraza') continue;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mats.innerWall(0xf3f0e8));
      lid.position.set(r.x0 + w / 2, CEILING_M + 0.06, r.z0 + d / 2);
      lid.castShadow = true;
      this.ceiling.add(lid);
    }
    for (const g of [this.slabs, this.ceiling]) {
      bakeMetricUv(g);
      mergeStatic(g, mats.paintwork);
    }
    this.still();
  }

  /** Deja todos los muebles puestos y fundidos. */
  furnish(items: readonly Placed[]): void {
    this.loose.clear();
    this.clear(this.stuff);
    this.clear(this.above);
    for (const p of this.panels) this.clear(p.hung);
    this.fixtures();
    for (const item of items) this.holderOf(item).add(this.pieceAt(item, items, false));
    for (const g of [this.stuff, this.above, ...this.panels.map((p) => p.hung)]) mergeStatic(g, this.mats.paintwork);
    this.still();
  }

  /** Para decorar: cada mueble, por su lado. */
  loosen(items: readonly Placed[]): void {
    this.clear(this.stuff);
    this.clear(this.above);
    for (const p of this.panels) this.clear(p.hung);
    this.fixtures();
    for (const g of [this.stuff, ...this.panels.map((p) => p.hung)]) mergeStatic(g, this.mats.paintwork);
    this.loose.clear();
    for (const item of items) {
      const g = this.pieceAt(item, items);
      this.loose.set(item, g);
      this.holderOf(item).add(g);
    }
    this.still();
  }

  looseOf(item: Placed): THREE.Group | undefined {
    return this.loose.get(item);
  }

  /** Un mueble en su sitio, sin meterlo en la casa. */
  pieceAt(item: Placed, items: readonly Placed[], whole = true): THREE.Group {
    const g = this.copyOf(item, whole);
    g.position.set(item.x, this.loft.shell.liftOf(item, items.filter((o) => o !== item)), item.z);
    g.rotation.y = rad(item.turn);
    return g;
  }

  private copyOf({ piece, tint }: Pick<Placed, 'piece' | 'tint'>, whole: boolean): THREE.Group {
    const key = `${piece}:${tint}:${whole}`;
    let made = this.templates.get(key);
    if (!made) {
      this.templates.set(key, made = buildPiece(this.mats, piece, tint));
      if (whole) mergeStatic(made, this.mats.paintwork);
    }
    return made.clone();
  }

  private holderOf(item: Placed): THREE.Group {
    const { rest } = pieceOf(item.piece)!;
    if (rest === 'ceiling') return this.above;
    if (rest !== 'wall') return this.stuff;
    const face = this.loft.shell.faceOf(item);
    return face ? this.panels[face.wall ? this.loft.shell.walls.indexOf(face.wall) : 0]!.hung : this.stuff;
  }

  /** Lo que viene puesto, con sus altillos y espejos colgados del muro de detrás. */
  private fixtures(): void {
    const { shell } = this.loft;
    for (const item of shell.fixed) {
      this.stuff.add(this.pieceAt(item, [], false));
      const extra = item.piece.startsWith('cocina') ? cocinaAlta : item.piece.startsWith('lavabo') ? espejoBano : null;
      if (!extra) continue;
      const top = buildPiece(this.mats, item.piece, item.tint, extra);
      top.position.set(item.x, 0, item.z);
      top.rotation.y = rad(item.turn);
      const [bx, bz] = [item.x - Math.sin(rad(item.turn)) * 0.25, item.z - Math.cos(rad(item.turn)) * 0.25];
      const face = shell.faceNear(bx, bz, 0.5);
      (face ? this.panels[shell.walls.indexOf(face.wall)]!.hung : this.stuff).add(top);
    }
  }

  // ------------------------------------------------------------------ muros

  private raise(g: THREE.Group, wall: Wall, top: number): void {
    if (wall.rail) this.rail(g, wall);
    else this.masonry(g, wall, top);
    for (const o of g.children) if (o instanceof THREE.Mesh) {
      const clear = o.material === this.mats.pane;
      o.castShadow = !clear;
      o.receiveShadow = !clear;
    }
    bakeMetricUv(g);
    mergeStatic(g, this.mats.paintwork);
  }

  /** Hasta dónde llega cada punta, para que las esquinas casen sin pisarse. */
  private ends(wall: Wall): [number, number] {
    const { walls } = this.loft.shell;
    const h = WALL_M / 2;
    const end = (at: number, way: 1 | -1): number => {
      if (walls.some((o) => o !== wall && o.axis === wall.axis && Math.abs(o.at - wall.at) < EPS && Math.abs((way > 0 ? o.from : o.to) - at) < EPS)) return at;
      const across = walls.filter((o) => o.axis !== wall.axis && Math.abs(o.at - at) < EPS && wall.at > o.from - EPS && wall.at < o.to + EPS);
      if (across.length === 0) return at + way * (wall.axis === 'x' ? h : 0);
      if (wall.axis === 'z') return at - way * h;
      return across.some((o) => wall.at > o.from + EPS && wall.at < o.to - EPS) ? at - way * h : at + way * h;
    };
    return [end(wall.from, -1), end(wall.to, 1)];
  }

  /** Caja a lo largo de un muro: `s` corre con él y `t` lo cruza. */
  private slab(g: THREE.Group, { axis, at }: Wall, mat: THREE.Material, s0: number, s1: number, y0: number, y1: number, t0: number, t1: number): void {
    if (s1 - s0 < 0.004 || y1 - y0 < 0.004) return;
    const [s, y, t] = [(s0 + s1) / 2, (y0 + y1) / 2, at + (t0 + t1) / 2];
    // Aristas vivas: con cantos redondos se verían las juntas entre tramo y tramo.
    const [w, d] = axis === 'x' ? [s1 - s0, t1 - t0] : [t1 - t0, s1 - s0];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), mat);
    mesh.position.set(axis === 'x' ? s : t, y, axis === 'x' ? t : s);
    g.add(mesh);
  }

  private masonry(g: THREE.Group, wall: Wall, top: number): void {
    const { mats, loft } = this;
    const h = WALL_M / 2;
    const [from, to] = this.ends(wall);
    const faces = wall.sides.map((id) => (id === null || loft.shell.plan.rooms.find((r) => r.id === id)!.kind === 'terraza' ? mats.plasterTinted(loft.block.tint) : mats.innerWall(paintOf(this.look(id).paint).color)));
    const cap = mats.solid(0xddd6c8, 0.9);
    const white = mats.solid(0xf2efe7, 0.55);
    const cut = top < CEILING_M;
    const solid = (a: number, b: number, y0: number, y1: number): void => {
      const roof = Math.min(y1, top);
      if (y0 >= top) return;
      this.slab(g, wall, faces[0]!, a, b, y0, roof, -h, 0);
      this.slab(g, wall, faces[1]!, a, b, y0, roof, 0, h);
      if (cut && roof === top) this.slab(g, wall, cap, a, b, roof, roof + 0.012, -h, h);
      if (y0 === 0) for (const side of [0, 1] as const) if (wall.sides[side] !== null) this.slab(g, wall, white, Math.max(a, wall.from + h), Math.min(b, wall.to - h), 0, SKIRT_M, side === 0 ? -h - 0.012 : h, side === 0 ? -h : h + 0.012);
    };
    let at = from;
    for (const hole of wall.holes) {
      solid(at, hole.from, 0, CEILING_M);
      if (hole.sill > 0) solid(hole.from, hole.to, 0, hole.sill);
      solid(hole.from, hole.to, hole.top, CEILING_M);
      this.fill(g, wall, hole, top);
      at = hole.to;
    }
    solid(at, to, 0, CEILING_M);
  }

  /** Marcos, hojas y cristales de un hueco. */
  private fill(g: THREE.Group, wall: Wall, hole: Hole, top: number): void {
    const { mats } = this;
    const h = WALL_M / 2;
    const { from, to, sill, kind } = hole;
    const high = Math.min(hole.top, top);
    if (sill >= top) return;
    const whole = high === hole.top;
    const glazed = kind === 'window' || kind === 'glass';
    const rim = glazed ? mats.solid(0x3b3f44, 0.45, 0.3) : mats.solid(0xf2efe7, 0.5);
    const [deep, thick] = [glazed ? 0.04 : h + 0.016, glazed ? 0.05 : 0.07];
    if (kind === 'arch') return;
    // Cerco.
    if (glazed) for (const s of [from, to - thick]) this.slab(g, wall, rim, s, s + thick, sill, high, -deep, deep);
    else for (const s of [from - thick + 0.02, to - 0.02]) this.slab(g, wall, rim, s, s + thick, 0, high, -deep, deep);
    if (whole) this.slab(g, wall, rim, glazed ? from : from - thick + 0.02, glazed ? to : to + thick - 0.02, glazed ? high - thick : high - 0.02, glazed ? high : high + thick - 0.02, -deep, deep);
    if (kind === 'window') {
      this.slab(g, wall, rim, from, to, sill, sill + thick, -deep, deep);
      const n = Math.max(2, Math.round((to - from) / 1.1));
      for (let i = 1; i < n; i += 1) this.slab(g, wall, rim, from + ((to - from) * i) / n - 0.025, from + ((to - from) * i) / n + 0.025, sill, high, -0.03, 0.03);
      this.slab(g, wall, mats.pane, from + thick, to - thick, sill + thick, whole ? high - thick : high, -0.004, 0.004);
      // Alféizar por dentro.
      if (sill > 0.5) this.slab(g, wall, mats.solid(0xf2efe7, 0.5), from - 0.04, to + 0.04, sill - 0.03, sill, wall.sides[0] === null ? 0 : -h - 0.05, wall.sides[0] === null ? h + 0.05 : 0);
    } else if (kind === 'glass') {
      // Una hoja fija y la otra, corrida detrás.
      const mid = (from + to) / 2;
      for (const t of [-0.02, 0.02]) {
        this.slab(g, wall, rim, mid - 0.05, mid, 0.02, high, t - 0.012, t + 0.012);
        this.slab(g, wall, mats.pane, from + thick, mid - 0.05, 0.03, whole ? high - thick : high, t - 0.003, t + 0.003);
      }
    } else if (kind === 'entry') {
      const lift = this.loft.shell.plan.entry.lift === true;
      const leaf = lift ? mats.solid(0xaeb4b8, 0.28, 0.8) : mats.timber(0x6e4b30, 0.45);
      const mid = (from + to) / 2;
      if (lift) for (const [a, b] of [[from + 0.02, mid - 0.004], [mid + 0.004, to - 0.02]] as const) this.slab(g, wall, leaf, a, b, 0.01, whole ? high - 0.02 : high, -0.03, 0.03);
      else this.slab(g, wall, leaf, from + 0.02, to - 0.02, 0.01, whole ? high - 0.02 : high, -0.03, 0.03);
      if (lift && whole) this.slab(g, wall, mats.solid(0xffc060, 0.4), to + 0.16, to + 0.22, 1.1, 1.16, -h - 0.02, h + 0.02);
      if (!lift && whole) {
        for (const y of [0.25, 1.15]) this.slab(g, wall, mats.timber(0x5a3a26, 0.45), from + 0.16, to - 0.16, y, y + 0.7, -0.04, 0.04);
        this.slab(g, wall, mats.solid(0xb08d3c, 0.3, 0.8), to - 0.13, to - 0.09, 1, 1.12, -0.07, 0.07);
      }
    } else {
      const way = swingOf(this.loft.shell.plan, wall);
      const across = (a: number, b: number): [number, number] => (way > 0 ? [a, b] : [-b, -a]);
      const wide = to - from - 0.03;
      const [s, leaf] = [from + 0.02, mats.solid(0xefe9dc, 0.5)];
      this.slab(g, wall, leaf, s, s + 0.036, 0.01, whole ? DOOR_TOP - 0.02 : high, ...across(h, h + wide));
      if (whole) this.slab(g, wall, mats.solid(0xb9bdbf, 0.25, 0.8), s + 0.03, s + 0.08, 1, 1.025, ...across(h + wide - 0.16, h + wide - 0.05));
    }
  }

  /** Baranda de cristal con pasamanos. */
  private rail(g: THREE.Group, wall: Wall): void {
    const metal = this.mats.solid(0x3b3f44, 0.4, 0.6);
    const { from, to } = wall;
    this.slab(g, wall, this.mats.plasterTinted(this.loft.block.tint), from, to, -0.05, 0.14, -0.06, 0.06);
    this.slab(g, wall, metal, from, to, RAIL_TOP - 0.04, RAIL_TOP, -0.03, 0.03);
    const n = Math.max(1, Math.round((to - from) / 1.3));
    for (let i = 0; i <= n; i += 1) {
      const s = Math.min(to - 0.02, Math.max(from + 0.02, from + ((to - from) * i) / n));
      this.slab(g, wall, metal, s - 0.02, s + 0.02, 0.14, RAIL_TOP - 0.04, -0.02, 0.02);
    }
    this.slab(g, wall, this.mats.pane, from + 0.04, to - 0.04, 0.16, RAIL_TOP - 0.05, -0.004, 0.004);
  }

  // ------------------------------------------------------------------- vista

  /** A ras de suelo todo está entero. Devuelve si algo ha cambiado. */
  showSolid(): boolean {
    return this.set(() => false, true);
  }

  /** Desde arriba: se cortan los muros que quedan entre la cámara y quien mira. */
  cutaway(x: number, z: number, camera: THREE.Vector3): boolean {
    const me = this.loft.toPlan(x, z);
    const eye = this.loft.toPlan(camera.x, camera.z);
    const { w, d } = this.loft.shell.plan;
    const room = this.loft.roomAt(x, z)?.id;
    return this.set(({ axis, at, rail, sides }) => {
      if (rail) return false;
      const [mine, his, size] = axis === 'x' ? [me.z, eye.z, d] : [me.x, eye.x, w];
      const way = his > mine ? 1 : -1;
      // La fachada del fondo nunca tapa nada; la de delante, siempre.
      if (at < EPS) return way < 0;
      if (at > size - EPS) return way > 0;
      // Por dentro solo quedan en pie los de la habitación en la que se está: los demás taparían la casa.
      return !sides.includes(room ?? null) || (at - mine) * way > -0.1;
    }, false);
  }

  /** Si el muro se ve entero, y con él lo que tenga colgado. */
  readonly stands = (wall: Wall): boolean => !this.panels[this.loft.shell.walls.indexOf(wall)]?.cut;

  private set(cut: (wall: Wall) => boolean, whole: boolean): boolean {
    let code = whole ? '=' : '-';
    for (const p of this.panels) {
      p.cut = cut(p.wall);
      p.full.visible = !p.cut;
      p.low.visible = p.cut;
      p.hung.visible = !p.cut;
      code += p.cut ? '1' : '0';
    }
    this.ceiling.visible = whole;
    const changed = code !== this.cuts;
    this.cuts = code;
    return changed;
  }

  private clear(g: THREE.Group): void {
    for (const o of [...g.children]) {
      o.removeFromParent();
      // Las copias de un mueble comparten su geometría con la plantilla; lo fundido es de aquí.
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    }
  }

  private still(): void {
    this.root.traverse((o) => { o.matrixAutoUpdate = true; });
    this.root.updateMatrixWorld(true);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    for (const g of this.templates.values()) g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.templates.clear();
  }
}
