import * as THREE from 'three';
import { segmentHitsPrism, segmentPolygon, type Vec2 } from '../core/geom';
import { bakeMetricUv, type Materials } from '../render/materials';
import { mergeStatic } from '../render/merge';
import { Quads } from '../world/quads';
import { TRAIN_CARS, trainCar } from '../world/railway';
import type { Solid } from '../world/structures';

/** Tren: largo de cada coche, marcha y cadencia del servicio. */
export const TRAIN = { car: 14.2, top: 15, pull: 0.7, brake: 0.9, panic: 6, dwell: 32, wait: [70, 170] } as const;
const LENGTH = TRAIN.car * TRAIN_CARS;
/** Ancho de vía que hay que dejar libre a cada lado del eje, y lo que se queda corto ante un obstáculo. */
const CLEAR = 2.3;
const SHORT = 5;
/** Hasta aquí se dibuja. */
const SHOWN = 230;

type Stage = 'away' | 'arriving' | 'stopped' | 'leaving';

/**
 * El regional: llega de fuera del mapa, para en el andén y se vuelve por donde vino. Va por su vía, así que
 * no gira ni esquiva: si hay algo delante, frena y espera.
 */
export class Train {
  readonly root = new THREE.Group();
  stage: Stage = 'away';
  speed = 0;
  /** Metros recorridos por la punta que mira al andén. */
  nose = 0;
  solids: readonly Solid[] = [];
  private timer = 25;
  private readonly at: number[] = [0];
  private readonly end: number;
  private readonly cars: { root: THREE.Group; shell: THREE.Group; body: Solid | null }[] = [];

  constructor(mats: Materials, private readonly line: readonly Vec2[], private readonly ground: (x: number, z: number) => number, private readonly rnd: () => number = Math.random) {
    for (let i = 1; i < line.length; i += 1) this.at.push(this.at[i - 1]! + Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z));
    this.end = this.at.at(-1)! - 3;
    this.root.name = 'train';
    const [front, rear] = [new THREE.MeshBasicMaterial({ color: 0xfff3d0 }), new THREE.MeshBasicMaterial({ color: 0xb8241c })];
    for (let k = 0; k < TRAIN_CARS; k += 1) {
      const [car, shell, base] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
      const [quads, low] = [new Quads(), new Quads()];
      // El coche cero es el de la punta del andén. En sus ejes, +X hacia el andén.
      for (const q of [quads, low]) q.frame({ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 });
      const half = TRAIN.car / 2;
      trainCar(quads, mats, -half + (k < TRAIN_CARS - 1 ? 0.3 : 0), half - (k ? 0.3 : 0), k === TRAIN_CARS - 1, k === 0, 0, low);
      quads.build(shell);
      low.build(base);
      for (const g of [shell, base]) {
        bakeMetricUv(g);
        mergeStatic(g, mats.paintwork);
        car.add(g);
      }
      if (k === 0 || k === TRAIN_CARS - 1) for (const s of [-1, 1]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.3), k === 0 ? front : rear);
        lamp.position.set((k === 0 ? 1 : -1) * (half + 0.02), 1.65, s);
        shell.add(lamp);
      }
      car.visible = false;
      this.cars.push({ root: car, shell, body: null });
      this.root.add(car);
    }
  }

  /** Que venga ya. */
  call(): void {
    if (this.stage === 'away') this.timer = 0;
  }

  /** Punto de la vía a tantos metros del principio. */
  private point(s: number): Vec2 {
    let i = 1;
    while (i < this.at.length - 1 && this.at[i]! < s) i += 1;
    const [a, b] = [this.line[i - 1]!, this.line[i]!];
    const t = (s - this.at[i - 1]!) / (this.at[i]! - this.at[i - 1]!);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }

  /** Metros libres hacia donde va. */
  private room(things: Iterable<Vec2>): number {
    const ahead = this.stage === 'arriving';
    let free = Infinity;
    for (const p of things) {
      for (let i = 1; i < this.line.length; i += 1) {
        const [a, b] = [this.line[i - 1]!, this.line[i]!];
        const len = this.at[i]! - this.at[i - 1]!;
        const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
        const s = (p.x - a.x) * ux + (p.z - a.z) * uz;
        if (s < 0 || s > len || Math.abs((p.x - a.x) * uz - (p.z - a.z) * ux) > CLEAR) continue;
        const where = this.at[i - 1]! + s;
        const gap = ahead ? where - this.nose : this.nose - LENGTH - where;
        if (gap > -1) free = Math.min(free, gap - SHORT);
      }
    }
    return free;
  }

  update(dt: number, viewer: Vec2, things: Iterable<Vec2>): void {
    if (this.stage === 'away' || this.stage === 'stopped') {
      this.timer -= dt;
      if (this.timer <= 0) this.stage = this.stage === 'away' ? 'arriving' : 'leaving';
    } else {
      const coming = this.stage === 'arriving';
      const target = coming ? this.end - this.nose : this.nose + 6;
      const room = this.room(things);
      // Se frena para clavarse en la parada; ante un obstáculo, con todo.
      const limit = Math.min(TRAIN.top, coming ? Math.sqrt(2 * TRAIN.brake * Math.max(0, target)) + 0.15 : TRAIN.top, room === Infinity ? TRAIN.top : Math.sqrt(2 * TRAIN.panic * 0.6 * Math.max(0, room)));
      this.speed = this.speed < limit ? Math.min(limit, this.speed + TRAIN.pull * dt) : Math.max(limit, this.speed - TRAIN.panic * dt);
      const step = Math.min(this.speed * dt, Math.max(0, target));
      this.nose += coming ? step : -step;
      if (target - step < 0.02) {
        this.speed = 0;
        this.stage = coming ? 'stopped' : 'away';
        this.timer = coming ? TRAIN.dwell : TRAIN.wait[0] + this.rnd() * (TRAIN.wait[1] - TRAIN.wait[0]);
      }
    }
    const end = this.point(this.nose);
    this.root.visible = this.stage !== 'away' && Math.hypot(end.x - viewer.x, end.z - viewer.z) < SHOWN;
    this.place();
  }

  /** El coche que queda entre la cámara y el jugador se queda en los bajos. */
  reveal(who: THREE.Vector3, camera: THREE.Vector3): void {
    if (this.root.visible) for (const { shell, body } of this.cars) shell.visible = !body || !segmentHitsPrism(who, camera, body.poly, body.top);
  }

  private place(): void {
    if (!this.root.visible) {
      if (this.solids.length > 0) this.solids = [];
      return;
    }
    const solids: Solid[] = [];
    this.cars.forEach((o, k) => {
      const car = o.root;
      const middle = this.nose - (k + 0.5) * TRAIN.car;
      // Lo que queda más allá del borde del mapa no se ve.
      car.visible = middle > 1;
      o.body = null;
      if (!car.visible) return;
      const reach = TRAIN.car * 0.34;
      const [a, b] = [this.point(middle - reach), this.point(middle + reach)];
      const [ya, yb] = [this.ground(a.x, a.z), this.ground(b.x, b.z)];
      const flat = Math.hypot(b.x - a.x, b.z - a.z);
      car.position.set((a.x + b.x) / 2, (ya + yb) / 2 + 0.23, (a.z + b.z) / 2);
      car.rotation.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), Math.atan2(yb - ya, flat), 'YZX');
      const [ux, uz] = [(b.x - a.x) / flat, (b.z - a.z) / flat];
      const half = TRAIN.car / 2;
      o.body = { poly: segmentPolygon({ x: car.position.x - ux * half, z: car.position.z - uz * half }, { x: car.position.x + ux * half, z: car.position.z + uz * half }, 2.95), top: car.position.y + 3.8 };
      solids.push(o.body);
    });
    this.solids = solids;
  }
}
