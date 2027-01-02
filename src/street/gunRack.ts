import * as THREE from 'three';
import type { Armoury } from '../game/armoury';
import { createSlungModel } from '../game/weaponView';
import type { World } from '../world/world';
import { ARMOURY, HOOKS } from '../world/estates/decor';
import type { Villa } from '../world/estates/villa';

/** Ancho útil del fondo de tela, y entre qué alturas se cuelga cuando no bastan los soportes. */
const WIDE_M = 1.34;
const TIGHT = { low: 0.67, high: 1.8 } as const;
const GAP_M = 0.06;
/** Lo que mide como mucho una corta. */
const SHORT_M = 0.4;
/** Un poco por encima del soporte que la sujeta, y separada de la tela. */
const LIFT_M = 0.04;
const OFF_M = 0.09;
/** Apretadas, una fila sí y otra no van algo más adelante para no cruzarse. */
const STAGGER_M = 0.055;

/** De lado, con el cañón hacia la derecha: el modelo apunta a +Y y tiene las miras hacia +Z. */
const LAID = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));

/** Centro de un arma colgada, en ejes del mueble: `z` cuenta desde la tela hacia fuera. */
export interface Hung {
  x: number;
  y: number;
  z: number;
}

/** Dónde va cada arma según lo que mide de largo, en el mismo orden en que se dan. */
export function hang(lengths: readonly number[]): Hung[] {
  const order = lengths.map((_, i) => i).sort((a, b) => lengths[b]! - lengths[a]!);
  const long = order.filter((i) => lengths[i]! > SHORT_M);
  const short = order.filter((i) => lengths[i]! <= SHORT_M);
  const out: Hung[] = [];
  const top = HOOKS.y.length;
  if (long.length + Math.ceil(short.length / HOOKS.x.length) <= top) {
    // Holgadas: cada larga en su par de soportes y cada corta en uno, de arriba abajo.
    long.forEach((i, row) => { out[i] = { x: 0, y: HOOKS.y[top - 1 - row]! + LIFT_M, z: OFF_M }; });
    short.forEach((i, n) => { out[i] = { x: HOOKS.x[n % HOOKS.x.length]!, y: HOOKS.y[top - 1 - long.length - Math.floor(n / HOOKS.x.length)]! + LIFT_M, z: OFF_M }; });
    return out;
  }
  const rows: { used: number; guns: number[] }[] = [];
  for (const i of order) {
    let row = rows.find((r) => r.used + GAP_M + lengths[i]! <= WIDE_M);
    if (!row) rows.push(row = { used: -GAP_M, guns: [] });
    row.guns.push(i);
    row.used += GAP_M + lengths[i]!;
  }
  rows.forEach((row, n) => {
    const y = TIGHT.high - ((TIGHT.high - TIGHT.low) * n) / Math.max(1, rows.length - 1);
    let x = -row.used / 2;
    for (const i of row.guns) {
      out[i] = { x: x + lengths[i]! / 2, y, z: OFF_M + (n % 2) * STAGGER_M };
      x += lengths[i]! + GAP_M;
    }
  });
  return out;
}

/** Las armas guardadas, colgadas a la vista en el armero de la casa en la que se está. */
export class GunRack {
  readonly root = new THREE.Group();
  private villa: Villa | null = null;
  private floor = 0;
  private turns = -1;

  constructor(private readonly world: Pick<World, 'villaAt' | 'mine'>, private readonly armoury: Pick<Armoury, 'in' | 'turns'>, private readonly siteOf: (house: number) => string | undefined) {
    this.root.name = 'armero';
    this.root.visible = false;
  }

  /** En cada fotograma; solo se rehace al cambiar de casa o lo guardado. */
  update(x: number, z: number): void {
    const here = this.world.villaAt(x, z);
    if (here && here !== this.villa && this.world.mine(here.def.id)) {
      this.villa = here;
      this.turns = -1;
    }
    if (!this.villa) return;
    if (this.turns !== this.armoury.turns) this.fill(this.villa);
    this.root.visible = this.root.children.length > 0 && this.villa.showing(this.floor);
  }

  private fill(villa: Villa): void {
    this.turns = this.armoury.turns;
    this.root.clear();
    const spot = villa.spots.find((s) => s.kind === 'armoury');
    const site = this.siteOf(villa.def.id);
    if (!spot || !site) return;
    this.floor = spot.floor;
    this.root.position.set(spot.at.x, spot.at.y - 1, spot.at.z);
    // El mueble mira a quien lo abre.
    this.root.rotation.y = spot.face + Math.PI;
    const guns = this.armoury.in(site).filter((s) => s.item.category === 'weapon').map((s) => {
      // El modelo es el mismo que lleva puesto el jugador: la copia no hereda ni su postura ni si está escondido.
      const gun = new THREE.Group().add(...createSlungModel(s.item.id).children.map((part) => part.clone()));
      const box = new THREE.Box3().setFromObject(gun);
      for (const part of gun.children) part.castShadow = false;
      return { gun, middle: box.getCenter(new THREE.Vector3()).applyQuaternion(LAID), long: box.max.y - box.min.y };
    });
    hang(guns.map((g) => g.long)).forEach((at, i) => {
      const { gun, middle } = guns[i]!;
      gun.quaternion.copy(LAID);
      gun.position.set(at.x, at.y, at.z - ARMOURY.d / 2).sub(middle);
      this.root.add(gun);
    });
  }
}
