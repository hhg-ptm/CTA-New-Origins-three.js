import * as THREE from 'three';
import { FLOOR_M } from '../config';
import { localToWorld, type BuildingDef } from '../world/building';
import { DOOR_WIDTH, doorOf } from '../world/shops';
import { spotsOf } from '../world/shopPlan';

/** Metros de la cámara al local a partir de los que no hay ni neón. */
const NEON_M = 90;
/** Golpes por segundo: 124 por minuto. */
const BEAT = 124 / 60;
const TILE_M = 0.55;
const BARS = 14;
/** Del muro del local a la cara de la calle, que sobresale con la fachada del bloque. */
const NEON_OUT = 0.34;
const GLINTS = 46;
const HEAD_Y = FLOOR_M - 0.2;

interface Beam {
  head: THREE.Object3D;
  cone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  phase: number;
  tone: number;
}

const glow = (color = 0xffffff, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

/** Cono de luz con el vértice en el origen y hacia abajo: se apaga antes de llegar al suelo. */
function coneShape(): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(0.42, 1, 20, 1, true).translate(0, -0.5, 0);
  const at = cone.getAttribute('position');
  const shades = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) shades.fill(at.getY(i) > -0.5 ? 0.5 : 0.04, i * 3, i * 3 + 3);
  return cone.setAttribute('color', new THREE.BufferAttribute(shades, 3));
}

/** Pista, focos, bola de espejos y neón de una discoteca. Lo de dentro solo existe con el jugador dentro. */
class Show {
  readonly root = new THREE.Group();
  readonly inner = new THREE.Group();
  private readonly tiles: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private readonly cols: number;
  private readonly bars: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private readonly booth: { x: number; z: number; turn: number; long: number };
  private readonly beams: Beam[] = [];
  private readonly ball: THREE.Mesh | null = null;
  private readonly glints: THREE.InstancedMesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> | null = null;
  readonly neon: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly spill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly tones: readonly THREE.Color[];
  private readonly shade = new THREE.Color();
  private readonly grid = new THREE.Object3D();
  private step = -1;

  constructor(readonly def: BuildingDef, ground: (x: number, z: number) => number) {
    const { floor, lights, ball } = def.fit!.club!;
    this.tones = lights.map((c) => new THREE.Color(c));
    const origin = localToWorld(def, def.x0, def.z0);
    this.root.position.set(origin.x, def.y ?? 0, origin.z);
    this.root.rotation.y = def.angle ?? 0;
    this.root.add(this.inner);

    this.cols = Math.round(floor.w / TILE_M);
    const rows = Math.round(floor.d / TILE_M);
    const [tw, td] = [floor.w / this.cols, floor.d / rows];
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(tw - 0.035, 0.03, td - 0.035), new THREE.MeshBasicMaterial(), this.cols * rows);
    for (let i = 0; i < this.tiles.count; i += 1) {
      this.grid.position.set(floor.x - floor.w / 2 + ((i % this.cols) + 0.5) * tw, 0.02, floor.z - floor.d / 2 + (Math.floor(i / this.cols) + 0.5) * td);
      this.grid.updateMatrix();
      this.tiles.setMatrixAt(i, this.grid.matrix);
      this.tiles.setColorAt(i, this.shade.set(0x101014));
    }
    this.inner.add(this.tiles);

    // Ecualizador en el frente de la cabina.
    const desk = spotsOf(def.fit!, def.w, def.d).find((s) => s.piece === 'cabina')!;
    this.booth = { x: desk.x, z: desk.z, turn: { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[desk.faces], long: desk.long };
    this.bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.012), new THREE.MeshBasicMaterial(), BARS);
    const panel = new THREE.Group();
    panel.position.set(this.booth.x, 0, this.booth.z);
    panel.rotation.y = this.booth.turn;
    panel.add(this.bars);
    this.inner.add(panel);
    this.bars.frustumCulled = false;

    // Puente de focos a los lados de la pista.
    const iron = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.5, metalness: 0.5 });
    const cone = coneShape();
    const disc = new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2);
    const lamp = new THREE.CylinderGeometry(0.06, 0.09, 0.2, 12).translate(0, -0.04, 0);
    for (const side of [-1, 1]) {
      const z = floor.z + side * (floor.d / 2 - 0.25);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(floor.w, 0.05, 0.05), iron);
      rail.position.set(floor.x, FLOOR_M - 0.08, z);
      this.inner.add(rail);
      for (let k = 0; k < 3; k += 1) {
        const head = new THREE.Object3D();
        head.position.set(floor.x + (k - 1) * floor.w * 0.36, HEAD_Y, z);
        const shaft = new THREE.Mesh(cone, glow());
        shaft.material.vertexColors = true;
        head.add(shaft, new THREE.Mesh(lamp, iron));
        const pool = new THREE.Mesh(disc, glow(0xffffff, 0.3));
        this.inner.add(head, pool);
        this.beams.push({ head, cone: shaft, pool, phase: k * 1.9 + side * 0.8, tone: (k + (side > 0 ? 1 : 0)) % lights.length });
      }
    }

    if (ball) {
      this.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 3), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.12, metalness: 0.95, flatShading: true, emissive: 0x4a4a58 }));
      this.ball.position.set(floor.x, FLOOR_M - 0.32, floor.z);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), iron);
      rod.position.set(floor.x, FLOOR_M - 0.08, floor.z);
      this.glints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.05, 8).rotateX(-Math.PI / 2), glow(0xfff4ff, 0.55), GLINTS);
      this.glints.frustumCulled = false;
      this.inner.add(this.ball, rod, this.glints);
    }

    // Neón alrededor de la puerta.
    const [a, b] = [doorOf(def) - 0.16, doorOf(def) + DOOR_WIDTH + 0.16];
    const path = new THREE.CurvePath<THREE.Vector3>();
    const corners = [[a, 0.1], [a, 2.24], [b, 2.24], [b, 0.1]].map(([x, y]) => new THREE.Vector3(x, y, def.d + NEON_OUT));
    for (let i = 1; i < corners.length; i += 1) path.add(new THREE.LineCurve3(corners[i - 1]!, corners[i]!));
    this.neon = new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.022, 6), new THREE.MeshBasicMaterial());
    // Resplandor en la acera.
    this.spill = new THREE.Mesh(new THREE.RingGeometry(0.01, 1.7, 28, 6).rotateX(-Math.PI / 2), glow());
    const at = this.spill.geometry.getAttribute('position');
    const fade = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i += 1) {
      const [x, z] = [(a + b) / 2 + at.getX(i), def.d + NEON_OUT + 0.9 + at.getZ(i)];
      const p = localToWorld(def, def.x0 + x, def.z0 + z);
      // La acera tiene su cuesta: la mancha se posa en ella.
      at.setXYZ(i, x, ground(p.x, p.z) - this.root.position.y + 0.03, z);
      fade.fill(0.32 * (1 - Math.hypot(x - (a + b) / 2, z - def.d - NEON_OUT - 0.9) / 1.7), i * 3, i * 3 + 3);
    }
    this.spill.geometry.setAttribute('color', new THREE.BufferAttribute(fade, 3));
    this.spill.material.vertexColors = true;
    this.root.add(this.neon, this.spill);
  }

  update(clock: number, open: boolean, inside: boolean): void {
    this.inner.visible = inside;
    const pulse = 1 - ((clock * BEAT) % 1);
    this.neon.material.color.copy(this.tones[0]!).multiplyScalar(open ? 0.85 + 0.25 * pulse : 0.12);
    this.spill.visible = open;
    this.spill.material.color.copy(this.tones[0]!).multiplyScalar(0.7 + 0.3 * pulse);
    if (!inside) return;
    const beat = Math.floor(clock * BEAT);
    if (beat !== this.step) {
      this.step = beat;
      const figure = Math.floor(beat / 8) % 3;
      for (let i = 0; i < this.tiles.count; i += 1) {
        const [u, v] = [i % this.cols, Math.floor(i / this.cols)];
        // Damero, anillos o diagonales, según el compás.
        const ring = Math.floor(Math.max(Math.abs(u - (this.cols - 1) / 2), Math.abs(v - (this.tiles.count / this.cols - 1) / 2)));
        const turn = figure === 0 ? u + v + beat : figure === 1 ? ring + beat : u - v + beat * 2 + 64;
        const on = open && turn % 2 === 0;
        this.shade.copy(this.tones[Math.abs(Math.floor(turn / 2)) % this.tones.length]!).multiplyScalar(on ? 0.62 : 0.1);
        this.tiles.setColorAt(i, this.shade);
      }
      this.tiles.instanceColor!.needsUpdate = true;
    }
    const { floor } = this.def.fit!.club!;
    const wide = (this.booth.long - 0.2) / BARS;
    for (let i = 0; i < BARS; i += 1) {
      const tall = open ? 0.08 + 0.56 * Math.abs(Math.sin(clock * (3.1 + (i % 5) * 1.3) + i * 1.7)) * (0.55 + 0.45 * pulse) : 0.02;
      this.grid.position.set((i - (BARS - 1) / 2) * wide, 0.14 + tall / 2, 0.42);
      this.grid.scale.set(wide * 0.7, tall, 1);
      this.grid.updateMatrix();
      this.bars.setMatrixAt(i, this.grid.matrix);
      this.bars.setColorAt(i, this.shade.copy(this.tones[i % this.tones.length]!));
    }
    this.grid.scale.setScalar(1);
    this.bars.instanceMatrix.needsUpdate = true;
    this.bars.instanceColor!.needsUpdate = true;
    for (const { head, cone, pool, phase, tone } of this.beams) {
      cone.visible = pool.visible = open;
      const [lean, sway] = [0.42 * Math.sin(clock * 0.9 + phase), 0.42 * Math.cos(clock * 0.7 + phase * 1.3)];
      head.rotation.set(sway, 0, lean);
      const reach = HEAD_Y / (Math.cos(sway) * Math.cos(lean));
      cone.scale.set(1, reach, 1);
      this.grid.position.set(0, -reach, 0).applyEuler(head.rotation).add(head.position);
      // Solo se ve la mancha si cae dentro de la sala.
      pool.position.set(this.grid.position.x, 0.045, this.grid.position.z);
      const color = this.tones[(tone + Math.floor(clock / 4)) % this.tones.length]!;
      cone.material.color.copy(color).multiplyScalar(0.55 + 0.45 * pulse);
      pool.material.color.copy(color);
    }
    if (!this.ball || !this.glints) return;
    this.ball.rotation.y = clock * 0.6;
    this.glints.visible = open;
    for (let i = 0; i < GLINTS; i += 1) {
      const turn = i * 2.4 + clock * 0.35;
      const r = 0.35 + 2 * Math.sqrt((i + 0.5) / GLINTS);
      const [x, z] = [floor.x + Math.cos(turn) * r, floor.z + Math.sin(turn) * r];
      this.grid.position.set(x, 0.05, z);
      this.grid.scale.setScalar(x > 0.2 && x < this.def.w - 0.2 && z > 0.2 && z < this.def.d - 0.2 ? 1 : 0.001);
      this.grid.updateMatrix();
      this.glints.setMatrixAt(i, this.grid.matrix);
    }
    this.grid.scale.setScalar(1);
    this.glints.instanceMatrix.needsUpdate = true;
  }

  /** Color de la sala ahora mismo. */
  tint(clock: number, out: THREE.Color): THREE.Color {
    const t = clock / 2.4;
    const i = Math.floor(t);
    return out.copy(this.tones[i % this.tones.length]!).lerp(this.tones[(i + 1) % this.tones.length]!, t - i).lerp(this.shade.set(0xffffff), 0.35);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.InstancedMesh) o.dispose();
      (o.geometry as THREE.BufferGeometry).dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}

/** Luces de las discotecas: se montan al acercarse y se sueltan al irse. */
export class ClubShow {
  readonly root = new THREE.Group();
  /** Luz ambiente de la discoteca en la que está el jugador, o `null`. */
  mood: THREE.Color | null = null;
  private readonly clubs: readonly BuildingDef[];
  private readonly shows = new Map<BuildingDef, Show>();
  private readonly color = new THREE.Color();
  private clock = 0;

  constructor(buildings: readonly BuildingDef[], private readonly ground: (x: number, z: number) => number) {
    this.clubs = buildings.filter((b) => b.fit?.club);
  }

  /** Una discoteca entera, para ensayarla sin que se vea. */
  sample(): THREE.Object3D | null {
    const [def] = this.clubs;
    return def ? new Show(def, this.ground).root : null;
  }

  /** `inside`, el local en el que está el jugador. */
  update(dt: number, at: { x: number; z: number }, inside: BuildingDef | null, open: (def: BuildingDef) => boolean, shown: (def: BuildingDef) => boolean): void {
    this.clock += dt;
    this.mood = null;
    for (const def of this.clubs) {
      const near = Math.hypot(def.x0 + def.w / 2 - at.x, def.z0 + def.d / 2 - at.z) < NEON_M;
      let show = this.shows.get(def);
      if (!near) {
        show?.dispose();
        this.shows.delete(def);
        continue;
      }
      if (!show) {
        show = new Show(def, this.ground);
        this.shows.set(def, show);
        this.root.add(show.root);
      }
      show.root.visible = shown(def);
      show.update(this.clock, open(def), inside === def);
      if (inside === def && open(def)) this.mood = show.tint(this.clock, this.color);
    }
  }
}

/** ¿Cae ese punto, en metros del mundo, en la pista de baile? */
export function onDanceFloor(def: BuildingDef, x: number, z: number): boolean {
  const club = def.fit?.club;
  if (!club) return false;
  const { floor } = club;
  const center = localToWorld(def, def.x0 + floor.x, def.z0 + floor.z);
  const [c, s] = [Math.cos(def.angle ?? 0), Math.sin(def.angle ?? 0)];
  const [dx, dz] = [x - center.x, z - center.z];
  return Math.abs(dx * c - dz * s) < floor.w / 2 && Math.abs(dx * s + dz * c) < floor.d / 2;
}
