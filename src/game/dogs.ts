import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import { breedOf, DogFigure, type DogPose } from '../render/dogFigure';
import type { NpcAgent } from './npc';

export interface Dog {
  who: number;
  figure: DogFigure;
  leash: Leash;
  x: number;
  z: number;
  yaw: number;
  pace: number;
  pose: DogPose;
  /** Lado del dueño por el que va; el dueño, dónde estaba y hacia dónde anda. */
  side: 1 | -1;
  ownX: number;
  ownZ: number;
  ownYaw: number;
  /** Segundos parado, y los que faltan para olisquear. */
  still: number;
  nose: number;
  time: number;
  /** Hueco elegido junto al dueño sentado, y dónde estaba él al elegirlo. */
  lair: (Spot & { yaw: number; byX: number; byZ: number }) | null;
  /** Recién aparecido: se le coloca en su sitio sin que tenga que andar hasta él. */
  fresh: boolean;
  /** Segundos de caricias que le quedan. */
  petted: number;
}

interface Spot {
  x: number;
  z: number;
}

/** A más distancia no se simulan ni se dibujan. */
const FAR_M = 45;
/** Sitio que ocupa una persona: el perro no se mete ahí. */
const LEGS_M = 0.27;
const PALM_Y = 0.8;
/** Segundos quieto antes de tumbarse. */
const LIE_S = 9;
/** Sitios junto a quien está sentado: metros a su lado y por delante. Detrás, solo si no hay otro. */
const LAIRS = [[0.62, 0.72], [-0.62, 0.72], [1.05, 0.55], [-1.05, 0.55], [0, 1.15], [0.95, 0], [-0.95, 0], [1.5, 0.7], [-1.5, 0.7], [0.5, 1.6], [-0.5, 1.6], [0.9, -0.6], [-0.9, -0.6], [0, -1]] as const;
/** Sitios junto a quien está de pie: a los lados, delante y detrás. */
const HEELS = [[1, 0.12], [-1, 0.12], [0.75, 0.8], [-0.75, 0.8], [0.75, -0.7], [-0.75, -0.7], [0, -1.3], [0, 1.4]] as const;
const { clamp } = THREE.MathUtils;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Correa que cuelga entre la mano y el collar. */
class Leash {
  private static readonly RINGS = 9;
  private static readonly SIDES = 4;
  readonly mesh: THREE.Mesh;
  private readonly at: THREE.BufferAttribute;

  constructor(material: THREE.Material) {
    const g = new THREE.BufferGeometry();
    const { RINGS, SIDES } = Leash;
    this.at = new THREE.BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const index: number[] = [];
    for (let i = 0; i < RINGS - 1; i += 1) for (let j = 0; j < SIDES; j += 1) {
      const [a, b] = [i * SIDES + j, i * SIDES + ((j + 1) % SIDES)];
      index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
    const normal = new Float32Array(RINGS * SIDES * 3);
    for (let i = 0; i < RINGS * SIDES; i += 1) normal[i * 3 + 1] = 1;
    g.setIndex(index);
    g.setAttribute('position', this.at);
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }

  hang(from: THREE.Vector3, to: THREE.Vector3): void {
    const { RINGS, SIDES } = Leash;
    const d = from.distanceTo(to);
    // Tensa cuanto más lejos.
    const sag = clamp(0.34 - d * 0.2, 0.03, 0.24);
    const across = Math.atan2(to.x - from.x, to.z - from.z) + Math.PI / 2;
    const [sx, sz] = [Math.sin(across), Math.cos(across)];
    for (let i = 0; i < RINGS; i += 1) {
      const k = i / (RINGS - 1);
      const y = from.y + (to.y - from.y) * k - sag * 4 * k * (1 - k);
      for (let j = 0; j < SIDES; j += 1) {
        const [u, v] = [Math.cos((j / SIDES) * Math.PI * 2) * 0.008, Math.sin((j / SIDES) * Math.PI * 2) * 0.008];
        this.at.setXYZ(i * SIDES + j, from.x + (to.x - from.x) * k + sx * u, y + v, from.z + (to.z - from.z) * k + sz * u);
      }
    }
    this.at.needsUpdate = true;
  }
}

/** Los perros del vecindario: van de la correa, olisquean, se sientan a esperar y a veces se escapan. */
export class Dogs {
  readonly root = new THREE.Group();
  readonly pack = new Map<NpcAgent, Dog>();
  private readonly coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  private readonly strap = new THREE.MeshStandardMaterial({ color: 0xa3271f, roughness: 0.8 });
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  constructor(private readonly ground: (x: number, z: number) => number, private readonly blocked: (x: number, z: number) => boolean,
    /** Mano que lleva la correa: 0 la izquierda, 1 la derecha. */
    private readonly palm: (a: NpcAgent, hand: 0 | 1, out: THREE.Vector3) => boolean = () => false) {
    this.root.name = 'dogs';
  }

  update(agents: readonly NpcAgent[], eye: Spot, dt: number): void {
    for (const [a, dog] of this.pack) {
      if (a.dog === dog.who && this.wanted(a, eye) && agents.includes(a)) continue;
      dog.figure.dispose();
      dog.leash.mesh.geometry.dispose();
      dog.leash.mesh.removeFromParent();
      this.pack.delete(a);
    }
    if (dt <= 0) return;
    for (const a of agents) {
      if (!this.wanted(a, eye)) continue;
      let dog = this.pack.get(a);
      if (!dog) {
        dog = this.raise(a);
        this.pack.set(a, dog);
      }
      this.live(dog, a, agents, eye, dt);
    }
  }

  private wanted(a: NpcAgent, eye: Spot): boolean {
    return a.dog !== undefined && (a.active || a.dogAt !== undefined) && !a.seat && Math.abs(a.x - eye.x) < FAR_M && Math.abs(a.z - eye.z) < FAR_M;
  }

  private raise(a: NpcAgent): Dog {
    const who = a.dog!;
    const rnd = mulberry32(who * 977 + 3);
    rnd();
    const figure = new DogFigure(breedOf(who), this.coat);
    const leash = new Leash(this.strap);
    this.root.add(figure.root, leash.mesh);
    const side = rnd() < 0.5 ? 1 : -1;
    const yaw = a.face ?? 0;
    const at = a.dogAt ?? this.heel(a, yaw, side, figure);
    return {
      who, figure, leash, x: at.x, z: at.z, yaw, pace: 0, side, ownX: a.x, ownZ: a.z, ownYaw: yaw, still: 0, nose: 5 + rnd() * 8, time: rnd() * 20, lair: null, fresh: true, petted: 0,
      pose: { phase: 0, go: 0, run: 0, sit: 0, lie: 0, sniff: 0, headYaw: 0, headPitch: 0, wag: 0 },
    };
  }

  /** Su sitio al lado del dueño, un poco adelantado. */
  private heel(a: Spot, yaw: number, side: number, { breed }: DogFigure, ahead = 0.12): Spot {
    const out = (0.44 + breed.tall * 0.3) * side;
    return { x: a.x + Math.cos(yaw) * out + Math.sin(yaw) * ahead, z: a.z - Math.sin(yaw) * out + Math.cos(yaw) * ahead };
  }

  /** Si le cabe el cuerpo entero, de la grupa al morro: no basta con el centro. */
  private fits({ figure }: { figure: DogFigure }, x: number, z: number, yaw: number): boolean {
    const [fx, fz] = [Math.sin(yaw) * figure.length, Math.cos(yaw) * figure.length];
    return !this.blocked(x, z) && !this.blocked(x - fx * 0.7, z - fz * 0.7) && !this.blocked(x + fx * 0.8, z + fz * 0.8);
  }

  /** Hueco libre más cercano a un punto, o nada si está encerrado. */
  private nearest(dog: Dog, { x, z }: Spot, yaw: number): Spot | null {
    for (let out = 0; out <= 2.4; out += 0.2) {
      const n = out === 0 ? 1 : 12;
      for (let i = 0; i < n; i += 1) {
        const t = yaw + (i / n) * Math.PI * 2;
        const p = { x: x + Math.sin(t) * out, z: z + Math.cos(t) * out };
        if (this.fits(dog, p.x, p.z, yaw)) return p;
      }
    }
    return null;
  }

  /** Hueco para echarse junto a quien se ha sentado o apoyado: delante o al lado, sin banco de por medio ni piernas de nadie. */
  private settle(dog: Dog, a: NpcAgent, agents: readonly NpcAgent[]): Spot & { yaw: number } {
    const kept = dog.lair;
    if (kept && Math.hypot(kept.byX - a.x, kept.byZ - a.z) < 0.25 && this.fits(dog, kept.x, kept.z, kept.yaw)) return kept;
    const face = a.face ?? dog.ownYaw;
    const half = dog.figure.length;
    const feet = agents.filter((o) => o !== a && o.active && Math.hypot(o.x - a.x, o.z - a.z) < 2.6).map((o) => (o.pin ? { x: o.x + Math.sin(o.face ?? 0) * 0.35, z: o.z + Math.cos(o.face ?? 0) * 0.35 } : { x: o.x, z: o.z }));
    const options = LAIRS.map(([side, ahead], i) => {
      const across = side * dog.side;
      const at = { x: a.x + Math.cos(face) * across + Math.sin(face) * ahead, z: a.z - Math.sin(face) * across + Math.cos(face) * ahead };
      // Atravesado ante los pies, con el morro hacia fuera.
      const yaw = face + (across < 0 ? -1 : 1) * (ahead > 0.3 ? 1.25 : 0);
      const body = [-0.8, 0, 0.9].map((k) => ({ x: at.x + Math.sin(yaw) * half * k, z: at.z + Math.cos(yaw) * half * k }));
      const hits = body.filter((p) => this.blocked(p.x, p.z)).length + (this.blocked(at.x, at.z) ? 3 : 0);
      const trodden = feet.filter((f) => body.some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 0.42)).length;
      return { ...at, yaw, cost: hits * 10 + trodden * 6 + i };
    });
    const best = options.reduce((p, q) => (q.cost < p.cost ? q : p));
    dog.lair = { x: best.x, z: best.z, yaw: best.yaw, byX: a.x, byZ: a.z };
    return dog.lair;
  }

  /** Perro al alcance de la mano, con su dueño. */
  within(x: number, z: number, reach: number): NpcAgent | null {
    let best: NpcAgent | null = null;
    let least = reach;
    for (const [a, dog] of this.pack) {
      const d = Math.hypot(dog.x - x, dog.z - z);
      if (d >= least || a.dogAt?.loose || !a.alive) continue;
      least = d;
      best = a;
    }
    return best;
  }

  /** Lo acarician: se queda quieto, se sienta y no para de mover el rabo. Devuelve dónde está. */
  pet(a: NpcAgent): { x: number; z: number } | null {
    const dog = this.pack.get(a);
    if (!dog) return null;
    dog.petted = 4;
    return { x: dog.x, z: dog.z };
  }

  private live(dog: Dog, a: NpcAgent, agents: readonly NpcAgent[], eye: Spot, dt: number): void {
    const { figure, pose } = dog;
    dog.time += dt;
    // Hacia dónde va el dueño: por lo que anda o, parado, por donde mira.
    const [mx, mz] = [a.x - dog.ownX, a.z - dog.ownZ];
    const walked = Math.hypot(mx, mz);
    dog.ownX = a.x;
    dog.ownZ = a.z;
    const toward = walked > 0.15 * dt ? Math.atan2(mx, mz) : a.face ?? dog.ownYaw;
    dog.ownYaw += wrap(toward - dog.ownYaw) * (1 - Math.exp(-5 * dt));
    const own = a.dogAt;
    const loose = own?.loose === true;

    // Con el dueño sentado o apoyado, el sitio de al lado puede ser el propio banco.
    const lair = !own && a.pin && a.base ? this.settle(dog, a, agents) : null;
    if (!a.pin) dog.lair = null;
    dog.petted -= dt;
    const petted = dog.petted > 0 && !loose;
    let goal: Spot = petted ? { x: dog.x, z: dog.z } : own ?? lair ?? this.heel(a, dog.ownYaw, dog.side, figure);
    if (!own && !lair && !petted) {
      // Si el dueño se da la vuelta le queda más cerca el otro lado; y si hay un banco o una pared, donde quepa.
      const other = this.heel(a, dog.ownYaw, -dog.side, figure);
      const shut = !this.fits(dog, goal.x, goal.z, dog.ownYaw);
      if (shut || Math.hypot(other.x - dog.x, other.z - dog.z) < Math.hypot(goal.x - dog.x, goal.z - dog.z) - 0.35) {
        const spot = HEELS.map(([side, ahead]) => ({ side, ...this.heel(a, dog.ownYaw, side * dog.side, figure, ahead) })).slice(shut ? 0 : 1).find((p) => this.fits(dog, p.x, p.z, dog.ownYaw));
        if (spot) {
          goal = spot;
          if (spot.side === -1) dog.side = dog.side === 1 ? -1 : 1;
        } else if (shut) goal = this.nearest(dog, a, dog.ownYaw) ?? { x: dog.x, z: dog.z };
      }
    } else if (own && !loose && this.blocked(own.x, own.z)) goal = this.nearest(dog, own, dog.yaw) ?? own;
    if (dog.fresh) {
      dog.fresh = false;
      Object.assign(dog, { x: goal.x, z: goal.z, yaw: lair?.yaw ?? dog.yaw });
    }
    let dx = goal.x - dog.x;
    let dz = goal.z - dog.z;
    let d = Math.hypot(dx, dz);
    if (d > 8 && !loose) {
      Object.assign(dog, { x: goal.x, z: goal.z });
      dx = dz = d = 0;
    }

    // Se para a olisquear y luego recupera el paso.
    dog.nose -= dt;
    const sniffing = dog.nose < 0 && !own && !lair && dog.petted <= 0 && d < 1.3 && walked < 2 * dt;
    if (dog.nose < -2.4) dog.nose = 7 + ((dog.time * 7) % 9);

    const ownPace = walked / dt;
    const wanted = sniffing ? 0 : d > (dog.pace > 0.1 ? 0.06 : lair ? 0.14 : 0.35) ? (loose ? 4.4 : Math.min(3.8, d * 2.4 + (own ? 0 : Math.min(2.6, ownPace) * 0.8))) : 0;
    dog.pace += (wanted - dog.pace) * (1 - Math.exp(-6 * dt));
    let heading = Math.atan2(dx, dz);
    if (!own && d > 0.1) {
      // Con el dueño en medio, lo rodea en vez de cruzarle las piernas.
      const [px, pz] = [a.x - dog.x, a.z - dog.z];
      const ahead = (px * dx + pz * dz) / d;
      const off = (px * dz - pz * dx) / d;
      const berth = LEGS_M + 0.3;
      if (ahead > 0 && ahead < d && Math.abs(off) < berth) heading += (off > 0 ? -1 : 1) * Math.atan2(berth - Math.abs(off) + 0.1, Math.max(0.2, ahead));
    }
    const [wasX, wasZ] = [dog.x, dog.z];
    const trapped = this.blocked(wasX, wasZ);
    let step = 0;
    if (dog.pace > 0.04 && d > 0.02) {
      step = Math.min(d, dog.pace * dt);
      // Con una pared delante del morro tira por donde haya hueco.
      const nose = figure.length * 0.75;
      const free = (way: number): boolean => !this.blocked(dog.x + Math.sin(way) * (step + nose), dog.z + Math.cos(way) * (step + nose)) && !this.blocked(dog.x + Math.sin(way) * step, dog.z + Math.cos(way) * step);
      const turn = d < nose || trapped ? 0 : [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2].find((k) => free(heading + k * dog.side));
      if (turn === undefined) step = 0;
      else {
        heading += turn * dog.side;
        dog.x += Math.sin(heading) * step;
        dog.z += Math.cos(heading) * step;
      }
    }
    // Ni al suyo ni a nadie se le mete entre los pies.
    this.clear(dog, eye);
    for (const o of agents) if (o.active && o.floor === 0 && !o.seat) this.clear(dog, o);
    // Ni por hacerles sitio se mete debajo de un banco. Si algo lo ha dejado dentro, sale por lo más corto.
    if (!loose && this.blocked(dog.x, dog.z)) {
      const out = trapped ? this.nearest(dog, dog, dog.yaw) : null;
      if (!trapped) Object.assign(dog, { x: wasX, z: wasZ });
      else if (out) {
        const away = Math.hypot(out.x - dog.x, out.z - dog.z);
        const k = Math.min(1, (2.2 * dt) / Math.max(0.01, away));
        dog.x += (out.x - dog.x) * k;
        dog.z += (out.z - dog.z) * k;
      }
    }

    const moving = dog.pace > 0.25;
    // Quieto, se pone mirando a donde mira el dueño.
    if (moving) dog.yaw += wrap(heading - dog.yaw) * (1 - Math.exp(-9 * dt));
    else if (!own && !sniffing) {
      // Al girarse en el sitio no atraviesa el banco con el morro ni con la grupa.
      const yaw = dog.yaw + wrap((lair?.yaw ?? dog.ownYaw) - dog.yaw) * (1 - Math.exp(-2.5 * dt));
      if (this.fits(dog, dog.x, dog.z, yaw) || !this.fits(dog, dog.x, dog.z, dog.yaw)) dog.yaw = yaw;
    }

    const { tall } = figure.breed;
    dog.still = moving || sniffing ? 0 : dog.still + dt;
    const ease = (from: number, to: number, rate: number): number => from + (to - from) * (1 - Math.exp(-rate * dt));
    pose.run = ease(pose.run, dog.pace > 2.6 ? 1 : 0, 6);
    pose.go = ease(pose.go, moving ? Math.min(1, dog.pace / 0.7) : 0, 8);
    // El pie recorre en el suelo lo que avanza el cuerpo.
    pose.phase += (step * Math.PI) / (2 * (0.17 + 0.13 * pose.run) * tall * (1 + pose.run * 0.8));
    pose.sit = ease(pose.sit, dog.still > 1.4 ? 1 : 0, dog.still > 0 ? 3.2 : 8);
    pose.lie = ease(pose.lie, dog.still > LIE_S && dog.petted <= 0 ? 1 : 0, dog.still > 0 ? 1.8 : 8);
    pose.sniff = ease(pose.sniff, sniffing ? 1 : 0, 5);
    const glad = loose || dog.petted > 0;
    pose.wag = Math.sin(dog.time * (glad ? 17 : 11)) * (glad ? 0.6 : 0.4) * (0.45 + 0.55 * Math.max(0, Math.sin(dog.time * 0.6)));
    // Sentado mira a quien se le acerca y, si no, al dueño.
    const near = Math.hypot(eye.x - dog.x, eye.z - dog.z) < 3.2;
    const at = near ? eye : a;
    const turn = pose.go < 0.3 && !sniffing && a.active ? clamp(wrap(Math.atan2(at.x - dog.x, at.z - dog.z) - dog.yaw), -1.05, 1.05) : Math.sin(dog.time * 0.9) * 0.15;
    pose.headYaw = ease(pose.headYaw, turn, 4);
    pose.headPitch = ease(pose.headPitch, pose.go < 0.3 && !sniffing ? -0.28 : 0.04, 4);
    figure.root.position.set(dog.x, this.ground(dog.x, dog.z), dog.z);
    // En cuesta, el lomo sigue el suelo.
    const reach = figure.length * 0.6;
    const [sx, sz] = [Math.sin(dog.yaw) * reach, Math.cos(dog.yaw) * reach];
    const slope = Math.atan2(this.ground(dog.x + sx, dog.z + sz) - this.ground(dog.x - sx, dog.z - sz), reach * 2);
    figure.root.rotation.set(ease(figure.root.rotation.x, -clamp(slope, -0.45, 0.45), 8), dog.yaw, 0, 'YXZ');
    figure.pose(pose);

    const { mesh } = dog.leash;
    mesh.visible = !own && a.alive && a.down <= 0;
    if (!mesh.visible) return;
    figure.ring(this.from);
    if (!this.palm(a, dog.side === 1 ? 0 : 1, this.to)) this.to.set(a.x + Math.cos(dog.ownYaw) * 0.25 * dog.side + Math.sin(dog.ownYaw) * 0.06, a.y + PALM_Y, a.z - Math.sin(dog.ownYaw) * 0.25 * dog.side + Math.cos(dog.ownYaw) * 0.06);
    dog.leash.hang(this.from, this.to);
  }

  /** Lo aparta de unas piernas: cuentan el lomo entero y el morro, no solo el centro. */
  private clear(dog: Dog, legs: Spot): void {
    if (Math.abs(legs.x - dog.x) > 1.2 || Math.abs(legs.z - dog.z) > 1.2) return;
    const half = dog.figure.length;
    const [fx, fz] = [Math.sin(dog.yaw), Math.cos(dog.yaw)];
    const along = clamp((legs.x - dog.x) * fx + (legs.z - dog.z) * fz, -half * 0.8, half);
    const [px, pz] = [dog.x + fx * along - legs.x, dog.z + fz * along - legs.z];
    const gap = Math.hypot(px, pz);
    const room = LEGS_M + dog.figure.breed.tall * 0.17;
    if (gap >= room) return;
    const [ux, uz] = gap > 1e-3 ? [px / gap, pz / gap] : [fz, -fx];
    dog.x += ux * (room - gap);
    dog.z += uz * (room - gap);
  }
}
