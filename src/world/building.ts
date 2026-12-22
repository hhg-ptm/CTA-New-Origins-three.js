import * as THREE from 'three';
import { FLOOR_M, ROOF_THICK, SLAB_THICK, WALL_KEEP_FRACTION, WALL_THICK } from '../config';
import { rotate, type Vec2 } from '../core/geom';
import { mergedCopy, mergeStatic } from '../render/merge';
import type { Materials } from '../render/materials';
import { furnishFloor } from './furniture';

/**
 * Edificio genérico con cutaway duro. Se construye alineado a los ejes y luego
 * se gira entero alrededor de su centro: las consultas llegan en coordenadas de
 * mundo y se pasan a las locales.
 *
 * Reglas (equivalentes a D13/D14/D16/D17 del proyecto Godot):
 *  - Desde fuera está cerrado: muros, forjados y tejado completos.
 *  - Desde dentro solo existe hasta la planta pisada y el tejado desaparece.
 *  - En esa planta, las fachadas que miran a la cámara y los tabiques situados
 *    entre ella y el personaje conservan solo el 25 % inferior; puertas y
 *    ventanas caen con su paño. Vale para cualquier giro de cámara.
 */

export type BuildingKind = 'house' | 'gunshop';

export interface BuildingDef {
  id: number;
  x0: number;
  z0: number;
  w: number;
  d: number;
  floors: number;
  doorSide: 'zmin' | 'zmax';
  tint: number;
  /** Giro en radianes alrededor del centro de la huella (por defecto 0). */
  angle?: number;
  /** Cota de la solería de planta baja (por defecto 0). */
  y?: number;
  /** Metros de cimiento visible por debajo de la solería. */
  plinth?: number;
  /** Tipo de local: cambia el letrero y el amueblado de la planta baja. */
  kind?: BuildingKind;
  /** Nombre visible del local (p. ej. «Armería»). */
  name?: string;
}

/** Pasa un punto de la huella sin girar a coordenadas de mundo. */
export function localToWorld(def: BuildingDef, x: number, z: number): Vec2 {
  const cx = def.x0 + def.w / 2;
  const cz = def.z0 + def.d / 2;
  const p = rotate(x - cx, z - cz, def.angle ?? 0);
  return { x: cx + p.x, z: cz + p.z };
}

export function worldToLocal(def: BuildingDef, x: number, z: number): Vec2 {
  const cx = def.x0 + def.w / 2;
  const cz = def.z0 + def.d / 2;
  const p = rotate(x - cx, z - cz, -(def.angle ?? 0));
  return { x: cx + p.x, z: cz + p.z };
}

export interface AbRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

interface Opening {
  a: number;
  b: number;
  y0: number;
  y1: number;
  kind: 'door' | 'window';
}

interface Run {
  axis: 'x' | 'z';
  fixed: number;
  from: number;
  to: number;
  openings: Opening[];
  inner: boolean;
}

interface Piece {
  object: THREE.Object3D;
  /** Centro del paño en coordenadas locales. */
  at: Vec2;
  /** Normal hacia la calle en las fachadas; `null` en los tabiques. */
  out: Vec2 | null;
  cut: boolean;
}

interface FloorGroup {
  group: THREE.Group;
  furniture: THREE.Group;
  pieces: Piece[];
}

export interface StairSpec {
  level: number;
  xa: number;
  xb: number;
  z0: number;
  z1: number;
  east: boolean;
}

const DOOR_WIDTH = 1.2;
const DOOR_TOP = 2.1;
const SILL = 0.9;
const WINDOW_TOP = 1.9;

export class Building {
  readonly root = new THREE.Group();
  readonly floors: FloorGroup[] = [];
  readonly roof = new THREE.Group();
  /** Plantas fundidas y sin muebles: lo que se dibuja con la casa cerrada. */
  private closed = new THREE.Group();
  /** Contorno dorado que sustituye al edificio cuando tapa al jugador. */
  readonly ghostOutline = new THREE.Group();
  readonly bounds = new THREE.Box3();
  readonly def: BuildingDef;

  private readonly X0: number;
  private readonly X1: number;
  private readonly Z0: number;
  private readonly Z1: number;
  private readonly stairs: StairSpec[] = [];
  private readonly colliders: AbRect[][] = [];
  private readonly furnitureColliders: AbRect[][] = [];
  private readonly mats: Materials;
  private readonly ray = new THREE.Ray();
  private readonly scratch = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  /** Cota de la solería de planta baja. */
  readonly baseY: number;

  constructor(mats: Materials, def: BuildingDef) {
    this.mats = mats;
    this.def = def;
    this.X0 = def.x0;
    this.X1 = def.x0 + def.w;
    this.Z0 = def.z0;
    this.Z1 = def.z0 + def.d;

    this.baseY = def.y ?? 0;

    this.root.name = `house-${def.id}`;
    // Girar alrededor del centro: mundo = centro + R · (local − centro).
    const origin = localToWorld(def, 0, 0);
    this.root.position.set(origin.x, this.baseY, origin.z);
    this.root.rotation.y = def.angle ?? 0;
    this.root.add(this.roof);
    this.root.add(this.ghostOutline);
    this.roof.name = `house-${def.id}-roof`;
    this.ghostOutline.name = `house-${def.id}-ghost`;

    for (let i = 0; i < def.floors - 1; i += 1) {
      const band = 0.15 + i * 1.3;
      this.stairs.push({
        level: i,
        // Pegada al muro oeste: sin hueco detrás de la escalera donde el
        // jugador quedaría tapado por la propia escalera desde la cámara.
        xa: this.X0 + 0.15,
        xb: this.X0 + def.w * 0.52,
        z0: this.Z0 + band,
        z1: this.Z0 + band + 1.15,
        east: true,
      });
    }

    for (let floor = 0; floor < def.floors; floor += 1) {
      const group = new THREE.Group();
      group.name = `${this.root.name}-floor-${floor}`;
      const furniture = new THREE.Group();
      group.add(furniture);
      this.floors.push({ group, furniture, pieces: [] });
      this.root.add(group);
    }

    for (let floor = 0; floor < def.floors; floor += 1) this.buildFloor(floor);
    for (let floor = 0; floor < def.floors; floor += 1) this.buildSlab(floor);
    this.buildStairs();
    this.buildRoof();
    if (def.kind === 'gunshop') this.buildShopSign(def.name ?? 'ARMERÍA');

    for (let floor = 0; floor < def.floors; floor += 1) {
      this.colliders.push(this.buildColliders(floor));
    }

    // Caja de oclusión ajustada al volumen construido, sin margen: con margen,
    // estar pegado a la fachada contaba como "detrás del edificio" y el
    // personaje se dibujaba como silueta en plena calle.
    this.bounds.set(
      new THREE.Vector3(this.X0, -0.2, this.Z0),
      new THREE.Vector3(this.X1, def.floors * FLOOR_M + ROOF_THICK + 0.9, this.Z1),
    );

    this.buildGhostOutline();
    if (def.plinth) {
      this.mesh(this.root as THREE.Group, 'concrete', def.w, def.plinth, def.d, def.x0 + def.w / 2, -0.09 - def.plinth / 2, def.z0 + def.d / 2, 1, 1, true);
    }
    this.mergeMeshes();
  }

  /** Funde lo que nunca se oculta por separado para ahorrar llamadas de dibujo. */
  private mergeMeshes(): void {
    const shell = new THREE.Group();
    for (const entry of this.floors) shell.add(entry.group);
    this.closed = mergedCopy(shell, new Set(this.floors.map((f) => f.furniture)));
    for (const entry of this.floors) this.root.add(entry.group);
    this.root.add(this.closed);
    for (const entry of this.floors) {
      for (const piece of entry.pieces) if (!(piece.object instanceof THREE.Mesh)) mergeStatic(piece.object);
      mergeStatic(entry.furniture);
      mergeStatic(entry.group, new Set([entry.furniture, ...entry.pieces.map((p) => p.object)]));
    }
    mergeStatic(this.roof);
    this.showSolid();
  }

  // ---------------------------------------------------------------- consulta

  contains(wx: number, wz: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    return x > this.X0 && x < this.X1 && z > this.Z0 && z < this.Z1;
  }

  /** Altura de la rampa más cercana a `y`, o `null` si no hay escalera. */
  stairHeightAt(wx: number, wz: number, y: number): number | null {
    const { x, z } = worldToLocal(this.def, wx, wz);
    let best: number | null = null;
    for (const s of this.stairs) {
      if (x < s.xa || x > s.xb || z < s.z0 || z > s.z1) continue;
      const t = THREE.MathUtils.clamp(
        s.east ? (x - s.xa) / (s.xb - s.xa) : (s.xb - x) / (s.xb - s.xa),
        0,
        1,
      );
      const height = this.baseY + s.level * FLOOR_M + t * FLOOR_M;
      if (best === null || Math.abs(height - y) < Math.abs(best - y)) best = height;
    }
    return best;
  }

  collide(wx: number, wz: number, radius: number, floor: number): boolean {
    const { x, z } = worldToLocal(this.def, wx, wz);
    const list = this.colliders[Math.min(floor, this.colliders.length - 1)] ?? [];
    for (const r of list) {
      const cx = THREE.MathUtils.clamp(x, r.x0, r.x1);
      const cz = THREE.MathUtils.clamp(z, r.z0, r.z1);
      if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return true;
    }
    return false;
  }

  /** ¿El volumen del edificio se interpone entre `from` y la cámara? */
  hides(from: THREE.Vector3, camera: THREE.Vector3): boolean {
    this.toLocal(from, this.ray.origin);
    this.toLocal(camera, this.target);
    this.ray.direction.subVectors(this.target, this.ray.origin);
    const reach = this.ray.direction.length();
    this.ray.direction.normalize();
    const point = this.ray.intersectBox(this.bounds, this.scratch);
    return point !== null && point.distanceTo(this.ray.origin) < reach;
  }

  private toLocal(world: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const p = worldToLocal(this.def, world.x, world.z);
    return out.set(p.x, world.y - this.baseY, p.z);
  }

  // ---------------------------------------------------------------- cutaway

  updateCutaway(
    inside: boolean,
    floor: number,
    eye: THREE.Vector3,
    camera: THREE.Vector3,
    ghost = false,
  ): number {
    // Edificio fantasma: tapa al jugador desde la cámara y no es el suyo. Se
    // oculta entero y deja su contorno; así se ve al personaje y la habitación
    // de detrás sin enseñar el interior de este (D17).
    if (ghost) {
      for (const entry of this.floors) {
        entry.group.visible = false;
        for (const piece of entry.pieces) piece.object.visible = true;
      }
      this.roof.visible = false;
      this.closed.visible = false;
      this.ghostOutline.visible = true;
      return 0;
    }
    this.ghostOutline.visible = false;

    for (let i = 0; i < this.floors.length; i += 1) {
      const entry = this.floors[i]!;
      entry.group.visible = inside && i <= floor;
      for (const piece of entry.pieces) {
        if (i !== floor || !inside) piece.object.visible = true;
      }
    }
    this.roof.visible = !inside;
    this.closed.visible = !inside;
    if (!inside) return 0;

    const active = this.floors[floor];
    if (!active) return 0;
    const me = this.toLocal(eye, this.scratch);
    const cam = this.toLocal(camera, this.target);
    const len = Math.hypot(cam.x - me.x, cam.z - me.z) || 1;
    const dx = (cam.x - me.x) / len;
    const dz = (cam.z - me.z) / len;
    let cuts = 0;
    for (const piece of active.pieces) {
      // Fachada: se corta si mira a la cámara. Tabique: si queda entre la
      // cámara y el jugador. La banda muerta evita el parpadeo en el límite.
      const toward = piece.out
        ? piece.out.x * dx + piece.out.z * dz - 0.2
        : ((piece.at.x - me.x) * dx + (piece.at.z - me.z) * dz) / 4;
      if (toward > 0.05) piece.cut = true;
      else if (toward < -0.05) piece.cut = false;
      piece.object.visible = !piece.cut;
      if (piece.cut) cuts += 1;
    }
    return cuts;
  }

  /** Edificio completo y opaco: lo usan las cámaras 3D, que no necesitan corte. */
  showSolid(): void {
    this.ghostOutline.visible = false;
    for (const entry of this.floors) entry.group.visible = false;
    this.closed.visible = true;
    this.roof.visible = true;
  }

  // ---------------------------------------------------------------- muros

  private runsFor(floor: number): Run[] {
    const w = this.def.w;
    const d = this.def.d;
    const frontZ = this.def.doorSide === 'zmax' ? this.Z1 : this.Z0;
    const backZ = this.def.doorSide === 'zmax' ? this.Z0 : this.Z1;
    const doorA = this.X0 + 1.0;
    const frontWinA = this.X0 + w * 0.66;
    const sideWinA = this.Z0 + d * 0.45;
    const backWinA = this.X0 + w * 0.2;

    const front: Opening[] = [
      { a: frontWinA, b: frontWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' },
    ];
    if (floor === 0) {
      front.unshift({ a: doorA, b: doorA + DOOR_WIDTH, y0: 0, y1: DOOR_TOP, kind: 'door' });
    }

    const [doorZ0, doorZ1] = this.interiorDoorBand(floor);

    return [
      { axis: 'x', fixed: frontZ, from: this.X0, to: this.X1, inner: false, openings: front },
      {
        axis: 'x',
        fixed: backZ,
        from: this.X0,
        to: this.X1,
        inner: false,
        openings: [{ a: backWinA, b: backWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' }],
      },
      {
        axis: 'z',
        fixed: this.X0,
        from: this.Z0,
        to: this.Z1,
        inner: false,
        openings: [{ a: sideWinA, b: sideWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' }],
      },
      {
        axis: 'z',
        fixed: this.X1,
        from: this.Z0,
        to: this.Z1,
        inner: false,
        openings: [{ a: sideWinA, b: sideWinA + 1, y0: SILL, y1: WINDOW_TOP, kind: 'window' }],
      },
      {
        axis: 'z',
        fixed: this.X0 + w * 0.62,
        from: this.Z0,
        to: this.Z1,
        inner: true,
        openings: [{ a: doorZ0, b: doorZ1, y0: 0, y1: DOOR_TOP, kind: 'door' }],
      },
    ];
  }

  private interiorDoorBand(floor: number): [number, number] {
    const stair = floor > 0 ? this.stairs[floor - 1] : undefined;
    if (stair) return [stair.z0 - 0.05, stair.z1 + 0.05];
    return [this.Z0 + this.def.d * 0.5, this.Z0 + this.def.d * 0.5 + 1.1];
  }

  private buildFloor(floor: number): void {
    const entry = this.floors[floor];
    if (!entry) return;
    const base = floor * FLOOR_M;
    for (const run of this.runsFor(floor)) this.addRun(entry, run, base);
    const [doorZ0, doorZ1] = this.interiorDoorBand(floor);
    this.furnitureColliders[floor] = furnishFloor(entry.furniture, this.mats, {
      def: this.def,
      floor,
      baseY: base,
      splitX: this.X0 + this.def.w * 0.62,
      doorZ0,
      doorZ1,
      stairs: this.stairs,
    });
  }

  private addRun(entry: FloorGroup, run: Run, base: number): void {
    const cuts: number[] = [run.from, run.to];
    for (const o of run.openings) cuts.push(o.a, o.b);
    cuts.sort((a, b) => a - b);

    for (let i = 0; i < cuts.length - 1; i += 1) {
      const a = cuts[i]!;
      const b = cuts[i + 1]!;
      if (b - a < 1e-3) continue;
      const opening = run.openings.find((o) => a >= o.a - 1e-3 && b <= o.b + 1e-3);
      if (opening) {
        if (opening.y0 > 0.01) this.addWallPiece(entry, run, a, b, base, base + opening.y0, base);
        if (opening.y1 < FLOOR_M - 0.01) {
          this.addWallPiece(entry, run, a, b, base + opening.y1, base + FLOOR_M, base);
        }
        this.addDressing(entry, run, opening, base);
      } else {
        this.addWallPiece(entry, run, a, b, base, base + FLOOR_M, base);
      }
    }
  }

  private addWallPiece(
    entry: FloorGroup,
    run: Run,
    a: number,
    b: number,
    y0: number,
    y1: number,
    base: number,
  ): void {
    const len = b - a;
    const height = y1 - y0;
    if (len <= 1e-3 || height <= 1e-3) return;

    const fromBase = Math.abs(y0 - base) < 1e-3;
    const keep = fromBase && height > 1 ? height * WALL_KEEP_FRACTION : 0;
    const material = run.inner
      ? this.mats.surface('plasterInner', Math.max(1, len), Math.max(1, height))
      : this.mats.plasterTinted(this.def.tint, Math.max(1, len), Math.max(1, height));

    if (keep > 0.01) this.wallBox(entry, run, a, b, y0, y0 + keep, material, true);
    const upperY0 = y0 + keep;
    if (y1 - upperY0 <= 0.01) return;

    const mesh = this.wallBox(entry, run, a, b, upperY0, y1, material, true);
    entry.pieces.push({ object: mesh, ...this.facing(run, a, b), cut: false });
  }

  private wallBox(
    entry: FloorGroup,
    run: Run,
    a: number,
    b: number,
    y0: number,
    y1: number,
    material: THREE.Material,
    shadow: boolean,
  ): THREE.Mesh {
    const len = b - a;
    const h = y1 - y0;
    const geometry =
      run.axis === 'x'
        ? new THREE.BoxGeometry(len, h, WALL_THICK)
        : new THREE.BoxGeometry(WALL_THICK, h, len);
    const mesh = new THREE.Mesh(geometry, material);
    if (run.axis === 'x') mesh.position.set(a + len / 2, y0 + h / 2, run.fixed);
    else mesh.position.set(run.fixed, y0 + h / 2, a + len / 2);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    entry.group.add(mesh);
    return mesh;
  }

  private addDressing(entry: FloorGroup, run: Run, opening: Opening, base: number): void {
    const len = opening.b - opening.a;
    const h = opening.y1 - opening.y0;
    const center = opening.a + len / 2;
    const group = new THREE.Group();
    const yMid = base + opening.y0 + h / 2;

    if (opening.kind === 'window') {
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(run.axis === 'x' ? len : 0.04, h, run.axis === 'x' ? 0.04 : len),
        this.mats.glass,
      );
      if (run.axis === 'x') glass.position.set(center, yMid, run.fixed);
      else glass.position.set(run.fixed, yMid, center);
      group.add(glass);

      const frame = this.mats.surface('door', 1, 1);
      const t = 0.07;
      const bars: Array<[number, number, number, number]> = [
        [len, t, 0, opening.y0 + t / 2],
        [len, t, 0, opening.y1 - t / 2],
        [t, h, -len / 2 + t / 2, opening.y0 + h / 2],
        [t, h, len / 2 - t / 2, opening.y0 + h / 2],
      ];
      for (const [bw, bh, off, y] of bars) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(run.axis === 'x' ? bw : 0.1, bh, run.axis === 'x' ? 0.1 : bw),
          frame,
        );
        if (run.axis === 'x') bar.position.set(center + off, base + y, run.fixed);
        else bar.position.set(run.fixed, base + y, center + off);
        group.add(bar);
      }
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(
          run.axis === 'x' ? len + 0.16 : 0.26,
          0.06,
          run.axis === 'x' ? 0.26 : len + 0.16,
        ),
        this.mats.surface('concrete', 1, 1),
      );
      if (run.axis === 'x') sill.position.set(center, base + opening.y0 - 0.03, run.fixed);
      else sill.position.set(run.fixed, base + opening.y0 - 0.03, center);
      group.add(sill);
    } else {
      const frameMat = this.mats.surface('door', 1, 1);
      const jamb = 0.06;
      const frameDepth = WALL_THICK + 0.03;

      // Marco de puerta (jambas laterales + dintel).
      const leftJamb = new THREE.Mesh(
        new THREE.BoxGeometry(run.axis === 'x' ? jamb : frameDepth, h, run.axis === 'x' ? frameDepth : jamb),
        frameMat,
      );
      const rightJamb = new THREE.Mesh(
        new THREE.BoxGeometry(run.axis === 'x' ? jamb : frameDepth, h, run.axis === 'x' ? frameDepth : jamb),
        frameMat,
      );
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(run.axis === 'x' ? len : frameDepth, jamb, run.axis === 'x' ? frameDepth : len),
        frameMat,
      );
      if (run.axis === 'x') {
        leftJamb.position.set(opening.a + jamb / 2, base + h / 2, run.fixed);
        rightJamb.position.set(opening.b - jamb / 2, base + h / 2, run.fixed);
        lintel.position.set(center, base + h - jamb / 2, run.fixed);
      } else {
        leftJamb.position.set(run.fixed, base + h / 2, opening.a + jamb / 2);
        rightJamb.position.set(run.fixed, base + h / 2, opening.b - jamb / 2);
        lintel.position.set(run.fixed, base + h - jamb / 2, center);
      }
      group.add(leftJamb, rightJamb, lintel);

      // Hoja con bisagra: las puertas interiores quedan entreabiertas hacia la
      // habitación este para que se vean y se puedan cruzar sin bloquear el paso.
      const leafLen = len - jamb * 2;
      const pivot = new THREE.Group();
      if (run.axis === 'x') {
        pivot.position.set(opening.a + jamb, base, run.fixed);
      } else {
        pivot.position.set(run.fixed, base, opening.a + jamb);
      }
      if (run.inner) {
        pivot.rotation.y = Math.PI * 0.42;
      }

      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(
          run.axis === 'x' ? leafLen : 0.05,
          h - jamb,
          run.axis === 'x' ? 0.05 : leafLen,
        ),
        frameMat,
      );
      if (run.axis === 'x') panel.position.set(leafLen / 2, (h - jamb) / 2, 0);
      else panel.position.set(0, (h - jamb) / 2, leafLen / 2);
      pivot.add(panel);

      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.mats.surface('metal', 1, 1));
      if (run.axis === 'x') knob.position.set(leafLen - 0.14, 1.02, 0.05);
      else knob.position.set(0.05, 1.02, leafLen - 0.14);
      pivot.add(knob);
      group.add(pivot);
    }

    if (!run.inner) this.addStonework(group, run, opening, base);

    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    entry.group.add(group);
    entry.pieces.push({
      object: group,
      ...this.facing(run, opening.a, opening.b),
      cut: false,
    });
  }

  /** Detalles de casco antiguo: recercados de granito, rejas, balcones y portadas. */
  private addStonework(group: THREE.Group, run: Run, opening: Opening, base: number): void {
    const len = opening.b - opening.a;
    const h = opening.y1 - opening.y0;
    const center = opening.a + len / 2;
    const middle = run.axis === 'x' ? (this.Z0 + this.Z1) / 2 : (this.X0 + this.X1) / 2;
    const side = run.fixed > middle ? 1 : -1;
    const face = run.fixed + (side * WALL_THICK) / 2;
    const granite = this.mats.solid(0xb3ab9b, 0.92);
    const iron = this.mats.solid(0x1d1f22, 0.5, 0.6);
    /** off: desplazamiento a lo largo del muro; out: distancia del centro a la fachada. */
    const box = (mat: THREE.Material, off: number, y: number, w: number, height: number, depth: number, out: number): void => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(run.axis === 'x' ? w : depth, height, run.axis === 'x' ? depth : w),
        mat,
      );
      const across = face + side * out;
      if (run.axis === 'x') mesh.position.set(center + off, base + y, across);
      else mesh.position.set(across, base + y, center + off);
      group.add(mesh);
    };

    const door = opening.kind === 'door';
    // Toldo a rayas en la planta baja de la fachada principal de algunas casas.
    if (run.axis === 'x' && side > 0 && base < 0.1 && this.def.id % 2 === 1) {
      const colors = this.def.id % 4 === 1 ? [0x2d6aa8, 0xf1ece0] : [0xa8322c, 0xf1ece0];
      const stripes = 7;
      const width = len + 0.7;
      for (let i = 0; i < stripes; i += 1) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(width / stripes, 0.05, 0.75),
          this.mats.solid(colors[i % 2]!, 0.9),
        );
        stripe.position.set(center - width / 2 + (i + 0.5) * (width / stripes), opening.y1 + 0.25, face + 0.34);
        stripe.rotation.x = 0.42;
        group.add(stripe);
      }
    }
    const jamb = door ? 0.22 : 0.13;
    for (const s of [-1, 1]) box(granite, s * (len / 2 + jamb / 2), opening.y0 + h / 2, jamb, h, 0.09, 0.03);
    box(granite, 0, opening.y1 + jamb / 2, len + jamb * 2, jamb, 0.11, 0.04);

    if (door) {
      // Clave del dintel y umbral.
      box(granite, 0, opening.y1 + jamb, 0.2, jamb * 1.5, 0.14, 0.05);
      box(granite, 0, 0.02, len + jamb * 2, 0.04, 0.3, 0.14);
      return;
    }
    const upper = base > 0.1;
    if (upper) {
      // Balcón de forja.
      const width = len + 0.4;
      box(granite, 0, opening.y0 - 0.09, width, 0.1, 0.46, 0.23);
      box(iron, 0, opening.y0 + 0.78, width, 0.05, 0.04, 0.43);
      for (let off = -width / 2 + 0.03; off <= width / 2; off += 0.13) {
        box(iron, off, opening.y0 + 0.37, 0.022, 0.82, 0.022, 0.43);
      }
    } else {
      // Alféizar y reja en planta baja.
      box(granite, 0, opening.y0 - 0.08, len + jamb * 2, 0.13, 0.18, 0.08);
      for (let off = -len / 2 + 0.14; off < len / 2 - 0.05; off += 0.18) {
        box(iron, off, opening.y0 + h / 2, 0.025, h, 0.025, 0.12);
      }
      for (const y of [opening.y0 + 0.08, opening.y1 - 0.08]) box(iron, 0, y, len, 0.03, 0.03, 0.12);
    }
  }

  private facing(run: Run, a: number, b: number): { at: Vec2; out: Vec2 | null } {
    const mid = (a + b) / 2;
    const alongX = run.axis === 'x';
    const at = alongX ? { x: mid, z: run.fixed } : { x: run.fixed, z: mid };
    if (run.inner) return { at, out: null };
    const side = run.fixed > (alongX ? (this.Z0 + this.Z1) / 2 : (this.X0 + this.X1) / 2) ? 1 : -1;
    return { at, out: alongX ? { x: 0, z: side } : { x: side, z: 0 } };
  }

  // ---------------------------------------------------------------- forjados

  private buildSlab(floor: number): void {
    const entry = this.floors[floor];
    if (!entry) return;

    if (floor === 0) {
      this.mesh(entry.group, 'wood', this.def.w, 0.08, this.def.d, (this.X0 + this.X1) / 2, -0.04, (this.Z0 + this.Z1) / 2, 6, 5, false);
      return;
    }

    const stair = this.stairs[floor - 1];
    const hole = stair
      ? {
          x0: stair.xa,
          x1: stair.xb + 0.05,
          z0: stair.z0,
          z1: stair.z1,
        }
      : null;
    const rects = subtractRect(this.X0, this.X1, this.Z0, this.Z1, hole);
    const base = floor * FLOOR_M;
    const y = base - SLAB_THICK / 2;
    for (const r of rects) {
      const w = r.x1 - r.x0;
      const d = r.z1 - r.z0;
      const cx = (r.x0 + r.x1) / 2;
      const cz = (r.z0 + r.z1) / 2;
      this.mesh(entry.group, 'concrete', w, SLAB_THICK, d, cx, y, cz, Math.max(1, w), Math.max(1, d), true);
      this.mesh(entry.group, 'wood', w, 0.04, d, cx, base + 0.02, cz, Math.max(1, w), Math.max(1, d), false);
    }
  }

  private buildStairs(): void {
    const steps = 8;
    const rise = FLOOR_M / steps;
    for (const s of this.stairs) {
      const entry = this.floors[s.level];
      if (!entry) continue;
      const run = (s.xb - s.xa) / steps;
      const depth = s.z1 - s.z0;
      const zc = (s.z0 + s.z1) / 2;
      const base = s.level * FLOOR_M;
      for (let i = 0; i < steps; i += 1) {
        const top = base + (i + 1) * rise;
        const x = s.east ? s.xa + i * run + run / 2 : s.xb - i * run - run / 2;
        this.mesh(entry.group, 'concrete', run, top - base, depth, x, base + (top - base) / 2, zc, 1, 1, true);
      }
    }
  }

  private buildRoof(): void {
    const top = this.def.floors * FLOOR_M;
    const overhang = 0.16;
    const w = this.X1 - this.X0 + overhang * 2;
    const d = this.Z1 - this.Z0 + overhang * 2;
    const cx = (this.X0 + this.X1) / 2;
    const cz = (this.Z0 + this.Z1) / 2;

    this.mesh(this.roof, 'concrete', w, ROOF_THICK, d, cx, top + ROOF_THICK / 2, cz, 5, 5, true);
    // Cubierta plana oscura; la teja va en los aleros.
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.05, d - 0.06), this.mats.solid(0x57524f, 1));
    deck.position.set(cx, top + ROOF_THICK + 0.02, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.roof.add(deck);

    const h = 0.42;
    const t = 0.16;
    const y = top + ROOF_THICK + h / 2;
    this.mesh(this.roof, 'plaster', w, h, t, cx, y, this.Z0 - overhang, 6, 1, true);
    this.mesh(this.roof, 'plaster', w, h, t, cx, y, this.Z1 + overhang, 6, 1, true);
    this.mesh(this.roof, 'plaster', t, h, d, this.X0 - overhang, y, cz, 5, 1, true);
    this.mesh(this.roof, 'plaster', t, h, d, this.X1 + overhang, y, cz, 5, 1, true);

    this.addEaves(cx, cz, w, d, y + h / 2);
    // Aparatos de azotea.
    for (const [fx, fz] of [[0.25, 0.65], [0.55, 0.5]] as const) {
      const ax = this.X0 + this.def.w * fx;
      const az = this.Z0 + this.def.d * fz;
      this.mesh(this.roof, 'metal', 0.85, 0.34, 0.6, ax, top + ROOF_THICK + 0.21, az, 1, 1, true);
      this.mesh(this.roof, 'concrete', 0.3, 0.12, 0.3, ax, top + ROOF_THICK + 0.44, az, 1, 1, true);
    }

    const chX = this.X0 + this.def.w * 0.7;
    const chZ = this.Z0 + this.def.d * 0.3;
    this.mesh(this.roof, 'plaster', 0.7, 1.1, 0.7, chX, top + ROOF_THICK + 0.55, chZ, 1, 1, true);
    this.mesh(this.roof, 'metal', 0.8, 0.08, 0.8, chX, top + ROOF_THICK + 1.13, chZ, 1, 1, true);
  }

  /** Alero de teja árabe: medias cañas inclinadas hacia fuera en todo el perímetro. */
  private addEaves(cx: number, cz: number, w: number, d: number, y: number): void {
    const pitch = 0.19;
    const nx = Math.floor(w / pitch);
    const nz = Math.floor(d / pitch);
    const geometry = new THREE.CylinderGeometry(0.085, 0.1, 0.6, 7);
    geometry.rotateX(Math.PI / 2);
    const tiles = new THREE.InstancedMesh(geometry, this.mats.solid(0xb4532f, 0.85), (nx + nz) * 2);
    const o = new THREE.Object3D();
    o.rotation.order = 'YXZ';
    let index = 0;
    const row = (count: number, yaw: number, at: (t: number) => [number, number]): void => {
      for (let i = 0; i < count; i += 1) {
        const [x, z] = at((i + 0.5) / count - 0.5);
        o.position.set(x, y + 0.05, z);
        o.rotation.set(0.38, yaw, 0);
        o.updateMatrix();
        tiles.setMatrixAt(index, o.matrix);
        index += 1;
      }
    };
    row(nx, 0, (t) => [cx + t * w, cz + d / 2]);
    row(nx, Math.PI, (t) => [cx + t * w, cz - d / 2]);
    row(nz, Math.PI / 2, (t) => [cx + w / 2, cz + t * d]);
    row(nz, -Math.PI / 2, (t) => [cx - w / 2, cz + t * d]);
    tiles.castShadow = true;
    tiles.receiveShadow = true;
    this.roof.add(tiles);
  }

  /** Letrero del local en la fachada, sobre el escaparate de la planta baja. */
  private buildShopSign(label: string): void {
    const parent = this.floors[1]?.group ?? this.root;
    const w = 3.4;
    const h = 0.64;
    const cx = (this.X0 + this.X1) / 2;
    const y = 2.92;
    const z = this.Z1 + 0.05;

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.1),
      this.mats.solid(0x1b1f24, 0.7),
    );
    board.position.set(cx, y, z);
    board.castShadow = true;
    board.receiveShadow = true;
    parent.add(board);

    const trim = this.mats.solid(0xd9a441, 0.42, 0.35);
    const t = 0.045;
    for (const [tw, th, ox, oy] of [
      [w + 0.08, t, 0, h / 2 + 0.02],
      [w + 0.08, t, 0, -h / 2 - 0.02],
      [t, h + 0.08, -w / 2 - 0.02, 0],
      [t, h + 0.08, w / 2 + 0.02, 0],
    ] as const) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(tw, th, 0.13), trim);
      bar.position.set(cx + ox, y + oy, z + 0.005);
      parent.add(bar);
    }

    const texture = shopSignTexture(label);
    if (texture) {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(w - 0.16, h - 0.14),
        new THREE.MeshBasicMaterial({ map: texture }),
      );
      panel.position.set(cx, y, z + 0.056);
      parent.add(panel);
    }
  }

  private buildGhostOutline(): void {
    const top = this.def.floors * FLOOR_M;
    const w = this.X1 - this.X0;
    const d = this.Z1 - this.Z0;
    const cx = (this.X0 + this.X1) / 2;
    const cz = (this.Z0 + this.Z1) / 2;
    const overhang = 0.16;
    const t = 0.08;

    const shellMat = this.mats.fadeShell(this.def.tint);
    const volume = (
      sw: number,
      sh: number,
      sd: number,
      x: number,
      y: number,
      z: number,
    ): void => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), shellMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.ghostOutline.add(mesh);
      const line = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        this.mats.outline,
      );
      line.position.copy(mesh.position);
      this.ghostOutline.add(line);
    };

    // Solo el caparazón: cuatro paredes, tejado y chimenea. Nada de muros
    // interiores, forjados ni aberturas, así no se enseña la casa por dentro.
    volume(w, top, t, cx, top / 2, this.Z0 + t / 2);
    volume(w, top, t, cx, top / 2, this.Z1 - t / 2);
    volume(t, top, d, this.X0 + t / 2, top / 2, cz);
    volume(t, top, d, this.X1 - t / 2, top / 2, cz);
    volume(w + overhang * 2, ROOF_THICK + 0.12, d + overhang * 2, cx, top + ROOF_THICK / 2 + 0.06, cz);
    volume(0.7, 1.1, 0.7, this.X0 + this.def.w * 0.7, top + ROOF_THICK + 0.55, this.Z0 + this.def.d * 0.3);

    this.ghostOutline.visible = false;
  }

  // ---------------------------------------------------------------- colisión

  private buildColliders(floor: number): AbRect[] {
    const rects: AbRect[] = [];
    for (const run of this.runsFor(floor)) {
      const doors = run.openings.filter((o) => o.kind === 'door');
      const edges = [run.from, run.to];
      for (const d of doors) edges.push(d.a, d.b);
      edges.sort((p, q) => p - q);
      for (let i = 0; i < edges.length - 1; i += 1) {
        const a = edges[i]!;
        const b = edges[i + 1]!;
        if (b - a < 0.05) continue;
        if (doors.some((d) => a >= d.a - 1e-3 && b <= d.b + 1e-3)) continue;
        if (run.axis === 'x') rects.push({ x0: a, x1: b, z0: run.fixed - 0.09, z1: run.fixed + 0.09 });
        else rects.push({ x0: run.fixed - 0.09, x1: run.fixed + 0.09, z0: a, z1: b });
      }
    }
    const extras = this.furnitureColliders[floor];
    if (extras) rects.push(...extras);
    return rects;
  }

  // ---------------------------------------------------------------- utilidades

  private mesh(
    parent: THREE.Group,
    kind: 'wood' | 'concrete' | 'plaster' | 'metal' | 'roofTile' | 'ceiling',
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    shadow: boolean,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.surface(kind, u, v));
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

/**
 * Rótulo pintado en canvas para el letrero de la tienda. En entornos sin DOM
 * (tests de Node) devuelve `null` y el edificio conserva solo el tablero.
 */
function shopSignTexture(label: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#14181c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.fillStyle = '#f2c45a';
  ctx.font = 'bold 70px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Rectángulo grande menos un agujero (hasta 4 piezas). */
function subtractRect(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  hole: AbRect | null,
): AbRect[] {
  if (!hole || hole.x0 <= x0 || hole.x1 >= x1 || hole.z0 <= z0 || hole.z1 >= z1) {
    return [{ x0, x1, z0, z1 }];
  }
  const rects: AbRect[] = [];
  if (hole.x0 > x0 + 0.01) rects.push({ x0, x1: hole.x0, z0, z1 });
  if (hole.x1 < x1 - 0.01) rects.push({ x0: hole.x1, x1, z0, z1 });
  if (hole.z0 > z0 + 0.01) rects.push({ x0: hole.x0, x1: hole.x1, z0, z1: hole.z0 });
  if (hole.z1 < z1 - 0.01) rects.push({ x0: hole.x0, x1: hole.x1, z0: hole.z1, z1 });
  return rects;
}
