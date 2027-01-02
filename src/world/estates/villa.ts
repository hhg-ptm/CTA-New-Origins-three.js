import * as THREE from 'three';
import { FLOOR_M, SLAB_THICK, WALL_THICK } from '../../config';
import { segmentHitsPrism, type Vec2 } from '../../core/geom';
import { mergeStatic, mergeStaticSteps } from '../../render/merge';
import { bakeMetricUv, type Materials } from '../../render/materials';
import { Building, FACE, INNER_AJAR, JAMB, localToWorld, SKIN, subtractRect, worldToLocal, type FloorGroup, type Opening, type Run } from '../building';
import { DOOR_H, footprint, roomAt, type FloorKind, type SpotKind, type VillaPlan, type VillaRoom, type VillaSpot } from './plan';

/** Desde dónde se empieza a montar por dentro la casa de la que se tiene llave. */
const AHEAD_M = 26;
/** Un ático se empieza antes: se llega a él por el portal, que queda a un lado. */
const LOFT_AHEAD_M = 38;
/** Barandilla de la terraza: alto del cristal y hasta dónde no se puede saltar. */
const RAIL = { high: 1.2, block: 3, from: 0.45 } as const;
/** A esta distancia de la corredera del jardín se abre. */
const SLIDE_M = 1.7;
/** Cristal de la casa cerrada: refleja y no enseña que dentro no hay nada. */
const DARK_GLASS = { color: 0x24343c, rough: 0.07, metal: 0.55 } as const;

const FLOORS: Readonly<Record<FloorKind, (mats: Materials) => THREE.Material>> = {
  oak: (mats) => mats.timber(0xa9855c, 0.42),
  stone: (mats) => mats.solid(0xcfcac0, 0.24),
  tile: (mats) => mats.solid(0x8d9896, 0.3),
  carpet: (mats) => mats.cloth(0xb9b1a2),
};

/** Un sitio de la casa, ya en el mundo. */
export interface Spot {
  kind: SpotKind;
  floor: number;
  /** Donde se pone de pie. */
  stand: Vec2;
  /** Lo que se usa. */
  at: Vec2 & { y: number };
  /** Hacia dónde se queda mirando. */
  face: number;
  /** Medidas de la pantalla o de la cabina, si no son las de siempre. */
  size?: { w: number; h: number; d: number };
}

/**
 * Casa de lujo: muros lisos, cristaleras hasta el suelo y cubierta plana, con el interior del plano. Por fuera, hasta
 * que se monta, el cristal es oscuro; montada y siendo de uno, se ve por dentro desde el jardín.
 */
export class Villa extends Building {
  /** Se está haciendo la cáscara: el cristal no deja ver. */
  private declare sealing: boolean;
  private declare slider: THREE.Group | null;
  private declare slid: number;
  /** El interior, a medio montar. */
  private declare work: Generator<void, void, void> | null;
  private declare places: Spot[] | undefined;

  private get plan(): VillaPlan {
    return this.def.villa!;
  }

  /** Planta en la que se vive; 0 salvo en un ático. */
  private get level(): number {
    return this.plan.level ?? 0;
  }

  /** Donde empieza la casa y acaba la terraza. */
  private get back(): number {
    return this.Z0 + (this.plan.deck ?? 0);
  }

  override openAir(wx: number, wz: number): boolean {
    return this.plan.deck !== undefined && this.contains(wx, wz) && worldToLocal(this.def, wx, wz).z < this.back;
  }

  override get lift(): Building['lift'] {
    const spot = this.spots.find((s) => s.kind === 'lift');
    return spot ? { at: spot.at, stand: spot.stand, face: spot.face, floor: spot.floor } : null;
  }

  override blocksLens(wx: number, wz: number, radius: number, y: number): boolean {
    return this.openAir(wx, wz) ? this.collide(wx, wz, radius, this.level, y - 0.1) : super.blocksLens(wx, wz, radius, y);
  }

  /** El cristal de la barandilla no para una bala. */
  override paneAt(wx: number, wz: number, floor: number, y: number): boolean {
    return super.paneAt(wx, wz, floor, y) || (this.plan.deck !== undefined && floor === this.level && this.openAir(wx, wz) && this.collide(wx, wz, 0.05, floor, this.baseY + floor * FLOOR_M + 2.6));
  }

  /** Un ático va con su bloque: si se quita uno para ver lo de detrás, se quita el otro. */
  override hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    const { host } = this.def;
    return host ? segmentHitsPrism(from, camera, host.poly, host.y1) || super.hides(from, camera) : super.hides(from, camera);
  }

  // ---------------------------------------------------------------- consulta

  /** Sitios en los que se puede hacer algo. */
  get spots(): readonly Spot[] {
    return this.places ??= this.plan.spots.map((s: VillaSpot): Spot => ({
      kind: s.kind, floor: s.floor, stand: localToWorld(this.def, this.X0 + s.x, this.Z0 + s.z),
      at: { ...localToWorld(this.def, this.X0 + s.at.x, this.Z0 + s.at.z), y: this.baseY + s.floor * FLOOR_M + (s.floor > 0 ? 0.04 : 0) + s.at.y },
      face: (this.def.angle ?? 0) + (s.face * Math.PI) / 2,
    }));
  }

  /** Centro de la corredera, `out` metros hacia el jardín. */
  patio(out: number): Vec2 {
    const { a, b } = this.plan.slide;
    return localToWorld(this.def, this.X0 + (a + b) / 2, this.back - out);
  }

  override doorBlocks(wx: number, wz: number, radius: number): boolean {
    if (super.doorBlocks(wx, wz, radius)) return true;
    if (this.slid > 0.5) return false;
    const { x, z } = worldToLocal(this.def, wx, wz);
    const { a, b } = this.plan.slide;
    return x > this.X0 + a - radius && x < this.X0 + b + radius && Math.abs(z - this.back) < radius + 0.05;
  }

  // ------------------------------------------------------------------ montaje

  protected override buildShell(): void {
    this.sealing = true;
    this.slider = null;
    this.slid = 0;
    this.work = null;
    super.buildShell();
    this.sealing = false;
  }

  override attend(dt: number, player: (Vec2 & { floor: number }) | null, people: readonly (Vec2 & { floor: number; active: boolean })[], moved: (at: Vec2, open: boolean) => void): void {
    const away = player ? Math.hypot(player.x - this.door.x, player.z - this.door.z) : Infinity;
    const ahead = this.def.host ? LOFT_AHEAD_M : AHEAD_M;
    // A trozos, uno por fotograma, para que al llegar esté hecha y no se note.
    if (!this.loaded && !this.locked && away < ahead) {
      this.work ??= this.loading();
      if (this.work.next().done) this.work = null;
    } else if (this.work && away > ahead * 1.5) this.work = null;
    if (!this.slider) return;
    const middle = this.patio(0);
    const near = (p: Vec2 & { floor: number }): boolean => p.floor === this.level && Math.hypot(p.x - middle.x, p.z - middle.z) < SLIDE_M;
    const open = (player !== null && near(player) && (!this.locked || this.contains(player.x, player.z))) || people.some((p) => p.active && near(p));
    if (this.slid === Number(open)) return;
    if (this.slid === Number(!open)) moved(middle, open);
    this.slid = THREE.MathUtils.clamp(this.slid + (open ? 1 : -1) * dt * 2.4, 0, 1);
    this.pose();
  }

  private pose(): void {
    const { a, b } = this.plan.slide;
    const eased = this.slid * this.slid * (3 - 2 * this.slid);
    this.slider!.position.x = this.X0 + (a + b) / 2 + eased * (b - a - 0.12);
    this.slider!.updateMatrix();
    this.slider!.updateMatrixWorld(true);
  }

  override load(): void {
    if (this.loaded) return;
    this.work ??= this.loading();
    while (!this.work.next().done);
    this.work = null;
  }

  private *loading(): Generator<void, void, void> {
    const paint = this.mats.paintwork;
    const stage = new THREE.Group();
    const floors = this.blankFloors();
    for (const [floor, entry] of floors.entries()) {
      stage.add(entry.group);
      if (floor < this.level) continue;
      for (const run of this.runsFor(floor)) {
        this.addRun(entry, run, floor * FLOOR_M);
        yield;
      }
      this.buildSlab(entry, floor);
      this.buildStairs(entry, floor);
      this.buildCeiling(entry, floor);
      yield;
      for (const piece of this.plan.pieces(floor)) {
        const g = new THREE.Group();
        piece.make(g, this.mats);
        g.position.set(this.X0 + piece.x, floor * FLOOR_M + (floor > 0 ? 0.04 : 0) + (piece.y ?? 0), this.Z0 + piece.z);
        g.rotation.y = (piece.turn * Math.PI) / 2;
        g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
        // Lo colgado se corta con su muro.
        const wall = piece.y === undefined ? null : this.behind(entry, g.position);
        (wall ?? entry.furniture).add(g);
        if (wall) g.position.sub(wall.position);
        bakeMetricUv(g);
        yield;
      }
    }
    for (const entry of floors) {
      for (const piece of entry.pieces) if (!(piece.object instanceof THREE.Mesh)) {
        bakeMetricUv(piece.object);
        mergeStatic(piece.object, paint);
      }
      yield;
      yield* mergeStaticSteps(entry.furniture, paint);
      yield;
      const keep = new Set<THREE.Object3D>([entry.furniture, ...entry.pieces.map((p) => p.object)]);
      for (const o of entry.group.children) if (!keep.has(o)) bakeMetricUv(o);
      yield* mergeStaticSteps(entry.group, paint, keep);
      entry.group.visible = false;
      entry.group.traverse((o) => { if (o instanceof THREE.Mesh && o.material === this.mats.pane) o.castShadow = false; });
      yield;
    }
    const slider = this.leafOfGlass();
    for (const o of [...floors.map((f) => f.group), slider]) {
      this.root.add(o);
      o.updateMatrixWorld(true);
      o.traverse((node) => { node.matrixAutoUpdate = false; });
    }
    this.floors = floors;
    this.slider = slider;
    this.slid = 0;
    this.pose();
    this.loaded = true;
    this.showSolid();
  }

  /** El paño de tabique o de fachada que queda detrás de algo colgado. */
  private behind(entry: FloorGroup, { x, z }: Vec2): THREE.Object3D | null {
    const off = (p: FloorGroup['pieces'][number]): number => Math.hypot(p.at.x - x, p.at.z - z);
    const near = entry.pieces.filter((p) => (p.half > 0 ? Math.abs(p.at.x - x) < 0.4 && Math.abs(p.at.z - z) < p.half + 0.1 : Math.abs(p.at.z - z) < 0.4)).sort((a, b) => off(a) - off(b))[0];
    return near?.object ?? null;
  }

  override unload(): void {
    this.work = null;
    if (!this.loaded) return;
    this.slider?.traverse((node) => { if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose(); });
    this.slider?.removeFromParent();
    this.slider = null;
    super.unload();
  }

  // --------------------------------------------------------------------- vista

  /** Montada, la casa se ve tal cual es, con sus cristales: la cáscara sobra. */
  private reveal(): void {
    if (!this.loaded || !this.closed.visible) return;
    this.closed.visible = false;
    for (const entry of this.floors) {
      entry.group.visible = true;
      for (const piece of entry.pieces) piece.object.visible = true;
    }
  }

  override showSolid(): void {
    super.showSolid();
    this.reveal();
    if (this.slider) this.slider.visible = true;
  }

  protected override cutaway(inside: boolean, floor: number, eye: THREE.Vector3, camera: THREE.Vector3, ghost: boolean): number {
    const cuts = super.cutaway(inside, floor, eye, camera, ghost);
    if (!ghost && !inside) this.reveal();
    if (this.slider) this.slider.visible = !ghost && (!inside || this.floors[this.level]!.pieces.every((p) => p.out === null || p.out.z !== -1 || p.object.visible));
    return cuts;
  }

  override updateCutaway(inside: boolean, floor: number, eye: THREE.Vector3, camera: THREE.Vector3, ghost = false): number {
    const cuts = super.updateCutaway(inside, floor, eye, camera, ghost);
    if (this.leaf && !inside && !ghost) this.leaf.pivot.visible = true;
    return cuts;
  }

  // --------------------------------------------------------------------- muros

  protected override runsFor(floor: number): Run[] {
    return this.plan.walls(floor).map((w): Run => {
      const [along, across] = w.axis === 'x' ? [this.X0, this.Z0] : [this.Z0, this.X0];
      return { axis: w.axis, fixed: across + w.at, from: along + w.from, to: along + w.to, inner: w.inner, openings: w.holes.map((h) => ({ ...h, a: along + h.a, b: along + h.b })) };
    });
  }

  protected override partitions(floor: number): Run[] {
    return this.runsFor(floor).filter((run) => run.inner);
  }

  protected override seams(run: Run, floor: number): number[] {
    return this.partitions(floor).filter((o) => o.axis !== run.axis && run.fixed > o.from - 0.2 && run.fixed < o.to + 0.2).map((o) => o.fixed);
  }

  /** Lo que estorba de los muebles. */
  protected override *furnishing(_: THREE.Group | null, floor: number): Generator<void, THREE.Object3D[], void> {
    this.furnitureColliders[floor] = this.plan.pieces(floor).filter((p) => p.top !== undefined).map((p) => {
      const r = footprint(p);
      return { x0: this.X0 + r.x0, x1: this.X0 + r.x1, z0: this.Z0 + r.z0, z1: this.Z0 + r.z1, top: p.top! };
    });
    if (this.plan.deck && floor === this.level) {
      const { X0, X1, Z0, back } = this;
      const edge = { top: RAIL.block };
      this.furnitureColliders[floor]!.push({ x0: X0, x1: X1, z0: Z0, z1: Z0 + 0.12, ...edge }, { x0: X0, x1: X0 + 0.12, z0: Z0, z1: back, ...edge }, { x0: X1 - 0.12, x1: X1, z0: Z0, z1: back, ...edge });
    }
    this.missed[floor] = [];
    return [];
  }

  /** La habitación de ese lado del muro. */
  private beside(run: Run, mid: number, side: number, floor: number): VillaRoom | undefined {
    const [x, z] = run.axis === 'x' ? [mid, run.fixed + side * 0.25] : [run.fixed + side * 0.25, mid];
    return roomAt(this.plan.rooms(floor), x - this.X0, z - this.Z0);
  }

  protected override wallSection(parent: THREE.Group, run: Run, a: number, b: number, y0: number, y1: number, base: number): void {
    const { mats } = this;
    const { look } = this.plan;
    const floor = Math.round(base / FLOOR_M);
    const h = y1 - y0;
    const box = (mat: THREE.Material, from: number, to: number, across: number, thick: number, cy = y0 + h / 2, height = h): void => {
      const len = to - from;
      const mesh = new THREE.Mesh(run.axis === 'x' ? new THREE.BoxGeometry(len, height, thick) : new THREE.BoxGeometry(thick, height, len), mat);
      if (run.axis === 'x') mesh.position.set(from + len / 2, cy, run.fixed + across);
      else mesh.position.set(run.fixed + across, cy, from + len / 2);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    };
    const low = Math.abs(y0 - base) < 1e-3;
    const skirting = mats.solid(0xf1efe9, 0.5);
    const paint = (side: number): THREE.Material => mats.innerWall(this.beside(run, (a + b) / 2, side, floor)?.wall ?? 0xe9e5dc);
    if (run.inner) {
      for (const s of [-1, 1]) {
        box(paint(s), a, b, (s * WALL_THICK) / 4, WALL_THICK / 2);
        if (low) box(skirting, a, b, s * (WALL_THICK / 2 + 0.006), 0.014, base + 0.045, 0.09);
      }
      return;
    }
    const side = this.outward(run);
    const grow = (k: number): [number, number] => [Math.abs(a - run.from) < 1e-3 ? a - k : a, Math.abs(b - run.to) < 1e-3 ? b + k : b];
    const [ia, ib] = grow(run.axis === 'x' ? WALL_THICK / 2 : -WALL_THICK / 2);
    box(paint(-side), ia, ib, 0, WALL_THICK);
    if (low) box(skirting, a, b, -side * (WALL_THICK / 2 + 0.006), 0.014, base + 0.045, 0.09);
    const [oa, ob] = grow(run.axis === 'x' ? FACE : WALL_THICK / 2);
    // Abajo, de piedra en la fachada de la calle; lo demás, liso.
    const clad = run.axis === 'x' && side > 0 && floor === 0;
    box(clad ? mats.solid(look.clad, 0.7) : mats.plasterTinted(look.wall), oa, ob, side * (WALL_THICK / 2 + SKIN / 2), SKIN);
    // Llaga fina entre plantas.
    if (y1 > base + FLOOR_M - 0.01 && floor < this.def.floors - 1) box(mats.solid(look.frame, 0.45, 0.3), oa, ob, side * (FACE + 0.004), 0.012, y1 - 0.02, 0.025);
  }

  protected override addDressing(entry: FloorGroup, run: Run, opening: Opening, base: number): void {
    const { mats } = this;
    const { look } = this.plan;
    const len = opening.b - opening.a;
    const h = opening.y1 - opening.y0;
    const mid = opening.y0 + h / 2;
    const side = run.inner ? 1 : this.outward(run);
    const group = new THREE.Group();
    const at = (opening.a + opening.b) / 2;
    group.position.set(run.axis === 'x' ? at : run.fixed, base, run.axis === 'x' ? run.fixed : at);
    const frame = mats.solid(look.frame, 0.42, 0.45);
    const bar = (mat: THREE.Material, off: number, y: number, w: number, height: number, depth: number, out: number, parent: THREE.Object3D = group): THREE.Mesh => {
      const mesh = new THREE.Mesh(run.axis === 'x' ? new THREE.BoxGeometry(w, height, depth) : new THREE.BoxGeometry(depth, height, w), mat);
      if (run.axis === 'x') mesh.position.set(off, y, side * out);
      else mesh.position.set(side * out, y, off);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const glass = this.sealing ? mats.solid(DARK_GLASS.color, DARK_GLASS.rough, DARK_GLASS.metal) : mats.pane;
    /** Cerco de aluminio, con un montante cada dos metros largos. */
    const glazed = (): void => {
      const n = Math.max(1, Math.round(len / 1.9));
      for (const s of [-1, 1]) bar(frame, 0, mid + s * (h / 2 - 0.025), len, 0.05, 0.09, 0.06);
      for (let i = 0; i <= n; i += 1) bar(frame, -len / 2 + 0.025 + ((len - 0.05) * i) / n, mid, 0.05, h, 0.09, 0.06);
      bar(glass, 0, mid, len - 0.06, h - 0.06, 0.014, 0.06).castShadow = false;
      // Mochetas del hueco y vierteaguas.
      for (const s of [-1, 1]) bar(frame, s * (len / 2 - 0.006), mid, 0.012, h, SKIN, WALL_THICK / 2 + SKIN / 2);
      bar(frame, 0, opening.y1 - 0.006, len, 0.012, SKIN, WALL_THICK / 2 + SKIN / 2);
      bar(mats.solid(0xd8d4ca, 0.5), 0, opening.y0 - 0.01, len, 0.03, 0.3, 0.14);
    };
    let leaf: THREE.Group | null = null;
    if (opening.kind === 'window') glazed();
    else if (opening.style === 'slide') {
      bar(frame, 0, opening.y1 + 0.02, len, 0.05, 0.12, 0.04);
      for (const s of [-1, 1]) bar(frame, s * (len / 2 - 0.025), h / 2, 0.05, h, 0.12, 0.04);
      bar(mats.solid(0x8d9296, 0.35, 0.7), 0, 0.006, len, 0.012, 0.16, 0.04);
      if (this.sealing) bar(glass, 0, h / 2, len - 0.06, h, 0.014, 0.04).castShadow = false;
    } else {
      const wood = mats.timber(run.inner ? 0xcdbfa9 : look.leaf, 0.5);
      const trim = run.inner ? mats.solid(0xf1efe9, 0.45) : frame;
      const deep = run.inner ? WALL_THICK + 0.04 : WALL_THICK + 0.06;
      for (const s of [-1, 1]) bar(trim, s * (len / 2 - JAMB / 2), h / 2, JAMB, h, deep, 0);
      bar(trim, 0, h - JAMB / 2, len, JAMB, deep, 0);
      if (opening.style !== 'gap') {
        const wide = len - JAMB * 2;
        const tall = h - JAMB - 0.01;
        const pivot = new THREE.Group();
        if (run.axis === 'x') pivot.position.x = -len / 2 + JAMB;
        else pivot.position.z = -len / 2 + JAMB;
        const steel = mats.solid(0xb9bec0, 0.25, 0.85);
        bar(wood, wide / 2, tall / 2 + 0.005, wide, tall, 0.045, 0.03, pivot);
        if (run.inner) {
          pivot.rotation.y = INNER_AJAR * (run.axis === 'x' ? -1 : 1);
          for (const y of [0.7, 1.4]) bar(trim, wide / 2, y, wide, 0.012, 0.05, 0.03, pivot);
          for (const s of [-1, 1]) bar(steel, wide - 0.13, 1.02, 0.13, 0.022, 0.022, 0.03 + s * 0.055, pivot);
        } else {
          // Hoja de madera lisa con tirador de barra y un vidrio a lo largo.
          for (let i = 1; i < 5; i += 1) bar(frame, (wide * i) / 5, tall / 2, 0.01, tall, 0.05, 0.03, pivot);
          bar(steel, wide - 0.12, 1.1, 0.035, 1.3, 0.035, 0.1, pivot);
          for (const y of [0.55, 1.65]) bar(steel, wide - 0.12, y, 0.025, 0.025, 0.08, 0.07, pivot);
          bar(steel, wide - 0.12, 1.02, 0.05, 0.09, 0.07, 0.03, pivot);
          leaf = pivot;
        }
        if (!leaf) group.add(pivot);
      }
      if (!run.inner) bar(mats.solid(0xd8d4ca, 0.5), 0, 0.01, len, 0.05, 0.5, FACE - 0.05);
    }
    entry.group.add(group);
    entry.pieces.push({ object: group, ...this.facing(run, opening.a, opening.b), half: 0, cut: false });
    if (leaf && this.leaf) this.leaf.piece = group;
    else if (leaf) {
      leaf.position.add(group.position);
      this.root.add(leaf);
      this.leaf = { pivot: leaf, piece: group, open: 0 };
    }
  }

  /** La hoja que corre: por dentro de la cristalera de al lado. */
  private leafOfGlass(): THREE.Group {
    const { a, b } = this.plan.slide;
    const [w, h] = [b - a - 0.08, DOOR_H];
    const g = new THREE.Group();
    const frame = this.mats.solid(this.plan.look.frame, 0.42, 0.45);
    const bar = (mat: THREE.Material, x: number, y: number, bw: number, bh: number, bd: number, z = 0): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    for (const s of [-1, 1]) {
      bar(frame, s * (w / 2 - 0.03), h / 2, 0.06, h, 0.04);
      bar(frame, 0, h / 2 + s * (h / 2 - 0.03), w, 0.06, 0.04);
    }
    bar(this.mats.pane, 0, h / 2, w - 0.1, h - 0.1, 0.012).castShadow = false;
    bar(this.mats.solid(0xb9bec0, 0.25, 0.85), -w / 2 + 0.1, 1.05, 0.03, 0.4, 0.09);
    bakeMetricUv(g);
    mergeStatic(g, this.mats.paintwork);
    g.position.set(0, this.level > 0 ? this.level * FLOOR_M + 0.04 : 0, this.back + 0.02);
    return g;
  }

  // -------------------------------------------------------- forjados y cubierta

  private plate(parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = h > 0.05;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  protected override buildSlab(entry: FloorGroup, floor: number): void {
    const { mats } = this;
    const stair = this.stairs[floor - 1] ?? null;
    if (this.level > 0 && floor < this.level) {
      if (this.sealing && floor === 0) this.buildSlab(entry, this.level);
      return;
    }
    const base = floor * FLOOR_M;
    if (floor === 0) this.plate(entry.group, mats.surface('concrete'), this.def.w, 0.08, this.def.d, (this.X0 + this.X1) / 2, -0.045, (this.Z0 + this.Z1) / 2);
    else for (const r of subtractRect(this.X0, this.X1, this.Z0, this.Z1, stair)) this.plate(entry.group, mats.surface('concrete'), r.x1 - r.x0, SLAB_THICK, r.z1 - r.z0, (r.x0 + r.x1) / 2, base - SLAB_THICK / 2, (r.z0 + r.z1) / 2);
    const top = floor > 0 ? base + 0.04 : 0;
    if (this.plan.deck && floor === this.level) this.buildRail(entry, top);
    for (const room of this.plan.rooms(floor)) {
      // Cerrada solo se ve la terraza.
      if (this.sealing && !(this.plan.deck && room.z0 === 0)) continue;
      const [x0, x1, z0, z1] = [this.X0 + room.x0, this.X0 + room.x1, this.Z0 + room.z0, this.Z0 + room.z1];
      const hole = stair && stair.x0 < x1 && stair.x1 > x0 ? { x0: Math.max(stair.x0, x0 + 0.02), x1: Math.min(stair.x1, x1 - 0.02), z0: Math.max(stair.z0, z0 + 0.02), z1: Math.min(stair.z1, z1 - 0.02) } : null;
      for (const r of subtractRect(x0, x1, z0, z1, hole)) this.pave(entry.group, room.floor, r.x0, r.x1, r.z0, r.z1, top);
    }
  }

  /** Barandilla de cristal con pasamanos, en los tres lados de la terraza. */
  private buildRail(entry: FloorGroup, top: number): void {
    const { mats, X0, X1, Z0, back } = this;
    const steel = mats.solid(this.plan.look.frame, 0.42, 0.45);
    const tall = RAIL.high - RAIL.from;
    const sides = [[X0 + 0.06, Z0 + 0.06, X1 - 0.06, Z0 + 0.06], [X0 + 0.06, Z0 + 0.06, X0 + 0.06, back - 0.1], [X1 - 0.06, Z0 + 0.06, X1 - 0.06, back - 0.1]] as const;
    for (const [ax, az, bx, bz] of sides) {
      const [lx, lz] = [bx - ax, bz - az];
      const [cx, cz] = [(ax + bx) / 2, (az + bz) / 2];
      this.plate(entry.group, mats.plasterTinted(this.plan.look.wall), lx || 0.12, RAIL.from, lz || 0.12, cx, top + RAIL.from / 2, cz);
      this.plate(entry.group, mats.pane, lx || 0.014, tall, lz || 0.014, cx, top + RAIL.from + tall / 2, cz).castShadow = false;
      this.plate(entry.group, steel, lx || 0.05, 0.04, lz || 0.05, cx, top + RAIL.high, cz);
      const posts = Math.round((lx + lz) / 1.5);
      for (let i = 0; i <= posts; i += 1) this.plate(entry.group, steel, 0.03, tall, 0.03, ax + (lx * i) / posts, top + RAIL.from + tall / 2, az + (lz * i) / posts);
    }
  }

  protected override buildCeiling(entry: FloorGroup, floor: number): void {
    if (!this.plan.deck) {
      super.buildCeiling(entry, floor);
      return;
    }
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(this.def.w, this.Z1 - this.back).rotateX(Math.PI / 2), this.mats.surface('plasterInner'));
    ceiling.position.set((this.X0 + this.X1) / 2, (floor + 1) * FLOOR_M - SLAB_THICK - 0.012, (this.back + this.Z1) / 2);
    entry.group.add(ceiling);
  }

  /** Solado de una habitación: tabla larga, losa grande o moqueta. */
  private pave(parent: THREE.Object3D, kind: FloorKind, x0: number, x1: number, z0: number, z1: number, top: number): void {
    const mat = FLOORS[kind](this.mats);
    this.plate(parent, mat, x1 - x0, 0.04, z1 - z0, (x0 + x1) / 2, top - 0.02, (z0 + z1) / 2);
    if (kind === 'carpet') return;
    const joint = this.mats.solid(kind === 'oak' ? 0x7c5f40 : 0xa39e94, 0.6);
    const [u, v] = kind === 'oak' ? [0.22, 0] : kind === 'stone' ? [1.2, 1.2] : [0.6, 0.6];
    for (let x = Math.ceil((x0 - this.X0) / u) * u + this.X0; x < x1 - 0.02; x += u) this.plate(parent, joint, 0.006, 0.002, z1 - z0, x, top + 0.0006, (z0 + z1) / 2);
    if (v) for (let z = Math.ceil((z0 - this.Z0) / v) * v + this.Z0; z < z1 - 0.02; z += v) this.plate(parent, joint, x1 - x0, 0.002, 0.006, (x0 + x1) / 2, top + 0.0006, z);
  }

  /** Escalera volada: huellas de roble, costado de cristal y pasamanos fino. */
  protected override buildStairs(entry: FloorGroup, floor: number): void {
    const { mats } = this;
    const steel = mats.solid(this.plan.look.frame, 0.42, 0.45);
    const s = this.stairs[floor];
    const arrival = this.stairs[floor - 1];
    if (arrival) {
      // Antepecho del hueco, abierto por donde se llega.
      const y = floor * FLOOR_M;
      const x = arrival.open > 0 ? arrival.x1 + 0.03 : arrival.x0 - 0.03;
      const long = arrival.z1 - arrival.z0;
      for (const [w, d, px, pz] of [[0.014, long, x, arrival.z0 + long / 2], [arrival.x1 - arrival.x0, 0.014, (arrival.x0 + arrival.x1) / 2, arrival.z1 + 0.03]] as const) {
        this.plate(entry.group, mats.pane, w, 0.9, d, px, y + 0.5, pz).castShadow = false;
        this.plate(entry.group, steel, Math.max(w, 0.04), 0.04, Math.max(d, 0.04), px, y + 0.97, pz);
      }
    }
    if (!s) return;
    const steps = 13;
    const [going, rise] = [(s.z1 - s.z0) / steps, FLOOR_M / steps];
    const base = floor * FLOOR_M;
    const cx = (s.x0 + s.x1) / 2;
    for (let i = 0; i < steps; i += 1) {
      const z = s.z1 - (i + 0.5) * going;
      const top = base + (i + 1) * rise;
      this.plate(entry.group, mats.timber(0xa9855c, 0.42), s.x1 - s.x0, 0.07, going + 0.05, cx, top - 0.035, z);
      if (i % 2 === 0) this.plate(entry.group, steel, 0.02, 0.9, 0.02, s.open > 0 ? s.x1 - 0.04 : s.x0 + 0.04, top + 0.45, z);
    }
    const tilt = Math.atan2(FLOOR_M, s.z1 - s.z0);
    const edge = s.open > 0 ? s.x1 - 0.04 : s.x0 + 0.04;
    for (const [w, h, x, y] of [[0.045, 0.045, edge, 0.92], [0.06, 0.16, s.x1 - 0.12, -0.15], [0.06, 0.16, s.x0 + 0.12, -0.15]] as const) {
      this.plate(entry.group, steel, w, h, Math.hypot(FLOOR_M, s.z1 - s.z0), x, base + FLOOR_M / 2 + rise / 2 + y, (s.z0 + s.z1) / 2).rotation.x = tilt;
    }
  }

  protected override buildRoof(): void {
    const { mats, roof } = this;
    const { look } = this.plan;
    const top = this.def.floors * FLOOR_M;
    const [cx, cz] = [(this.X0 + this.X1) / 2, (this.back + this.Z1) / 2];
    const [w, d] = [this.def.w + FACE * 2, this.Z1 - this.back + FACE * 2];
    this.plate(roof, mats.flatRoof(2), w - 0.1, 0.2, d - 0.1, cx, top + 0.1, cz);
    const wall = mats.plasterTinted(look.wall);
    const cap = mats.solid(look.frame, 0.45, 0.35);
    for (const s of [-1, 1]) {
      this.plate(roof, wall, w, 0.5, SKIN, cx, top + 0.25, cz + s * (d / 2 - SKIN / 2));
      this.plate(roof, wall, SKIN, 0.5, d, cx + s * (w / 2 - SKIN / 2), top + 0.25, cz);
      this.plate(roof, cap, w + 0.06, 0.04, SKIN + 0.06, cx, top + 0.52, cz + s * (d / 2 - SKIN / 2));
      this.plate(roof, cap, SKIN + 0.06, 0.04, d, cx + s * (w / 2 - SKIN / 2), top + 0.52, cz);
    }
    // Placas solares y la máquina del aire, que desde la calle casi no se ven.
    for (const k of [-1, 0, 1]) this.plate(roof, mats.solid(0x1d2a3c, 0.15, 0.4), 1.7, 0.05, 1, this.X0 + this.def.w * 0.3 + k * 1.8, top + 0.42, cz).rotation.x = 0.28;
    this.plate(roof, mats.surface('metal'), 1, 0.7, 0.5, this.X0 + this.def.w * 0.8, top + 0.55, cz);
    this.plan.trim((mat, bw, bh, bd, x, y, z) => this.plate(roof, mat, bw, bh, bd, this.X0 + x, y, this.Z0 + z), mats);
  }

  protected override buildGhostOutline(): void {
    // Del bloque que lo lleva solo queda la planta: el ático no deja nada.
    if (this.def.host) return;
    const top = this.def.floors * FLOOR_M + 0.5;
    const box = new THREE.BoxGeometry(this.def.w + FACE * 2, top, this.def.d + FACE * 2);
    const at = [(this.X0 + this.X1) / 2, top / 2, (this.Z0 + this.Z1) / 2] as const;
    const mesh = new THREE.Mesh(box, this.mats.fadeShell(this.def.tint));
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(box), this.mats.outline);
    for (const o of [mesh, line]) {
      o.position.set(...at);
      this.ghostOutline.add(o);
    }
    this.ghostOutline.visible = false;
  }
}

/** Levanta el edificio de la clase que sea. */
export const raise = (mats: Materials, def: Building['def'], later = false): Building => (def.villa ? new Villa(mats, def, later) : new Building(mats, def, later));
