import * as THREE from 'three';
import { Building, type BuildingDef } from './building';
import type { Materials } from '../render/materials';
import type { CollisionWorld } from '../player/player';
import { FLOOR_M } from '../config';

/**
 * Barrio de prueba: una hilera jugable mirando a la cámara y otra de fondo.
 *
 * La cámara mira desde +X/+Z, así que la hilera jugable queda delante y su
 * calle siempre visible; la hilera de fondo sirve para comprobar que la casa
 * en la que no estás sigue cerrada y que la silueta aparece al taparla.
 */
const FRONT: BuildingDef[] = [
  { id: 1, x0: -15.5, z0: -11.5, w: 5.5, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xe2c6a6 },
  { id: 2, x0: -9.5, z0: -11.5, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xd9d3c6 },
  { id: 3, x0: -3, z0: -11.5, w: 6, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xcdd3cc },
  { id: 4, x0: 3.5, z0: -11.5, w: 5.5, d: 6.5, floors: 2, doorSide: 'zmax', tint: 0xe3cfc0 },
  { id: 5, x0: 9.5, z0: -11.5, w: 6, d: 6.5, floors: 3, doorSide: 'zmax', tint: 0xd8c9a6 },
];

const BACK: BuildingDef[] = [
  { id: 11, x0: -15, z0: -22, w: 8, d: 7, floors: 3, doorSide: 'zmax', tint: 0xc9c6bd },
  { id: 12, x0: -5.5, z0: -22, w: 9, d: 7, floors: 3, doorSide: 'zmax', tint: 0xd2cabb },
  { id: 13, x0: 4.5, z0: -22, w: 8, d: 7, floors: 3, doorSide: 'zmax', tint: 0xc6cbc4 },
  { id: 14, x0: 13, z0: -22, w: 7, d: 7, floors: 2, doorSide: 'zmax', tint: 0xd6c8b4 },
];

export const SPAWN = { x: 0.4, z: -2.6 } as const;

/** Alturas del cuerpo que se usan para decidir si una casa tapa al jugador. */
const BODY_SAMPLES = [0.08, 0.5, 0.95, 1.4, 1.78] as const;

export class World implements CollisionWorld {
  readonly root = new THREE.Group();
  readonly buildings: Building[] = [];
  /** Ids de edificios dibujados como contorno para no tapar al jugador. */
  ghostIds: number[] = [];
  private readonly mats: Materials;
  private readonly sample = new THREE.Vector3();

  constructor(mats: Materials) {
    this.mats = mats;
    this.root.name = 'world';

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mats.asphalt);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Aceras de la calle principal.
    this.sidewalk(-21, 21, -5.3, -4.1);
    this.sidewalk(-21, 21, 2.9, 4.1);

    for (const def of [...FRONT, ...BACK]) {
      const building = new Building(mats, def);
      this.buildings.push(building);
      this.root.add(building.root);
    }

    this.props();
  }

  // ---------------------------------------------------------------- consulta

  contains(x: number, z: number): boolean {
    return this.buildingAt(x, z) !== null;
  }

  buildingAt(x: number, z: number): Building | null {
    for (const b of this.buildings) if (b.contains(x, z)) return b;
    return null;
  }

  /** Plantas del edificio en esa celda (1 fuera de cualquier edificio). */
  maxFloorAt(x: number, z: number): number {
    const b = this.buildingAt(x, z);
    return b ? b.def.floors : 1;
  }

  collide(x: number, z: number, radius: number, floor: number): boolean {
    for (const b of this.buildings) if (b.collide(x, z, radius, floor)) return true;
    return false;
  }

  stairHeightAt(x: number, z: number, y: number): number | null {
    const b = this.buildingAt(x, z);
    return b ? b.stairHeightAt(x, z, y) : null;
  }

  occluded(eye: THREE.Vector3, dir: THREE.Vector3): boolean {
    for (const b of this.buildings) if (b.occluded(eye, dir)) return true;
    return false;
  }

  updateCutaway(
    px: number,
    pz: number,
    floor: number,
    eye: THREE.Vector3,
    dir: THREE.Vector3,
  ): number {
    const own = this.buildingAt(px, pz);
    const ghosts = new Set<Building>();
    // Estilo Project Zomboid: tanto en la calle como dentro de otro edificio, se
    // lanzan rayos desde varios puntos del cuerpo hacia la cámara. Cualquier
    // edificio (distinto del propio) que tape al personaje se vuelve translúcido
    // sin revelar su interior, dejando ver al personaje real detrás sin silueta.
    for (const height of BODY_SAMPLES) {
      this.sample.set(px, floor * FLOOR_M + height, pz);
      for (const b of this.buildings) {
        if (b === own) continue;
        if (b.hitDistance(this.sample, dir) !== null) ghosts.add(b);
      }
    }
    this.ghostIds = [...ghosts].map((b) => b.def.id);

    let cuts = 0;
    for (const b of this.buildings) {
      cuts += b.updateCutaway(b.contains(px, pz), floor, eye, dir, ghosts.has(b));
    }
    return cuts;
  }

  // ---------------------------------------------------------------- decorado

  private sidewalk(x0: number, x1: number, z0: number, z1: number): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(x1 - x0, 0.14, z1 - z0),
      this.mats.surface('concrete', Math.round((x1 - x0) / 4), 1),
    );
    mesh.position.set((x0 + x1) / 2, -0.07, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.root.add(mesh);
  }

  private props(): void {
    const metal = this.mats.surface('metal', 1, 1);
    const plaster = this.mats.surface('plaster', 1, 1);
    const concrete = this.mats.surface('concrete', 1, 1);
    const wood = this.mats.surface('wood', 1, 1);

    const box = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      return mesh;
    };

    // Farolas a lo largo de la acera norte.
    for (const x of [-13.5, -6.5, 0.5, 7.5, 14.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.1, 10), metal);
      pole.position.set(x, 2.05, -4.25);
      pole.castShadow = true;
      this.root.add(pole);
      box(0.9, 0.1, 0.1, x + 0.45, 4.05, -4.25, metal);
      box(0.36, 0.14, 0.28, x + 0.85, 3.97, -4.25, plaster);
    }

    // Bancos y papeleras en la acera sur.
    for (const x of [-10, -1.5, 8.5]) {
      box(1.8, 0.1, 0.45, x, 0.45, 3.4, wood);
      box(1.8, 0.42, 0.08, x, 0.66, 3.62, wood);
      box(0.12, 0.45, 0.4, x - 0.78, 0.22, 3.4, metal);
      box(0.12, 0.45, 0.4, x + 0.78, 0.22, 3.4, metal);
    }

    // Contenedores junto a los portales.
    box(0.62, 0.92, 0.62, -12.4, 0.46, -4.35, metal);
    box(0.62, 0.92, 0.62, -11.65, 0.46, -4.35, concrete);
    box(0.62, 0.92, 0.62, 5.6, 0.46, -4.35, metal);

    // Jardineras.
    for (const x of [-4.6, 11.2]) {
      box(1.1, 0.5, 0.6, x, 0.25, 3.35, concrete);
      box(0.95, 0.5, 0.45, x, 0.7, 3.35, this.mats.surface('plaster', 1, 1));
    }

    // Alcantarillas.
    box(0.6, 0.06, 0.6, -6.2, 0.0, -0.6, metal);
    box(0.6, 0.06, 0.6, 6.8, 0.0, 1.2, metal);
  }
}
