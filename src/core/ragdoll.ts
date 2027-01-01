import * as THREE from 'three';

/** Hueso del esqueleto de `person.glb` con su giro de reposo. */
export interface RigBone {
  node: THREE.Object3D;
  rest: THREE.Quaternion;
}
export type Rig = ReadonlyMap<string, RigBone>;

/** Parte del cuerpo que recibe un golpe. */
export type BodyPart = 'head' | 'torso' | 'legs';

/** Suelo y paredes con los que tropieza. */
export interface Footing3 {
  /** Cota de lo que aguanta en ese punto a algo que está a la altura `y`. */
  ground(x: number, z: number, y: number): number;
  blocked?(x: number, z: number, y: number, thick: number): boolean;
  /** Saca un punto de grosor `thick` de un coche o de otro cuerpo; true si lo ha movido. */
  shove?(p: THREE.Vector3, thick: number): boolean;
}

/** Bulto de un coche: su centro, hacia dónde mira y las medidas de la carrocería y de la cabina. */
export interface Hulk {
  x: number;
  y: number;
  z: number;
  heading: number;
  nose: number;
  half: number;
  /** Alto del capó y de la cabina, y dónde empieza y acaba esta. */
  hood: number;
  roof: number;
  back: number;
  front: number;
}

/** Más dentro que esto no se saca de lado: le ha pasado por encima. */
const DEEP = 0.75;

/** Saca un punto de un coche por la cara más cercana: por el costado o por arriba. */
export function clearHulk(p: THREE.Vector3, thick: number, c: Hulk): boolean {
  const [sin, cos] = [Math.sin(c.heading), Math.cos(c.heading)];
  const [dx, dz] = [p.x - c.x, p.z - c.z];
  const ahead = dx * sin + dz * cos;
  const aside = dx * cos - dz * sin;
  const long = c.nose + thick - Math.abs(ahead);
  const wide = c.half + thick - Math.abs(aside);
  if (long <= 0 || wide <= 0) return false;
  const top = c.y + (ahead > c.back && ahead < c.front ? c.roof : c.hood) + thick - p.y;
  if (top <= 0) return false;
  const least = Math.min(long, wide, top);
  if (least > DEEP) return false;
  if (least === top) p.y += top;
  else {
    const [a, b] = least === long ? [Math.sign(ahead) * long, 0] : [0, Math.sign(aside) * wide];
    p.x += sin * a + cos * b;
    p.z += cos * a - sin * b;
  }
  return true;
}

/** Dos cuerpos no ocupan el mismo sitio: aparta el punto de los del otro. */
export function clearBody(p: THREE.Vector3, thick: number, other: readonly THREE.Vector3[]): boolean {
  let moved = false;
  other.forEach((q, i) => {
    const room = thick + THICK[i]! * 1.25;
    const [dx, dy, dz] = [p.x - q.x, p.y - q.y, p.z - q.z];
    const d = Math.hypot(dx, dy, dz);
    if (d >= room || d < 1e-4) return;
    const k = ((room - d) / d) * 0.5;
    p.set(p.x + dx * k, p.y + dy * k, p.z + dz * k);
    moved = true;
  });
  return moved;
}

const [HIP_L, HIP_R, KNEE_L, KNEE_R, FOOT_L, FOOT_R, ARM_L, ARM_R, ELBOW_L, ELBOW_R, HAND_L, HAND_R, HEAD] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
/** Hueso del que sale cada punto y a qué distancia de él, a lo largo. */
const POINTS: readonly (readonly [bone: string, along: number])[] = [
  ['LegLeft', 0], ['LegRight', 0], ['KneeLeft', 0], ['KneeRight', 0], ['FootLeft', 0], ['FootRight', 0],
  ['ArmLeft', 0], ['ArmRight', 0], ['ElbowLeft', 0], ['ElbowRight', 0], ['ElbowLeft', 0.25], ['ElbowRight', 0.25], ['HeadPivot', 0.15],
];
/** Grosor del cuerpo en cada punto: a esa altura descansa sobre el suelo. */
const THICK = [0.11, 0.11, 0.065, 0.065, 0.06, 0.06, 0.1, 0.1, 0.05, 0.05, 0.045, 0.045, 0.12] as const;
/** Miembros: hueso, punto del que sale y punto al que apunta. */
const LIMBS: readonly (readonly [bone: string, from: number, to: number])[] = [
  ['LegLeft', HIP_L, KNEE_L], ['LegRight', HIP_R, KNEE_R], ['KneeLeft', KNEE_L, FOOT_L], ['KneeRight', KNEE_R, FOOT_R],
  ['ArmLeft', ARM_L, ELBOW_L], ['ArmRight', ARM_R, ELBOW_R], ['ElbowLeft', ELBOW_L, HAND_L], ['ElbowRight', ELBOW_R, HAND_R],
];

/** Altura de la cadera en reposo y del cuello sobre los hombros. */
const HIP_Y = 0.87;
const NECK_Y = 0.085;
/** Hombros a caderas, en vertical, en reposo. */
const TRUNK_Y = 0.465;
const STEP = 1 / 90;
const ROUNDS = 6;
/** Escalón que para a un punto en vez de subirlo. */
const RISER = 0.06;
/** Cadera a más de esto del suelo: sigue de pie. Y con qué aceleración se le doblan las rodillas. */
const STANDING = 0.35;
const GIVE = 14;
/** Cuándo empieza a calmarse un cuerpo que no acaba de asentarse, y lo que frena por segundo. */
const CALM_S = 2;
const CALM = 2.5;
/** Lo que se deja separar la cadera de donde el juego cree que está la persona. */
const SLACK = 0.25;

const [A, B, C, D, X, Y, Z] = Array.from({ length: 7 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
const M = new THREE.Matrix4();
const [Q, P, W] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const SLUMP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));

type Link = readonly [a: number, b: number, length: number, kind: 'fixed' | 'atLeast'];

/**
 * Cuerpo que cae por su peso: trece puntos unidos por distancias (Verlet) de los
 * que salen los giros de los huesos. Rodillas y codos solo doblan hacia su lado.
 */
export class Ragdoll {
  readonly points: THREE.Vector3[];
  private readonly before: THREE.Vector3[];
  /** Último sitio de cada punto fuera de las paredes. */
  private readonly clear: (THREE.Vector3 | null)[] = POINTS.map(() => null);
  /** Dónde pisaba cada punto: `y` es la altura a la que descansaba. */
  private readonly stood: THREE.Vector3[];
  private readonly links: Link[] = [];
  private readonly floor = new Float64Array(POINTS.length);
  /** Giro de cada miembro en el mundo: sigue al punto sin torcerse de golpe. */
  private readonly turns = new Map<string, THREE.Quaternion>();
  private readonly scale: number;
  private age = 0;
  /** Dónde estaba cada punto la última vez que se miró si se movía, y hace cuánto. */
  private readonly seen: THREE.Vector3[];
  private watched = 0;
  /** Lo que lleva apoyado en el suelo. */
  private down = 0;
  /** Aún no sabe qué suelo tiene debajo. */
  private fresh = true;
  private left = 0;
  private still = 0;
  private asleep = false;

  /** Empieza en la postura que tenga el cuerpo, con la velocidad dada. */
  constructor(private readonly body: THREE.Object3D, private readonly rig: Rig, velocity: THREE.Vector3) {
    body.updateWorldMatrix(true, true);
    this.scale = body.getWorldScale(A).y;
    this.points = POINTS.map(([bone, along]) => {
      const node = rig.get(bone)!.node;
      return node.localToWorld(new THREE.Vector3(0, along, 0));
    });
    this.before = this.points.map((p) => p.clone().addScaledVector(velocity, -STEP));
    this.stood = this.points.map((p) => p.clone());
    this.seen = this.points.map((p) => p.clone());
    for (const [bone] of [...LIMBS, ['HeadPivot'] as const]) this.turns.set(bone, rig.get(bone)!.node.getWorldQuaternion(new THREE.Quaternion()));

    const s = this.scale;
    const w = body.getWorldScale(A).x;
    const [hip, shoulder] = [0.19 * w, 0.344 * w];
    const side = Math.hypot((shoulder - hip) / 2, TRUNK_Y * s);
    const across = Math.hypot((shoulder + hip) / 2, TRUNK_Y * s);
    const link = (a: number, b: number, length: number, kind: Link[3] = 'fixed'): void => void this.links.push([a, b, length, kind]);
    link(HIP_L, HIP_R, hip);
    link(ARM_L, ARM_R, shoulder);
    link(HIP_L, ARM_L, side);
    link(HIP_R, ARM_R, side);
    link(HIP_L, ARM_R, across);
    link(HIP_R, ARM_L, across);
    const nape = Math.hypot(shoulder / 2, (NECK_Y + 0.15) * s);
    link(HEAD, ARM_L, nape);
    link(HEAD, ARM_R, nape);
    // La cabeza cabecea, pero no se hunde en el pecho.
    for (const h of [HIP_L, HIP_R]) link(HEAD, h, (TRUNK_Y + 0.17) * s, 'atLeast');
    for (const [, from, to] of LIMBS) link(from, to, this.points[from]!.distanceTo(this.points[to]!));
    for (const [root, tip] of [[HIP_L, FOOT_L], [HIP_R, FOOT_R]] as const) link(root, tip, 0.36 * s, 'atLeast');
    for (const [root, tip] of [[ARM_L, HAND_L], [ARM_R, HAND_R]] as const) link(root, tip, 0.2 * s, 'atLeast');
    link(KNEE_L, KNEE_R, 0.15 * w, 'atLeast');
    link(FOOT_L, FOOT_R, 0.13 * w, 'atLeast');
    // Muslos y brazos no se meten en el tronco.
    for (const k of [KNEE_L, KNEE_R]) for (const a of [ARM_L, ARM_R]) link(k, a, 0.4 * s, 'atLeast');
    for (const e of [ELBOW_L, ELBOW_R, HAND_L, HAND_R]) for (const h of [HIP_L, HIP_R]) link(e, h, 0.15 * s, 'atLeast');
  }

  get resting(): boolean {
    return this.asleep;
  }

  /** Se apoya en un coche o en otro cuerpo: si se van, tiene que volver a caer. */
  propped = false;

  wake(): void {
    this.asleep = false;
    this.still = this.age = this.down = 0;
  }

  /** Golpe en una parte del cuerpo, en metros por segundo. */
  push(part: BodyPart, x: number, y: number, z: number): void {
    const hit = part === 'head' ? [HEAD] : part === 'torso' ? [ARM_L, ARM_R] : [KNEE_L, KNEE_R, FOOT_L, FOOT_R];
    for (const i of hit) this.before[i]!.addScaledVector(A.set(x, y, z), -STEP);
    this.asleep = false;
    this.still = 0;
  }

  /** Avanza; `x`, `z` es donde el juego tiene a la persona, y `held` si aún la lleva el golpe. */
  update(dt: number, x: number, z: number, held: boolean, world: Footing3): void {
    if (this.asleep && !held) return;
    this.age += dt;
    this.left = Math.min(this.left + dt, STEP * 6);
    const { points, before, floor } = this;
    // El suelo se consulta una vez por fotograma: en un paso no se mueve casi nada.
    if (this.fresh) points.forEach((_, i) => { floor[i] = this.stand(i, held, world); });
    this.fresh = false;
    // En una escalera se queda trabado entre peldaños: poco a poco deja de moverse.
    const touching = points.reduce((n, p, i) => n + Number(p.y <= floor[i]! + 0.03), 0);
    this.down = held || touching < 3 ? Math.max(0, this.down - dt) : this.down + dt;
    const calm = Math.min(0.3, Math.max(0, this.down - CALM_S) * CALM * STEP);
    let fastest = 0;
    if (this.left >= STEP) this.propped = false;
    while (this.left >= STEP) {
      this.left -= STEP;
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i]!;
        const b = before[i]!;
        const low = p.y <= floor[i]! + 0.012;
        A.subVectors(p, b).multiplyScalar(0.995 - calm);
        // Rozando el suelo se frena enseguida.
        if (low) A.multiplyScalar(held ? 0.97 : 0.86);
        fastest = Math.max(fastest, A.length() / STEP);
        b.copy(p);
        p.add(A);
        p.y -= 9.8 * STEP * STEP;
      }
      this.follow(x, z, held);
      if (!held) this.buckle();
      for (let k = 0; k < ROUNDS; k += 1) {
        for (const l of this.links) this.solve(l);
        this.hinges();
        for (let i = 0; i < points.length; i += 1) if (points[i]!.y < floor[i]!) points[i]!.y = floor[i]!;
      }
      if (world.shove) for (let i = 0; i < points.length; i += 1) {
        const p = points[i]!;
        A.copy(p);
        if (!world.shove(p, THICK[i]! * this.scale)) continue;
        this.propped = true;
        // Apoyado o apartado, no sale despedido: casi todo el empujón se queda en el sitio.
        before[i]!.addScaledVector(A.subVectors(p, A), 0.9);
        before[i]!.lerp(p, 0.12);
      }
      if (world.blocked) for (let i = 0; i < points.length; i += 1) this.wall(i, x, z, world.blocked);
    }
    points.forEach((_, i) => { floor[i] = this.stand(i, held, world); });
    if (!world.blocked) this.clear.fill(null);
    this.still = !held && fastest < 0.22 ? this.still + dt : 0;
    // Aunque le tiemble algo, si en un rato no ha ido a ninguna parte ya está quieto.
    this.watched += dt;
    if (this.watched > 0.5) {
      const moved = points.reduce((most, p, i) => Math.max(most, p.distanceTo(this.seen[i]!)), 0);
      points.forEach((p, i) => this.seen[i]!.copy(p));
      this.watched = 0;
      if (!held && this.down > 0.5 && moved < 0.03) this.asleep = true;
    }
    if (this.still > 0.35 || (!held && this.age > (this.down > 0 ? 7 : 20))) this.asleep = true;
    this.pose(dt);
  }

  /** Cómo ha quedado: hacia dónde cae la cabeza y si está boca abajo. */
  lying(): { x: number; z: number; prone: boolean } {
    this.trunk(HIP_L, HIP_R);
    return { x: Y.x, z: Y.z, prone: Z.y > 0 };
  }

  /**
   * Altura a la que descansa un punto. La contrahuella de un peldaño lo para como una pared; si aun así el suelo le queda por
   * encima, sube a él sin salir lanzado.
   */
  private stand(i: number, held: boolean, world: Footing3): number {
    const [p, b, thick] = [this.points[i]!, this.before[i]!, THICK[i]! * this.scale];
    const last = this.stood[i]!;
    let floor = world.ground(p.x, p.z, p.y) + thick;
    if (!held && floor - p.y > RISER && floor - last.y > RISER) {
      p.x = b.x = last.x;
      p.z = b.z = last.z;
      floor = world.ground(p.x, p.z, p.y) + thick;
    }
    last.set(p.x, floor, p.z);
    if (p.y < floor) {
      p.y = floor;
      b.y = Math.max(b.y, floor);
    }
    return floor;
  }

  /** Ningún punto entra en una pared: resbala por ella o se queda donde estaba. `x`, `z` es donde está la persona, siempre fuera. */
  private wall(i: number, x: number, z: number, blocked: NonNullable<Footing3['blocked']>): void {
    const [p, b, thick] = [this.points[i]!, this.before[i]!, THICK[i]! * this.scale];
    const last = this.clear[i];
    if (!last) {
      if (blocked(p.x, p.z, p.y, thick)) {
        // Ya estaba dentro, con la mano en el muro: sale hacia el cuerpo.
        const [mx, mz] = [(x - p.x) * 0.2, (z - p.z) * 0.2];
        p.x += mx;
        p.z += mz;
        b.x += mx;
        b.z += mz;
      } else this.clear[i] = p.clone();
      return;
    }
    const far = Math.hypot(p.x - last.x, p.z - last.z);
    const parts = Math.max(1, Math.ceil(far / 0.09));
    let hit = false;
    for (let k = 1; k <= parts && !hit; k += 1) hit = blocked(last.x + ((p.x - last.x) * k) / parts, last.z + ((p.z - last.z) * k) / parts, p.y, thick);
    if (hit) {
      const free = (px: number, pz: number): boolean => !blocked(px, pz, p.y, thick);
      if (far < 0.2 && free(p.x, last.z)) p.z = b.z = last.z;
      else if (far < 0.2 && free(last.x, p.z)) p.x = b.x = last.x;
      else if (free(last.x, last.z)) {
        p.x = b.x = last.x;
        p.z = b.z = last.z;
      } else if (blocked(last.x, last.z, p.y, 0.01)) {
        // Ha caído encima de un murete: ahí se apoya.
        p.copy(last);
        b.copy(last);
      } else {
        // Solo lo roza de lado: sigue bajando pegado a él, sin quedarse colgado del canto.
        p.x = b.x = last.x;
        p.z = b.z = last.z;
      }
    }
    last.copy(p);
  }

  /** Apoyado en una pared tampoco se queda de pie: las rodillas ceden. */
  private buckle(): void {
    const { points: p, floor } = this;
    this.trunk(HIP_L, HIP_R);
    for (const [h, k] of [[HIP_L, KNEE_L], [HIP_R, KNEE_R]] as const) {
      if (p[h]!.y - floor[h]! > STANDING * this.scale) p[k]!.addScaledVector(Z, -GIVE * STEP * STEP);
    }
  }

  /** Arrastra el cuerpo entero hacia donde lo lleva el juego, sin darle velocidad. */
  private follow(x: number, z: number, held: boolean): void {
    const [l, r] = [this.points[HIP_L]!, this.points[HIP_R]!];
    let dx = x - (l.x + r.x) / 2;
    let dz = z - (l.z + r.z) / 2;
    const far = Math.hypot(dx, dz);
    // Ya quieto, no se le sigue tirando: en una escalera eso lo tendría subiendo y bajando sin parar.
    const slack = held ? 0.02 : SLACK + Math.min(0.5, Math.max(0, this.down - CALM_S));
    if (far <= slack) return;
    const pull = ((far - slack) / far) * 0.2;
    dx *= pull;
    dz *= pull;
    for (const list of [this.points, this.before]) for (const p of list) {
      p.x += dx;
      p.z += dz;
    }
  }

  private solve([a, b, length, kind]: Link): void {
    const [p, q] = [this.points[a]!, this.points[b]!];
    A.subVectors(q, p);
    const d = A.length() || 1e-6;
    if (kind === 'atLeast' && d >= length) return;
    A.multiplyScalar(((d - length) / d) * 0.5);
    p.add(A);
    q.sub(A);
  }

  /** Ejes del tronco en X (derecha), Y (arriba) y Z (espalda), con el ancho de dos puntos. */
  private trunk(left: number, right: number): void {
    const p = this.points;
    Y.addVectors(p[ARM_L]!, p[ARM_R]!).sub(p[HIP_L]!).sub(p[HIP_R]!).normalize();
    X.subVectors(p[right]!, p[left]!);
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    Z.crossVectors(X, Y);
  }

  /** Rodillas hacia delante, codos hacia atrás y muslos que no se van a la espalda. */
  private hinges(): void {
    this.trunk(HIP_L, HIP_R);
    const front = C.copy(Z).negate();
    this.hinge(HIP_L, KNEE_L, FOOT_L, front, 1);
    this.hinge(HIP_R, KNEE_R, FOOT_R, front, 1);
    this.hinge(ARM_L, ELBOW_L, HAND_L, front, -0.35);
    this.hinge(ARM_R, ELBOW_R, HAND_R, front, -0.35);
    for (const [h, k] of [[HIP_L, KNEE_L], [HIP_R, KNEE_R]] as const) {
      const behind = A.subVectors(this.points[k]!, this.points[h]!).dot(front) + 0.13 * this.scale;
      if (behind < 0) {
        this.points[k]!.addScaledVector(front, -behind * 0.5);
        this.points[h]!.addScaledVector(front, behind * 0.5);
      }
    }
  }

  private hinge(root: number, joint: number, tip: number, front: THREE.Vector3, way: number): void {
    const [a, j, b] = [this.points[root]!, this.points[joint]!, this.points[tip]!];
    B.subVectors(b, a);
    const long = B.lengthSq();
    if (long < 1e-6) return;
    // Lado hacia el que debe quedar la articulación, a escuadra con el miembro.
    D.copy(front).addScaledVector(B, -front.dot(B) / long);
    if (D.lengthSq() < 0.05) return;
    D.normalize().multiplyScalar(Math.sign(way));
    const off = A.subVectors(j, a).dot(D);
    if (off >= 0) return;
    const fix = -off * Math.abs(way);
    j.addScaledVector(D, fix * 0.5);
    a.addScaledVector(D, -fix * 0.25);
    b.addScaledVector(D, -fix * 0.25);
  }

  /** Pasa los puntos a giros de huesos. */
  private pose(dt: number): void {
    const { body, rig, points: p } = this;
    // Los primeros instantes se funden con la postura que traía.
    const ease = Math.min(1, 0.25 + this.age / 0.12);
    const root = body.parent!;
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(P).invert();
    this.trunk(HIP_L, HIP_R);
    W.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    body.quaternion.slerp(Q.copy(P).multiply(W), ease);
    // La cadera va donde sus dos puntos.
    A.addVectors(p[HIP_L]!, p[HIP_R]!).multiplyScalar(0.5).addScaledVector(Y, -HIP_Y * this.scale);
    body.position.lerp(root.worldToLocal(A), ease);

    const hips = rig.get('Hips')!;
    hips.node.quaternion.slerp(hips.rest, ease);
    this.trunk(ARM_L, ARM_R);
    const chest = rig.get('TorsoPivot')!.node;
    Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    chest.quaternion.slerp(W.invert().multiply(Q), ease);
    body.updateWorldMatrix(false, true);

    for (const [bone, from, to] of LIMBS) this.aim(bone, A.subVectors(p[to]!, p[from]!));
    // La cabeza mira con el pecho, no por su cuenta.
    chest.getWorldQuaternion(Q);
    this.turns.get('HeadPivot')!.slerp(Q, 1 - Math.exp(-6 * dt));
    B.addVectors(p[ARM_L]!, p[ARM_R]!).multiplyScalar(0.5).addScaledVector(Y, NECK_Y * this.scale);
    this.aim('HeadPivot', A.subVectors(p[HEAD]!, B));
    for (const foot of ['FootLeft', 'FootRight']) {
      const { node, rest } = rig.get(foot)!;
      node.quaternion.slerp(Q.copy(rest).multiply(SLUMP), 1 - Math.exp(-5 * dt));
    }
  }

  /** Orienta un hueso a lo largo de `to`, girando lo justo desde donde estaba. */
  private aim(bone: string, to: THREE.Vector3): void {
    const turn = this.turns.get(bone)!;
    const node = this.rig.get(bone)!.node;
    B.set(0, 1, 0).applyQuaternion(turn);
    turn.premultiply(Q.setFromUnitVectors(B, to.normalize())).normalize();
    node.parent!.getWorldQuaternion(P).invert();
    node.quaternion.copy(P).multiply(turn);
    node.updateWorldMatrix(false, false);
  }
}

/** Postura congelada de la que se parte al levantarse. */
export class Lying {
  private readonly turns: [THREE.Object3D, THREE.Quaternion][];
  private readonly at: THREE.Vector3;

  constructor(private readonly body: THREE.Object3D, rig: Rig) {
    this.turns = [body, ...[...rig.values()].map((b) => b.node)].map((node) => [node, node.quaternion.clone()]);
    this.at = body.position.clone();
  }

  /** Mezcla la postura ya puesta con la del suelo; `weight` 1 es tal como quedó. */
  blend(weight: number): void {
    if (weight <= 0) return;
    for (const [node, from] of this.turns) node.quaternion.slerp(from, weight);
    this.body.position.lerp(this.at, weight);
  }

  /** El grupo gira para encarar la nueva dirección: el cuerpo se queda donde estaba. */
  turned(by: number): this {
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -by);
    this.turns[0]![1].premultiply(spin);
    this.at.applyQuaternion(spin);
    return this;
  }
}

/** Metros que hay que echar atrás el cuerpo al tumbarse para que la cadera quede donde está la persona. */
export const hipShift = (lean: number): number => Math.sin(lean) * HIP_Y;
